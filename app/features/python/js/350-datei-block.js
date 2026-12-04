"use strict";

/* ---------- Datei-Block: simulierte Datei für open() in Python ---------- */
function cleanFileName(n) {
  n = String(n || "").replace(/\\/g, "/").split("/").map(x => x.trim()).filter(x => x && x !== "." && x !== "..").join("/");
  return n.replace(/[<>:"|?*\u0000-\u001f]/g, "_") || "datei.txt";
}
function makeFileBlock(data) {
  const el = blockShell("file-block", "Datei");
  const head = document.createElement("div");
  head.className = "file-head";
  const name = document.createElement("input");
  name.className = "file-name"; name.spellcheck = false; name.value = cleanFileName(data.name || "daten.txt");
  name.title = "Dateiname";
  const upd = () => {};
  const tog = document.createElement("button");
  tog.className = "file-tog no-print"; tog.title = "Inhalt ein- oder ausklappen";
  const ic = Object.assign(document.createElement("span"), { textContent: "📄", className: "file-ic", title: "Inhalt ein- oder ausklappen" });
  const setZu = z => { el.classList.toggle("file-zu", z); tog.textContent = z ? "▸" : "▾"; if (!z) requestAnimationFrame(size); };
  const flip = () => { setZu(!el.classList.contains("file-zu")); scheduleSave(); };
  tog.addEventListener("mousedown", e => e.preventDefault());
  tog.onclick = flip; ic.onclick = flip;
  const load = document.createElement("button"); load.textContent = "⬆"; load.title = "Textdatei vom PC laden"; load.className = "no-print";
  const save = document.createElement("button"); save.textContent = "⬇"; save.title = "Als echte Datei herunterladen"; save.className = "no-print";
  const pick = document.createElement("input"); pick.type = "file"; pick.hidden = true;
  head.append(tog, ic, name, Object.assign(document.createElement("span"), { className: "file-sp" }), load, save, pick);
  const ta = document.createElement("textarea");
  ta.className = "file-text"; ta.spellcheck = false; ta.wrap = "off";
  ta.placeholder = "Inhalt der Datei, z. B. ein Wort pro Zeile …";
  ta.value = data.text || "";
  const pr = document.createElement("pre");
  pr.className = "file-print";
  const size = () => { ta.style.height = "auto"; ta.style.height = Math.min(480, Math.max(60, ta.scrollHeight + 2)) + "px"; pr.textContent = ta.value; };
  ta.addEventListener("input", () => { size(); scheduleSave(); if (typeof CodiaLink !== "undefined") CodiaLink.filesChanged(el); });
  ta.addEventListener("keydown", e => { if (e.key === "Tab") { e.preventDefault(); document.execCommand("insertText", false, "\t"); } });
  name.addEventListener("input", () => { upd(); scheduleSave(); });
  name.addEventListener("change", () => { name.value = cleanFileName(name.value); upd(); scheduleSave(); if (typeof CodiaLink !== "undefined") CodiaLink.filesChanged(el); });
  load.addEventListener("mousedown", e => e.preventDefault());
  load.onclick = () => pick.click();
  pick.onchange = async () => {
    const f = pick.files[0]; pick.value = "";
    if (!f) return;
    if (f.size > 2e6) { alert("Die Datei ist zu groß (höchstens 2 MB)."); return; }
    ta.value = await f.text(); name.value = cleanFileName(f.name); upd(); size(); scheduleSave();
  };
  save.onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ta.value], { type: "text/plain;charset=utf-8" }));
    a.download = baseOf(name.value.split("/")) || "datei.txt"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  el.append(head, ta, pr);
  setZu(!!data.zu);
  requestAnimationFrame(size);
  el._getData = () => Object.assign({ type: "file", name: cleanFileName(name.value), text: ta.value }, el.classList.contains("file-zu") ? { zu: true } : {});
  el._focus = () => { setZu(false); ta.focus(); };
  el._setText = t => { ta.value = t; size(); if (typeof CodiaLink !== "undefined") CodiaLink.filesChanged(el); el.classList.remove("ai-flash"); void el.offsetWidth; el.classList.add("ai-flash"); };
  return el;
}
const FileBlocks = {
  // Datei-Blöcke neben dem Code-Block (gleiche Mitschrift bzw. Kartenseite)
  blocks(codeEl) { return [...(codeEl.parentNode || blocksEl).children].filter(x => x.classList.contains("file-block")); },
  collect(codeEl) {
    const sent = {}, dupes = [];
    this.blocks(codeEl).forEach(b => { const d = b._getData(); if (d.name in sent) { if (!dupes.includes(d.name)) dupes.push(d.name); } else sent[d.name] = d.text; });
    return { sent, dupes };
  },
  apply(codeEl, sent, files) {
    const changed = [], created = [], gone = [];
    const byName = {};
    this.blocks(codeEl).forEach(b => { const n = b._getData().name; if (!(n in byName)) byName[n] = b; });
    let after = codeEl;
    Object.entries(files || {}).forEach(([n, t]) => {
      if (n in sent) { if (sent[n] !== t && byName[n]) { byName[n]._setText(t); changed.push(n); } return; }
      after = insertBlockAfter(after, { type: "file", name: n, text: t });
      created.push(n);
    });
    Object.keys(sent).forEach(n => { if (!(n in (files || {}))) gone.push(n); });
    if (changed.length || created.length) scheduleSave();
    const out = [];
    if (changed.length) out.push("Geänderte Datei" + (changed.length > 1 ? "en" : "") + ": " + changed.join(", "));
    if (created.length) out.push("Neue Datei" + (created.length > 1 ? "en" : "") + " als Block eingefügt: " + created.join(", "));
    if (gone.length) out.push("Python hat gelöscht: " + gone.join(", ") + " (der Block bleibt stehen)");
    return out.length ? "📄 " + out.join(" · ") + "\n" : "";
  }
};

