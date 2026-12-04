"use strict";

/* ================= Codia: Python-Blöcke in der IDE bearbeiten und lokal ausführen =================
   Nur über den HUB. „⌘ Codia“ öffnet den Block in Codia (der HUB startet es bei Bedarf). Code-Änderungen gehen in
   beide Richtungen sofort hin und her (Live). Codia bekommt die Datei-Blöcke dieser Mitschrift mit; was das
   Programm dort an Dateien ändert oder neu anlegt, kommt als Datei-Block zurück. */
const CodiaLink = (() => {
  const L = window.hubLink && typeof window.hubLink.edit === "function" ? window.hubLink : null;
  const live = !!(L && typeof L.update === "function");   // HUB ab 2.5.0: Änderungen aus Skriva gehen auch zu Codia
  const jobs = new Map();   // Auftrag → { el, path, index, send, sendFiles }
  const wait = (fn, ms) => { let t = 0; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };

  function decorate(el, head, before) {
    if (!L) return;
    const b = document.createElement("button");
    b.className = "code-codia no-print";
    b.textContent = "⌘ Codia";
    b.title = "In Codia öffnen: Code-Editor mit Simulation, läuft auf deinem PC mit allen Bibliotheken. Änderungen erscheinen sofort hier.";
    b.addEventListener("mousedown", e => e.preventDefault());
    b.onclick = () => open(el);
    head.insertBefore(b, before || null);
  }
  const noteTitle = () => current ? (current.titel || (current.path ? baseOf(current.path).replace(/\.[^.]+$/, "") : "") || "Mitschrift") : "";
  function blockName(el) {
    const src = el._getData().src || "";
    const c = /^\s*#\s*(.+)$/m.exec(src.split("\n").find(l => l.trim()) || "");
    if (c) return c[1].trim().slice(0, 40);
    const all = [...(el.parentNode || blocksEl).children].filter(x => x.classList.contains("code-block"));
    return "Python-Block " + (all.indexOf(el) + 1);
  }
  async function open(el, extra) {
    if (!el.isConnected) return;
    const data = el._getData();
    const pdf = await PdfShare.payload(null);   // PDF daneben geht mit nach Codia, an derselben Stelle
    if (!el._codiaKey) el._codiaKey = Math.random().toString(36).slice(2, 10);   // derselbe Block nochmal: Codia springt zum offenen Tab
    const r = await L.edit("codia", { block: { type: "code", lang: "python", src: data.src || "" }, name: blockName(el), note: noteTitle(), data: Object.assign({ files: FileBlocks.collect(el).sent, pdf, key: el._codiaKey }, extra || {}) });
    if (!r || !r.ok) {
      if (r && r.error) alert(r.error === "Unbekannter Auftrag." ? "Codia gibt es ab dem HUB 2.5.0. Bitte den HUB aktualisieren, dann lässt sich Codia dort installieren." : r.error);
      return r;
    }
    for (const [id, j] of jobs) if (j.el === el) jobs.delete(id);   // alte Verbindung dieses Blocks ersetzen
    const j = { el, path: current && current.path, index: [...el.parentNode.children].indexOf(el), job: r.job, pdfPath: pdf && pdf.key };
    j.send = wait(() => { if (j.el.isConnected && !j.applying) L.update(r.job, { block: { src: j.el._getData().src } }); }, 150);
    j.sendFiles = wait(() => { if (j.el.isConnected) L.update(r.job, { files: FileBlocks.collect(j.el).sent }); }, 300);
    jobs.set(r.job, j);
    el.classList.add("codia-linked");
    if (live) el._codia = () => j.send();
    return r;
  }
  // Ergebnis aus Codia: neuer Code und ggf. Dateien aus einem Lauf
  async function result(r) {
    const j = jobs.get(r.job);
    if (!j || !r.block) return;
    let el = j.el;
    if (!el.isConnected) {
      if (!current || current.path !== j.path) return;   // andere Mitschrift geöffnet: nicht hineinschreiben
      const cand = (blocksEl.children || [])[j.index];
      if (!cand || !cand.classList.contains("code-block")) return;
      j.el = el = cand; el.classList.add("codia-linked"); if (live) el._codia = () => j.send();
    }
    if (typeof r.block.src === "string") { j.applying = true; el._setSrc(r.block.src); j.applying = false; }
    if (r.block.flow && typeof r.block.flow === "object" && el._setFlow) { el._setFlow(r.block.flow); el.querySelector(".code-flow").scrollIntoView({ behavior: "smooth", block: "nearest" }); }
    if (r.block.files && typeof r.block.files === "object") FileBlocks.apply(el, r.block.filesBase || {}, r.block.files);
    // Ergebnis eines Laufs, den Skriva angestoßen hat (Code konnte im Browser nicht laufen)
    if (r.block.run && j.onRun) { const f = j.onRun; j.onRun = null; f(r.block.run); }
  }
  if (L) L.onResult(r => { if (jobs.has(r.job)) result(r).catch(e => console.warn("Codia:", e)); });
  // Datei-Block geändert: verbundene Code-Blöcke derselben Mitschrift informieren
  function filesChanged(fileEl) {
    if (!live) return;
    for (const j of jobs.values()) if (j.el.isConnected && j.el.parentNode === fileEl.parentNode) j.sendFiles();
  }
  /* ---------- Über Codia ausführen, wenn Python im Browser es nicht kann ---------- */
  const has = () => !!(L && live && (typeof L.installed !== "function" || L.installed("codia")));
  // Bibliotheken, die im Browser grundsätzlich nicht gehen (Fenster, Hardware, Tastatur, Ton …)
  const DESKTOP = ["tkinter", "turtle", "pygame", "serial", "msvcrt", "winsound", "pyautogui", "pynput", "keyboard", "mouse", "PyQt5", "PyQt6", "PySide6", "PySide2", "wx", "kivy", "playsound", "readchar", "getch", "curses", "multiprocessing", "subprocess", "socket", "pyttsx3", "cv2"];
  // Pakete, die Codia installieren kann, auch wenn Skriva sie nicht laden konnte
  const PIP = ["numpy", "pandas", "matplotlib", "scipy", "sympy", "requests", "bs4", "PIL", "sklearn", "seaborn", "plotly", "openpyxl", "flask", "networkx", "pygame", "serial", "pyttsx3", "cv2"];
  const imports = src => { const out = new Set(); String(src).replace(/#.*$/gm, "").replace(/^\s*(?:import\s+([\w., ]+)|from\s+([\w.]+)\s+import)/gm, (m, a, b) => { (a || b).split(",").forEach(x => { const n = x.trim().split(/\s+/)[0].split(".")[0]; if (n) out.add(n); }); return m; }); return out; };
  // vor dem Lauf: braucht der Code sicher den PC?
  function needsCodia(src) {
    if (!has()) return null;
    const im = imports(src);
    const d = DESKTOP.find(x => im.has(x));
    if (d) return "„" + d + "“ im Browser nicht läuft";
    if (im.has("matplotlib") && /\.show\s*\(/.test(src)) return "das Diagramm ein eigenes Fenster braucht";
    return null;
  }
  // nach dem Lauf: lag es an der Umgebung (nicht am Code)? Dann der Grund, sonst null
  function afterRun(out, info, failed, venv, src) {
    if (!has()) return null;
    const err = out.filter(o => o.k === "err").map(o => o.t).join("");
    if (failed) return "Python im Browser nicht geladen werden konnte (kein Internet?)";
    if (/input\(\): keine Eingabe mehr vorhanden/.test(err) || info && info.type === "OSError" && /Errno 29|I\/O error/.test(info.msg) && /\binput\s*\(/.test(src || "")) return "das Programm nach Eingaben fragt (dort tippst du sie direkt ein)";
    const t = info && info.type;
    if (t === "ModuleNotFoundError" || t === "ImportError") {
      const m = /No module named '([\w]+)/.exec((info && info.msg) || err);
      const name = m && m[1];
      const inVenv = name && venv && (venv.all || []).some(p => String(p.name).toLowerCase().replace(/-/g, "_") === name.toLowerCase());
      if (name && (inVenv || PIP.includes(name) || DESKTOP.includes(name))) return "„" + name + "“ im Browser nicht geladen werden kann";
      return null;   // Tippfehler im Namen o. ä.: normaler Fehler
    }
    if (/can't start new thread|Function not implemented|Operation not supported|\[Errno (52|138)\]|Not supported|ConnectionError|NewConnectionError|URLError|getaddrinfo|Network is unreachable|sockets are not supported/i.test(err) && !/SyntaxError|NameError/.test(t || ""))
      return "das Programm Dinge braucht, die im Browser gesperrt sind (Netzwerk, Prozesse, Threads)";
    return null;
  }
  async function run(el, done) {
    let j = [...jobs.values()].find(x => x.el === el && !x.gone);
    if (j) {
      j.onRun = done;
      const u = await L.update(j.job, { block: { src: el._getData().src }, run: true });
      if (u && u.ok) return;
      jobs.delete(j.job);
    }
    const r = await open(el, { run: true });
    if (!r || !r.ok) { done({ error: "Codia ließ sich nicht starten" + (r && r.error ? ": " + r.error : ".") }); return; }
    j = jobs.get(r.job); if (j) j.onRun = done;
  }
  function stopRun(el) { const j = [...jobs.values()].find(x => x.el === el); if (j) { j.onRun = null; L.update(j.job, { stop: true }); } }
  // Daneben geändert (andere Datei, geblättert, geschlossen): an alle offenen Codia-Blöcke.
  // fresh: Inhalt neu mitschicken (die Mitschrift daneben wurde gespeichert)
  async function pdfChanged(fresh) {
    if (!live || !jobs.size) return;
    for (const [id, j] of jobs) {
      if (!j.el.isConnected) continue;
      const p = await PdfShare.payload(fresh ? null : j.pdfPath);
      j.pdfPath = p && p.key;
      L.update(id, { pdf: p });
    }
  }
  /* ---------- Ablaufdiagramm von Codia (über den allgemeinen Kanal des HUB, ab HUB 2.7.0) ---------- */
  const bus = window.hubBus && typeof window.hubBus.request === "function" ? window.hubBus : null;
  const canFlow = () => !!(bus && has());
  async function flow(el) {
    const r = await bus.request("codia", "codia/flow", { src: el._getData().src || "", name: blockName(el) }, { launch: true, timeout: 120000 });
    if (!r || !r.ok) throw new Error((r && r.error) || "Codia hat nicht geantwortet.");
    return r.data;
  }
  // zurück zu Skriva gewechselt: Codia zeigt daneben wieder die Datei von hier (statt einer, die man dort gewählt hat)
  if (live) addEventListener("focus", () => { if (jobs.size) pdfChanged(); });
  return { available: !!L, decorate, open, filesChanged, run, stopRun, needsCodia, afterRun, pdfChanged, canFlow, flow, jobs };
})();

/* ---------- Daneben für Codia ----------
   payload(sentKey): PDF { key, name, page, frac, bytes? }, Mitschrift { kind: "note", key, name, frac, text? } oder null.
   bytes/text nur, wenn sich die Datei gegenüber sentKey geändert hat. PDF: page/frac ist die Stelle oben im Fenster
   (Seite und Anteil innerhalb der Seite); Mitschrift: frac ist die Scroll-Stelle (0 oben … 1 unten). */
const PdfShare = {
  async payload(sentKey) {
    if (!feat("PdfSplit") || !document.body.classList.contains("split-open")) return null;
    const pos = PdfSplit.position && PdfSplit.position();
    if (!pos || !pos.path) return null;
    const key = JSON.stringify(pos.path);
    if (pos.kind === "note") {
      const n = { kind: "note", key, name: baseOf(pos.path).replace(/\.[^.]+$/, ""), frac: pos.frac };
      if (key !== sentKey) n.text = pos.text;
      return n;
    }
    const p = { key, name: baseOf(pos.path), page: pos.page, frac: pos.frac };
    if (key !== sentKey) { try { p.bytes = new Uint8Array(await (await readBlob(pos.path)).arrayBuffer()); } catch (e) { return null; } }
    return p;
  }
};
