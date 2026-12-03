"use strict";

/* ---------- Bild ---------- */
const IMG_MAX = 1600;
function readImage(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = reject;
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => reject(new Error("Bild konnte nicht gelesen werden"));
      im.onload = () => {
        // große Bilder verkleinern, damit der Browserspeicher reicht
        const scale = Math.min(1, IMG_MAX / Math.max(im.width, im.height));
        if (scale === 1 && file.size < 400000) return resolve(fr.result);
        const c = document.createElement("canvas");
        c.width = Math.round(im.width * scale); c.height = Math.round(im.height * scale);
        const g = c.getContext("2d");
        g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(im, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.85));
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

function makeImageBlock(data) {
  const el = blockShell("img-block", "Bild");
  let src = data.src || "", width = data.width || 75;
  let edit = data.edit || null;   // Ebenen aus Diaplot (Grundbild + Beschriftungen), damit man dort weiterbearbeiten kann
  const bar = document.createElement("div");
  bar.className = "img-bar";
  const wSel = document.createElement("select");
  wSel.title = "Bildgröße";
  [[25, "klein"], [50, "halb"], [75, "groß"], [100, "volle Breite"]].forEach(([w, l]) => {
    const o = document.createElement("option"); o.value = w; o.textContent = "Größe: " + l; if (w === width) o.selected = true; wSel.appendChild(o);
  });
  wSel.onchange = () => { width = +wSel.value; wrap.style.width = width + "%"; scheduleSave(); };
  const swap = document.createElement("button");
  swap.textContent = "Bild ersetzen";
  const file = document.createElement("input");
  file.type = "file"; file.accept = "image/*"; file.hidden = true;
  bar.append(wSel, swap, file);

  const wrap = document.createElement("figure");
  wrap.className = "img-wrap";
  wrap.tabIndex = 0;
  wrap.style.width = width + "%";
  const img = document.createElement("img");
  img.alt = "Bild";
  const cap = document.createElement("figcaption");
  cap.className = "img-caption";
  cap.contentEditable = "true";
  cap.innerHTML = data.caption || "";
  cap.addEventListener("input", scheduleSave);
  wrap.append(img, cap);

  const empty = document.createElement("div");
  empty.className = "img-empty";
  empty.textContent = "Bild auswählen, hierher ziehen oder mit Strg+V einfügen";
  empty.tabIndex = 0;

  function show() {
    const has = !!src;
    wrap.style.display = has ? "" : "none";
    bar.style.visibility = has ? "" : "hidden";
    empty.style.display = has ? "none" : "";
    if (has) img.src = src;
  }
  function take(f) {
    if (!f || !f.type.startsWith("image/")) return;
    readImage(f).then(d => { src = d; edit = null; show(); scheduleSave(); }).catch(e => alert(e.message));
  }
  swap.onclick = () => file.click();
  empty.onclick = () => file.click();
  file.onchange = () => { take(file.files[0]); file.value = ""; };
  empty.addEventListener("paste", e => { e.preventDefault(); take([...(e.clipboardData?.files || [])][0]); });
  [empty, wrap].forEach(t => {
    t.addEventListener("dragover", e => { e.preventDefault(); empty.classList.add("over"); });
    t.addEventListener("dragleave", () => empty.classList.remove("over"));
    t.addEventListener("drop", e => { e.preventDefault(); e.stopPropagation(); empty.classList.remove("over"); take(e.dataTransfer.files[0]); });
  });

  el.append(bar, empty, wrap, file);
  show();
  el._getData = () => Object.assign({ type: "image", src, width, caption: cap.innerHTML }, edit ? { edit: JSON.parse(JSON.stringify(edit)) } : {});
  el._focus = () => { if (!src) { empty.focus(); file.click(); } };
  return el;
}

/* ---------- Erklärungsbox ---------- */
const DEF_KINDS = [["def", "Definition"], ["merke", "Merke"], ["bsp", "Beispiel"], ["wichtig", "Wichtig"], ["gesetz", "Gesetz"]];
function makeDefineBlock(data) {
  const el = blockShell("define-block", "Erklärungsbox");
  const id = data.id || "def-" + uid();
  el.id = id;
  let kind = data.kind || "def";
  const box = document.createElement("div");
  box.className = "def-box k-" + kind;
  const head = document.createElement("div");
  head.className = "def-head";
  const kSel = document.createElement("select");
  kSel.className = "def-kind";
  kSel.title = "Art der Box";
  DEF_KINDS.forEach(([k, l]) => { const o = document.createElement("option"); o.value = k; o.textContent = l; if (k === kind) o.selected = true; kSel.appendChild(o); });
  kSel.onchange = () => { kind = kSel.value; box.className = "def-box k-" + kind; scheduleSave(); };
  const term = document.createElement("input");
  term.className = "def-term";
  term.placeholder = "Begriff";
  term.value = data.term || "";
  term.addEventListener("input", scheduleSave);
  const text = document.createElement("div");
  text.className = "def-text";
  text.contentEditable = "true";
  text.innerHTML = data.html || "";
  fxRenderAll(text);
  text.addEventListener("input", scheduleSave);
  text.addEventListener("focus", () => { lastTextEl = text; });
  head.append(kSel, term, ...richTools(text, scheduleSave));
  box.append(head, text);
  el.appendChild(box);
  el._rerender = () => fxRenderAll(text);
  el._getData = () => ({ type: "define", id, kind, term: term.value, html: richSerialize(text) });
  el._focus = () => (term.value ? text : term).focus();
  el._term = () => term.value.trim() || "(ohne Begriff)";
  el._explain = () => text.innerText.trim();
  return el;
}

/* ---------- Formeln und Bilder in Erklärungsboxen und im Lexikon ---------- */
// lesbare Ersatzdarstellung, solange KaTeX (Internet) fehlt
function texPlain(t) {
  let s = String(t), g = 0;
  while (/\\[dt]?frac\s*\{/.test(s) && g++ < 50) s = s.replace(/\\[dt]?frac\s*\{((?:[^{}]|\{[^{}]*\})*)\}\s*\{((?:[^{}]|\{[^{}]*\})*)\}/, "($1) / ($2)");
  return s.replace(/\\sqrt\s*\{([^{}]*)\}/g, "√($1)").replace(/\\(cdot|times)/g, "·").replace(/\\pi/g, "π").replace(/\\pm/g, "±").replace(/\\(mu|sigma|varnothing)/g, m => ({ "\\mu": "μ", "\\sigma": "σ", "\\varnothing": "Ø" })[m])
    .replace(/\\(left|right)/g, "").replace(/\\text\{([^{}]*)\}/g, "$1").replace(/_\{([^{}]*)\}/g, "_$1").replace(/\^\{([^{}]*)\}/g, "^($1)").replace(/\^2\b/g, "²").replace(/\^3\b/g, "³").replace(/[{}]/g, "").replace(/\\/g, "");
}
function fxPaint(s) {
  const tex = s.dataset.tex || "";
  s.title = "Formel: " + tex + (s.closest("[contenteditable=true]") ? " (klicken zum Bearbeiten)" : "");
  if (window.katex) { try { katex.render(tex, s, { throwOnError: true, displayMode: false }); return; } catch (e) {} }
  s.textContent = texPlain(tex);
}
function fxRenderAll(root) { root.querySelectorAll(".fx").forEach(s => { if (root.isContentEditable) s.contentEditable = "false"; fxPaint(s); }); }
function fxNode(tex) { const s = document.createElement("span"); s.className = "fx"; s.contentEditable = "false"; s.dataset.tex = tex; fxPaint(s); return s; }
// HTML zum Speichern: Formeln nur als TeX, keine gezeichnete KaTeX-Ausgabe
function richSerialize(root) {
  const c = root.cloneNode(true);
  c.querySelectorAll(".fx").forEach(s => { s.innerHTML = ""; s.removeAttribute("contenteditable"); s.removeAttribute("title"); });
  return c.innerHTML;
}
// erlaubte Inhalte für Definitionen (auch für Daten aus Dateien)
function richClean(html) {
  const doc = new DOMParser().parseFromString("<div>" + String(html || "") + "</div>", "text/html");
  const OK = new Set(["B", "I", "U", "S", "STRONG", "EM", "BR", "DIV", "P", "SPAN", "IMG", "SUB", "SUP", "UL", "OL", "LI", "MARK", "FONT", "SMALL", "BIG"]);
  const BAD = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "LINK", "META", "SVG", "MATH", "TEMPLATE", "FORM", "INPUT", "BUTTON", "TEXTAREA", "SELECT"]);
  const PROPS = ["color", "background-color", "font-size", "font-family", "font-weight", "font-style", "text-decoration"];
  (function walk(n) {
    [...n.children].forEach(el => {
      if (BAD.has(el.tagName)) { el.remove(); return; }
      if (el.classList.contains("katex")) { el.remove(); return; }
      walk(el);
      if (!OK.has(el.tagName)) { el.replaceWith(...el.childNodes); return; }
      [...el.attributes].forEach(a => {
        const k = a.name.toLowerCase();
        if (k === "data-tex" || k === "data-size") return;
        if (k === "class") { const c = a.value.split(/\s+/).filter(x => x === "fx" || x === "fx-img"); c.length ? el.setAttribute("class", c.join(" ")) : el.removeAttribute("class"); return; }
        if (k === "src" && el.tagName === "IMG" && /^(data:image\/(png|jpe?g|gif|webp);|https:\/\/)/i.test(a.value)) return;
        if (k === "style") { const st = a.value.split(";").map(x => x.trim()).filter(x => PROPS.includes(x.split(":")[0].trim().toLowerCase()) && !/url\(|expression/i.test(x)).join("; "); st ? el.setAttribute("style", st) : el.removeAttribute("style"); return; }
        if (k === "color" && el.tagName === "FONT") return;
        el.removeAttribute(a.name);
      });
      if (el.tagName === "IMG" && !el.getAttribute("src")) el.remove();
      if (el.classList.contains("fx")) el.innerHTML = "";
    });
  })(doc.body.firstChild);
  return doc.body.firstChild.innerHTML;
}
// Formel-Eingabe mit Vorschau
const FxPop = (() => {
  let pop = null, done = null;
  function build() {
    pop = document.createElement("div");
    pop.id = "fxPop";
    pop.innerHTML = '<div class="small">Formel (LaTeX), z. B. <code>a^2+b^2=c^2</code>, <code>\\frac{1}{2}</code>, <code>\\sqrt{x}</code></div>' +
      '<input class="fx-in" spellcheck="false" autocomplete="off"><div class="fx-prev"></div>' +
      '<div class="fx-btns"><button class="primary fx-ok">Einfügen</button><button class="fx-del danger">Entfernen</button><button class="fx-no">Abbrechen</button></div>';
    document.body.appendChild(pop);
    const inp = pop.querySelector(".fx-in"), prev = pop.querySelector(".fx-prev");
    inp.addEventListener("input", () => paint());
    inp.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); finish(true); } if (e.key === "Escape") { e.preventDefault(); finish(false); } });
    pop.querySelector(".fx-ok").onclick = () => finish(true);
    pop.querySelector(".fx-no").onclick = () => finish(false);
    pop.querySelector(".fx-del").onclick = () => finish("del");
    document.addEventListener("mousedown", e => { if (pop.style.display === "block" && !pop.contains(e.target)) finish(false); }, true);
    function paint() {
      const t = inp.value.trim();
      prev.classList.remove("err");
      if (!t) { prev.textContent = ""; return; }
      if (window.katex) { try { katex.render(t, prev, { throwOnError: true, displayMode: true }); return; } catch (e) { prev.textContent = "⚠ " + e.message.replace("KaTeX parse error: ", ""); prev.classList.add("err"); return; } }
      prev.textContent = t;
    }
    pop._paint = paint;
  }
  function open(x, y, tex, isEdit, cb) {
    if (!pop) build();
    done = cb;
    const inp = pop.querySelector(".fx-in");
    inp.value = tex || "";
    pop.querySelector(".fx-ok").textContent = isEdit ? "Übernehmen" : "Einfügen";
    pop.querySelector(".fx-del").hidden = !isEdit;
    pop._paint();
    pop.style.display = "block";
    const r = pop.getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + "px";
    pop.style.top = Math.max(8, y + r.height > innerHeight - 8 ? y - r.height - 28 : y) + "px";
    setTimeout(() => { inp.focus(); inp.select(); }, 0);
  }
  function finish(ok) {
    if (!pop || pop.style.display !== "block") return;
    pop.style.display = "none";
    const cb = done; done = null;
    if (cb) cb(ok === "del" ? "del" : ok ? pop.querySelector(".fx-in").value.trim() : null);
  }
  return { open };
})();
// Editor mit Formeln und Bildern ausstatten; liefert die Knöpfe ∑ und 🖼
function richTools(ed, changed) {
  let saved = null;
  const keep = () => { const s = getSelection(); if (s.rangeCount && ed.contains(s.getRangeAt(0).startContainer)) saved = s.getRangeAt(0).cloneRange(); };
  ed.addEventListener("keyup", keep); ed.addEventListener("mouseup", keep); ed.addEventListener("input", keep);
  const at = () => {
    if (saved && ed.contains(saved.startContainer)) return saved;
    const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); return r;
  };
  function place(node, range) {
    range = range || at();
    range.deleteContents();
    const sp = document.createTextNode(" ");
    range.insertNode(sp); range.insertNode(node);
    const r = document.createRange(); r.setStartAfter(sp); r.collapse(true);
    ed.focus();
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    saved = r.cloneRange();
    changed();
  }
  function formula(existing) {
    const range = existing ? null : at().cloneRange();
    const rect = (existing || (range.getClientRects()[0] ? range : ed)).getBoundingClientRect();
    FxPop.open(rect.left, rect.bottom + 6, existing ? existing.dataset.tex : (range && !range.collapsed ? range.toString() : ""), !!existing, tex => {
      if (existing) {
        if (tex === "del") existing.remove();
        else if (tex) { existing.dataset.tex = tex; fxPaint(existing); }
        changed(); return;
      }
      if (tex && tex !== "del") place(fxNode(tex), range);
      else ed.focus();
    });
  }
  async function image(file, range) {
    if (!file || !file.type.startsWith("image/")) return;
    try {
      const src = await readImage(file);
      const im = document.createElement("img"); im.className = "fx-img"; im.dataset.size = "m"; im.src = src; im.alt = "";
      place(im, range);
    } catch (e) { alert(e.message); }
  }
  ed.addEventListener("click", e => {
    const fx = e.target.closest(".fx");
    if (fx && ed.contains(fx)) { e.preventDefault(); formula(fx); return; }
    if (e.target.tagName === "IMG" && ed.contains(e.target)) {
      const im = e.target;
      const sz = (k, l) => ({ icon: im.dataset.size === k ? "✓" : "", label: l, fn: () => { im.dataset.size = k; changed(); } });
      showCtxMenu(e.clientX, e.clientY, [sz("s", "Klein"), sz("m", "Mittel"), sz("l", "Ganze Breite"), "-", { icon: "🗑", label: "Bild entfernen", danger: true, fn: () => { im.remove(); changed(); } }]);
    }
  });
  ed.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "m") { e.preventDefault(); keep(); formula(); } });
  ed.addEventListener("paste", e => {
    const file = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith("image/"));
    e.preventDefault();
    keep();
    if (file) { image(file); return; }
    document.execCommand("insertText", false, (e.clipboardData || window.clipboardData).getData("text/plain"));
  });
  ed.addEventListener("dragover", e => { if ([...(e.dataTransfer.items || [])].some(i => i.kind === "file")) e.preventDefault(); });
  ed.addEventListener("drop", e => {
    const f = [...e.dataTransfer.files].find(x => x.type.startsWith("image/"));
    if (!f) return;
    e.preventDefault(); e.stopPropagation();
    let r = null;
    if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(e.clientX, e.clientY);
    image(f, r && ed.contains(r.startContainer) ? r : null);
  });
  const pick = document.createElement("input"); pick.type = "file"; pick.accept = "image/*"; pick.hidden = true;
  pick.onchange = () => { const f = pick.files[0]; pick.value = ""; image(f); };
  const mk = (t, title, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = "rich-btn no-print"; b.textContent = t; b.title = title; b.addEventListener("mousedown", e => { e.preventDefault(); keep(); }); b.onclick = fn; return b; };
  return [mk("∑", "Formel einfügen (Strg+M)", () => formula()), mk("🖼", "Bild einfügen (auch per Einfügen oder Ziehen)", () => pick.click()), pick];
}
