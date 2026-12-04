"use strict";

/* ================= Nur-Lese-Ansicht einer Mitschrift (index.html?viewer) =================
   Läuft in einem iframe: in Skriva für „Mitschrift daneben“, in Codia für Mitschriften daneben. Die Seite hat keinen
   Ordner und speichert nichts. Der Inhalt kommt per postMessage: { type: "skriva-view", text | bytes, name }.
   Zurück gehen { type: "skriva-view-ready" } und beim Scrollen { type: "skriva-view-scroll", frac }.
   { type: "skriva-view-goto", frac } scrollt an eine Stelle (0 = oben, 1 = unten). */
const Viewer = (() => {
  const on = /(^|[?&])viewer(=|&|$)/.test(location.search);
  const main = () => document.getElementById("main");
  let frac = 0, quiet = 0;
  const tell = m => { try { parent.postMessage(m, "*"); } catch (e) {} };
  async function render(msg) {
    let text = msg.text;
    if (text == null && msg.bytes) text = await Pack.text(new Blob([msg.bytes]));
    let data;
    try { data = JSON.parse(text); } catch (e) { blocksEl.innerHTML = '<p class="viewer-err">Diese Datei ist keine lesbare Mitschrift.</p>'; return; }
    if (!Array.isArray(data.blocks) || !data.blocks.length) data.blocks = [{ type: "text", html: "" }];
    current = { id: data.id || uid(), fach: data.fach || "", titel: data.titel || "", datum: data.datum || today(), updated: data.updated || Date.now(),
                blocks: data.blocks.filter(b => b && b.type !== "toc"), path: [msg.name || "Mitschrift" + EXT], settings: Object.assign({}, PAGE_DEFAULT, data.settings || {}) };
    applyPageFormat(current.settings);
    document.getElementById("fach").value = current.fach;
    document.getElementById("titel").value = current.titel;
    document.getElementById("datum").value = current.datum;
    document.getElementById("pFachText").textContent = current.fach;
    document.getElementById("pDatum").textContent = deDate(current.datum);
    document.getElementById("pTitel").textContent = current.titel;
    blocksEl.innerHTML = "";
    current.blocks.forEach(b => { try { blocksEl.appendChild(makeBlock(b)); } catch (e) { console.warn("Ansicht:", e); } });
    document.title = current.titel || "Mitschrift";
    if (msg.frac != null) requestAnimationFrame(() => go(msg.frac));
  }
  function go(f) {
    const m = main();
    frac = Math.max(0, Math.min(1, +f || 0));
    quiet = Date.now();
    m.scrollTop = frac * Math.max(0, m.scrollHeight - m.clientHeight);
  }
  function start() {
    document.body.classList.add("viewer");
    setMode("doc");
    // nichts speichern, nichts bearbeiten
    scheduleSave = () => {};
    saveNow = () => Promise.resolve();
    document.getElementById("page").inert = true;
    addEventListener("message", e => {
      if (e.source !== parent || !e.data || typeof e.data !== "object") return;
      if (e.data.type === "skriva-view") render(e.data).catch(err => console.warn("Ansicht:", err));
      else if (e.data.type === "skriva-view-goto") go(e.data.frac);
    });
    let t = 0;
    main().addEventListener("scroll", () => {
      if (Date.now() - quiet < 300) return;
      clearTimeout(t);
      t = setTimeout(() => { const m = main(); frac = m.scrollTop / Math.max(1, m.scrollHeight - m.clientHeight); tell({ type: "skriva-view-scroll", frac }); }, 120);
    }, { passive: true });
    tell({ type: "skriva-view-ready" });
  }
  return { on, start, get frac() { return frac; } };
})();
