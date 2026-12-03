"use strict";

/* ================= Diaplot: Grafiken in der Grafik-App bearbeiten und hineinziehen =================
   Nur in der Desktop-Version über den HUB. Diagramme, Koordinatensysteme, Grafiken, Zeichnungen und
   Bilder bekommen den Knopf „◆ Diaplot“; Änderungen aus Diaplot kommen in denselben Block zurück.
   Aus Diaplot gezogene Grafiken landen als bearbeitbarer Block an der Stelle, wo man sie loslässt. */
const Diaplot = (() => {
  const L = window.hubLink && typeof window.hubLink.edit === "function" ? window.hubLink : null;
  const TYPES = new Set(["chart", "plot", "graph", "draw", "image"]);
  const TYPE = "application/x-skriva-block";
  const jobs = new Map();   // Auftrag → { el, path, index }

  // Knopf in der Block-Leiste
  function decorate(el, data) {
    if (!L || !data || !TYPES.has(data.type) || el.classList.contains("missing-block")) return;
    const ctrl = el.querySelector(".block-ctrl");
    if (!ctrl || ctrl.querySelector("[data-a=diaplot]")) return;
    const b = document.createElement("button");
    b.dataset.a = "diaplot"; b.className = "dp-btn";
    b.textContent = "◆ Diaplot";
    b.title = "In Diaplot bearbeiten: Farben, Daten, Beschriftungen und Formen im Detail ändern";
    b.onclick = () => edit(el);
    ctrl.insertBefore(b, ctrl.querySelector("button"));
  }
  const noteName = () => current ? (current.titel || (current.path ? baseOf(current.path).replace(/\.[^.]+$/, "") : "") || "Mitschrift") : "";
  function blockName(d) {
    const t = d.chart && d.chart.title || d.plot && d.plot.title || d.graph && d.graph.title || (d.caption ? String(d.caption).replace(/<[^>]+>/g, "").trim() : "");
    return t || { chart: "Diagramm", plot: "Koordinatensystem", graph: "Funktionsgrafik", draw: "Zeichnung", image: "Bild" }[d.type];
  }
  async function edit(el) {
    if (!L) return;
    if (!el.isConnected) return;
    const data = el._getData();
    delete data.margin;
    if (data.type === "image" && !data.src) { alert("Füge zuerst ein Bild ein, dann kannst du es in Diaplot beschriften."); return; }
    // Diagramm aus einer Tabelle: aktuelle Werte mitschicken
    if (data.type === "chart" && el._rows) { const r = el._rows(); if (r) data.chart.rows = r.map(x => x.map(v => v == null ? "" : String(v))); }
    const r = await L.edit("diaplot", { block: data, name: blockName(data), note: noteName() });
    if (!r || !r.ok) { if (r && r.error) alert(r.error); return; }
    jobs.set(r.job, { el, path: current && current.path, index: [...el.parentNode.children].indexOf(el) });
    el.classList.add("dp-linked");
  }
  // Ergebnis aus Diaplot: Block ersetzen (Randnotiz bleibt)
  function clean(b) { const o = JSON.parse(JSON.stringify(b)); delete o.from; delete o.name; delete o.margin; return o; }
  async function result(r) {
    const j = jobs.get(r.job);
    if (!j || !r.block) return;
    let el = j.el;
    if (!el.isConnected) {
      if (!current || current.path !== j.path) { if (!j.path) return; await openPath(j.path); }
      const cand = blocksEl.children[j.index];
      if (!cand || !cand._getData || cand._getData().type !== r.block.type) return;
      el = cand;
    }
    const old = el._getData();
    const nb = makeBlock(Object.assign(clean(r.block), old.margin ? { margin: old.margin } : {}));
    nb.classList.add("dp-linked");
    el.replaceWith(nb);
    j.el = nb;
    if (lastTextEl && !document.body.contains(lastTextEl)) lastTextEl = null;
    scheduleSave();
    if (typeof refreshTocs === "function") refreshTocs();
  }
  if (L) L.onResult(r => { result(r).catch(e => console.warn("Diaplot:", e)); });

  /* ---------- Hineinziehen ---------- */
  function payload(dt) {
    let raw = "";
    try { raw = dt.getData(TYPE); } catch (e) {}
    if (!raw) {
      const html = dt.getData("text/html") || "";
      const m = html.match(/data-skriva-block="([^"]+)"/);
      if (m) try { raw = decodeURIComponent(escape(atob(m[1]))); } catch (e) {}
    }
    if (!raw && L && [...dt.types].includes("Files")) raw = L.takeDrag() || "";
    if (!raw) return null;
    try { const b = JSON.parse(raw); return b && b.type ? b : null; } catch (e) { return null; }
  }
  let mark = null;
  function dropTarget(y) {
    const list = [...blocksEl.children];
    for (const b of list) { const r = b.getBoundingClientRect(); if (y < r.top + r.height / 2) return b; }
    return null;
  }
  function showMark(y) {
    if (!mark) { mark = document.createElement("div"); mark.className = "dp-drop"; }
    const before = dropTarget(y);
    if (before) blocksEl.insertBefore(mark, before); else blocksEl.appendChild(mark);
  }
  const hideMark = () => { if (mark) mark.remove(); };
  const ours = e => [...e.dataTransfer.types].includes(TYPE);
  document.addEventListener("dragover", e => {
    if (!ours(e) || document.body.dataset.mode !== "doc") return;
    e.preventDefault(); e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
    showMark(e.clientY);
  }, true);
  document.addEventListener("dragleave", e => { if (!e.relatedTarget || !document.documentElement.contains(e.relatedTarget)) hideMark(); }, true);
  document.addEventListener("drop", e => {
    const b = payload(e.dataTransfer);
    if (!b || !TYPES.has(b.type)) { hideMark(); return; }
    e.preventDefault(); e.stopPropagation();
    if (!current || document.body.dataset.mode !== "doc") { hideMark(); alert("Öffne zuerst eine Mitschrift, dann kannst du die Grafik hineinziehen."); return; }
    const at = mark && mark.parentNode === blocksEl ? mark : null;
    const el = makeBlock(clean(b));
    if (at) blocksEl.insertBefore(el, at); else blocksEl.appendChild(el);
    hideMark();
    el.classList.add("dp-new");
    setTimeout(() => el.classList.remove("dp-new"), 1600);
    scheduleSave();
  }, true);
  document.addEventListener("dragend", hideMark, true);

  // „+“-Menü: neues Diagramm direkt in Diaplot gestalten
  const add = document.getElementById("addDiaplot");
  if (add) {
    add.hidden = !L;
    add.onclick = () => { const el = addBlock({ type: "chart" }); if (el) edit(el); };
  }
  return { available: !!L, decorate, edit };
})();
