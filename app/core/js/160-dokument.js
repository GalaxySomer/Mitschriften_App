"use strict";

/* ================= Dokument ================= */
const blocksEl = document.getElementById("blocks");
const lastKey = () => "mitschriften-last-" + Drive.kind + "-" + Drive.name;

async function openPath(path) {
  await flushSave();
  let data;
  try { data = JSON.parse(await readText(path)); }
  catch (e) { alert("„" + baseOf(path) + "“ ist keine lesbare Mitschrift."); return; }
  if (Array.isArray(data.blocks)) data.blocks = data.blocks.filter(b => b && b.type !== "toc");   // Inhaltsverzeichnis gibt es nicht mehr
  if (!Array.isArray(data.blocks) || !data.blocks.length) data.blocks = [{ type: "text", html: "" }];
  currentApp = null;
  current = { id: data.id || uid(), fach: data.fach || "", titel: data.titel || "", datum: data.datum || today(),
              updated: data.updated || Date.now(), blocks: data.blocks, path, settings: Object.assign({}, PAGE_DEFAULT, data.settings || {}) };
  applyPageFormat(current.settings);
  document.getElementById("fach").value = current.fach;
  document.getElementById("titel").value = current.titel;
  document.getElementById("datum").value = current.datum;
  blocksEl.innerHTML = "";
  lastTextEl = null;
  current.blocks.forEach(b => blocksEl.appendChild(makeBlock(b)));
  dirty = false;
  viewDir = parentOf(path);
  for (let i = 0; i <= viewDir.length; i++) expanded.add(pkey(viewDir.slice(0, i)));
  setMode("doc");
  renderTree();
  updateCrumb();
  updatePageMarks();
  setSaveState(Drive.kind === "fs" ? "Datei in „" + Drive.name + "“" : "Im Browser gespeichert");
  document.getElementById("main").scrollTop = 0;
  lsSet(lastKey(), JSON.stringify(path));
}
function openNoteById(id) {
  const n = notes.find(x => x.id === id);
  if (!n) { alert("Diese Mitschrift gibt es nicht mehr."); return; }
  openPath(n.path);
}
function updateCrumb() {
  const el = document.getElementById("docCrumb");
  el.innerHTML = "";
  if (current) el.appendChild(crumbs(parentOf(current.path), true));
}
function setMode(m) {
  if (document.body.dataset.mode === "pdf" && m !== "pdf" && typeof PdfEdit !== "undefined") PdfEdit.leaving();
  if (document.body.dataset.mode === "cal" && m !== "cal" && typeof Kalender !== "undefined") Kalender.leaving();
  document.body.dataset.mode = m;
  if (m !== "doc") document.title = "Skriva";
}

function collect() {
  if (!current) return;
  current.fach = document.getElementById("fach").value;
  current.titel = document.getElementById("titel").value;
  current.datum = document.getElementById("datum").value;
  current.blocks = [...blocksEl.children].map(el => el._getData());
  current.updated = Date.now();
}

// Blöcke aus Features: fehlt das Feature, bleibt der Inhalt als Platzhalter erhalten
const FEATURE_BLOCKS = { draw: ["diagramme", "makeDrawBlock"], plot: ["diagramme", "makePlotBlock"], chart: ["diagramme", "makeChartBlock"], graph: ["diagramme", "makeGraphBlock"],
  logic: ["logik", "makeLogicBlock"], code: ["python", "makeCodeBlock"], file: ["python", "makeFileBlock"], asm: ["avr", "makeAsmBlock"], zahlen: ["zahlensysteme", "makeZahlenBlock"] };
function makeBlock(data) {
  const fb = FEATURE_BLOCKS[data.type];
  const make = fb ? (feat(fb[1]) ? (0, eval)(fb[1]) : makeMissingBlock) :
    { math: makeMathBlock, table: makeTableBlock, image: makeImageBlock, define: makeDefineBlock, pagebreak: makePageBreakBlock }[data.type] || makeTextBlock;
  const el = attachMargin(make(data), data.margin);
  if (typeof Diaplot !== "undefined") Diaplot.decorate(el, data);   // „◆ In Diaplot bearbeiten“ (nur über den HUB)
  return el;
}
function makeMissingBlock(data) {
  const fid = FEATURE_BLOCKS[data.type][0], name = FEATURE_NAMES[fid] || fid;
  const el = blockShell("missing-block", name);
  const box = document.createElement("div");
  box.className = "missing-box";
  box.innerHTML = "🧩 Dieser Block gehört zum Feature <b>" + esc(name) + "</b>, das nicht installiert ist. Du kannst es im HUB unter „Features“ installieren. Der Inhalt bleibt erhalten.";
  el.appendChild(box);
  const keep = JSON.parse(JSON.stringify(data));
  delete keep.margin;
  el._getData = () => JSON.parse(JSON.stringify(keep));
  el._focus = () => {};
  return el;
}

