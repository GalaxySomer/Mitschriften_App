"use strict";

/* ================= Diaplot: Grafiken entstehen und werden bearbeitet in der Grafik-App =================
   Nur über den HUB und nur, wenn Diaplot installiert ist. Diagramme, Koordinatensysteme, Funktionsgrafiken
   und Zeichnungen zeigt Skriva nur an; bearbeitet werden sie in Diaplot (Knopf oder Doppelklick).
   Bilder lassen sich in Diaplot beschriften. Änderungen aus Diaplot kommen in denselben Block zurück.
   Aus Diaplot gezogene Grafiken landen als Block an der Stelle, wo man sie loslässt. */
const Diaplot = (() => {
  const L = window.hubLink && typeof window.hubLink.edit === "function" ? window.hubLink : null;
  const TYPES = new Set(["chart", "plot", "graph", "draw", "image"]);
  const VIEW = new Set(["chart", "plot", "graph", "draw"]);   // nur Anzeige in Skriva
  const installed = () => !!L && (typeof L.installed !== "function" || L.installed("diaplot"));
  const TYPE = "application/x-skriva-block";
  const jobs = new Map();   // Auftrag → { el, path, index }

  // Knopf in der Block-Leiste
  function decorate(el, data) {
    if (!L || !data || !TYPES.has(data.type) || el.classList.contains("missing-block")) return;
    const ctrl = el.querySelector(".block-ctrl");
    if (!ctrl || ctrl.querySelector("[data-a=diaplot]")) return;
    const b = document.createElement("button");
    b.dataset.a = "diaplot"; b.className = "dp-btn";
    b.textContent = data.type === "image" ? "◆ In Diaplot beschriften" : "◆ In Diaplot bearbeiten";
    b.title = "Öffnet den Block in Diaplot. Änderungen erscheinen sofort hier in der Mitschrift.";
    b.onclick = () => edit(el);
    ctrl.insertBefore(b, ctrl.querySelector("button"));
    if (VIEW.has(data.type)) {
      el.classList.add("dp-view");
      el.title = "Doppelklick: in Diaplot bearbeiten";
      el.addEventListener("dblclick", e => { if (!e.target.closest(".block-ctrl, .margin-note")) edit(el); });
    }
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
    if (!r || !r.ok) { if (r && r.error) alert(r.error); return r; }
    jobs.set(r.job, { el, path: current && current.path, index: [...el.parentNode.children].indexOf(el) });
    el.classList.add("dp-linked");
    return r;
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

  /* ---------- „+“-Menü: neue Grafik anlegen und gleich in Diaplot öffnen ---------- */
  async function create(data) {
    const el = addBlock(data);
    if (!el) return;
    const r = await edit(el);
    if (r && r.notInstalled && el.isConnected && !el.classList.contains("dp-linked")) { el.remove(); scheduleSave(); }
  }
  const NEW = {
    dpChart: () => {
      // Gibt es schon eine Tabelle mit Zahlen? Dann diese als Datenquelle nehmen
      const t = [...blocksEl.querySelectorAll(":scope > .table-block")].pop();
      return create(t ? { type: "chart", chart: { src: "table:" + t.dataset.tid } } : { type: "chart" });
    },
    dpPlot: () => create({ type: "plot" }),
    dpGraph: () => create({ type: "graph" }),
    dpDraw: () => create({ type: "draw", shapes: [], h: 400 }),
    dpImage: () => {
      const f = document.createElement("input");
      f.type = "file"; f.accept = "image/*";
      f.onchange = () => { const file = f.files[0]; if (file) readImage(file).then(src => create({ type: "image", src, width: 75, caption: "" })).catch(e => alert(e.message)); };
      f.click();
    }
  };
  for (const [id, fn] of Object.entries(NEW)) {
    const b = document.getElementById(id);
    if (!b) continue;
    if (!L) { b.remove(); continue; }   // nur über den HUB
    b.onclick = () => {
      if (!installed()) { L.edit("diaplot", { block: { type: "chart" } }).then(r => alert((r && r.error) || "Dafür muss Diaplot installiert sein. Du kannst es im HUB installieren.")); return; }
      fn();
    };
  }
  return { available: !!L, installed, decorate, edit };
})();
