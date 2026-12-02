"use strict";

/* ---------- Inhaltsverzeichnis ---------- */
function makeTocBlock(data) {
  const el = blockShell("toc-block", "Inhaltsverzeichnis");
  let showNotes = !!data.notes;
  const bar = document.createElement("div");
  bar.className = "toc-bar";
  const lbl = document.createElement("label");
  const cb = document.createElement("input");
  cb.type = "checkbox"; cb.checked = showNotes;
  cb.onchange = () => { showNotes = cb.checked; render(); scheduleSave(); };
  lbl.append(cb, " andere Mitschriften dieses Fachs auflisten");
  const hint = document.createElement("span");
  hint.className = "small";
  hint.textContent = "Einträge entstehen aus Zwischenüberschriften (Knopf „H“) und Erklärungsboxen.";
  bar.append(lbl, hint);
  const box = document.createElement("nav");
  box.className = "toc";
  box.tabIndex = -1;

  function link(text, href, noteId) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.textContent = text; a.href = href;
    if (noteId) a.dataset.note = noteId;
    li.appendChild(a);
    return li;
  }
  function render() {
    ensureHeadingIds();
    box.innerHTML = '<div class="toc-title">Inhaltsverzeichnis</div>';
    const heads = [...blocksEl.querySelectorAll(".text-content h3")].filter(h => h.textContent.trim());
    if (heads.length) {
      const ol = document.createElement("ol");
      heads.forEach(h => ol.appendChild(link(h.textContent.trim(), "#" + h.id)));
      box.appendChild(ol);
    } else {
      const p = document.createElement("div");
      p.className = "empty";
      p.textContent = "Noch keine Zwischenüberschriften. Im Text mit dem Knopf „H“ anlegen.";
      box.appendChild(p);
    }
    const defs = [...blocksEl.querySelectorAll(".define-block")];
    if (defs.length) {
      const sub = document.createElement("div"); sub.className = "toc-sub"; sub.textContent = "Begriffe";
      const ul = document.createElement("ul");
      defs.forEach(d => ul.appendChild(link(d._term(), "#" + d.id)));
      box.append(sub, ul);
    }
    if (showNotes && current) {
      const others = notes.filter(n => n.id !== current.id && n.fach.trim() === document.getElementById("fach").value.trim())
        .sort((a, b) => (a.datum || "").localeCompare(b.datum || ""));
      const sub = document.createElement("div"); sub.className = "toc-sub";
      sub.textContent = "Weitere Mitschriften" + (current.fach ? " in " + document.getElementById("fach").value : "");
      const ul = document.createElement("ul");
      others.forEach(n => ul.appendChild(link((n.titel || "(ohne Überschrift)") + " – " + deDate(n.datum), "#", n.id)));
      if (!others.length) { const li = document.createElement("li"); li.className = "empty"; li.textContent = "keine"; ul.appendChild(li); }
      box.append(sub, ul);
    }
  }
  el.append(bar, box);
  el._refresh = render;
  el._getData = () => ({ type: "toc", notes: showNotes });
  el._focus = () => box.focus();
  setTimeout(render, 0);
  return el;
}

function refreshTocs() { blocksEl.querySelectorAll(".toc-block").forEach(el => el._refresh()); }

/* Überschriften brauchen eindeutige IDs, damit man zu ihnen springen kann */
function ensureHeadingIds() {
  const seen = new Set();
  blocksEl.querySelectorAll(".text-content h3").forEach(h => {
    if (!h.id || seen.has(h.id)) h.id = "h-" + uid();
    seen.add(h.id);
  });
}