/* Inhalt in eine Spalte, Randnotiz in die rechte Spalte (Heftrand) */
function attachMargin(el, html) {
  const body = document.createElement("div");
  body.className = "block-body";
  [...el.children].filter(c => !c.classList.contains("block-ctrl")).forEach(c => body.appendChild(c));
  const m = document.createElement("div");
  m.className = "margin-note";
  m.contentEditable = "true";
  m.title = "Randnotiz";
  m.innerHTML = html || "";
  m.addEventListener("input", scheduleSave);
  // Randnotiz nur auf Wunsch: leere Notiz verschwindet beim Verlassen wieder
  const has = () => el.classList.toggle("has-margin", !!m.textContent.trim());
  m.addEventListener("focusout", () => whenPointerUp(() => { if (document.activeElement !== m) { has(); scheduleSave(); } }));
  const btn = document.createElement("button");
  btn.dataset.a = "margin";
  btn.textContent = "+ Randnotiz";
  btn.title = "Notiz an den Rand schreiben";
  btn.onclick = () => { el.classList.add("has-margin"); m.focus(); };
  const ctrl = el.querySelector(".block-ctrl");
  ctrl.insertBefore(btn, ctrl.querySelector("button"));
  m.addEventListener("paste", e => {
    e.preventDefault();
    document.execCommand("insertText", false, (e.clipboardData || window.clipboardData).getData("text/plain"));
  });
  el.append(body, m);
  has();
  const get = el._getData;
  el._getData = () => Object.assign(get(), m.textContent.trim() ? { margin: m.innerHTML } : {});
  return el;
}

/* Fokus-Klasse erst nach dem Loslassen der Maus entfernen, damit sich das
   Layout nicht unter einem gerade geklickten Knopf verschiebt */
let pointerDown = false;
document.addEventListener("pointerdown", () => { pointerDown = true; }, true);
document.addEventListener("pointerup", () => { setTimeout(() => { pointerDown = false; }, 0); }, true);
function whenPointerUp(fn) {
  if (!pointerDown) return setTimeout(fn, 0);
  document.addEventListener("pointerup", () => setTimeout(fn, 0), { once: true, capture: true });
}
function onBlur(el, fn) {
  el.addEventListener("focusout", () => whenPointerUp(() => { if (!el.contains(document.activeElement)) fn(); }));
}

function blockShell(cls, tag) {
  const el = document.createElement("div");
  el.className = "block " + cls;
  el.addEventListener("focusin", () => el.classList.add("focused"));
  onBlur(el, () => el.classList.remove("focused"));
  const ctrl = document.createElement("div");
  ctrl.className = "block-ctrl";
  ctrl.innerHTML = '<span class="block-tag">' + tag + '</span>' +
    '<button data-a="up" title="Nach oben">↑</button>' +
    '<button data-a="down" title="Nach unten">↓</button>' +
    '<button data-a="del" class="danger" title="Block löschen">✕</button>';
  ctrl.addEventListener("mousedown", e => e.preventDefault());
  ctrl.addEventListener("click", e => {
    const a = e.target.dataset.a;
    if (a === "up" && el.previousElementSibling) el.parentNode.insertBefore(el, el.previousElementSibling);
    if (a === "down" && el.nextElementSibling) el.parentNode.insertBefore(el.nextElementSibling, el);
    if (a === "del" && confirm("Diesen Block löschen?")) { if (lastTextEl && el.contains(lastTextEl)) lastTextEl = null; el.remove(); }
    if (a) scheduleSave();
  });
  el.appendChild(ctrl);
  return el;
}

