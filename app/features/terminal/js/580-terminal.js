"use strict";

/* ================= Terminal (wie in VS Code) ================= */
const Term = (() => {
  const $ = id => document.getElementById(id);
  const box = $("term"), outEl = $("termOut");
  let cwd = [], job = null, history = [], hIdx = -1, venvName = null;
  let log, line, prompt, input;
  const HKEY = () => "mitschriften-term-hist-" + Drive.kind + "-" + Drive.name;

  /* ---------- Fenster ---------- */
  function place() {
    const r = $("main").getBoundingClientRect();
    box.style.left = r.left + "px";
    box.style.width = r.width + "px";
    document.documentElement.style.setProperty("--term-h", box.offsetHeight + "px");
  }
  function open() {
    document.body.classList.add("term-open");
    place();
    if (!log) init();
    detect().then(updatePrompt);
    setTimeout(() => input.focus(), 0);
    lsSet("mitschriften-term-open", "1");
  }
  function close() { document.body.classList.remove("term-open"); lsSet("mitschriften-term-open", ""); }
  function toggle() { document.body.classList.contains("term-open") ? close() : open(); }
  window.addEventListener("resize", () => { if (document.body.classList.contains("term-open")) place(); });
  // Höhe ziehen
  box.querySelector(".term-resize").addEventListener("pointerdown", e => {
    e.preventDefault();
    const y0 = e.clientY, h0 = box.offsetHeight;
    const mv = ev => { box.style.height = Math.max(120, Math.min(window.innerHeight - 120, h0 + y0 - ev.clientY)) + "px"; place(); };
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); lsSet("mitschriften-term-h", box.style.height); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  });
  const savedH = lsGet("mitschriften-term-h");
  if (savedH) box.style.height = savedH;

  function init() {
    outEl.innerHTML = "";
    log = document.createElement("div"); log.className = "term-log";
    line = document.createElement("div"); line.className = "term-line";
    prompt = document.createElement("span"); prompt.className = "term-prompt";
    input = document.createElement("input"); input.className = "term-in"; input.spellcheck = false; input.autocomplete = "off";
    input.setAttribute("autocapitalize", "off");
    line.append(prompt, input);
    outEl.append(log, line);
    outEl.addEventListener("mouseup", () => { if (!getSelection().toString()) input.focus(); });
    input.addEventListener("keydown", key);
    try { history = JSON.parse(lsGet(HKEY()) || "[]"); } catch (e) { history = []; }
    write("Mitschriften-Terminal. „hilfe“ zeigt alle Befehle.\n", "info");
  }
  function write(text, cls) {
    if (!log) init();
    const last = log.lastChild;
    if (last && last.dataset.cls === (cls || "")) last.textContent += text;
    else { const s = document.createElement("span"); s.dataset.cls = cls || ""; if (cls) s.className = "t-" + cls; s.textContent = text; log.appendChild(s); }
    // nicht unendlich wachsen
    while (log.textContent.length > 200000 && log.firstChild) log.firstChild.remove();
    outEl.scrollTop = outEl.scrollHeight;
  }
  const where = () => (Drive.name || "Ordner") + (cwd.length ? "/" + cwd.join("/") : "");
  function updatePrompt() {
    if (!prompt) return;
    if (job) { prompt.textContent = ""; prompt.className = "term-prompt running"; return; }
    prompt.className = "term-prompt";
    prompt.innerHTML = (venvName ? '<span class="t-venv">(' + esc(venvName) + ") </span>" : "") +
      '<span class="t-where">' + esc(where()) + "</span> $ ";
    $("termInfo").textContent = "läuft im Browser · Python über Pyodide";
  }

  /* ---------- Eingabe ---------- */
  async function key(e) {
    if (e.key === "Enter") {
      const cmd = input.value;
      input.value = "";
      if (job) { write(cmd + "\n", "in"); if (job.stdin) job.stdin(cmd + "\n"); return; }
      write((prompt.textContent) + cmd + "\n", "cmd");
      if (cmd.trim()) { history = history.filter(h => h !== cmd); history.push(cmd); history = history.slice(-200); lsSet(HKEY(), JSON.stringify(history)); }
      hIdx = -1;
      await exec(cmd.trim());
      await refreshVenv().catch(() => {});
      return;
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      if (!history.length || job) return;
      e.preventDefault();
      hIdx = hIdx < 0 ? (e.key === "ArrowUp" ? history.length - 1 : -1) : hIdx + (e.key === "ArrowUp" ? -1 : 1);
      hIdx = Math.max(-1, Math.min(history.length - 1, hIdx));
      input.value = hIdx < 0 ? "" : history[hIdx];
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c" && !input.selectionEnd !== input.selectionStart && !getSelection().toString()) {
      if (job) { e.preventDefault(); write("^C\n", "info"); job.kill(); }
      else if (input.value) { e.preventDefault(); write(prompt.textContent + input.value + "^C\n", "cmd"); input.value = ""; }
      return;
    }
    if (e.ctrlKey && e.key.toLowerCase() === "l") { e.preventDefault(); log.innerHTML = ""; return; }
    if (e.key === "Tab") { e.preventDefault(); await complete(); }
  }
  async function complete() {
    const v = input.value, m = v.match(/(\S*)$/);
    const word = m[1], slash = word.lastIndexOf("/");
    const dirPart = slash >= 0 ? word.slice(0, slash + 1) : "", pre = word.slice(slash + 1);
    let entries = [];
    try { entries = await listDir(resolve(dirPart || ".")); } catch (e) { return; }
    const hits = entries.filter(x => x.name.toLowerCase().startsWith(pre.toLowerCase()) && (pre.startsWith(".") || !x.name.startsWith(".")));
    if (!hits.length) return;
    if (hits.length === 1) { const h = hits[0]; input.value = v.slice(0, v.length - word.length) + dirPart + quote(h.name) + (h.kind === "dir" ? "/" : " "); return; }
    let common = hits[0].name;
    hits.forEach(h => { while (!h.name.toLowerCase().startsWith(common.toLowerCase())) common = common.slice(0, -1); });
    if (common.length > pre.length) input.value = v.slice(0, v.length - word.length) + dirPart + common;
    else write(hits.map(h => h.name + (h.kind === "dir" ? "/" : "")).join("   ") + "\n", "dim");
  }
  const quote = n => /\s/.test(n) ? '"' + n + '"' : n;

  /* ---------- Pfade ---------- */
  function resolve(p) {
    p = (p || "").replace(/\\/g, "/");
    let parts = p.startsWith("/") || p.startsWith("~") ? [] : cwd.slice();
    p.replace(/^[~/]+/, "").split("/").forEach(x => {
      if (!x || x === ".") return;
      if (x === "..") { parts.pop(); return; }
      parts.push(x);
    });
    return parts;
  }
  function args(s) {
    const out = [];
    s.replace(/"([^"]*)"|'([^']*)'|(\S+)/g, (_, a, b, c) => { out.push(a ?? b ?? c); });
    return out;
  }
  async function exists(parts) { try { if (!parts.length) return true; const l = await listDir(parentOf(parts)); return l.find(x => x.name === baseOf(parts)) || null; } catch (e) { return null; } }

  async function detect() { await refreshVenv(); }
  async function refreshVenv() {
    const v = await findVenv(cwd);
    venvName = v ? baseOf(v) : null;
    updatePrompt();
  }

  /* ---------- venv im Browser ---------- */
  const VENVS = [".venv", "venv", "env"];
  async function findVenv(dir) {
    for (let d = dir.slice(); ; d = parentOf(d)) {
      // Merkmal eines venv: requirements.txt (im Browser angelegt) oder pyvenv.cfg (echtes venv).
      // Manche Browser erlauben den Dateinamen pyvenv.cfg nicht, daher beide prüfen.
      for (const v of VENVS) for (const f of ["requirements.txt", "pyvenv.cfg"]) { try { await readText([...d, v, f]); return [...d, v]; } catch (e) {} }
      if (!d.length) return null;
    }
  }
  async function venvPkgs(v) {
    try { return (await readText([...v, "requirements.txt"])).split(/\r?\n/).map(l => l.replace(/#.*/, "").trim()).filter(Boolean); } catch (e) { return []; }
  }
  // Für ▶ Ausführen in Python-Blöcken
  async function pyOptions() {
    const dir = current ? parentOf(current.path) : cwd;
    const v = await findVenv(dir);
    return { pkgs: v ? await venvPkgs(v) : [] };
  }

  /* ---------- Befehle ---------- */
  function runPyBrowser(code, opts) {
    if (!feat("PyRun")) { write("Python ist nicht installiert (Feature „Python“ im Mitschriften-HUB).\n", "err"); return Promise.resolve(); }
    return new Promise(res => {
      job = { kill: () => PyRun.stop() };
      updatePrompt();
      PyRun.run(code, "", m => {
        if (m.kind === "out" || m.kind === "err") write(m.text, m.kind === "err" ? "err" : "");
        if (m.kind === "status") write(m.text + "\n", "dim");
        if (m.kind === "fail") write("Python im Browser konnte nicht geladen werden (Internet nötig).\n" + m.text + "\n", "err");
        if (m.kind === "done") { job = null; res(); }
      }, opts);
    });
  }
  const HELP = `Befehle:
  ls [-a] [ordner]      Inhalt anzeigen            cd ordner / cd ..      Ordner wechseln
  pwd                   aktueller Ordner           tree                   Ordnerbaum
  mkdir name            Ordner anlegen             touch datei            leere Datei
  cat datei             Datei anzeigen             echo text > datei      in Datei schreiben
  mv alt neu            verschieben/umbenennen     cp alt neu             kopieren
  rm [-r] pfad          löschen                    open datei             Mitschrift/PDF öffnen
  python datei.py       Python ausführen (im Browser)       python -c "print(1)"
  python -m venv .venv  virtuelle Umgebung anlegen
  pip install paket     Paket ins .venv aufnehmen  pip uninstall / list / freeze
  clear                 Terminal leeren            exit                   Terminal schließen
Tasten: ↑ ↓ frühere Befehle, Tab ergänzt Namen, Strg+C bricht ab, Strg+L leert.
Python läuft im Browser (Pyodide). pip installiert reine Python-Pakete und die Pakete von Pyodide (z. B. numpy, sympy, matplotlib).
Ein .venv im Ordner oder darüber wird automatisch benutzt, auch von ▶ Ausführen in Python-Blöcken.
`;
  async function exec(raw) {
    if (!raw) return;
    const a = args(raw), c = a[0];
    try {
      // immer im Programm
      if (c === "clear" || c === "cls") { log.innerHTML = ""; return; }
      if (c === "hilfe" || c === "help" || c === "?") { write(HELP, "dim"); return; }
      if (c === "open" || c === "öffnen") {
        const p = resolve(a[1]);
        const n = baseOf(p) || "";
        if (n.endsWith(EXT)) await openPath(p); else if (n.endsWith(APP_EXT)) await openApp(p); else if (isPdf(n)) await openPdf(p);
        else if (await isDirAt(p)) showFolder(p); else await openOther(p);
        return;
      }
      if (c === "exit") { close(); return; }
      await browserCmd(c, a.slice(1), raw);
    } catch (e) {
      const m = e && e.message || String(e);
      write((/Name is not allowed/i.test(m) ? "Dieser Datei- oder Ordnername ist im Browser nicht erlaubt. Nimm einen anderen Namen." : m) + "\n", "err");
    }
  }

  async function browserCmd(c, a, raw) {
    const flags = a.filter(x => /^-[a-zA-Z]+$/.test(x)).join(""), rest = a.filter(x => !/^-[a-zA-Z]+$/.test(x));
    const changedFiles = async () => { await refreshAll(); };
    switch (c) {
      case "pwd": write("/" + cwd.join("/") + "\n"); return;
      case "ls": case "dir": {
        const p = resolve(rest[0] || ".");
        const items = (await listDir(p)).filter(x => flags.includes("a") || !x.name.startsWith(".")).sort((x, y) => (x.kind === "dir" ? 0 : 1) - (y.kind === "dir" ? 0 : 1) || x.name.localeCompare(y.name, "de"));
        if (!items.length) return;
        items.forEach(x => write(x.name + (x.kind === "dir" ? "/" : "") + "\n", x.kind === "dir" ? "dir" : ""));
        return;
      }
      case "tree": {
        const walk = async (p, ind) => { for (const x of (await listDir(p)).filter(x => !x.name.startsWith(".")).sort((x, y) => x.name.localeCompare(y.name, "de"))) { write(ind + (x.kind === "dir" ? x.name + "/" : x.name) + "\n", x.kind === "dir" ? "dir" : ""); if (x.kind === "dir" && ind.length < 16) await walk([...p, x.name], ind + "  "); } };
        write("/" + cwd.join("/") + "\n", "dir"); await walk(cwd, "  "); return;
      }
      case "cd": {
        const p = rest[0] === undefined ? [] : resolve(rest[0]);
        if (p.length && !(await isDirAt(p).catch(() => false))) { write("cd: " + rest[0] + ": Ordner nicht gefunden\n", "err"); return; }
        cwd = p; await refreshVenv(); return;
      }
      case "mkdir": {
        if (!rest.length) { write("mkdir: Name fehlt\n", "err"); return; }
        for (const n of rest) await ensureDir(resolve(n));
        await changedFiles(); return;
      }
      case "touch": {
        for (const n of rest) { const p = resolve(n); if (!(await exists(p))) await writeFile(p, ""); }
        await changedFiles(); return;
      }
      case "cat": case "type": {
        for (const n of rest) { const p = resolve(n); const t = await readText(p); write(t.length > 100000 ? t.slice(0, 100000) + "\n…" : t + (t.endsWith("\n") ? "" : "\n")); }
        return;
      }
      case "echo": {
        const m = raw.match(/^echo\s*(.*?)\s*(>>?)\s*(\S+)\s*$/);
        if (m) {
          const text = m[1].replace(/^["']|["']$/g, "") + "\n", p = resolve(m[3]);
          let old = "";
          if (m[2] === ">>") { try { old = await readText(p); } catch (e) {} }
          await writeFile(p, old + text); await changedFiles();
        } else write(raw.replace(/^echo\s?/, "").replace(/^["']|["']$/g, "") + "\n");
        return;
      }
      case "rm": case "del": case "rmdir": {
        if (!rest.length) { write("rm: Pfad fehlt\n", "err"); return; }
        for (const n of rest) {
          const p = resolve(n);
          if (!p.length) { write("rm: Den ganzen Ordner lösche ich nicht.\n", "err"); continue; }
          const e = await exists(p);
          if (!e) { write("rm: " + n + ": nicht gefunden\n", "err"); continue; }
          if (e.kind === "dir" && !flags.includes("r") && c !== "rmdir") { write("rm: " + n + " ist ein Ordner (rm -r zum Löschen)\n", "err"); continue; }
          if (current && startsWith(current.path, p)) { write("rm: " + n + " ist gerade geöffnet\n", "err"); continue; }
          await removeEntry(p);
        }
        await changedFiles(); return;
      }
      case "mv": case "move": case "cp": case "copy": {
        if (rest.length < 2) { write(c + ": Quelle und Ziel angeben\n", "err"); return; }
        const src = resolve(rest[0]); let dst = resolve(rest[1]);
        const se = await exists(src);
        if (!se) { write(c + ": " + rest[0] + ": nicht gefunden\n", "err"); return; }
        const de = await exists(dst);
        if (de && de.kind === "dir") dst = [...dst, baseOf(src)];
        if (c === "mv" || c === "move") { await moveEntry(src, dst); fixPaths(src, dst); }
        else await copyEntry(src, dst, se.kind === "dir");
        await changedFiles(); return;
      }
      case "python": case "python3": case "py": {
        const v = await findVenv(cwd);
        const pkgs = v ? await venvPkgs(v) : [];
        if (a[0] === "-m" && a[1] === "venv") return makeVenv(a[2] || ".venv");
        if (a[0] === "-m" && a[1] === "pip") return pip(a.slice(2), flags);
        if (raw.match(/^\S+\s+-c\s+/)) { const code = raw.replace(/^\S+\s+-c\s+/, "").replace(/^(["'])([\s\S]*)\1$/, "$2"); await runPyBrowser(code, { pkgs }); return; }
        if (!rest.length) { write("Eine interaktive Python-Konsole gibt es hier nicht. So geht es: python datei.py oder python -c \"print(1)\"\n", "dim"); return; }
        const code = await readText(resolve(a.find(x => !x.startsWith("-"))));
        await runPyBrowser(code, { pkgs });
        return;
      }
      case "pip": case "pip3": return pip(a, flags);
      default:
        write("„" + c + "“ gibt es hier nicht. Das Terminal läuft im Browser und kann keine Programme auf dem PC starten. „hilfe“ zeigt alle Befehle.\n", "err");
    }
  }
  async function makeVenv(name) {
    const v = resolve(name);
    if (!baseOf(v)) { write("python -m venv: Name fehlt, z. B. python -m venv .venv\n", "err"); return; }
    await ensureDir(v);
    try { await readText([...v, "requirements.txt"]); } catch (e) { await writeFile([...v, "requirements.txt"], "# Pakete für Python im Browser, eines pro Zeile\n"); }
    // pyvenv.cfg ist nur ein Merkmal; einige Browser verbieten diesen Dateinamen, dann ohne
    try { await writeFile([...v, "pyvenv.cfg"], "home = Pyodide (Python im Browser)\nmitschriften = browser\n"); } catch (e) {}
    write("Virtuelle Umgebung „" + name + "“ angelegt. Pakete kommen mit „pip install …“ dazu.\n", "ok");
    write("Hinweis: Das ist ein venv für Python im Browser. Die Pakete stehen in " + name + "/requirements.txt und werden beim Ausführen geladen.\n", "dim");
    await refreshAll(); await refreshVenv();
  }
  async function pip(a, flags) {
    const sub = a[0];
    if (!sub || sub === "help" || sub === "-h" || sub === "--help") { write("So geht pip hier:\n  pip install paket   pip uninstall paket   pip list   pip freeze   pip install -r requirements.txt\nVorher braucht es ein venv: python -m venv .venv\n", "dim"); return; }
    if (sub === "--version" || sub === "-V" || sub === "-version") { write("pip für Python im Browser (Pyodide, micropip)\n"); return; }
    const v = await findVenv(cwd);
    if (!v) { write("Kein .venv gefunden. Lege zuerst eines an: python -m venv .venv\n", "err"); return; }
    const file = [...v, "requirements.txt"];
    let pk = await venvPkgs(v);
    const nm = s => s.toLowerCase().split(/[=<>~!\[ ]/)[0];
    if (sub === "install") {
      let list = a.slice(1).filter(x => !x.startsWith("-"));
      if (a.includes("-r")) { const f = a[a.indexOf("-r") + 1]; list = (await readText(resolve(f))).split(/\r?\n/).map(l => l.replace(/#.*/, "").trim()).filter(Boolean); }
      if (!list.length) { write("pip install: Paketname fehlt\n", "err"); return; }
      if (!feat("PyRun")) { write("Python ist nicht installiert (Feature „Python“ im Mitschriften-HUB).\n", "err"); return; }
      write("Pakete werden für Python im Browser geladen …\n", "dim");
      let failed = [];
      await new Promise(res => {
        job = { kill: () => PyRun.stop() };
        updatePrompt();
        PyRun.run("", "", m => {
          if (m.kind === "out") write(m.text, "ok");
          if (m.kind === "err") { write(m.text, "err"); const f = m.text.match(/„([^“]+)“/); if (f) failed.push(f[1]); }
          if (m.kind === "fail") { write("Python im Browser konnte nicht geladen werden (Internet nötig).\n", "err"); failed = list.slice(); }
          if (m.kind === "done") { job = null; res(); }
        }, { pkgs: list, installOnly: true });
      });
      const ok = list.filter(x => !failed.includes(x));
      ok.forEach(x => { pk = pk.filter(y => nm(y) !== nm(x)); pk.push(x); });
      if (ok.length) { await writeFile(file, pk.join("\n") + "\n"); write("Im " + baseOf(v) + " eingetragen: " + ok.join(", ") + "\n", "ok"); }
      if (failed.length) write("Im Browser gehen nur reine Python-Pakete und die Pakete von Pyodide.\n", "dim");
      return;
    }
    if (sub === "uninstall") {
      const list = a.slice(1).filter(x => !x.startsWith("-")).map(nm);
      const before = pk.length;
      pk = pk.filter(y => !list.includes(nm(y)));
      await writeFile(file, pk.join("\n") + (pk.length ? "\n" : ""));
      write((before - pk.length) + " Paket(e) entfernt.\n", "ok");
      return;
    }
    if (sub === "list" || sub === "freeze") { write(pk.length ? pk.join("\n") + "\n" : "(keine Pakete im " + baseOf(v) + ")\n"); return; }
    write("pip: install, uninstall, list oder freeze\n", "err");
  }

  document.addEventListener("keydown", e => {
    if (e.ctrlKey && (e.key === "ö" || e.key === "Ö" || e.key === "`" || e.code === "Backquote")) { e.preventDefault(); toggle(); }
  });
  $("btnTerm").onclick = toggle;
  $("termClose").onclick = close;
  $("termClear").onclick = () => { if (log) log.innerHTML = ""; input && input.focus(); };
  $("termKill").onclick = () => { if (job) { write("^C\n", "info"); job.kill(); } };
  function afterOpen() { cwd = []; venvName = null; if (lsGet("mitschriften-term-open")) open(); else updatePrompt(); }
  return { open, close, toggle, pyOptions, afterOpen, exec, get cwd() { return cwd; } };
})();