/* ---------- Verlinken ---------- */
function openLinkDialog(content, blockEl) {
  const sel = window.getSelection();
  if (!sel.rangeCount || sel.isCollapsed || !content.contains(sel.anchorNode)) {
    alert("Markiere zuerst im Text das Wort, das verlinkt werden soll.");
    return;
  }
  const range = sel.getRangeAt(0).cloneRange();
  const word = sel.toString().trim();
  ensureHeadingIds();
  const dlg = document.getElementById("linkDlg"), box = dlg.querySelector(".box");
  box.innerHTML = "";
  const h = document.createElement("h3");
  h.textContent = "„" + word + "“ verlinken mit …";
  box.appendChild(h);
  const close = () => dlg.classList.remove("open");
  function apply(attrs) {
    close();
    const a = document.createElement("a");
    Object.entries(attrs).forEach(([k, v]) => a.setAttribute(k, v));
    a.appendChild(range.extractContents());
    range.insertNode(a);
    content.dispatchEvent(new Event("input"));
    scheduleSave();
  }
  function group(title, items, empty) {
    const g = document.createElement("div"); g.className = "grp"; g.textContent = title; box.appendChild(g);
    if (!items.length) { const n = document.createElement("div"); n.className = "none"; n.textContent = empty; box.appendChild(n); }
    items.forEach(([label, fn]) => {
      const b = document.createElement("button"); b.className = "opt"; b.textContent = label; b.onclick = fn; box.appendChild(b);
    });
  }
  const newBtn = document.createElement("button");
  newBtn.className = "opt primary";
  newBtn.textContent = "+ Neue Erklärungsbox für „" + word + "“";
  newBtn.onclick = () => {
    const id = "def-" + uid();
    apply({ href: "#" + id, class: "lnk-term" });
    const nb = insertBlockAfter(blockEl, { type: "define", id, kind: "def", term: word, html: "" });
    nb.scrollIntoView({ behavior: "smooth", block: "center" });
    nb._focus();
  };
  box.appendChild(newBtn);
  group("Erklärungsboxen", [...blocksEl.querySelectorAll(".define-block")].map(d =>
    [d._term(), () => apply({ href: "#" + d.id, class: "lnk-term" })]), "Noch keine Erklärungsbox in dieser Mitschrift.");
  group("Überschriften", [...blocksEl.querySelectorAll(".text-content h3")].filter(x => x.textContent.trim()).map(x =>
    [x.textContent.trim(), () => apply({ href: "#" + x.id, class: "lnk-head" })]), "Keine Zwischenüberschriften.");
  group("Andere Mitschriften", notes.filter(n => n.id !== current.id).map(n =>
    [(n.fach ? n.fach + ": " : "") + (n.titel || "(ohne Überschrift)") + " – " + deDate(n.datum),
     () => apply({ href: "#", class: "lnk-note", "data-note": n.id })]), "Keine anderen Mitschriften.");
  const cancel = document.createElement("button");
  cancel.textContent = "Abbrechen"; cancel.style.marginTop = "14px"; cancel.onclick = close;
  box.appendChild(cancel);
  dlg.classList.add("open");
}
document.getElementById("linkDlg").addEventListener("click", e => { if (e.target.id === "linkDlg") e.target.classList.remove("open"); });
document.addEventListener("keydown", e => { if (e.key === "Escape") document.getElementById("linkDlg").classList.remove("open"); });

function removeLink(content) {
  const sel = window.getSelection();
  if (!sel.rangeCount) return;
  const r = sel.getRangeAt(0);
  const up = n => { while (n && n !== content && n.nodeName !== "A") n = n.parentNode; return n && n !== content ? n : null; };
  const found = new Set([up(r.startContainer), up(r.endContainer)].filter(Boolean));
  content.querySelectorAll("a").forEach(a => { if (r.intersectsNode(a)) found.add(a); });
  if (!found.size) { alert("Markiere den verlinkten Begriff (oder setze die Schreibmarke mit Umschalt+Klick hinein)."); return; }
  found.forEach(a => a.replaceWith(...a.childNodes));
  content.dispatchEvent(new Event("input"));
}

function jumpTo(id) {
  const t = document.getElementById(id);
  if (!t) { alert("Das Ziel gibt es nicht mehr (vielleicht gelöscht)."); return; }
  t.scrollIntoView({ behavior: "smooth", block: "center" });
  t.classList.remove("flash"); void t.offsetWidth; t.classList.add("flash");
}