/* ---------- Textblock ---------- */
function makeTextBlock(data) {
  const el = blockShell("text-block", "Text");
  const bar = document.createElement("div");
  bar.className = "text-bar";
  const cmds = [
    ["<b>F</b>", "bold", "Fett (Strg+B)"], ["<i>K</i>", "italic", "Kursiv (Strg+I)"], ["<u>U</u>", "underline", "Unterstrichen (Strg+U)"],
    ["H", "h3", "Zwischenüberschrift"], ["¶", "p", "Normaler Absatz"], ["• Liste", "insertUnorderedList", "Aufzählung"],
    ["1. Liste", "insertOrderedList", "Nummerierte Liste"], ["x²", "superscript", "Hochgestellt"], ["x₂", "subscript", "Tiefgestellt"]
  ];
  cmds.forEach(([label, cmd, title]) => {
    const b = document.createElement("button");
    b.innerHTML = label; b.title = title;
    b.addEventListener("mousedown", e => e.preventDefault());
    b.onclick = () => {
      if (cmd === "h3" || cmd === "p") document.execCommand("formatBlock", false, cmd);
      else if (cmd === "hilite") document.execCommand("hiliteColor", false, "#fff176");
      else document.execCommand(cmd);
      scheduleSave();
    };
    bar.appendChild(b);
    if (cmd === "underline") bar.appendChild(TextStyle.buttons(() => content));
  });
  const content = document.createElement("div");
  content.className = "text-content";
  content.contentEditable = "true";
  content.dataset.ph = "Hier schreiben …";
  content.innerHTML = data.html || "";
  content.addEventListener("input", scheduleSave);
  content.addEventListener("focus", () => { lastTextEl = content; });
  content.addEventListener("keydown", e => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.shiftKey && el.parentNode === blocksEl) {
      e.preventDefault();
      const pb = insertBlockAfter(el, { type: "pagebreak" });
      const next = insertBlockAfter(pb, { type: "text", html: "" });
      next._focus();
    }
  });
  content.addEventListener("paste", e => {
    e.preventDefault();
    const file = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith("image/"));
    if (file) { readImage(file).then(src => insertBlockAfter(el, { type: "image", src, width: 75, caption: "" })); return; }
    document.execCommand("insertText", false, (e.clipboardData || window.clipboardData).getData("text/plain"));
  });
  el.append(bar, content);
  el._getData = () => ({ type: "text", html: content.innerHTML });
  el._focus = () => content.focus();
  return el;
}

