"use strict";

/* ================= Daneben (Split-Screen): eine PDF oder eine Mitschrift (nur lesen) neben der Datei ================= */
const PdfSplit = (() => {
  const $ = id => document.getElementById(id);
  const KEY = () => "mitschriften-split-" + Drive.kind + "-" + Drive.name;
  let D = null;            // { path, doc, pages: [{pg, w, h, el, done}] }
  let N = null;            // Mitschrift daneben: { path, text, frac }
  let zoom = 1, snip = false, io = null, tok = 0;
  const box = $("spPages");

  function allPdfs(node = tree, out = []) {
    if (!node) return out;
    node.files.forEach(f => { if (isPdf(f.name)) out.push(f.path); });
    node.dirs.forEach(d => allPdfs(d, out));
    return out;
  }
  const isNoteP = p => Array.isArray(p) && baseOf(p).toLowerCase().endsWith(EXT);
  function allNotes(node = tree, out = []) {
    if (!node) return out;
    node.files.forEach(f => { if (f.name.toLowerCase().endsWith(EXT)) out.push(f.path); });
    node.dirs.forEach(d => allNotes(d, out));
    return out;
  }
  function fillPicker() {
    const sel = $("spFile");
    sel.innerHTML = "";
    const pdfs = allPdfs(), ns = allNotes();
    const o0 = document.createElement("option");
    o0.value = ""; o0.textContent = pdfs.length || ns.length ? "PDF oder Mitschrift auswählen …" : "Keine PDFs oder Mitschriften im Ordner";
    sel.appendChild(o0);
    const group = (label, list, strip) => {
      if (!list.length) return;
      const g = document.createElement("optgroup"); g.label = label;
      list.forEach(p => { const o = document.createElement("option"); o.value = JSON.stringify(p); o.textContent = (strip ? [...p.slice(0, -1), baseOf(p).slice(0, -EXT.length)] : p).join(" / "); g.appendChild(o); });
      sel.appendChild(g);
    };
    group("📕 PDFs", pdfs); group("📒 Mitschriften", ns, true);
    const cur = D ? D.path : N ? N.path : null;
    sel.value = cur ? JSON.stringify(cur) : "";
  }
  function save() { lsSet(KEY(), JSON.stringify(D ? { path: D.path, page: curPage(), zoom } : N ? { path: N.path, frac: N.frac, zoom } : { path: null, zoom })); }
  let closedTools = !!lsGet("mitschriften-split-tools");
  function setOpen(on) {
    const was = document.body.classList.contains("split-open");
    // Platz schaffen: Werkzeuge rechts einklappen, solange die PDF daneben offen ist
    if (on && !was && innerWidth < 1800 && !document.body.classList.contains("tools-closed")) { setToolsOpen(false); closedTools = true; lsSet("mitschriften-split-tools", "1"); }
    if (!on && was && closedTools) { setToolsOpen(true); closedTools = false; lsSet("mitschriften-split-tools", ""); }
    document.body.classList.toggle("split-open", on);
    $("btnSplit").classList.toggle("on", on);
    if (!on) lsSet(KEY() + "-open", ""); else lsSet(KEY() + "-open", "1");
    dispatchEvent(new Event("resize"));
  }
  function show() { setOpen(true); fillPicker(); if (!D && !N) { setNoteMode(false); box.innerHTML = '<div class="sp-empty">Wähle oben eine PDF oder eine Mitschrift aus. Du kannst sie auch im Explorer mit ◫ oder im PDF-Editor mit „◫ Daneben“ hierher holen.</div>'; syncBar(); } }
  function close() { setOpen(false); }
  function toggle() { document.body.classList.contains("split-open") ? close() : show(); }

  async function open(path, page, frac) {
    if (isNoteP(path)) return openNote(path, frac);
    N = null; setNoteMode(false);
    show();
    const t = ++tok;
    box.innerHTML = '<div class="sp-empty">PDF wird geöffnet …</div>';
    try {
      await PdfEdit.libs();
      const bytes = new Uint8Array(await (await readBlob(path)).arrayBuffer());
      const doc = await pdfjsLib.getDocument({ data: bytes, isEvalSupported: false }).promise;
      if (t !== tok) { doc.destroy(); return; }
      if (D && D.doc) D.doc.destroy();
      const pages = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const pg = await doc.getPage(i);
        const vp = pg.getViewport({ scale: 1 });
        pages.push({ pg, w: vp.width, h: vp.height });
      }
      D = { path, doc, pages };
      if (!zoom || zoom === 1) zoom = fitZoom();
      build();
      fillPicker();
      if (page > 1) requestAnimationFrame(() => gotoPage(page));
      save(); tell();
    } catch (e) {
      D = null;
      box.innerHTML = '<div class="sp-empty err"></div>';
      box.firstChild.textContent = "Die PDF konnte nicht geöffnet werden: " + e.message;
      syncBar();
    }
  }
  /* --- Mitschrift daneben: Skriva selbst in einer Nur-Lese-Ansicht (index.html?viewer) --- */
  const frame = $("spNote");
  let ready = false;
  // HUB bis 2.7.0 hält die App für „nicht bereit“, sobald ein iframe lädt: danach wieder bereit melden (sonst warten Codia-Aufträge)
  frame.addEventListener("load", () => { if (window.hubLink && typeof window.hubLink.ready === "function") window.hubLink.ready(); });
  function setNoteMode(on) {
    $("split").classList.toggle("note-mode", on);
    $("spIc").textContent = on ? "📒" : "📕";
    $("spMain").title = on ? "Als Hauptdatei öffnen (zum Bearbeiten)" : "Im PDF-Editor öffnen (zum Bearbeiten)";
  }
  function viewerUrl() { const u = new URL(location.href); u.search = "?viewer"; u.hash = ""; return u.href; }
  function viewerSend() { if (ready && N && frame.contentWindow) frame.contentWindow.postMessage({ type: "skriva-view", text: N.text, name: baseOf(N.path), frac: N.frac }, "*"); }
  addEventListener("message", e => {
    if (!frame.contentWindow || e.source !== frame.contentWindow || !e.data) return;
    if (e.data.type === "skriva-view-ready") { ready = true; viewerSend(); }
    else if (e.data.type === "skriva-view-scroll" && N) { N.frac = +e.data.frac || 0; save(); tell(); }
  });
  async function openNote(path, frac) {
    const t = ++tok;
    if (D && D.doc) D.doc.destroy();
    D = null; box.innerHTML = "";
    let text;
    try { text = await readText(path); JSON.parse(text); }
    catch (e) { N = null; setNoteMode(false); show(); box.firstChild.textContent = "„" + baseOf(path) + "“ ist keine lesbare Mitschrift."; box.firstChild.classList.add("err"); return; }
    if (t !== tok) return;
    N = { path, text, frac: +frac || 0 };
    setNoteMode(true);
    show();
    if (!frame.getAttribute("src")) { ready = false; frame.src = viewerUrl(); } else viewerSend();
    save(); tell();
  }
  // die Mitschrift daneben wurde gerade auch als Hauptdatei bearbeitet: Ansicht auffrischen
  async function noteSaved(path) {
    if (!N || pkey(N.path) !== pkey(path)) return;
    try { N.text = await readText(path); viewerSend(); tell(true); } catch (e) {}
  }
  function fitZoom() {
    if (!D) return 1;
    const avail = box.clientWidth - 28;
    return Math.max(.4, Math.min(2.5, avail / Math.max(...D.pages.map(p => p.w))));
  }
  function build() {
    box.innerHTML = "";
    if (io) io.disconnect();
    io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) draw(e.target._p); }), { root: box, rootMargin: "800px 0px" });
    D.pages.forEach((p, i) => {
      const d = document.createElement("div");
      d.className = "sp-page"; d._p = p; d.dataset.n = i + 1;
      p.el = d; p.done = 0;
      box.appendChild(d);
      io.observe(d);
    });
    sizePages();
    syncBar();
  }
  function sizePages() {
    D.pages.forEach(p => { p.el.style.width = p.w * zoom + "px"; p.el.style.height = p.h * zoom + "px"; p.el.style.setProperty("--scale-factor", zoom); });
  }
  async function draw(p) {
    if (p.done === zoom || p.busy) return;
    p.busy = true;
    const z = zoom, dpr = window.devicePixelRatio || 1;
    try {
      const cv = document.createElement("canvas");
      const vp = p.pg.getViewport({ scale: z * dpr });
      cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
      await p.pg.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise;
      const tl = document.createElement("div");
      tl.className = "textLayer";
      const tc = await p.pg.getTextContent();
      await pdfjsLib.renderTextLayer({ textContentSource: tc, container: tl, viewport: p.pg.getViewport({ scale: z }), textDivs: [] }).promise;
      if (z !== zoom || !D || !D.pages.includes(p)) return;
      const ov = document.createElement("div"); ov.className = "sp-snip";
      ov.addEventListener("pointerdown", e => snipStart(e, p));
      p.el.replaceChildren(cv, tl, ov);
      p.done = z;
    } catch (e) { /* Seite übersprungen */ }
    finally { p.busy = false; if (p.done !== zoom && D && D.pages.includes(p) && visible(p)) draw(p); }
  }
  function visible(p) { const r = p.el.getBoundingClientRect(), b = box.getBoundingClientRect(); return r.bottom > b.top - 800 && r.top < b.bottom + 800; }
  function setZoom(z) {
    if (!D) return;
    const n = curPage();
    zoom = Math.max(.4, Math.min(3, Math.round(z * 100) / 100));
    sizePages();
    D.pages.forEach(p => { if (visible(p)) draw(p); });
    gotoPage(n);
    save();
  }

  /* --- Seiten --- */
  function curPage() {
    if (!D) return 1;
    const top = box.getBoundingClientRect().top + 40;
    let k = 0;
    D.pages.forEach((p, i) => { if (p.el.getBoundingClientRect().top <= top) k = i; });
    return k + 1;
  }
  function gotoPage(n) {
    if (!D) return;
    n = Math.max(1, Math.min(D.pages.length, Math.round(n) || 1));
    box.scrollTop += D.pages[n - 1].el.getBoundingClientRect().top - box.getBoundingClientRect().top - 10;
    $("spPage").value = n;
  }
  function syncBar() {
    $("spPage").disabled = !D; $("spPage").max = D ? D.pages.length : 1;
    $("spOf").textContent = "/ " + (D ? D.pages.length : 0);
    if (D && !$("spPage").dataset.typing) $("spPage").value = curPage();
    $("spZoom").textContent = Math.round(zoom * 100) + " %";
    $("spSnipBtn").classList.toggle("active", snip);
    $("split").classList.toggle("snipping", snip);
  }
  let raf = 0, saveT = 0;
  box.addEventListener("scroll", () => {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; syncBar(); hideCopy(); });
    clearTimeout(saveT); saveT = setTimeout(save, 600);
  }, { passive: true });

  /* --- Text in die Mitschrift übernehmen --- */
  const copyBtn = $("spCopy");
  function selText() {
    const s = getSelection();
    if (!s.rangeCount || s.isCollapsed || !box.contains(s.anchorNode)) return "";
    return s.toString();
  }
  function hideCopy() { copyBtn.hidden = true; }
  box.addEventListener("mouseup", () => setTimeout(() => {
    const t = selText();
    if (!t.trim()) { hideCopy(); return; }
    const r = getSelection().getRangeAt(0).getBoundingClientRect(), b = $("split").getBoundingClientRect();
    copyBtn.hidden = false;
    copyBtn.style.left = Math.max(6, Math.min(b.width - copyBtn.offsetWidth - 6, r.left - b.left)) + "px";
    copyBtn.style.top = (r.bottom - b.top + 6) + "px";
  }, 0));
  copyBtn.addEventListener("mousedown", e => e.preventDefault());
  copyBtn.onclick = () => {
    const t = selText().replace(/-\n(?=[a-zäöüß])/g, "").replace(/\s*\n\s*/g, " ").replace(/[ \t]+/g, " ").trim();
    if (!t) return;
    insertIntoNote(" " + esc(t));
    hideCopy();
  };

  /* --- Ausschnitt als Bild --- */
  function snipStart(e, p) {
    if (!snip || e.button !== 0) return;
    e.preventDefault();
    const r0 = p.el.getBoundingClientRect();
    const x0 = e.clientX - r0.left, y0 = e.clientY - r0.top;
    const rect = document.createElement("div"); rect.className = "sp-rect";
    p.el.appendChild(rect);
    let x1 = x0, y1 = y0;
    const mv = ev => {
      x1 = Math.max(0, Math.min(r0.width, ev.clientX - r0.left)); y1 = Math.max(0, Math.min(r0.height, ev.clientY - r0.top));
      Object.assign(rect.style, { left: Math.min(x0, x1) + "px", top: Math.min(y0, y1) + "px", width: Math.abs(x1 - x0) + "px", height: Math.abs(y1 - y0) + "px" });
    };
    const up = async () => {
      removeEventListener("pointermove", mv); removeEventListener("pointerup", up);
      rect.remove();
      const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0);
      if (w < 6 || h < 6) return;
      await snipOut(p, Math.min(x0, x1) / zoom, Math.min(y0, y1) / zoom, w / zoom, h / zoom);
    };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  }
  async function snipOut(p, x, y, w, h) {
    const sc = Math.min(3, Math.max(2, 1400 / Math.max(w, 1)));
    const vp = p.pg.getViewport({ scale: sc });
    const full = document.createElement("canvas");
    full.width = Math.ceil(p.w * sc); full.height = Math.ceil(p.h * sc);
    await p.pg.render({ canvasContext: full.getContext("2d"), viewport: vp }).promise;
    const cut = document.createElement("canvas");
    cut.width = Math.round(w * sc); cut.height = Math.round(h * sc);
    cut.getContext("2d").drawImage(full, Math.round(x * sc), Math.round(y * sc), cut.width, cut.height, 0, 0, cut.width, cut.height);
    const src = cut.toDataURL("image/png");
    let copied = false;
    try {
      const blob = await new Promise(r => cut.toBlob(r, "image/png"));
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      copied = true;
    } catch (e) {}
    const placed = placeImage(src, Math.round(Math.min(100, Math.max(25, w / 5.2))));
    flash(placed ? "Ausschnitt eingefügt" + (copied ? " und kopiert" : "") : copied ? "Ausschnitt in die Zwischenablage kopiert (Strg+V zum Einfügen)" : "Öffne eine Mitschrift, um den Ausschnitt einzufügen");
  }
  function placeImage(src, width) {
    const data = { type: "image", src, width, caption: "" };
    const ref = lastTextEl && document.body.contains(lastTextEl) && lastTextEl.closest(".block");
    const mode = document.body.dataset.mode;
    if (ref && (mode === "doc" || mode === "app")) { const el = insertBlockAfter(ref, data); el.scrollIntoView({ behavior: "smooth", block: "center" }); return true; }
    if (mode === "doc" && current) { const el = makeBlock(data); blocksEl.appendChild(el); el.scrollIntoView({ behavior: "smooth", block: "center" }); scheduleSave(); return true; }
    return false;
  }
  let flashT;
  function flash(t) { const m = $("spMsg"); m.textContent = t; m.hidden = false; clearTimeout(flashT); flashT = setTimeout(() => { m.hidden = true; }, 3500); }

  /* --- Breite ziehen --- */
  $("spResize").addEventListener("pointerdown", e => {
    e.preventDefault();
    const sx = e.clientX, sw = $("split").offsetWidth;
    document.body.classList.add("sp-dragging");
    const mv = ev => { const w = Math.max(280, Math.min(innerWidth * .7, sw - (ev.clientX - sx))); document.body.style.setProperty("--split-w", w + "px"); };
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); document.body.classList.remove("sp-dragging"); lsSet("mitschriften-split-w", $("split").offsetWidth); dispatchEvent(new Event("resize")); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  });
  { const w = +lsGet("mitschriften-split-w"); if (w > 200) document.body.style.setProperty("--split-w", w + "px"); }

  /* --- Knöpfe --- */
  $("btnSplit").onclick = toggle;
  $("spClose").onclick = close;
  $("spFile").onchange = () => { const v = $("spFile").value; if (v) open(JSON.parse(v), 1, 0); };
  const spGo = () => { delete $("spPage").dataset.typing; gotoPage(+$("spPage").value); };
  $("spPage").addEventListener("input", () => { $("spPage").dataset.typing = "1"; });
  $("spPage").addEventListener("change", spGo);
  $("spPage").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); spGo(); $("spPage").select(); } });
  $("spPrev").onclick = () => gotoPage(curPage() - 1);
  $("spNext").onclick = () => gotoPage(curPage() + 1);
  $("spOut").onclick = () => setZoom(zoom - .15);
  $("spIn").onclick = () => setZoom(zoom + .15);
  $("spFit").onclick = () => setZoom(fitZoom());
  $("spSnipBtn").onclick = () => { snip = !snip; syncBar(); if (snip) flash("Ziehe einen Rahmen um den Bereich, der als Bild in die Mitschrift soll."); };
  $("spMain").onclick = () => { if (N) { const p = N.path; close(); openPath(p); return; } if (D) PdfEdit.open(D.path).then(() => { const n = curPage(); setTimeout(() => PdfEdit.gotoPage(n), 300); close(); }); };
  addEventListener("keydown", e => { if (e.key === "Escape" && snip) { snip = false; syncBar(); } });

  function afterOpen() {
    D = null; N = null; box.innerHTML = ""; setNoteMode(false);
    let st = null;
    try { st = JSON.parse(lsGet(KEY())); } catch (e) {}
    if (st && st.zoom) zoom = st.zoom;
    if (lsGet(KEY() + "-open")) {
      if (st && Array.isArray(st.path) && [...allPdfs(), ...allNotes()].some(p => pkey(p) === pkey(st.path))) open(st.path, st.page || 1, st.frac);
      else show();
    } else setOpen(false);
  }
  function closeIfIn(path) {
    if (D && startsWith(D.path, path)) { D.doc.destroy(); D = null; show(); }
    if (N && startsWith(N.path, path)) { N = null; show(); }
  }
  function fix(fn) { if (D) { D.path = fn(D.path); fillPicker(); save(); } if (N) { N.path = fn(N.path); fillPicker(); save(); } }
  // Stelle oben im Fenster: Seite und Anteil innerhalb der Seite (für Codia, damit die PDF dort an derselben Stelle steht)
  function position() {
    if (N) return { path: N.path, kind: "note", frac: N.frac, text: N.text };
    if (!D) return null;
    const top = box.getBoundingClientRect().top;
    // erste Seite, die oben noch zu sehen ist (Lücke zwischen Seiten zählt zur nächsten)
    let k = D.pages.findIndex(p => p.el.getBoundingClientRect().bottom > top + 1);
    if (k < 0) k = D.pages.length - 1;
    const r = D.pages[k].el.getBoundingClientRect();
    return { path: D.path, page: k + 1, frac: Math.max(0, Math.min(1, (top - r.top) / Math.max(1, r.height))) };
  }
  // Codia Bescheid geben (gedrosselt), wenn sich PDF oder Stelle ändern
  let tellT = 0;
  const tell = fresh => { clearTimeout(tellT); tellT = setTimeout(() => { if (typeof CodiaLink !== "undefined" && CodiaLink.pdfChanged) CodiaLink.pdfChanged(fresh === true); }, 250); };
  box.addEventListener("scroll", tell);
  let wasOpen = false;
  new MutationObserver(() => { const o = document.body.classList.contains("split-open"); if (o !== wasOpen) { wasOpen = o; tell(); } }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  return { open, close, toggle, afterOpen, closeIfIn, fix, gotoPage, position, noteSaved, isNote: isNoteP, get path() { return D ? D.path : N ? N.path : null; }, _state: () => D, _note: () => N };
})();