/* Klick auf Links springt sofort (schon beim Drücken, bevor sich das Layout durch
   den Fokus verschiebt). Mit gedrückter Umschalttaste kann man den Link-Text bearbeiten. */
blocksEl.addEventListener("click", e => { if (e.target.closest("a")) e.preventDefault(); });
blocksEl.addEventListener("mousedown", e => {
  const a = e.target.closest("a");
  if (!a || !blocksEl.contains(a) || e.button !== 0 || e.shiftKey) return;
  e.preventDefault();
  document.getElementById("tip").style.display = "none";
  if (a.dataset.note) {
    openNoteById(a.dataset.note);
    return;
  }
  if (a.dataset.law) { const sp = {}; ["abs", "satz", "nr"].forEach(k => { if (a.dataset[k]) sp[k] = a.dataset[k]; }); if (feat("Gesetze")) Gesetze.show(a.dataset.law, a.dataset.n, Object.keys(sp).length ? sp : ""); else featureMissing("gesetze"); return; }
  const id = decodeURIComponent((a.getAttribute("href") || "").slice(1));
  if (id) jumpTo(id);
});

/* Vorschau eines Gesetzesverweises (im Text und im Gesetze-Fenster) */
// Vorschaufenster für Gesetze und Lexikon: scrollbar, bleibt offen, solange die Maus darin ist; Klick öffnet
let tipT = 0;
function tipHideSoon() { clearTimeout(tipT); tipT = setTimeout(() => { const tip = document.getElementById("tip"); if (tip.matches(":hover")) return; tip.style.display = "none"; }, 280); }
function tipPlace(tip, r) { tip.style.left = Math.max(8, Math.min(r.left, window.innerWidth - tip.offsetWidth - 8)) + "px"; tip.style.top = (r.bottom + 6 + tip.offsetHeight > window.innerHeight ? Math.max(8, r.top - tip.offsetHeight - 6) : r.bottom + 6) + "px"; }
(function () {
  const tip = document.getElementById("tip");
  tip.addEventListener("mouseenter", () => clearTimeout(tipT));
  tip.addEventListener("mouseleave", () => { if (tip.classList.contains("tip-law") || tip.classList.contains("tip-lex")) tipHideSoon(); });
  tip.addEventListener("click", e => { const s = getSelection(); if (s && !s.isCollapsed && tip.contains(s.anchorNode)) return; if (tip._open) { const f = tip._open; lawTipHide(); f(); } });
})();
function lexTip(key, rect) {
  const tip = document.getElementById("tip");
  const a = typeof Lexikon !== "undefined" && Lexikon.getArt(key);
  if (!a) return;
  clearTimeout(tipT);
  tip.innerHTML = ""; tip.classList.remove("tip-law"); tip.classList.add("tip-lex");
  const b = document.createElement("b"), t = document.createElement("div"), f = document.createElement("div");
  b.innerHTML = esc(a.term) + (a.alt.length ? ' <span class="tl-sub">(' + esc(a.alt.join(", ")) + ")</span>" : "");
  t.className = "tl-text";
  t.innerHTML = a.defs.map((d, i) => '<div class="tl-def">' + (a.defs.length > 1 ? "<b style=\"display:inline\">" + (i + 1) + ".</b> " : "") + '<span class="tl-fach">' + esc(d.base ? d.fach : d.own ? "Eigene" : "Mitschrift") + "</span>" + esc(d.def || "").replace(/\n/g, "<br>") + "</div>").join("");
  f.className = "tl-foot"; f.textContent = (a.defs.length > 1 ? a.defs.length + " Definitionen · " : "") + "Klicken öffnet den Lexikonartikel";
  tip.append(b, t, f);
  tip._open = () => Lexikon.openArticle(key);
  tip.style.display = "block"; tipPlace(tip, rect);
}
function lawTip(a) {
  if (!feat("Gesetze")) return;
  const tip = document.getElementById("tip");
  clearTimeout(tipT);
  tip.innerHTML = ""; tip.classList.remove("tip-lex"); tip.classList.add("tip-law");
  const b = document.createElement("b"), t = document.createElement("div");
  b.textContent = a.textContent; t.className = "tl-text"; t.textContent = "Wird geladen …";
  tip.append(b, t);
  const place = () => { const r = a.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(r.left, window.innerWidth - tip.offsetWidth - 8)) + "px"; tip.style.top = (r.bottom + 6 + tip.offsetHeight > window.innerHeight ? Math.max(8, r.top - tip.offsetHeight - 6) : r.bottom + 6) + "px"; };
  tip.style.display = "block"; place();
  const spec = {}; ["abs", "satz", "nr"].forEach(k => { if (a.dataset[k]) spec[k] = a.dataset[k]; });
  tip._open = () => Gesetze.show(a.dataset.law, a.dataset.n, Object.keys(spec).length ? spec : "");
  Gesetze.peek(a.dataset.law, a.dataset.n, spec).then(x => {
    if (tip.style.display === "none" || !tip.contains(b)) return;
    if (!x) { t.textContent = "Dieses Gesetz ist noch nicht eingelesen. Klicken öffnet das Gesetze-Fenster."; place(); return; }
    b.innerHTML = esc(x.title) + (x.sub ? ' <span class="tl-sub">' + esc(x.sub) + "</span>" : "");
    t.innerHTML = x.html;
    const f = document.createElement("div"); f.className = "tl-foot"; f.textContent = (x.part ? "Nur der zitierte Teil: " + x.partTxt : "Ganze Vorschrift") + (t.scrollHeight > t.clientHeight + 4 ? " · zum Weiterlesen scrollen" : "") + " · Klicken springt zur Vorschrift";
    tip.appendChild(f); place();
  }).catch(() => {});
}
function lawTipHide() { clearTimeout(tipT); const tip = document.getElementById("tip"); tip.style.display = "none"; }
/* Tooltip: Erklärung beim Darüberfahren über einen verlinkten Begriff */
(function initTip() {
  const tip = document.getElementById("tip");
  blocksEl.addEventListener("mouseover", e => {
    const a = e.target.closest("a.lnk-term, a.lnk-note, a.lnk-law");
    if (!a) return;
    if (a.dataset.law) { lawTip(a); return; }
    clearTimeout(tipT); tip._open = null;
    tip.innerHTML = "";
    tip.classList.remove("tip-law", "tip-lex");
    const b = document.createElement("b"), t = document.createElement("div");
    if (a.dataset.law) { lawTip(a); return; } else if (a.dataset.note) {
      const n = notes.find(x => x.id === a.dataset.note);
      b.textContent = n ? (n.titel || "(ohne Überschrift)") : "Mitschrift gelöscht";
      t.textContent = n ? (n.fach + " · " + deDate(n.datum) + " · Klicken zum Öffnen") : "";
    } else {
      const d = document.getElementById((a.getAttribute("href") || "").slice(1));
      b.textContent = d && d._term ? d._term() : "Erklärung gelöscht";
      const ex = d && d._explain ? d._explain() : "";
      t.textContent = ex ? (ex.length > 300 ? ex.slice(0, 300) + " …" : ex) : "Klicken, um zur Erklärungsbox zu springen";
    }
    tip.append(b, t);
    const r = a.getBoundingClientRect();
    tip.style.display = "block";
    tip.style.left = Math.max(8, Math.min(r.left, window.innerWidth - tip.offsetWidth - 8)) + "px";
    tip.style.top = (r.bottom + 6 + tip.offsetHeight > window.innerHeight ? r.top - tip.offsetHeight - 6 : r.bottom + 6) + "px";
  });
  blocksEl.addEventListener("mouseout", e => { if (e.target.closest("a")) { if (tip.classList.contains("tip-law")) tipHideSoon(); else tip.style.display = "none"; } });
  document.getElementById("main").addEventListener("scroll", () => { tip.style.display = "none"; });
})();

