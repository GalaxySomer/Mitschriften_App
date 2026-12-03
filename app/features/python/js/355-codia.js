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
  async function open(el) {
    if (!el.isConnected) return;
    const data = el._getData();
    const r = await L.edit("codia", { block: { type: "code", lang: "python", src: data.src || "" }, name: blockName(el), note: noteTitle(), data: { files: FileBlocks.collect(el).sent } });
    if (!r || !r.ok) {
      if (r && r.error) alert(r.error === "Unbekannter Auftrag." ? "Codia gibt es ab dem HUB 2.5.0. Bitte den HUB aktualisieren, dann lässt sich Codia dort installieren." : r.error);
      return r;
    }
    for (const [id, j] of jobs) if (j.el === el) jobs.delete(id);   // alte Verbindung dieses Blocks ersetzen
    const j = { el, path: current && current.path, index: [...el.parentNode.children].indexOf(el) };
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
    if (r.block.files && typeof r.block.files === "object") FileBlocks.apply(el, r.block.filesBase || {}, r.block.files);
  }
  if (L) L.onResult(r => { if (jobs.has(r.job)) result(r).catch(e => console.warn("Codia:", e)); });
  // Datei-Block geändert: verbundene Code-Blöcke derselben Mitschrift informieren
  function filesChanged(fileEl) {
    if (!live) return;
    for (const j of jobs.values()) if (j.el.isConnected && j.el.parentNode === fileEl.parentNode) j.sendFiles();
  }
  return { available: !!L, decorate, open, filesChanged };
})();
