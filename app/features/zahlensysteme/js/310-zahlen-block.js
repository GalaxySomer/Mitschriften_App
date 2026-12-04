"use strict";

/* ================= Zahlensystem-Block: eine ganze Zahlensystem-Datei in der Mitschrift =================
   Der Block speichert eine .zahlen-Datei (Umrechnungen mit Rechenweg, Rechnungen, Zahlentabellen, Notizen) und zeigt
   sie hier an (auch im PDF-Export). Bearbeitet wird sie in Assemblix: „◈ In Assemblix bearbeiten“ öffnet sie dort,
   jede Änderung kommt sofort zurück (wie Python-Blöcke mit Codia). */
const ZahlenLink = (() => {
  const L = window.hubLink && typeof window.hubLink.edit === "function" ? window.hubLink : null;
  const jobs = new Map();   // Auftrag → { el, path, index }
  const noteTitle = () => current ? (current.titel || (current.path ? baseOf(current.path).replace(/\.[^.]+$/, "") : "") || "Mitschrift") : "";
  const blocksOf = el => [...(el.parentNode || blocksEl).children].filter(x => x.classList.contains("zahlen-block"));
  const nameOf = el => { const d = el._getData().doc; return (d && d.titel) || "Zahlensysteme " + (blocksOf(el).indexOf(el) + 1); };
  async function open(el) {
    if (!el.isConnected) return;
    if (!L) { alert("Zahlensysteme bearbeitest du in Assemblix. Das läuft im HUB – bitte Skriva über den HUB starten und Assemblix dort installieren."); return; }
    if (!el._zKey) el._zKey = Math.random().toString(36).slice(2, 10);
    const r = await L.edit("assemblix", { block: { type: "zahlen", doc: el._getData().doc }, name: nameOf(el), note: noteTitle(), data: { key: el._zKey } });
    if (!r || !r.ok) { if (r && r.error) alert(r.error === "Unbekannter Auftrag." ? "Assemblix gibt es ab dem HUB 2.6.0. Bitte den HUB aktualisieren." : r.error); return; }
    for (const [id, j] of jobs) if (j.el === el) jobs.delete(id);
    jobs.set(r.job, { el, path: current && current.path, index: blocksOf(el).indexOf(el) });
    el.classList.add("zahlen-linked");
  }
  function result(r) {
    const j = jobs.get(r.job);
    if (!j || !r.block || r.block.type !== "zahlen" || !r.block.doc) return;
    let el = j.el;
    if (!el.isConnected) {
      if (!current || !j.path || pkey(current.path) !== pkey(j.path)) return;   // andere Mitschrift offen: nicht hineinschreiben
      const cand = [...blocksEl.querySelectorAll(".zahlen-block")][j.index];
      if (!cand) return;
      j.el = el = cand; el.classList.add("zahlen-linked");
    }
    el._setDoc(r.block.doc);
  }
  if (L) L.onResult(r => { if (jobs.has(r.job)) { try { result(r); } catch (e) { console.warn("Zahlensysteme:", e); } } });
  return { available: !!L, open };
})();

function makeZahlenBlock(data) {
  const el = blockShell("zahlen-block", "Zahlensysteme");
  let doc = ZahlenDoc.normalize(data.doc || { items: [ZahlenDoc.fresh("work")] });
  const head = document.createElement("div");
  head.className = "zb-head";
  head.innerHTML = '<span class="zb-lang">🔢 Zahlensysteme</span><span class="spacer"></span>';
  const edit = document.createElement("button");
  edit.className = "zb-edit no-print";
  edit.textContent = "◈ In Assemblix bearbeiten";
  edit.title = "Rechenblatt, Umrechnen, Rechnen, Zahlentabellen und Notizen in Assemblix bearbeiten. Änderungen erscheinen sofort hier.";
  edit.addEventListener("mousedown", e => e.preventDefault());
  edit.onclick = () => ZahlenLink.open(el);
  head.appendChild(edit);
  const view = document.createElement("div");
  view.className = "zb-view";
  view.tabIndex = 0;
  view.title = "Doppelklick: in Assemblix bearbeiten";
  view.addEventListener("dblclick", () => ZahlenLink.open(el));
  const paint = () => { view.innerHTML = ZahlenDoc.render(doc); };
  el.append(head, view);
  paint();
  el._setDoc = d => { const n = ZahlenDoc.normalize(d); if (JSON.stringify(n) === JSON.stringify(doc)) return; doc = n; paint(); scheduleSave(); };
  el._getData = () => ({ type: "zahlen", doc });
  el._focus = () => view.focus();
  return el;
}
