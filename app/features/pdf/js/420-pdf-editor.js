"use strict";

/* ================= PDF ansehen und bearbeiten ================= */
const PdfEdit = (() => {
  const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
  const PDFLIB = "https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js";
  const ORIG = "mitschriften-original.pdf", ANNOT = "mitschriften-anmerkungen.json";
  const TOOLS = [["select", "↖", "Auswählen, verschieben (Entf löscht)"], ["pen", "✎ Stift", "Freihand zeichnen"],
    ["marker", "▬ Markieren", "Bereich farbig markieren"], ["text", "T Text", "Text einfügen"],
    ["edit", "✎T Text ändern", "Vorhandenen Text anklicken, um ihn zu ersetzen"], ["white", "▭ Abdecken", "Bereich weiß abdecken"],
    ["rect", "□ Rahmen", "Rahmen zeichnen"], ["line", "╱ Linie", "Linie / Unterstreichung"], ["erase", "⌫ Radierer", "Angeklickte Anmerkung löschen"]];
  const COLORS = ["#1f2933", "#d6336c", "#1c7ed6", "#2b8a3e", "#f08c00", "#fcc419", "#7048e8", "#8d5524"];
  let S = null;                   // geöffnete PDF
  let tool = "pen", color = "#d6336c", width = 2, fsize = 12, zoom = 1.25;
  let hlColor = "#fcc419", tcolor = "#1f2933";
  // Jedes Werkzeug merkt sich seine eigene Farbe: Text ist standardmäßig schwarz
  const textish = () => tool === "text" || tool === "edit" || !!(S && S.editing) || !!(S && S.sel && S.sel.p.objs[S.sel.i] && S.sel.p.objs[S.sel.i].t === "text");
  const curColor = () => tool === "marker" ? hlColor : textish() ? tcolor : color;
  function pickColor(c) { if (tool === "marker") hlColor = c; else if (textish()) tcolor = c; else color = c; applyToSel({ color: c }); syncBar(); }
  const view = () => document.getElementById("pdfView");

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = src; s.onload = res;
      s.onerror = () => { s.remove(); rej(new Error("Die PDF-Bausteine konnten nicht geladen werden. Zum Bearbeiten von PDFs braucht das Programm Internet.")); };
      document.head.appendChild(s);
    });
  }
  async function libs() {
    if (!window.pdfjsLib) await loadScript(PDFJS + "pdf.min.js");
    pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.js";
    if (!window.PDFLib) await loadScript(PDFLIB);
  }
  const u8 = b => new Uint8Array(b);

  /* ---------- Öffnen ---------- */
  async function open(path) {
    await flushSave();
    if (S && S.dirty && !(await askSave())) return;
    const v = view();
    setMode("pdf");
    current = null; currentApp = null;
    v.innerHTML = '<div class="pdf-loading">PDF wird geöffnet …</div>';
    renderTree();
    try {
      await libs();
      const bytes = u8(await (await readBlob(path)).arrayBuffer());
      let doc = await pdfjsLib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
      let orig = bytes, objs = null;
      // früher hier bearbeitet? Dann Original und Anmerkungen wieder trennen
      try {
        const att = await doc.getAttachments();
        if (att && att[ORIG] && att[ANNOT]) {
          orig = u8(att[ORIG].content);
          objs = JSON.parse(new TextDecoder().decode(att[ANNOT].content)).pages;
          await doc.destroy();
          doc = await pdfjsLib.getDocument({ data: orig.slice(), isEvalSupported: false }).promise;
        }
      } catch (e) { objs = null; }
      const pages = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const pg = await doc.getPage(i);
        const vp = pg.getViewport({ scale: 1 });
        pages.push({ pg, w: vp.width, h: vp.height, view: pg.view, rot: pg.rotate, objs: (objs && objs[i - 1]) || [], text: null });
      }
      if (S && S.doc) S.doc.destroy();
      S = { path, doc, orig, pages, dirty: false, undo: [], redo: [], sel: null };
      viewDir = parentOf(path);
      for (let i = 0; i <= viewDir.length; i++) expanded.add(pkey(viewDir.slice(0, i)));
      build();
      renderTree();
      document.title = noteName(baseOf(path)) + " – Mitschriften";
    } catch (e) {
      S = null;
      v.innerHTML = '<div class="pdf-loading err"></div>';
      v.firstChild.textContent = "Die PDF konnte nicht geöffnet werden: " + e.message;
    }
  }

  /* ---------- Oberfläche ---------- */
  function build() {
    const v = view();
    v.innerHTML = "";
    const bar = document.createElement("div");
    bar.className = "pdf-bar";
    bar.appendChild(crumbs(parentOf(S.path), true));
    const name = document.createElement("b");
    name.className = "pdf-name";
    name.textContent = baseOf(S.path);
    bar.appendChild(name);
    const st = document.createElement("span");
    st.className = "pdf-state small";
    bar.appendChild(st);
    const sp = document.createElement("span"); sp.style.flex = "1"; bar.appendChild(sp);
    const btn = (t, title, fn, cls) => { const b = document.createElement("button"); b.textContent = t; b.title = title || ""; if (cls) b.className = cls; b.onclick = fn; b.addEventListener("mousedown", e => e.preventDefault()); return b; };
    const nav = document.createElement("span");
    nav.className = "pdf-nav";
    const pageIn = document.createElement("input");
    pageIn.type = "number"; pageIn.min = 1; pageIn.max = S.pages.length; pageIn.value = 1; pageIn.className = "pdf-pagein";
    pageIn.title = "Seitenzahl eingeben und Enter drücken";
    const pageOf = document.createElement("span"); pageOf.textContent = "/ " + S.pages.length;
    const go = () => { delete pageIn.dataset.typing; gotoPage(+pageIn.value); };
    pageIn.addEventListener("input", () => { pageIn.dataset.typing = "1"; });
    pageIn.addEventListener("change", go);
    pageIn.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); go(); pageIn.select(); } e.stopPropagation(); });
    nav.append("Seite ", pageIn, pageOf);
    bar.append(btn("‹", "Vorherige Seite", () => gotoPage(curPage() - 1)), nav, btn("›", "Nächste Seite", () => gotoPage(curPage() + 1)),
      btn("◫ Daneben", "PDF neben einer Mitschrift oder Lern-App öffnen (Split-Screen)", toSplit), btn("↶", "Rückgängig (Strg+Z)", undo), btn("↷", "Wiederholen (Strg+Y)", redo),
      btn("−", "Verkleinern", () => setZoom(zoom - .25)), btn("+", "Vergrößern", () => setZoom(zoom + .25)),
      btn("⬇ Herunterladen", "Bearbeitete PDF herunterladen", download), btn("💾 Speichern", "Änderungen in die PDF-Datei speichern (Strg+S)", () => save(), "primary"));
    const headEl = document.createElement("div");
    headEl.className = "pdf-head";
    headEl.appendChild(bar);
    v.appendChild(headEl);

    const tb = document.createElement("div");
    tb.className = "pdf-tools";
    TOOLS.forEach(([k, t, title]) => { const b = btn(t, title, () => setTool(k)); b.dataset.tool = k; tb.appendChild(b); });
    const sep = () => { const s = document.createElement("span"); s.className = "pdf-sep"; tb.appendChild(s); };
    sep();
    COLORS.forEach(c => { const b = btn("", c, () => pickColor(c), "pdf-col"); b.style.background = c; b.dataset.c = c; tb.appendChild(b); });
    const cPick = document.createElement("input");
    cPick.type = "color"; cPick.className = "pdf-cpick"; cPick.title = "Eigene Farbe wählen";
    cPick.addEventListener("input", () => pickColor(cPick.value));
    tb.appendChild(cPick);
    sep();
    const wSel = document.createElement("select");
    wSel.title = "Strichstärke";
    [[1, "dünn"], [2, "mittel"], [4, "dick"]].forEach(([x, l]) => { const o = document.createElement("option"); o.value = x; o.textContent = l; wSel.appendChild(o); });
    wSel.onchange = () => { width = +wSel.value; applyToSel({ w: width }); };
    const fSel = document.createElement("select");
    fSel.title = "Schriftgröße";
    [8, 10, 12, 14, 18, 24, 32].forEach(x => { const o = document.createElement("option"); o.value = x; o.textContent = x + " pt"; fSel.appendChild(o); });
    fSel.onchange = () => { fsize = +fSel.value; applyToSel({ size: fsize }); };
    tb.append(wSel, fSel);
    headEl.appendChild(tb);

    const pagesEl = document.createElement("div");
    pagesEl.className = "pdf-pages";
    S.pages.forEach((p, i) => {
      const d = document.createElement("div");
      d.className = "pdf-page";
      d.dataset.i = i;
      const cv = document.createElement("canvas");
      const ov = document.createElement("div");
      ov.className = "pdf-ov";
      ov.innerHTML = '<svg class="pdf-svg" xmlns="http://www.w3.org/2000/svg"></svg><div class="pdf-txt"></div>';
      d.append(cv, ov);
      pagesEl.appendChild(d);
      p.el = d; p.cv = cv; p.ov = ov; p.svg = ov.firstChild; p.txt = ov.lastChild;
      ov.addEventListener("pointerdown", e => down(e, p));
    });
    v.appendChild(pagesEl);
    S.ui = { st, wSel, fSel, tb, cPick, pageIn, pageOf };
    setZoom(zoom);
    syncBar();
  }
  function syncBar() {
    if (!S || !S.ui) return;
    S.ui.tb.querySelectorAll("[data-tool]").forEach(b => b.classList.toggle("active", b.dataset.tool === tool));
    const c = curColor();
    S.ui.tb.querySelectorAll(".pdf-col").forEach(b => b.classList.toggle("on", b.dataset.c === c));
    S.ui.cPick.value = c; S.ui.cPick.classList.toggle("on", !COLORS.includes(c));
    S.ui.wSel.value = width; S.ui.fSel.value = fsize;
    S.ui.st.textContent = S.dirty ? "● ungespeichert" : "";
    view().dataset.curTool = tool;
  }
  function setTool(k) { finishEdit(); tool = k; select(null); syncBar(); }
  let renderTok = 0;
  function setZoom(z) {
    zoom = Math.max(.5, Math.min(3, z));
    const tok = ++renderTok;
    const dpr = window.devicePixelRatio || 1;
    S.pages.forEach(p => {
      p.el.style.width = p.w * zoom + "px"; p.el.style.height = p.h * zoom + "px";
      p.svg.setAttribute("viewBox", "0 0 " + p.w + " " + p.h);
      drawObjs(p);
    });
    // Seiten nacheinander zeichnen
    (async () => {
      for (const p of S.pages) {
        if (tok !== renderTok) return;
        const vp = p.pg.getViewport({ scale: zoom * dpr });
        const cv = document.createElement("canvas");
        cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
        try { await p.pg.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise; } catch (e) { continue; }
        if (tok !== renderTok) return;
        cv.className = p.cv.className;
        p.cv.replaceWith(cv); p.cv = cv;
      }
    })();
  }

  /* ---------- Seiten springen ---------- */
  const mainEl = () => document.getElementById("main");
  function headBottom() { const h = view().querySelector(".pdf-head"); return h ? h.getBoundingClientRect().bottom : mainEl().getBoundingClientRect().top; }
  function curPage() {
    if (!S) return 1;
    const top = headBottom() + 40;
    let k = 0;
    S.pages.forEach((p, i) => { if (p.el.getBoundingClientRect().top <= top) k = i; });
    return k + 1;
  }
  function gotoPage(n) {
    if (!S) return;
    n = Math.max(1, Math.min(S.pages.length, Math.round(n) || 1));
    const m = mainEl();
    m.scrollTop += S.pages[n - 1].el.getBoundingClientRect().top - headBottom() - 12;
    if (S.ui) S.ui.pageIn.value = n;
  }
  let navRaf = 0;
  document.getElementById("main").addEventListener("scroll", () => {
    if (!S || !S.ui || navRaf || document.body.dataset.mode !== "pdf") return;
    navRaf = requestAnimationFrame(() => { navRaf = 0; if (S && S.ui && !S.ui.pageIn.dataset.typing) S.ui.pageIn.value = curPage(); });
  }, { passive: true });
  async function toSplit() {
    if (!S) return;
    const path = S.path, page = curPage();
    if (S.dirty) await save();
    let last = null;
    try { last = JSON.parse(lsGet(lastKey())); } catch (e) {}
    if (Array.isArray(last) && notes.some(n => pkey(n.path) === pkey(last))) await openPath(last);
    else showFolder(parentOf(path));
    PdfSplit.open(path, page);
  }

  /* ---------- Anmerkungen zeichnen ---------- */
  const SVGNS = "http://www.w3.org/2000/svg";
  const pathD = pts => pts.map((q, k) => (k ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1)).join(" ");
  function bbox(o) {
    if (o.t === "pen") { const xs = o.pts.map(q => q[0]), ys = o.pts.map(q => q[1]); return { x: Math.min(...xs) - o.w, y: Math.min(...ys) - o.w, w: Math.max(...xs) - Math.min(...xs) + 2 * o.w, h: Math.max(...ys) - Math.min(...ys) + 2 * o.w }; }
    if (o.t === "line") return { x: Math.min(o.x1, o.x2) - 3, y: Math.min(o.y1, o.y2) - 3, w: Math.abs(o.x2 - o.x1) + 6, h: Math.abs(o.y2 - o.y1) + 6 };
    if (o.t === "text") { const lines = (o.text || " ").split("\n"); return { x: o.x, y: o.y, w: Math.max(...lines.map(l => textW(l, o.size))) + 2, h: lines.length * o.size * 1.2 }; }
    return { x: o.x, y: o.y, w: o.w2, h: o.h2 };
  }
  let measure = null;
  function textW(s, size) {
    measure = measure || document.createElement("canvas").getContext("2d");
    measure.font = size + "px Helvetica, Arial, sans-serif";
    return measure.measureText(s).width;
  }
  function drawObjs(p) {
    p.svg.innerHTML = "";
    p.txt.innerHTML = "";
    p.objs.forEach((o, i) => {
      let el;
      if (o.t === "pen") { el = document.createElementNS(SVGNS, "path"); el.setAttribute("d", pathD(o.pts)); el.setAttribute("stroke", o.color); el.setAttribute("stroke-width", o.w); el.setAttribute("fill", "none"); el.setAttribute("stroke-linecap", "round"); el.setAttribute("stroke-linejoin", "round"); }
      else if (o.t === "line") { el = document.createElementNS(SVGNS, "line"); ["x1", "y1", "x2", "y2"].forEach(k => el.setAttribute(k, o[k])); el.setAttribute("stroke", o.color); el.setAttribute("stroke-width", o.w); el.setAttribute("stroke-linecap", "round"); }
      else if (o.t === "marker" || o.t === "white" || o.t === "rect") {
        el = document.createElementNS(SVGNS, "rect");
        el.setAttribute("x", o.x); el.setAttribute("y", o.y); el.setAttribute("width", o.w2); el.setAttribute("height", o.h2);
        if (o.t === "marker") { el.setAttribute("fill", o.color); el.setAttribute("fill-opacity", .38); el.style.mixBlendMode = "multiply"; }
        if (o.t === "white") el.setAttribute("fill", "#fff");
        if (o.t === "rect") { el.setAttribute("fill", "none"); el.setAttribute("stroke", o.color); el.setAttribute("stroke-width", o.w); }
      } else if (o.t === "text") {
        const d = document.createElement("div");
        d.className = "pdf-t";
        d.dataset.i = i;
        d.textContent = o.text;
        d.style.left = o.x / p.w * 100 + "%"; d.style.top = o.y / p.h * 100 + "%";
        d.style.fontSize = o.size * zoom + "px"; d.style.color = o.color;
        if (S.sel && S.sel.p === p && S.sel.i === i) d.classList.add("sel");
        if (S.editing && S.editing.o === o) { S.editing.el = d; d.contentEditable = "true"; d.classList.add("editing"); }
        p.txt.appendChild(d);
        return;
      }
      el.dataset.i = i;
      p.svg.appendChild(el);
    });
    if (S.sel && S.sel.p === p && p.objs[S.sel.i] && p.objs[S.sel.i].t !== "text") {
      const b = bbox(p.objs[S.sel.i]);
      const r = document.createElementNS(SVGNS, "rect");
      r.setAttribute("x", b.x - 2); r.setAttribute("y", b.y - 2); r.setAttribute("width", b.w + 4); r.setAttribute("height", b.h + 4);
      r.setAttribute("class", "pdf-selbox");
      p.svg.appendChild(r);
    }
  }

  /* ---------- Bearbeiten ---------- */
  function snapshot() {
    S.undo.push(JSON.stringify(S.pages.map(p => p.objs)));
    if (S.undo.length > 60) S.undo.shift();
    S.redo = [];
  }
  function restore(json) { JSON.parse(json).forEach((o, i) => { S.pages[i].objs = o; }); select(null); S.pages.forEach(drawObjs); changed(); }
  function undo() { if (!S || !S.undo.length) return; finishEdit(); S.redo.push(JSON.stringify(S.pages.map(p => p.objs))); restore(S.undo.pop()); }
  function redo() { if (!S || !S.redo.length) return; S.undo.push(JSON.stringify(S.pages.map(p => p.objs))); restore(S.redo.pop()); }
  function changed() { S.dirty = true; syncBar(); }
  function select(sel) {
    if (!S) return;
    const old = S.sel;
    S.sel = sel;
    if (old) drawObjs(old.p);
    if (sel && (!old || old.p !== sel.p)) drawObjs(sel.p);
    if (sel) {
      const o = sel.p.objs[sel.i];
      if (o.size) fsize = o.size;
      if (o.w && o.t !== "marker" && o.t !== "white" && o.t !== "rect" || o.t === "rect") width = o.w || width;
      syncBar();
    }
  }
  function applyToSel(props) {
    if (S && S.editing) {
      const { o, el } = S.editing;
      if (props.color) { o.color = props.color; if (el) el.style.color = o.color; }
      if (props.size) { o.size = props.size; if (el) el.style.fontSize = o.size * zoom + "px"; }
      changed();
      if (el) el.focus();
      return;
    }
    if (!S || !S.sel) return;
    const o = S.sel.p.objs[S.sel.i];
    if (!o) return;
    snapshot();
    if (props.color && o.t !== "white") o.color = props.color;
    if (props.w && (o.t === "pen" || o.t === "rect" || o.t === "line")) o.w = props.w;
    if (props.size && o.t === "text") o.size = props.size;
    drawObjs(S.sel.p); changed();
  }
  function pt(e, p) {
    const r = p.ov.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * p.w, (e.clientY - r.top) / r.height * p.h];
  }
  function hit(p, x, y) {
    for (let i = p.objs.length - 1; i >= 0; i--) {
      const o = p.objs[i], tol = 5 / zoom + (o.w || 0);
      if (o.t === "pen") { for (let k = 1; k < o.pts.length; k++) if (segDist(x, y, o.pts[k - 1], o.pts[k]) < tol) return i; if (o.pts.length === 1 && Math.hypot(x - o.pts[0][0], y - o.pts[0][1]) < tol) return i; continue; }
      if (o.t === "line") { if (segDist(x, y, [o.x1, o.y1], [o.x2, o.y2]) < tol) return i; continue; }
      const b = bbox(o);
      if (o.t === "rect" && !(x > b.x + tol && x < b.x + b.w - tol && y > b.y + tol && y < b.y + b.h - tol) && x > b.x - tol && x < b.x + b.w + tol && y > b.y - tol && y < b.y + b.h + tol) return i;
      if (o.t !== "rect" && x >= b.x - 2 && x <= b.x + b.w + 2 && y >= b.y - 2 && y <= b.y + b.h + 2) return i;
    }
    return -1;
  }
  function segDist(x, y, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)) : 0;
    return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
  }
  function move(o, dx, dy) {
    if (o.t === "pen") o.pts = o.pts.map(q => [q[0] + dx, q[1] + dy]);
    else if (o.t === "line") { o.x1 += dx; o.x2 += dx; o.y1 += dy; o.y2 += dy; }
    else { o.x += dx; o.y += dy; }
  }

  /* Text-Objekte direkt auf der Seite bearbeiten */
  function startEdit(p, o) {
    finishEdit();
    S.editing = { p, o, before: JSON.stringify(S.pages.map(q => q.objs)) };
    select(null);
    drawObjs(p);
    const el = S.editing.el;
    el.focus();
    const r = document.createRange(); r.selectNodeContents(el); r.collapse(false);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    el.addEventListener("input", () => { o.text = el.innerText.replace(/\n$/, ""); S.dirty = true; syncBar(); });
    el.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); el.blur(); } e.stopPropagation(); });
    el.addEventListener("blur", () => setTimeout(finishEdit, 0));
    el.addEventListener("paste", e => { e.preventDefault(); document.execCommand("insertText", false, (e.clipboardData || window.clipboardData).getData("text/plain")); });
  }
  function finishEdit() {
    if (!S || !S.editing) return;
    const { p, o, before } = S.editing;
    S.editing = null;
    if (!o.text.trim()) p.objs.splice(p.objs.indexOf(o), 1);
    if (JSON.stringify(S.pages.map(q => q.objs)) !== before) { S.undo.push(before); S.redo = []; changed(); }
    const i = p.objs.indexOf(o);
    if (i >= 0) { S.sel = { p, i }; syncBar(); }
    drawObjs(p);
  }

  async function textItems(p) {
    if (p.text) return p.text;
    const tc = await p.pg.getTextContent();
    const [x0, , , y1] = p.view;
    p.text = tc.items.filter(it => it.str && it.str.trim()).map(it => {
      const [a, b, c, d, e, f] = it.transform;
      const size = Math.hypot(c, d) || Math.hypot(a, b) || 10;
      const base = y1 - f;
      return { str: it.str, x: e - x0, y: base - size * .88, w: it.width, h: size * 1.15, size };
    });
    return p.text;
  }

  function down(e, p) {
    if (e.button !== 0) return;
    if (S.editing && e.target.closest(".pdf-t.editing")) return;
    const [x, y] = pt(e, p);
    const tEl = e.target.closest(".pdf-t");
    if (tool === "select" || tool === "erase") {
      const i = tEl ? +tEl.dataset.i : hit(p, x, y);
      if (i < 0) { select(null); finishEdit(); return; }
      e.preventDefault();
      if (tool === "erase") { snapshot(); p.objs.splice(i, 1); select(null); drawObjs(p); changed(); return; }
      const o = p.objs[i];
      if (S.sel && S.sel.p === p && S.sel.i === i && o.t === "text") { startEdit(p, o); return; }
      finishEdit();
      select({ p, i });
      const start = [x, y], before = JSON.stringify(S.pages.map(q => q.objs));
      let moved = false, last = start;
      drag(ev => {
        const q = pt(ev, p);
        move(o, q[0] - last[0], q[1] - last[1]); last = q; moved = true; drawObjs(p);
      }, () => { if (moved) { S.undo.push(before); S.redo = []; changed(); } });
      return;
    }
    if (tEl && tool === "text") { e.preventDefault(); startEdit(p, p.objs[+tEl.dataset.i]); return; }
    e.preventDefault();
    finishEdit();
    select(null);
    if (tool === "text") {
      const before = JSON.stringify(S.pages.map(q => q.objs));
      const o = { t: "text", x, y: y - fsize * .6, size: fsize, color: tcolor, text: "" };
      p.objs.push(o);
      startEdit(p, o);
      S.editing.before = before;
      return;
    }
    if (tool === "edit") {
      textItems(p).then(items => {
        const it = items.slice().reverse().find(t => x >= t.x - 1 && x <= t.x + t.w + 1 && y >= t.y - 1 && y <= t.y + t.h + 1);
        if (!it) { flashMsg("Hier ist kein Text der PDF. Klick direkt auf ein Wort oder nimm das Werkzeug „Text“."); return; }
        const before = JSON.stringify(S.pages.map(q => q.objs));
        p.objs.push({ t: "white", x: it.x - 1, y: it.y - 1, w2: it.w + 2, h2: it.h + 2 });
        const o = { t: "text", x: it.x, y: it.y + it.h * .02, size: Math.round(it.size * 10) / 10, color: tcolor, text: it.str };
        p.objs.push(o);
        startEdit(p, o);
        S.editing.before = before;
      });
      return;
    }
    snapshot();
    let o;
    if (tool === "pen") o = { t: "pen", pts: [[x, y]], color, w: width };
    else if (tool === "line") o = { t: "line", x1: x, y1: y, x2: x, y2: y, color, w: width };
    else o = { t: tool, x, y, w2: 0, h2: 0, color: tool === "marker" ? hlColor : color, w: width };
    p.objs.push(o);
    drag(ev => {
      const [a, b] = pt(ev, p);
      if (o.t === "pen") o.pts.push([a, b]);
      else if (o.t === "line") { o.x2 = a; o.y2 = b; if (ev.shiftKey) { if (Math.abs(a - x) > Math.abs(b - y)) o.y2 = y; else o.x2 = x; } }
      else { o.x = Math.min(x, a); o.y = Math.min(y, b); o.w2 = Math.abs(a - x); o.h2 = Math.abs(b - y); }
      drawObjs(p);
    }, () => {
      const tiny = o.t === "pen" ? false : o.t === "line" ? Math.hypot(o.x2 - o.x1, o.y2 - o.y1) < 2 : o.w2 < 2 || o.h2 < 2;
      if (tiny) { p.objs.pop(); S.undo.pop(); drawObjs(p); return; }
      if (o.t === "pen") o.pts = simplify(o.pts);
      changed();
    });
  }
  function drag(onMove, onUp) {
    const mv = e => { e.preventDefault(); onMove(e); };
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); onUp(); };
    addEventListener("pointermove", mv);
    addEventListener("pointerup", up);
  }
  function simplify(pts) {
    if (pts.length < 3) return pts;
    const out = [pts[0]];
    for (let k = 1; k < pts.length - 1; k++) { const l = out[out.length - 1]; if (Math.hypot(pts[k][0] - l[0], pts[k][1] - l[1]) > .8) out.push(pts[k]); }
    out.push(pts[pts.length - 1]);
    return out;
  }
  let msgTimer;
  function flashMsg(t) {
    if (!S || !S.ui) return;
    S.ui.st.textContent = t;
    clearTimeout(msgTimer);
    msgTimer = setTimeout(syncBar, 3500);
  }

  /* ---------- Speichern ---------- */
  const hex = c => { const n = parseInt(c.slice(1), 16); return PDFLib.rgb((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
  const WIN = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
  const clean = s => [...s].map(ch => ch.charCodeAt(0) < 256 && ch.charCodeAt(0) >= 32 || WIN.includes(ch) ? ch : ch === "\t" ? "    " : "?").join("");
  async function render(st) {
    st = st || S;
    if (st === S) finishEdit();
    const { PDFDocument, StandardFonts, BlendMode, LineCapStyle } = PDFLib;
    const out = await PDFDocument.load(st.orig, { ignoreEncryption: true, updateMetadata: false });
    const font = await out.embedFont(StandardFonts.Helvetica);
    const any = st.pages.some(p => p.objs.length);
    st.pages.forEach((p, i) => {
      if (!p.objs.length) return;
      const page = out.getPage(i);
      const [x0, , , y1] = p.view;
      const X = x => x0 + x, Y = y => y1 - y;
      p.objs.forEach(o => {
        if (o.t === "pen") {
          if (o.pts.length === 1) { page.drawCircle({ x: X(o.pts[0][0]), y: Y(o.pts[0][1]), size: o.w / 2, color: hex(o.color) }); return; }
          for (let k = 1; k < o.pts.length; k++)
            page.drawLine({ start: { x: X(o.pts[k - 1][0]), y: Y(o.pts[k - 1][1]) }, end: { x: X(o.pts[k][0]), y: Y(o.pts[k][1]) }, thickness: o.w, color: hex(o.color), lineCap: LineCapStyle.Round });
        } else if (o.t === "line") {
          page.drawLine({ start: { x: X(o.x1), y: Y(o.y1) }, end: { x: X(o.x2), y: Y(o.y2) }, thickness: o.w, color: hex(o.color), lineCap: LineCapStyle.Round });
        } else if (o.t === "marker") {
          page.drawRectangle({ x: X(o.x), y: Y(o.y + o.h2), width: o.w2, height: o.h2, color: hex(o.color), opacity: .38, blendMode: BlendMode.Multiply });
        } else if (o.t === "white") {
          page.drawRectangle({ x: X(o.x), y: Y(o.y + o.h2), width: o.w2, height: o.h2, color: PDFLib.rgb(1, 1, 1) });
        } else if (o.t === "rect") {
          page.drawRectangle({ x: X(o.x), y: Y(o.y + o.h2), width: o.w2, height: o.h2, borderColor: hex(o.color), borderWidth: o.w });
        } else if (o.t === "text") {
          o.text.split("\n").forEach((line, k) => {
            if (!line) return;
            page.drawText(clean(line), { x: X(o.x + 1), y: Y(o.y + o.size * (k * 1.2 + .95)), size: o.size, font, color: hex(o.color) });
          });
        }
      });
    });
    if (any) {
      // Original und Anmerkungen anhängen, damit man später weiter bearbeiten kann
      await out.attach(st.orig, ORIG, { mimeType: "application/pdf", description: "Original ohne Anmerkungen (Mitschriften)" });
      await out.attach(new TextEncoder().encode(JSON.stringify({ app: "mitschriften-pdf", version: 1, pages: st.pages.map(p => p.objs) })), ANNOT,
        { mimeType: "application/json", description: "Anmerkungen (Mitschriften)" });
    }
    return await out.save();
  }
  let saving = null;
  async function save(state) {
    const st = state || S;
    if (!st) return;
    try {
      const bytes = await render(st);
      await writeFile(st.path, new Blob([bytes], { type: "application/pdf" }));
      st.dirty = false;
      if (S === st && st.ui) { syncBar(); st.ui.st.textContent = "Gespeichert"; setTimeout(() => { if (S === st) syncBar(); }, 2000); }
    } catch (e) {
      alert("Die PDF konnte nicht gespeichert werden: " + e.message);
    }
  }
  async function download() {
    try {
      const bytes = await render(S);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      a.download = baseOf(S.path);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (e) { alert("Fehler: " + e.message); }
  }
  async function askSave() {
    if (!S || !S.dirty) return true;
    if (confirm("Die Änderungen an „" + baseOf(S.path) + "“ speichern?")) await save();
    else S.dirty = false;
    return true;
  }
  // beim Wechsel zu einer Mitschrift, Lern-App oder Ordneransicht
  function leaving() {
    if (!S) return;
    finishEdit();
    const st = S;
    if (st.dirty) { if (confirm("Die Änderungen an „" + baseOf(st.path) + "“ speichern?")) save(st); }
    if (st.doc) setTimeout(() => st.doc.destroy(), 2000);
    S = null;
    view().innerHTML = "";
  }

  document.addEventListener("keydown", e => {
    if (!S || document.body.dataset.mode !== "pdf") return;
    const inField = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); return; }
    if (inField) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); return; }
    if ((e.key === "Delete" || e.key === "Backspace") && S.sel) { e.preventDefault(); snapshot(); S.sel.p.objs.splice(S.sel.i, 1); const p = S.sel.p; S.sel = null; drawObjs(p); changed(); }
    if (e.key === "Escape") select(null);
  });

  return {
    open, save: () => save(), leaving, libs, gotoPage, curPage,
    get path() { return S && S.path; },
    get dirty() { return !!(S && S.dirty); },
    fix(fn) { if (S) { S.path = fn(S.path); const n = view().querySelector(".pdf-name"); if (n) n.textContent = baseOf(S.path); const c = view().querySelector(".pdf-bar .crumbs"); if (c) c.replaceWith(crumbs(parentOf(S.path), true)); } },
    closeIfIn(path) { if (S && startsWith(S.path, path)) { S.dirty = false; leaving(); return true; } return false; },
    _state: () => S
  };
})();