/* ---------- Textstil: Schriftart, Größe, Farbe, Markieren ---------- */
const TextStyle = (() => {
  const FONTS = [["Standard", ""], ["Serif", "Georgia, 'Times New Roman', serif"], ["Ohne Serifen", "Arial, Helvetica, sans-serif"],
    ["Schreibmaschine", "'Courier New', Consolas, monospace"], ["Handschrift", "'Segoe Print', 'Comic Sans MS', 'Bradley Hand', cursive"]];
  const SIZES = [["Klein", "small", 2], ["Normal", "", 3], ["Groß", "large", 4], ["Sehr groß", "x-large", 5], ["Riesig", "xx-large", 6]];
  const COLORS = [["Schwarz", "#1f2933"], ["Grau", "#6b7785"], ["Rot", "#c62828"], ["Orange", "#e65100"], ["Grün", "#2e7d32"], ["Blau", "#1565c0"], ["Lila", "#6a1b9a"], ["Braun", "#795548"]];
  const MARKS = [["Gelb", "#fff176"], ["Grün", "#c5f2c7"], ["Blau", "#c9e3ff"], ["Rosa", "#ffd1e3"], ["Orange", "#ffd8a8"], ["Lila", "#e3d4ff"]];
  const SENT = { color: "rgb(1, 2, 3)", bg: "rgb(1, 2, 4)", font: "mitschriften-std" };
  // Platzhalterwerte („Standard“) wieder entfernen und leere Spans auflösen
  function tidy(root) {
    root.querySelectorAll("[style]").forEach(n => {
      const s = n.style;
      if (s.color === SENT.color) s.removeProperty("color");
      if (s.backgroundColor === SENT.bg) s.removeProperty("background-color");
      if (/mitschriften-std/.test(s.fontFamily)) s.removeProperty("font-family");
      if (s.fontSize === "medium") s.removeProperty("font-size");
      if (!n.getAttribute("style").trim()) n.removeAttribute("style");
    });
    root.querySelectorAll("font").forEach(f => {
      const sp = document.createElement("span");
      if (f.color) sp.style.color = f.color;
      if (f.face && !/mitschriften-std/.test(f.face)) sp.style.fontFamily = f.face;
      sp.append(...f.childNodes); f.replaceWith(sp);
    });
    root.querySelectorAll("span:not([style]):not([class])").forEach(sp => sp.replaceWith(...sp.childNodes));
    root.normalize();
  }
  function apply(getContent, cmd, val) {
    const content = getContent();
    const sel = getSelection();
    if (!sel.rangeCount || !content.contains(sel.anchorNode)) { content.focus(); }
    if (sel.isCollapsed) { flashHint(content); return; }
    document.execCommand("styleWithCSS", false, true);
    document.execCommand(cmd, false, val);
    document.execCommand("styleWithCSS", false, false);
    tidy(content);
    content.dispatchEvent(new Event("input"));
  }
  function flashHint(content) {
    const b = content.closest(".block");
    const t = b && b.querySelector(".ts-hint");
    if (t) { t.hidden = false; clearTimeout(t._t); t._t = setTimeout(() => { t.hidden = true; }, 1800); }
  }
  let openPop = null;
  function closePop() { if (openPop) { openPop.remove(); openPop = null; } }
  document.addEventListener("mousedown", e => { if (openPop && !openPop.contains(e.target) && !e.target.closest(".ts-btn")) closePop(); });
  function popup(btn, fill) {
    if (openPop && openPop._btn === btn) { closePop(); return; }
    closePop();
    const p = document.createElement("div");
    p.className = "ts-pop";
    p._btn = btn;
    p.addEventListener("mousedown", e => e.preventDefault());
    fill(p);
    btn.parentNode.appendChild(p);
    p.style.left = btn.offsetLeft + "px";
    p.style.top = (btn.offsetTop + btn.offsetHeight + 2) + "px";
    openPop = p;
  }
  function btn(html, title, onclick) {
    const b = document.createElement("button");
    b.className = "ts-btn"; b.innerHTML = html; b.title = title;
    b.addEventListener("mousedown", e => e.preventDefault());
    b.onclick = () => onclick(b);
    return b;
  }
  function item(p, html, title, fn) {
    const b = document.createElement("button");
    b.innerHTML = html; b.title = title || "";
    b.onclick = () => { fn(); closePop(); };
    p.appendChild(b);
    return b;
  }
  function buttons(getContent) {
    const wrap = document.createElement("span");
    wrap.className = "ts-wrap";
    wrap.append(
      btn("Schrift ▾", "Schriftart", b => popup(b, p => {
        p.classList.add("ts-list");
        FONTS.forEach(([n, f]) => item(p, '<span style="font-family:' + (f || "inherit").replace(/'/g, "&#39;") + '">' + n + "</span>", "", () => apply(getContent, "fontName", f || SENT.font)));
      })),
      btn("Größe ▾", "Schriftgröße", b => popup(b, p => {
        p.classList.add("ts-list");
        SIZES.forEach(([n, css, k]) => item(p, '<span style="font-size:' + (css || "medium") + '">' + n + "</span>", "", () => apply(getContent, "fontSize", k)));
      })),
      btn('<span class="ts-a">A</span>', "Schriftfarbe", b => popup(b, p => {
        p.classList.add("ts-grid");
        COLORS.forEach(([n, c]) => item(p, '<span class="ts-sw" style="background:' + c + '"></span>', n, () => apply(getContent, "foreColor", c)));
        item(p, "Automatisch", "Farbe entfernen", () => apply(getContent, "foreColor", SENT.color)).className = "ts-wide";
      })),
      btn('<span class="ts-hl">Markieren</span>', "Text farbig hervorheben", b => popup(b, p => {
        p.classList.add("ts-grid");
        MARKS.forEach(([n, c]) => item(p, '<span class="ts-sw" style="background:' + c + '"></span>', n, () => apply(getContent, "hiliteColor", c)));
        item(p, "Keine Markierung", "Hervorhebung entfernen", () => apply(getContent, "hiliteColor", SENT.bg)).className = "ts-wide";
      })),
      btn("⌫ Format", "Formatierung der Auswahl entfernen (Farbe, Größe, Schrift, fett …)", () => apply(getContent, "removeFormat")),
      (() => { const T = () => window.__textac, b = btn("💡", "Wortvorschläge beim Schreiben an/aus", () => T() && T().toggle()); b.classList.add("ts-acbtn"); if (T()) { b.classList.toggle("on", T().on); b.title = T().tip(); } return b; })()
    );
    const hint = document.createElement("span");
    hint.className = "ts-hint"; hint.hidden = true; hint.textContent = "Erst Text markieren";
    wrap.appendChild(hint);
    return wrap;
  }
  return { buttons, tidy, FONTS, SIZES, COLORS, MARKS };
})();

/* ---------- Mathe-Block ---------- */
const MATH_SNIPS = [
  ["a/b", "\\frac{}{}"], ["√", "\\sqrt{}"], ["ⁿ√", "\\sqrt[n]{}"], ["x²", "^{2}"], ["xₙ", "_{}"],
  ["·", "\\cdot "], ["÷", "\\div "], ["±", "\\pm "], ["≠", "\\neq "], ["≈", "\\approx "],
  ["≤", "\\leq "], ["≥", "\\geq "], ["∞", "\\infty "], ["π", "\\pi "], ["α", "\\alpha "],
  ["β", "\\beta "], ["Δ", "\\Delta "], ["Σ", "\\sum_{i=1}^{n} "], ["∫", "\\int_{a}^{b} "], ["lim", "\\lim_{x \\to \\infty} "],
  ["→", "\\Rightarrow "], ["⇔", "\\Leftrightarrow "], ["∈", "\\in "], ["ℝ", "\\mathbb{R}"], ["( )", "\\left(  \\right)"],
  ["Matrix", "\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}"], ["Vektor", "\\vec{}"], ["Text", "\\text{}"]
];

function renderMath(src, view) {
  view.innerHTML = "";
  const lines = src.split("\n").map(s => s.trim()).filter(Boolean);
  lines.forEach(line => {
    const div = document.createElement("div");
    div.className = "line";
    if (window.katex) {
      try { katex.render(line, div, { displayMode: true, throwOnError: true }); }
      catch (e) { div.className = "line err"; div.textContent = line + "   ⚠ " + e.message.replace("KaTeX parse error: ", ""); }
    } else {
      div.className = "line raw"; div.textContent = line;
    }
    view.appendChild(div);
  });
}

/* Formel-Editor ohne LaTeX: MathLive zeigt die Formel beim Tippen schon richtig an
   („/“ macht einen Bruch, „^“ hochstellen, „sqrt“ Wurzel, „alpha“ α, „<=“ ≤ …).
   Gespeichert wird weiter LaTeX (eine Formel je Zeile), alte Mitschriften bleiben lesbar. */
const MATH_PALETTE = [
  ["Grundlagen", [
    ["\\frac{#@}{#?}", "Bruch (oder einfach / tippen)"], ["#@^{2}", "Quadrat"], ["#@^{#?}", "Hochstellen (oder ^ tippen)"], ["#@_{#?}", "Tiefstellen (oder _ tippen)"],
    ["\\sqrt{#@}", "Wurzel (oder sqrt tippen)"], ["\\sqrt[#?]{#@}", "n-te Wurzel"], ["\\left(#@\\right)", "Klammern"], ["\\left|#@\\right|", "Betrag"],
    ["\\cdot", "Mal"], ["\\times", "Kreuz"], ["\\div", "Geteilt"], ["\\pm", "Plus-Minus (oder +- tippen)"], ["#?\\%", "Prozent"], ["#?^{\\circ}", "Grad"], ["\\text{#?}", "Text in der Formel"]]],
  ["Vergleiche", [
    ["=", "gleich"], ["\\neq", "ungleich (oder != tippen)"], ["\\approx", "ungefähr"], ["<", "kleiner"], [">", "größer"], ["\\leq", "kleiner gleich (oder <= tippen)"], ["\\geq", "größer gleich (oder >= tippen)"],
    ["\\equiv", "identisch"], ["\\sim", "proportional / ähnlich"], ["\\Rightarrow", "daraus folgt (oder => tippen)"], ["\\Leftrightarrow", "genau dann wenn (oder <=> tippen)"], ["\\to", "Pfeil (oder -> tippen)"],
    ["\\neg", "nicht"], ["\\land", "und"], ["\\lor", "oder"]]],
  ["Griechisch", ["alpha", "beta", "gamma", "delta", "varepsilon", "theta", "lambda", "mu", "pi", "rho", "sigma", "tau", "varphi", "omega", "Gamma", "Delta", "Sigma", "Phi", "Omega"]
    .map(n => ["\\" + n, n + " (oder " + n + " tippen)"])],
  ["Analysis", [
    ["f\\left(#?\\right)", "Funktion"], ["f'\\left(#?\\right)", "Ableitung"], ["\\frac{\\mathrm{d}#?}{\\mathrm{d}x}", "Ableitung nach x"], ["\\frac{\\partial #?}{\\partial #?}", "partielle Ableitung"],
    ["\\sum_{#?}^{#?}", "Summe"], ["\\prod_{#?}^{#?}", "Produkt"], ["\\int_{#?}^{#?}#?\\,\\mathrm{d}x", "Integral mit Grenzen"], ["\\int #?\\,\\mathrm{d}x", "Integral ohne Grenzen"],
    ["\\lim_{#?\\to #?}", "Grenzwert"], ["\\infty", "unendlich (oder oo tippen)"], ["e^{#?}", "e hoch"], ["\\ln\\left(#?\\right)", "natürlicher Logarithmus"], ["\\log_{#?}\\left(#?\\right)", "Logarithmus zur Basis"],
    ["\\sin\\left(#?\\right)", "Sinus"], ["\\cos\\left(#?\\right)", "Kosinus"], ["\\tan\\left(#?\\right)", "Tangens"], ["#?!", "Fakultät"], ["\\binom{#?}{#?}", "Binomialkoeffizient"]]],
  ["Mengen", [
    ["\\in", "Element von"], ["\\notin", "nicht Element von"], ["\\subseteq", "Teilmenge"], ["\\subset", "echte Teilmenge"], ["\\cup", "vereinigt"], ["\\cap", "geschnitten"], ["\\setminus", "ohne"],
    ["\\emptyset", "leere Menge"], ["\\left\\lbrace #?\\right\\rbrace", "Menge"], ["\\mathbb{N}", "natürliche Zahlen"], ["\\mathbb{Z}", "ganze Zahlen"], ["\\mathbb{Q}", "rationale Zahlen"], ["\\mathbb{R}", "reelle Zahlen"], ["\\mathbb{C}", "komplexe Zahlen"],
    ["\\forall", "für alle"], ["\\exists", "es gibt"], ["\\left[#?,#?\\right]", "Intervall"]]],
  ["Matrix & Vektor", [
    ["\\vec{#?}", "Vektorpfeil"], ["\\begin{pmatrix}#?\\\\#?\\end{pmatrix}", "Vektor mit 2 Zeilen"], ["\\begin{pmatrix}#?\\\\#?\\\\#?\\end{pmatrix}", "Vektor mit 3 Zeilen"],
    ["\\begin{pmatrix}#?&#?\\\\#?&#?\\end{pmatrix}", "Matrix 2×2"], ["\\begin{pmatrix}#?&#?&#?\\\\#?&#?&#?\\\\#?&#?&#?\\end{pmatrix}", "Matrix 3×3"], ["\\begin{vmatrix}#?&#?\\\\#?&#?\\end{vmatrix}", "Determinante"],
    ["\\left\\Vert #?\\right\\Vert", "Länge / Norm"], ["\\begin{cases}#?&#?\\\\#?&#?\\end{cases}", "Fallunterscheidung"], ["\\overline{#?}", "Strich darüber"], ["\\hat{#?}", "Dach"]]]
];
// Zusätzliche Kürzel zum Tippen (deutsch), ergänzt die von MathLive (sqrt, alpha, pi, <=, ->, +- …)
const MATH_SHORTCUTS = { "wurzel": "\\sqrt{#?}", "unendlich": "\\infty", "summe": "\\sum_{#?}^{#?}", "integral": "\\int_{#?}^{#?}", "=>": "\\Rightarrow", "<=>": "\\Leftrightarrow", "*": "\\cdot", "ungleich": "\\neq" };
let mathPalTab = 0;
const mathReady = () => typeof window.MathfieldElement === "function" && customElements.get("math-field");
(function setupMathLive() {
  if (!mathReady()) return;
  try {
    MathfieldElement.fontsDirectory = "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/fonts/";
    MathfieldElement.soundsDirectory = null;
    MathfieldElement.locale = "de";
  } catch (e) {}
})();
// (a+b)/(c) tippen ergibt in MathLive einen Bruch mit Klammern im Zähler/Nenner: die überflüssigen Klammern entfernen
function mathTidy(tex) {
  const group = (s, i) => { let d = 0; for (let k = i; k < s.length; k++) { if (s[k] === "\\") { k++; continue; } if (s[k] === "{") d++; else if (s[k] === "}" && --d === 0) return k; } return -1; };
  const bare = a => {
    const m = /^\\left\(([\s\S]*)\\right\)$/.exec(a);
    if (!m) return a;
    let d = 0;                                   // nur, wenn die Klammer wirklich das ganze Argument umschließt
    for (const t of m[1].match(/\\left|\\right/g) || []) { d += t === "\\left" ? 1 : -1; if (d < 0) return a; }
    return d === 0 ? m[1] : a;
  };
  // \frac{…}{…} und \sqrt{…}: Argumente ohne äußere Klammern
  let out = "", i = 0;
  const re = /\\(frac|sqrt)(?=\{)/g;
  let m;
  while ((m = re.exec(tex))) {
    let k = m.index + m[0].length, args = [];
    for (let n = 0; n < (m[1] === "frac" ? 2 : 1); n++) {
      const e = tex[k] === "{" ? group(tex, k) : -1;
      if (e < 0) { args = null; break; }
      args.push(tex.slice(k + 1, e)); k = e + 1;
    }
    if (!args) continue;
    out += tex.slice(i, m.index) + "\\" + m[1] + args.map(x => "{" + mathTidy(bare(x)) + "}").join("");
    i = re.lastIndex = k;
  }
  return out + tex.slice(i);
}
function mathLabel(tpl) {
  const span = document.createElement("span");
  if (tpl.startsWith("\\text")) { span.textContent = "Text"; return span; }
  const tex = tpl.replace(/#@|#\?/g, "\\square");
  if (window.katex) { try { katex.render(tex, span, { throwOnError: true }); return span; } catch (e) {} }
  span.textContent = tex.replace(/\\/g, "");
  return span;
}

function makeMathBlock(data) {
  if (!mathReady()) return makeMathBlockText(data);
  const el = blockShell("math-block", "Mathe");
  const edit = document.createElement("div");
  edit.className = "math-edit ml";
  const tabs = document.createElement("div"), pal = document.createElement("div"), list = document.createElement("div");
  tabs.className = "math-tabs"; pal.className = "math-pal"; list.className = "math-lines";
  let lastMf = null;
  const fields = () => [...list.querySelectorAll("math-field")];
  const src = () => fields().map(f => f.value.trim()).filter(Boolean).join("\n");
  function changed() { renderMath(src(), view); scheduleSave(); }
  function showTab(i) {
    mathPalTab = i;
    [...tabs.children].forEach((b, k) => b.classList.toggle("on", k === i));
    pal.innerHTML = "";
    MATH_PALETTE[i][1].forEach(([tpl, title]) => {
      const b = document.createElement("button");
      b.title = title; b.appendChild(mathLabel(tpl));
      b.addEventListener("mousedown", e => e.preventDefault());
      b.onclick = () => {
        const mf = lastMf && list.contains(lastMf) ? lastMf : fields().pop();
        mf.focus();
        mf.executeCommand(["insert", tpl, { selectionMode: "placeholder", focus: true }]);
        changed();
      };
      pal.appendChild(b);
    });
  }
  MATH_PALETTE.forEach(([name], i) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.addEventListener("mousedown", e => e.preventDefault());
    b.onclick = () => showTab(i);
    tabs.appendChild(b);
  });
  const kb = document.createElement("button");
  kb.className = "math-kb"; kb.textContent = "⌨ Tastatur"; kb.title = "Bildschirmtastatur mit noch mehr Zeichen ein- oder ausblenden";
  kb.addEventListener("mousedown", e => e.preventDefault());
  kb.onclick = () => { const k = window.mathVirtualKeyboard; if (!k) return; (lastMf || fields()[0]).focus(); k.visible ? k.hide() : k.show(); };
  tabs.appendChild(kb);

  function addLine(value, after) {
    const mf = new MathfieldElement();
    mf.mathVirtualKeyboardPolicy = "manual";
    mf.smartFence = true;
    mf.addEventListener("mount", () => { try { mf.inlineShortcuts = Object.assign({}, mf.inlineShortcuts, MATH_SHORTCUTS); } catch (e) {} }, { once: true });
    mf.setAttribute("aria-label", "Formel");
    after ? after.after(mf) : list.appendChild(mf);
    mf.value = value || "";
    mf.addEventListener("input", changed);
    mf.addEventListener("focusin", () => { lastMf = mf; });
    mf.addEventListener("keydown", e => {
      if (e.key === "Enter" && !e.shiftKey) {          // Enter: neue Formel-Zeile
        e.preventDefault(); e.stopPropagation();
        addLine("", mf).focus(); changed();
      } else if (e.key === "Backspace" && !mf.value && fields().length > 1) {   // leere Zeile löschen
        e.preventDefault(); e.stopPropagation();
        const prev = fields()[fields().indexOf(mf) - 1] || fields()[1];
        mf.remove(); prev.focus(); prev.position = prev.lastOffset; changed();
      }
    }, { capture: true });
    return mf;
  }
  const lines = String(data.src || "").split("\n").map(s => s.trim()).filter(Boolean);
  (lines.length ? lines : [""]).forEach(l => addLine(l));

  const hint = document.createElement("div");
  hint.className = "math-hint";
  hint.textContent = "Einfach tippen: / macht einen Bruch, ^ hochstellen, _ tiefstellen, sqrt eine Wurzel, pi, alpha, <=, -> … Enter beginnt eine neue Zeile.";
  edit.append(tabs, pal, list, hint);
  showTab(Math.min(mathPalTab, MATH_PALETTE.length - 1));
  const view = document.createElement("div");
  view.className = "math-view";
  view.addEventListener("click", () => el._focus());
  onBlur(el, () => {
    fields().forEach(f => { const v = mathTidy(f.value); if (v !== f.value) f.value = v; });
    changed();
    el.classList.remove("editing"); if (window.mathVirtualKeyboard && window.mathVirtualKeyboard.visible) mathVirtualKeyboard.hide(); });
  el.append(edit, view);
  renderMath(src(), view);
  el._rerender = () => renderMath(src(), view);
  el._getData = () => ({ type: "math", src: src() });
  el._focus = () => { el.classList.add("editing"); const f = fields(); requestAnimationFrame(() => f[f.length - 1].focus()); };
  return el;
}

/* Ersatz, falls der Formel-Editor nicht geladen werden konnte: LaTeX von Hand */
function makeMathBlockText(data) {
  const el = blockShell("math-block", "Mathe");
  const edit = document.createElement("div");
  edit.className = "math-edit";
  const snips = document.createElement("div");
  snips.className = "math-snips";
  const ta = document.createElement("textarea");
  ta.spellcheck = false;
  ta.placeholder = "z. B.  x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}";
  ta.value = data.src || "";
  MATH_SNIPS.forEach(([label, ins]) => {
    const b = document.createElement("button");
    b.textContent = label; b.title = ins;
    b.addEventListener("mousedown", e => e.preventDefault());
    b.onclick = () => {
      const s = ta.selectionStart, e2 = ta.selectionEnd;
      ta.value = ta.value.slice(0, s) + ins + ta.value.slice(e2);
      const brace = ins.indexOf("{}");
      const pos = s + (brace >= 0 ? brace + 1 : ins.length);
      ta.setSelectionRange(pos, pos); ta.focus();
      update();
    };
    snips.appendChild(b);
  });
  const hint = document.createElement("div");
  hint.className = "math-hint";
  hint.textContent = "LaTeX-Schreibweise. Jede Zeile wird als eigene Formel gezeigt. Klick außerhalb beendet die Bearbeitung.";
  edit.append(snips, ta, hint);
  const view = document.createElement("div");
  view.className = "math-view";
  function update() { renderMath(ta.value, view); scheduleSave(); }
  ta.addEventListener("input", update);
  view.addEventListener("click", () => { el.classList.add("editing"); ta.focus(); });
  onBlur(el, () => el.classList.remove("editing"));
  el.append(edit, view);
  renderMath(ta.value, view);
  el._rerender = () => renderMath(ta.value, view);
  el._getData = () => ({ type: "math", src: ta.value });
  el._focus = () => { el.classList.add("editing"); ta.focus(); };
  return el;
}