/* ---------- Seitenumbruch ---------- */
function makePageBreakBlock() {
  const el = blockShell("pb-block", "Seitenumbruch");
  const line = document.createElement("div");
  line.className = "pb-line";
  line.textContent = "Seitenumbruch – hier beginnt eine neue Seite";
  el.appendChild(line);
  el._getData = () => ({ type: "pagebreak" });
  el._focus = () => {};
  return el;
}

/* ---------- A4-Seitengrenzen im Editor ----------
   Schätzt, wo der Browser beim PDF-Export umbricht: Seiteninhalt 178 × 263 mm,
   Zeichnungen, Formeln, Tabellen, Bilder und Boxen werden nicht geteilt. */
const MM = 96 / 25.4;
let PAGE_H = 263 * MM;
// Standard-Seitenformate in mm (Breite × Höhe im Hochformat); Ränder wie beim Export: 16 mm, unten 18 mm
const PAGE_FORMATS = { A4: [210, 297], A5: [148, 210], A3: [297, 420], B5: [176, 250], Letter: [215.9, 279.4], Legal: [215.9, 355.6] };
const PAGE_DEFAULT = { page: "A4", orient: "portrait", pack: "auto" };
let pageName = "A4";
function pageDims(s) {
  s = Object.assign({}, PAGE_DEFAULT, s || {});
  let [w, hh] = PAGE_FORMATS[s.page] || PAGE_FORMATS.A4;
  if (s.orient === "landscape") [w, hh] = [hh, w];
  return { w, h: hh, name: (PAGE_FORMATS[s.page] ? s.page : "A4") + (s.orient === "landscape" ? " quer" : "") };
}
function applyPageFormat(s) {
  const d = pageDims(s);
  document.body.style.setProperty("--pc-w", (d.w - 32) + "mm");
  PAGE_H = (d.h - 34) * MM;
  pageName = d.name;
  let st = document.getElementById("pageStyle");
  if (!st) { st = document.createElement("style"); st.id = "pageStyle"; document.head.appendChild(st); }
  st.textContent = "@page { size: " + d.w + "mm " + d.h + "mm; margin: 16mm 16mm 18mm; }";
  updatePageMarks();
}
const SCREEN_ONLY = ".text-bar, .table-bar, .img-bar, .draw-bar, .toc-bar, .math-edit, .img-empty";
function printHeadHeight() {
  const src = document.querySelector("#head .print-only");
  const probe = src.cloneNode(true);
  probe.style.cssText = "display:block; position:absolute; visibility:hidden; left:0; top:0; width:" + document.getElementById("head").clientWidth + "px";
  probe.querySelector("#pFachText") && (probe.querySelector("#pFachText").textContent = document.getElementById("fach").value || "x");
  probe.querySelector("#pTitel") && (probe.querySelector("#pTitel").textContent = document.getElementById("titel").value);
  probe.querySelectorAll("[id]").forEach(x => x.removeAttribute("id"));
  probe.firstElementChild.style.cssText = "font-size:13px; display:flex";
  probe.lastElementChild.style.cssText = "font-size:24px; font-weight:700; margin-top:4px";
  document.getElementById("page").appendChild(probe);
  const h = probe.offsetHeight;
  probe.remove();
  return h + 12 + 2 + 20;   // Abstand, Linie, Abstand unter dem Kopf
}
function blockPrintHeight(el) {
  if (el.classList.contains("text-block") && !el.querySelector(".text-content").textContent.trim() && !el.querySelector(".text-content img, .text-content table")) return 0;
  let h = el.offsetHeight;
  el.querySelectorAll(SCREEN_ONLY).forEach(x => { if (x.offsetParent) h -= x.offsetHeight + 4; });
  return Math.max(0, h) + 10;
}
/* Ein Absatz mit bis zu 4 Zeilen wird nicht geteilt (Schusterjunge/Hurenkind), sonst zeilengenau */
function snapText(el, y) {
  const pageTop = document.getElementById("page").getBoundingClientRect().top;
  const kids = el.querySelectorAll(".text-content > *, .text-content li");
  for (const k of kids) {
    const r = k.getBoundingClientRect(), t = r.top - pageTop, b = r.bottom - pageTop;
    if (t < y && b > y && !k.querySelector("li")) {
      if (k.matches(".eq-box, .rw-box") && r.height < PAGE_H) return t;
      const lh = parseFloat(getComputedStyle(k).lineHeight) || 22;
      if (r.height <= lh * 4.2) return t;
      return t + Math.max(lh * 2, Math.floor((y - t) / lh) * lh);
    }
  }
  return y;
}
const NO_SPLIT = ["math-block", "draw-block", "table-block", "img-block", "define-block", "toc-block"];
let marksTimer = null;
function updatePageMarks() {
  clearTimeout(marksTimer);
  marksTimer = setTimeout(drawPageMarks, 120);
}
function drawPageMarks() {
  const page = document.getElementById("page");
  page.querySelectorAll(".page-mark").forEach(m => m.remove());
  const marks = [];
  let used = printHeadHeight(), pages = 1;
  [...blocksEl.children].forEach(el => {
    const top = el.offsetTop;
    if (el.classList.contains("pb-block")) { marks.push({ y: top + el.offsetHeight / 2, manual: true }); used = 0; return; }
    let h = blockPrintHeight(el);
    if (used + h <= PAGE_H) { used += h; return; }
    if (NO_SPLIT.some(c => el.classList.contains(c)) && h <= PAGE_H) {
      marks.push({ y: top - 5 }); used = h; return;
    }
    const bottom = top + h;
    let y = snapText(el, top + (PAGE_H - used));
    marks.push({ y });
    while (bottom - y > PAGE_H) { y = snapText(el, y + PAGE_H); marks.push({ y }); }
    used = bottom - y;
  });
  marks.forEach((m, i) => {
    const d = document.createElement("div");
    d.className = "page-mark" + (m.manual ? " manual" : "");
    d.style.top = m.y + "px";
    const lbl = document.createElement("span");
    lbl.textContent = "Seite " + (i + 2);
    d.appendChild(lbl);
    page.appendChild(d);
  });
  pages += marks.length;
  document.getElementById("pageCount").textContent = pages + (pages === 1 ? " Seite" : " Seiten") + " " + pageName;
}
new ResizeObserver(updatePageMarks).observe(blocksEl);
window.addEventListener("resize", updatePageMarks);