function makeCodeBlock(data) {
  const el = blockShell("code-block", "Python");
  const head = document.createElement("div");
  head.className = "code-head";
  head.innerHTML = '<span class="code-lang">🐍 Python</span><span class="code-hint small">Tab rückt ein · Strg+Leertaste zeigt Vorschläge · Strg+Enter führt aus</span>';
  const runBtn = document.createElement("button");
  runBtn.className = "code-run no-print";
  runBtn.textContent = "▶ Ausführen";
  runBtn.title = "Code ausführen (Strg+Enter)";
  runBtn.addEventListener("mousedown", e => e.preventDefault());
  head.appendChild(runBtn);
  const copy = document.createElement("button");
  copy.textContent = "Kopieren";
  copy.className = "no-print";
  copy.addEventListener("mousedown", e => e.preventDefault());
  copy.onclick = async () => { try { await navigator.clipboard.writeText(ta.value); copy.textContent = "Kopiert ✓"; setTimeout(() => { copy.textContent = "Kopieren"; }, 1200); } catch (e) { ta.select(); } };
  head.appendChild(copy);
  const scroll = document.createElement("div");
  scroll.className = "code-scroll";
  const gutter = document.createElement("div");
  gutter.className = "code-gutter";
  const area = document.createElement("div");
  area.className = "code-area";
  const pre = document.createElement("pre");
  pre.className = "code-hl";
  const ta = document.createElement("textarea");
  ta.className = "code-ta";
  ta.spellcheck = false;
  ta.setAttribute("autocapitalize", "off");
  ta.setAttribute("autocomplete", "off");
  ta.wrap = "off";
  ta.placeholder = "# Python-Code hier eingeben";
  ta.value = (data.src || "").replace(/\t/g, "    ");
  const errMark = document.createElement("div");
  errMark.className = "code-errmark no-print"; errMark.hidden = true;
  area.append(pre, errMark, ta);
  scroll.append(gutter, area);
  el.append(head, scroll);

  function paint() {
    pre.innerHTML = Py.highlight(ta.value) + "\n";
    const n = ta.value.split("\n").length;
    if (gutter.childElementCount !== n) gutter.textContent = Array.from({ length: n }, (_, i) => i + 1).join("\n");
  }
  let chW = 0;
  function caretXY() {
    if (!chW) { const s = document.createElement("span"); s.textContent = "M".repeat(20); s.style.cssText = "position:absolute;visibility:hidden;white-space:pre"; pre.appendChild(s); chW = s.getBoundingClientRect().width / 20; s.remove(); }
    const before = ta.value.slice(0, ta.selectionStart);
    const line = before.split("\n").length - 1, col = before.length - before.lastIndexOf("\n") - 1;
    const r = pre.getBoundingClientRect(), cs = getComputedStyle(pre);
    const lh = parseFloat(cs.lineHeight);
    return { x: r.left + parseFloat(cs.paddingLeft) + col * chW, y: r.top + parseFloat(cs.paddingTop) + (line + 1) * lh + 2 };
  }
  function suggestNow(force) {
    const s = Py.suggest(ta.value, ta.selectionStart);
    if (!s || (!force && !s.prefix && !/\.$/.test(ta.value.slice(0, ta.selectionStart)))) { AcPop.hide(); return; }
    const p = caretXY();
    AcPop.show(ta, s, p.x, p.y);
  }
  const ins = text => document.execCommand("insertText", false, text);
  const lineStart = pos => ta.value.lastIndexOf("\n", pos - 1) + 1;
  const PAIRS = { "(": ")", "[": "]", "{": "}", '"': '"', "'": "'" };

  ta.addEventListener("keydown", e => {
    const v = ta.value, s = ta.selectionStart, en = ta.selectionEnd;
    if (AcPop.open && AcPop.owner() === ta) {
      if (e.key === "ArrowDown") { e.preventDefault(); AcPop.move(1); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); AcPop.move(-1); return; }
      if (e.key === "Tab" && !e.shiftKey && ta._snip) { e.preventDefault(); AcPop.hide(); if (!AcPop.snipNext(ta)) ins("    "); return; }
      if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); AcPop.accept(); return; }
      if (e.key === "Escape") { e.preventDefault(); AcPop.hide(); return; }
    }
    if (e.key === " " && e.ctrlKey) { e.preventDefault(); suggestNow(true); return; }
    if (e.key === "Escape" && ta._snip) { ta._snip = null; return; }
    if (e.key === "Tab" && !e.shiftKey && ta._snip && AcPop.snipNext(ta)) { e.preventDefault(); return; }
    if (e.key === "Tab") {
      e.preventDefault();
      if (s === en && !e.shiftKey) { ins("    ".slice((s - lineStart(s)) % 4)); return; }
      // mehrere Zeilen ein- oder ausrücken
      const a = lineStart(s), b = en > s && v[en - 1] === "\n" ? en - 1 : en;
      const block = v.slice(a, b);
      const changed = block.split("\n").map(l => e.shiftKey ? l.replace(/^ {1,4}/, "") : "    " + l).join("\n");
      ta.setSelectionRange(a, b); ins(changed);
      ta.setSelectionRange(a, a + changed.length);
      return;
    }
    if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey) {
      e.preventDefault();
      const line = v.slice(lineStart(s), s);
      let ind = line.match(/^ */)[0];
      const code = line.replace(/#.*$/, "").trimEnd();
      if (/:$/.test(code)) ind += "    ";
      else if (/^\s*(return|pass|break|continue|raise)\b/.test(line)) ind = ind.slice(4);
      // zwischen Klammern: () → Zeile dazwischen
      if (PAIRS[v[s - 1]] && v[s] === PAIRS[v[s - 1]] && "([{".includes(v[s - 1])) { ins("\n" + ind + "    \n" + ind); ta.setSelectionRange(s + 1 + ind.length + 4, s + 1 + ind.length + 4); return; }
      ins("\n" + ind);
      return;
    }
    if (e.key === "Backspace" && s === en && s > 0) {
      const line = v.slice(lineStart(s), s);
      if (/^ +$/.test(line)) { e.preventDefault(); const k = line.length % 4 || 4; ta.setSelectionRange(s - k, s); ins(""); return; }
      if (PAIRS[v[s - 1]] && v[s] === PAIRS[v[s - 1]]) { e.preventDefault(); ta.setSelectionRange(s - 1, s + 1); ins(""); return; }
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      // schließende Klammer / Anführungszeichen überspringen
      if ((")]}".includes(e.key) || e.key === '"' || e.key === "'") && s === en && v[s] === e.key) { e.preventDefault(); ta.setSelectionRange(s + 1, s + 1); return; }
      if (PAIRS[e.key]) {
        const isQ = e.key === '"' || e.key === "'";
        const next = v[s] || "";
        if (s !== en) { e.preventDefault(); const sel = v.slice(s, en); ins(e.key + sel + PAIRS[e.key]); ta.setSelectionRange(s + 1, s + 1 + sel.length); return; }
        if ((!next || /[\s)\]},:]/.test(next)) && !(isQ && /[\w]/.test(v[s - 1] || ""))) {
          e.preventDefault(); ins(e.key + PAIRS[e.key]); ta.setSelectionRange(s + 1, s + 1); return;
        }
      }
    }
  });
  ta.addEventListener("input", e => {
    paint(); scheduleSave();
    if (ta._skipAc) return;
    if (e.inputType === "insertText" || e.inputType === "deleteContentBackward") {
      const ch = ta.value[ta.selectionStart - 1] || "";
      if (/[\w.]/.test(ch) && e.inputType === "insertText") suggestNow(false);
      else if (e.inputType === "deleteContentBackward" && AcPop.open) suggestNow(false);
      else AcPop.hide();
    } else if (e.isTrusted) AcPop.hide();
  });
  function keepVisible() {
    const c = caretXY(), r = scroll.getBoundingClientRect(), g = gutter.offsetWidth;
    if (c.x > r.right - 24) scroll.scrollLeft += c.x - (r.right - 48);
    else if (c.x < r.left + g + 8) scroll.scrollLeft -= r.left + g + 32 - c.x;
  }
  ta.addEventListener("keyup", e => { if (/^(Arrow|Home|End|Page)/.test(e.key) || e.key.length === 1 || e.key === "Enter" || e.key === "Backspace") keepVisible(); });
  ta.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== ta && AcPop.owner() === ta) AcPop.hide(); }, 0));
  ta.addEventListener("click", () => AcPop.hide());
  scroll.addEventListener("scroll", () => AcPop.hide());
  /* ---------- Ausführen ---------- */
  const inBox = document.createElement("div");
  inBox.className = "code-in no-print";
  inBox.innerHTML = '<label class="small">Eingaben für input() – eine pro Zeile</label>';
  const inTa = document.createElement("textarea");
  inTa.rows = 2; inTa.spellcheck = false;
  inTa.value = data.stdin || "";
  inTa.addEventListener("input", scheduleSave);
  inBox.appendChild(inTa);
  const outBox = document.createElement("div");
  outBox.className = "code-out";
  let out = Array.isArray(data.out) ? data.out.slice() : [], outInfo = data.outInfo || "";
  // genaue Fehlerstelle im Code markieren (Zeile und Zeichen); verschwindet beim Tippen
  function markErr(a) {
    if (!a || !a.line) { errMark.hidden = true; [...gutter.querySelectorAll(".err")].forEach(x => x.classList.remove("err")); gutter.classList.remove("has-err"); return; }
    if (!chW) caretXY();
    const lh = 21, len = (ta.value.split("\n")[a.line - 1] || "").length;
    const c0 = a.col != null ? a.col : len - (ta.value.split("\n")[a.line - 1] || "").trimStart().length, c1 = a.col != null ? Math.max(a.end || 0, c0 + 1) : Math.max(len, c0 + 1);
    errMark.style.top = (10 + (a.line - 1) * lh) + "px";
    errMark.innerHTML = '<span class="em-line"></span><span class="em-range"></span>';
    errMark.lastChild.style.left = (12 + c0 * chW) + "px"; errMark.lastChild.style.width = Math.max(chW, (c1 - c0) * chW) + "px";
    errMark.title = a.hint || "";
    errMark.hidden = false;
    gutter.classList.add("has-err"); gutter.dataset.err = a.line;
  }
  ta.addEventListener("input", () => { if (!errMark.hidden) markErr(null); });
  // Debugger-Eintrag in der Ausgabe: Stelle, Erklärung, Vorschlag mit „Übernehmen“
  function dbgEl(o) {
    const a = o.a || {}, d = document.createElement("div");
    d.className = "o-dbg";
    const t = document.createElement("b");
    t.textContent = "⚑ " + PyErr.de(a.type) + " · Zeile " + a.line + (a.col != null ? ", Zeichen " + (a.col + 1) + (a.end - a.col > 1 ? "–" + a.end : "") : "");
    d.appendChild(t);
    const car = PyErr.caret(ta.value, a);
    if (car) { const p = document.createElement("pre"); p.textContent = car; d.appendChild(p); }
    if (a.hint) d.appendChild(Object.assign(document.createElement("div"), { textContent: a.hint }));
    if (a.fix) {
      const f = document.createElement("div"); f.className = "o-fix";
      f.append("Vorschlag: ", Object.assign(document.createElement("code"), { textContent: a.fix.label }), " ");
      const b = document.createElement("button"); b.className = "no-print"; b.textContent = "Übernehmen";
      const line = ta.value.split("\n")[a.fix.line - 1];
      b.disabled = a.fix.text != null && line !== a.fix.text;
      if (b.disabled) b.title = "Der Code hat sich inzwischen geändert.";
      b.addEventListener("mousedown", e => e.preventDefault());
      b.onclick = () => { el._setSrc(PyErr.apply(ta.value, a.fix)); if (el._codia) el._codia(); markErr(null); b.disabled = true; b.textContent = "Übernommen ✓"; };
      f.appendChild(b); d.appendChild(f);
    }
    return d;
  }
  function showOut(status) {
    outBox.hidden = !out.length && !status;
    outBox.innerHTML = '<div class="code-out-head"><span>Ausgabe</span><span class="small">' + esc(status || outInfo) + '</span><button class="no-print" title="Ausgabe entfernen">✕</button></div>';
    const pre = document.createElement("pre");
    out.forEach(o => { if (o.k === "dbg") { pre.appendChild(dbgEl(o)); return; } const sp = document.createElement("span"); sp.className = "o-" + o.k; sp.textContent = o.t; pre.appendChild(sp); });
    if (!out.length) pre.innerHTML = '<span class="o-info">' + (status ? "" : "(keine Ausgabe)") + "</span>";
    outBox.appendChild(pre);
    outBox.querySelector("button").onclick = () => { if (PyRun.busy) PyRun.stop(); out = []; outInfo = ""; showOut(); scheduleSave(); };
  }
  const syncIn = () => { inBox.hidden = !/\binput\s*\(/.test(ta.value); };
  function finish(m) {
    runBtn.textContent = "▶ Ausführen"; delete runBtn.dataset.running;
    const now = new Date();
    outInfo = (m ? "fertig in " + (m >= 1000 ? (m / 1000).toFixed(1).replace(".", ",") + " s" : m + " ms") + " · " : "") +
      now.toLocaleDateString("de-DE") + " " + now.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
    showOut();
    scheduleSave();
  }
  // Fehler analysieren: Stelle markieren und Erklärung mit Vorschlag in die Ausgabe
  function debug(a) {
    if (!a || !a.line) return;
    const r = PyErr.build(a, ta.value);
    out.push({ k: "dbg", t: "", a: { type: r.type, msg: r.msg, line: r.line, col: r.col, end: r.end, hint: r.hint, fix: r.fix } });
    markErr(r);
  }
  // Code ist in Ordnung, aber Python im Browser kann ihn nicht ausführen: über Codia auf dem PC laufen lassen
  function viaCodia(reason, keep) {
    if (!keep) out = [];
    out.push({ k: "note", t: "▶ Läuft über Codia auf deinem PC, weil " + reason + ".\n" });
    runBtn.textContent = "■ Codia"; runBtn.dataset.running = "codia";
    showOut("läuft in Codia …");
    const t0 = performance.now();
    CodiaLink.run(el, res => {
      if (res.error) { out.push({ k: "err", t: res.error + "\n" }); finish(); return; }
      const tidy = t => t.replace(/File "[^"]*[\\/](mitschrift\.py)"/g, 'File "$1"');   // Pfad des Zwischenordners weglassen
      (res.out || []).forEach(o => { if (o && typeof o.t === "string") out.push({ k: /^(out|err|in|note)$/.test(o.k) ? o.k : "out", t: tidy(o.t.slice(0, 50000)) }); });
      if (res.err) { try { debug(PyErr.fromTraceback(res.err, ta.value, f => /mitschrift\.py$/.test(f))); } catch (e) {} }
      out.push({ k: "note", t: (res.code === 0 ? "✓ In Codia fertig" : res.code == null ? "■ In Codia angehalten" : "✗ In Codia mit Fehler beendet") + ".\n" });
      finish(res.ms != null ? Math.round(res.ms) : Math.round(performance.now() - t0));
    });
  }
  function run() {
    if (runBtn.dataset.running === "codia") { CodiaLink.stopRun(el); delete runBtn.dataset.running; runBtn.textContent = "▶ Ausführen"; return; }
    if (PyRun.busy && runBtn.dataset.running) { PyRun.stop(); return; }
    AcPop.hide();
    markErr(null);
    const early = CodiaLink.needsCodia(ta.value);
    if (early) { viaCodia(early); return; }
    out = []; outInfo = "";
    let errInfo = null;
    runBtn.textContent = "■ Stopp"; runBtn.dataset.running = "1";
    let total = 0;
    showOut("startet …");
    const docFiles = FileBlocks.collect(el);
    let failed = false, venv = null;
    Promise.all([feat("Term") ? Term.pyOptions() : Promise.resolve({ pkgs: [] }), PyLocal.venv()]).then(([opts, v]) => (venv = v, PyRun.run(ta.value, inTa.value, m => {
      if (m.kind === "status") { showOut(m.text); return; }
      if (m.kind === "errinfo") { errInfo = m.info; return; }
      if (m.kind === "files") { const notes = FileBlocks.apply(el, docFiles.sent, m.files); if (notes) out.push({ k: "note", t: notes }); return; }
      if (m.kind === "out" || m.kind === "err" || m.kind === "in") {
        if (total < 50000) { const last = out[out.length - 1]; if (last && last.k === m.kind) last.t += m.text; else out.push({ k: m.kind, t: m.text }); total += m.text.length; }
        if (total >= 50000 && !out.some(o => o.k === "cut")) out.push({ k: "cut", t: "\n… (Ausgabe gekürzt)\n" });
        showOut("läuft …");
        return;
      }
      if (m.kind === "fail") {
        failed = true;
        out.push({ k: "err", t: "Python konnte nicht geladen werden. Zum Ausführen braucht das Programm Internet (Python wird von cdn.jsdelivr.net geladen).\n" + m.text + "\n" });
        return;
      }
      if (m.kind === "done") {
        runBtn.textContent = "▶ Ausführen"; delete runBtn.dataset.running;
        // Umgebung statt Code das Problem? Dann über Codia
        const why = CodiaLink.afterRun(out, errInfo, failed, venv, ta.value);
        if (why) { viaCodia(why); return; }
        debug(errInfo);
        if (out.some(o => o.k === "err" && /FileNotFoundError/.test(o.t))) {
          const have = Object.keys(docFiles.sent);
          out.push({ k: "note", t: "Tipp: Python sieht nur die Datei-Blöcke dieser Mitschrift" + (have.length ? " (" + have.join(", ") + ")" : " (bisher keine)") + ". Neue legst du mit + → „Datei“ an.\n" });
        }
        const miss = out.find(o => o.k === "err" && /ModuleNotFoundError/.test(o.t));
        if (miss && typeof CodiaLink !== "undefined" && CodiaLink.available) out.push({ k: "note", t: "Tipp: Bibliotheken installierst du in Codia unter 📦 Pakete. Reine Python-Pakete nutzt Skriva dann direkt, andere (wie numpy) lädt es selbst. Mit ⌘ Codia läuft der Code auf deinem PC mit allen Bibliotheken.\n" });
        const now = new Date();
        outInfo = (m.text ? "fertig in " + (m.text >= 1000 ? (m.text / 1000).toFixed(1).replace(".", ",") + " s" : m.text + " ms") + " · " : "") +
          now.toLocaleDateString("de-DE") + " " + now.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
        showOut();
        scheduleSave();
      }
    }, Object.assign(opts, { files: docFiles.sent, venv }))));
    if (docFiles.dupes.length) out.push({ k: "note", t: "Hinweis: Mehrere Datei-Blöcke heißen „" + docFiles.dupes.join("“, „") + "“. Benutzt wird jeweils der erste.\n" });
  }
  runBtn.onclick = run;
  ta.addEventListener("keydown", e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopImmediatePropagation(); run(); } }, true);
  ta.addEventListener("input", syncIn);
  /* --- Ablaufdiagramm aus Codia (wird mitgespeichert und im PDF-Export gedruckt) --- */
  let flow = data.flow && Array.isArray(data.flow.charts) && data.flow.charts.length ? data.flow : null;
  const flowBox = document.createElement("div");
  flowBox.className = "code-flow";
  const canFlow = () => typeof CodiaLink !== "undefined" && CodiaLink.canFlow && CodiaLink.canFlow();
  function showFlow() {
    flowBox.hidden = !flow;
    flowBox.innerHTML = "";
    if (!flow) return;
    const head = document.createElement("div");
    head.className = "code-flow-head";
    head.innerHTML = '<b>◇ Ablaufdiagramm</b><span>aus Codia</span><span class="code-flow-old" hidden title="Das Diagramm zeigt noch den alten Code">· Code seitdem geändert</span><span class="spacer"></span>' +
      (canFlow() ? '<button data-a="up" title="Diagramm mit dem aktuellen Code neu von Codia holen">↻ Aktualisieren</button>' : "") + '<button data-a="rm" title="Diagramm entfernen">✕</button>';
    head.addEventListener("mousedown", e => e.preventDefault());
    head.onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.a === "rm") el._setFlow(null); else getFlow(b); };
    const body = document.createElement("div");
    body.className = "code-flow-body";
    flow.charts.forEach(c => {
      if (!c || typeof c.svg !== "string" || !/^\s*<svg[\s>]/.test(c.svg)) return;
      const fig = document.createElement("figure"); fig.className = "code-flow-fig";
      const img = document.createElement("img");
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(c.svg);
      img.alt = "Ablaufdiagramm " + (c.title || "");
      if (c.w) img.width = Math.round(c.w);
      fig.appendChild(img);
      if (flow.charts.length > 1 && c.title) { const cap = document.createElement("figcaption"); cap.textContent = c.title; fig.appendChild(cap); }
      body.appendChild(fig);
    });
    flowBox.append(head, body);
    markOld();
  }
  function markOld() { const o = flowBox.querySelector(".code-flow-old"); if (o && flow) o.hidden = flow.src == null || flow.src === ta.value; }
  async function getFlow(btn) {
    const old = btn && btn.textContent;
    if (btn) { btn.disabled = true; btn.textContent = "Codia zeichnet …"; }
    try { el._setFlow(await CodiaLink.flow(el)); }
    catch (e) { alert("Das Ablaufdiagramm konnte nicht erstellt werden: " + e.message); }
    finally { if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = old; } }
  }
  el._setFlow = f => { flow = f && Array.isArray(f.charts) && f.charts.length ? { charts: f.charts.map(c => ({ title: String(c.title || ""), svg: String(c.svg || ""), w: +c.w || 0 })), src: typeof f.src === "string" ? f.src : ta.value } : null; showFlow(); scheduleSave(); };
  ta.addEventListener("input", markOld);
  if (canFlow()) {
    const fb = document.createElement("button");
    fb.className = "code-flowbtn no-print";
    fb.textContent = "◇ Ablauf";
    fb.title = "Ablaufdiagramm von Codia zeichnen lassen und unter dem Code einfügen (kommt auch in den PDF-Export)";
    fb.addEventListener("mousedown", e => e.preventDefault());
    fb.onclick = () => getFlow(fb);
    head.insertBefore(fb, copy);
  }
  el.querySelector(".block-body") ? el.querySelector(".block-body").append(inBox, outBox, flowBox) : el.append(inBox, outBox, flowBox);
  showFlow();
  syncIn(); showOut();
  paint();
  // Code von außen setzen (Live aus Codia), Cursor möglichst behalten
  el._setSrc = src => {
    if (ta.value === src) return;
    const a = ta.selectionStart, b = ta.selectionEnd, keep = document.activeElement === ta;
    ta.value = src;
    if (keep) ta.setSelectionRange(Math.min(a, src.length), Math.min(b, src.length));
    paint(); syncIn(); scheduleSave();
  };
  ta.addEventListener("input", () => { if (el._codia) el._codia(); });
  if (typeof CodiaLink !== "undefined") CodiaLink.decorate(el, head, copy);
  el._getData = () => Object.assign({ type: "code", lang: "python", src: ta.value },
    inTa.value ? { stdin: inTa.value } : {}, out.length ? { out, outInfo } : {}, flow ? { flow } : {});
  el._focus = () => ta.focus();
  return el;
}
