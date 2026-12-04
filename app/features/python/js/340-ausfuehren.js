"use strict";

/* ================= Python ausführen (Pyodide im Hintergrund-Worker) ================= */
const PyRun = (() => {
  const BASE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
  const SRC = `
let py = null, venvKey = null;
const enc = new TextDecoder();
const WRAP = [
  "import sys, traceback, linecache, json",
  "def __mitschriften_pos(src, line, col, end):",
  "    try:",
  "        t = src.splitlines()[line - 1].encode('utf-8')",
  "        c = lambda b: None if b is None else len(t[:b].decode('utf-8', 'ignore'))",
  "        return c(col), c(end)",
  "    except Exception:",
  "        return None, None",
  "def __mitschriften_info(d):",
  "    print(chr(1) + 'PYERR' + json.dumps(d), file=sys.stderr)",
  "def __mitschriften_run(src, ns):",
  "    linecache.cache['<code>'] = (len(src), None, src.splitlines(True), '<code>')",
  "    try:",
  "        code = compile(src, '<code>', 'exec')",
  "    except SyntaxError as e:",
  "        print(f'Zeile {e.lineno}: {(e.text or \\'\\').rstrip()}', file=sys.stderr)",
  "        print(f'{type(e).__name__}: {e.msg}', file=sys.stderr)",
  "        end = getattr(e, 'end_offset', None) if getattr(e, 'end_lineno', None) == e.lineno else None",
  "        __mitschriften_info({'type': type(e).__name__, 'msg': str(e.msg), 'line': e.lineno, 'col': (e.offset or 1) - 1, 'end': (end - 1) if end and end > (e.offset or 1) else None})",
  "        return",
  "    try:",
  "        exec(code, ns)",
  "    except SystemExit:",
  "        pass",
  "    except BaseException as e:",
  "        print('Fehler:', file=sys.stderr)",
  "        for f in traceback.extract_tb(e.__traceback__):",
  "            if f.filename == '<code>':",
  "                wo = '' if f.name == '<module>' else ' in ' + f.name",
  "                print(f'  Zeile {f.lineno}{wo}: {(f.line or \\'\\').strip()}', file=sys.stderr)",
  "        print(''.join(traceback.format_exception_only(type(e), e)).rstrip(), file=sys.stderr)",
  "        mine = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == '<code>']",
  "        if mine:",
  "            f = mine[-1]",
  "            same = getattr(f, 'end_lineno', None) == f.lineno and getattr(f, 'colno', None) is not None",
  "            col, end = __mitschriften_pos(src, f.lineno, f.colno, f.end_colno) if same else (None, None)",
  "            msg = ''.join(traceback.format_exception_only(type(e), e)).strip().split(': ', 1)",
  "            __mitschriften_info({'type': type(e).__name__, 'msg': msg[1] if len(msg) > 1 else '', 'line': f.lineno, 'col': col, 'end': end})",
].join("\\n");
self.onmessage = async (e) => {
  const { id, code, stdin, base, pkgs, installOnly, files, venv } = e.data;
  const post = (kind, text) => self.postMessage({ id, kind, text });
  // Datei-Blöcke der Mitschrift als eigener, leerer Ordner: nur darauf hat open() Zugriff
  const DOC = "/mitschrift";
  const isDir = p => py.FS.isDir(py.FS.stat(p).mode);
  const rmTree = p => { for (const n of py.FS.readdir(p)) { if (n === "." || n === "..") continue; const q = p + "/" + n; if (isDir(q)) { rmTree(q); py.FS.rmdir(q); } else py.FS.unlink(q); } };
  const readTree = (p, pre, out) => { for (const n of py.FS.readdir(p)) { if (n === "." || n === "..") continue; const q = p + "/" + n; if (isDir(q)) readTree(q, pre + n + "/", out); else if (py.FS.stat(q).size <= 2000000) out[pre + n] = py.FS.readFile(q, { encoding: "utf8" }); } return out; };
  const sendFiles = () => { if (!files || !py) return; try { self.postMessage({ id, kind: "files", text: "", files: readTree(DOC, "", {}) }); } catch (err) {} };
  try {
    if (!py) {
      post("status", "Python wird geladen (beim ersten Mal ein paar Sekunden) …");
      importScripts(base + "pyodide.js");
      py = await loadPyodide({ indexURL: base });
      py.runPython(WRAP);
    }
    post("status", "läuft …");
    const lines = stdin ? stdin.split("\\n") : [];
    let li = 0;
    py.setStdout({ write: (buf) => { post("out", enc.decode(buf)); return buf.length; } });
    py.setStderr({ write: (buf) => { post("err", enc.decode(buf)); return buf.length; } });
    py.setStdin({ stdin: () => {
      if (li >= lines.length) throw new Error("input(): keine Eingabe mehr vorhanden. Trag Eingaben im Feld „Eingaben“ ein (eine pro Zeile).");
      const v = lines[li++]; post("in", v + "\\n"); return v;
    }, isatty: false });
    if (pkgs && pkgs.length) {
      post("status", "Pakete werden geladen …");
      let mp = null;
      try { await py.loadPackage("micropip", { messageCallback: () => {}, errorCallback: () => {} }); mp = py.pyimport("micropip"); }
      catch (err) { pkgs.forEach(p => post("err", "Paket „" + p + "“ ließ sich nicht laden: Die Paketverwaltung (micropip) ist nicht erreichbar. Besteht eine Internetverbindung?\\n")); }
      if (mp) for (const p of pkgs) {
        try { await mp.install(p); if (installOnly) post("out", "Installiert: " + p + "\\n"); }
        catch (err) { post("err", "Paket „" + p + "“ ließ sich nicht laden: " + String(err.message || err).split("\\n").filter(Boolean).pop() + "\\n"); }
      }
      if (mp) mp.destroy();
    }
    if (installOnly) { post("done", ""); return; }
    // reine Python-Pakete aus der Umgebung (.venv) im Mitschriften-Ordner, die Codia installiert hat
    if (venv && venv.key !== venvKey) {
      const V = "/home/pyodide/codia-venv";
      try { py.FS.mkdir(V); } catch (err) {}
      rmTree(V);
      for (const [name, data] of Object.entries(venv.files || {})) {
        const parts = name.split("/"); let d = V;
        parts.slice(0, -1).forEach(x => { d += "/" + x; try { py.FS.mkdir(d); } catch (err) {} });
        py.FS.writeFile(V + "/" + name, data);
      }
      py.runPython("import sys, importlib\\nif '" + V + "' not in sys.path: sys.path.append('" + V + "')\\nimportlib.invalidate_caches()");
      venvKey = venv.key;
    }
    if (files) {
      try { py.FS.mkdir(DOC); } catch (err) {}
      rmTree(DOC);
      for (const [name, text] of Object.entries(files)) {
        const parts = name.split("/"); let d = DOC;
        parts.slice(0, -1).forEach(x => { d += "/" + x; try { py.FS.mkdir(d); } catch (err) {} });
        py.FS.writeFile(DOC + "/" + name, text);
      }
      py.runPython("import os; os.chdir('/mitschrift')");
    } else py.runPython("import os; os.chdir('/home/pyodide')");
    try { await py.loadPackagesFromImports(code); } catch (err) {}
    const ns = py.globals.get("dict")();
    ns.set("__name__", "__main__");
    const t0 = performance.now();
    const fn = py.globals.get("__mitschriften_run");
    fn(code, ns);
    fn.destroy(); ns.destroy();
    sendFiles();
    post("done", String(Math.round(performance.now() - t0)));
  } catch (err) {
    const msg = String(err && err.message || err);
    // Traceback ohne die internen Pyodide-Zeilen
    const tb = msg.split("\\n").filter(l => !/_pyodide|pyodide\\/|File "<exec>", line \\d+, in <module>\\s*$/.test(l) || /<exec>/.test(l)).join("\\n")
      .replace(/File "<exec>"/g, "Zeile");
    if (!py) post("fail", msg); else post("err", tb.trim() + "\\n");
    sendFiles();
    post("done", "");
  }
};`;
  let worker = null, seq = 0, active = null;
  function ensure() {
    if (worker) return worker;
    worker = new Worker(URL.createObjectURL(new Blob([SRC], { type: "text/javascript" })));
    worker.onmessage = e => { if (active && e.data.id === active.id) active.on(e.data); };
    worker.onerror = e => { if (active) { active.on({ kind: "fail", text: e.message || "Python konnte nicht gestartet werden." }); active.on({ kind: "done", text: "" }); } };
    return worker;
  }
  function run(code, stdin, on, opts = {}) {
    if (active) stop();
    const id = ++seq;
    active = { id, on: m => {
      // genaue Fehlerstelle kommt als eigene Zeile (chr(1) + PYERR + JSON) und wird hier abgetrennt
      if (m.kind === "err" && m.text.includes("\u0001PYERR")) {
        const keep = [];
        m.text.split("\n").forEach((l, i, a) => { const k = l.indexOf("\u0001PYERR"); if (k < 0) { keep.push(l); return; } if (k) keep.push(l.slice(0, k)); try { on({ kind: "errinfo", info: JSON.parse(l.slice(k + 6)) }); } catch (e) {} });
        m = { kind: "err", text: keep.join("\n") };
        if (!m.text.trim()) { if (m.text) on(m); return; }
      }
      on(m); if (m.kind === "done") active = null;
    } };
    ensure().postMessage({ id, code, stdin, base: BASE, pkgs: opts.pkgs || [], installOnly: !!opts.installOnly, files: opts.files || null, venv: opts.venv || null });
  }
  function stop() {
    if (worker) { worker.terminate(); worker = null; }
    if (active) { const a = active; active = null; a.on({ kind: "err", text: "\nAbgebrochen.\n" }); a.on({ kind: "done", text: "" }); }
  }
  return { run, stop, get busy() { return !!active; } };
})();

/* ================= Pakete aus der Python-Umgebung von Codia =================
   Codia installiert Bibliotheken in die Umgebung .venv im Mitschriften-Ordner (über den HUB ab 2.5.0).
   Reine Python-Pakete kommen von dort direkt in die Python-Blöcke; Pakete mit kompilierten Teilen (numpy, pandas …)
   lädt Pyodide in seiner eigenen Fassung. */
const PyLocal = (() => {
  const H = window.hubPy && typeof window.hubPy.pureFiles === "function" ? window.hubPy : null;
  let cache = null;
  async function venv() {
    if (!H) return null;
    try {
      const st = await H.status();
      if (!st || !st.env) return null;
      const list = await H.packages();
      const key = st.env.path + "|" + list.map(p => p.name + "@" + p.version).join(",");
      if (!cache || cache.key !== key) { const r = await H.pureFiles([]); cache = { key, files: r.files, used: r.used, all: list }; }
      return cache;
    } catch (e) { return null; }
  }
  return { venv, available: !!H };
})();