function insertBlockAfter(ref, data) {
  const el = makeBlock(data);
  ref.after(el);
  scheduleSave();
  return el;
}

let addTarget = null;   // Ziel für das +-Menü (Mitschrift oder Karteikarten-Seite)
function addBlock(data) {
  const el = makeBlock(data);
  (addTarget || blocksEl).appendChild(el);
  el._focus();
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  scheduleSave();
  return el;
}

/* In die Mitschrift einfügen: an der letzten Schreibstelle oder als neuer Textblock */
function insertIntoNote(html) {
  const inCard = lastTextEl && document.getElementById("appView").contains(lastTextEl);
  if (!current && !inCard) { alert("Öffne zuerst eine Mitschrift oder klicke in eine Karteikarte."); return; }
  if (!lastTextEl || !document.body.contains(lastTextEl)) {
    const texts = blocksEl.querySelectorAll(".text-content");
    if (texts.length) lastTextEl = texts[texts.length - 1];
  }
  if (lastTextEl && document.body.contains(lastTextEl)) {
    lastTextEl.insertAdjacentHTML("beforeend", html);
    lastTextEl.dispatchEvent(new Event("input"));
    lastTextEl.scrollIntoView({ behavior: "smooth", block: "center" });
  } else {
    const el = addBlock({ type: "text", html });
    lastTextEl = el.querySelector(".text-content");
  }
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
