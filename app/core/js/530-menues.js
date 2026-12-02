"use strict";

/* ---------- Dropdown-Menüs der Kopfzeile ---------- */
(() => {
  const menus = [...document.querySelectorAll("#appbar .ab-menu")];
  const trig = m => m.querySelector(":scope > button");
  const items = m => [...m.querySelectorAll(".ab-drop > button")];
  const close = m => { m.classList.remove("open"); trig(m).classList.remove("open"); trig(m).setAttribute("aria-expanded", "false"); };
  const closeAll = except => menus.forEach(m => m !== except && close(m));
  const openM = (m, focus) => { closeAll(m); m.classList.add("open"); trig(m).classList.add("open"); trig(m).setAttribute("aria-expanded", "true"); if (focus) items(m)[0].focus(); };
  const anyOpen = () => menus.some(m => m.classList.contains("open"));
  menus.forEach(m => {
    const t = trig(m);
    t.addEventListener("mousedown", e => e.preventDefault());   // Markierung im Text bleibt erhalten (Lexikon/Gesetze suchen sie)
    t.addEventListener("click", e => { e.stopPropagation(); m.classList.contains("open") ? close(m) : openM(m); });
    t.addEventListener("mouseenter", () => { if (anyOpen() && !m.classList.contains("open")) openM(m); });
    t.addEventListener("keydown", e => { if (e.key === "ArrowDown") { e.preventDefault(); openM(m, true); } });
    items(m).forEach(b => {
      b.addEventListener("mousedown", e => e.preventDefault());
      b.addEventListener("click", () => setTimeout(() => close(m), 0));
    });
    m.querySelector(".ab-drop").addEventListener("keydown", e => {
      const its = items(m), i = its.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); its[(i + 1) % its.length].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); its[(i - 1 + its.length) % its.length].focus(); }
      else if (e.key === "Escape") { e.preventDefault(); close(m); t.focus(); }
      else if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const k = menus.indexOf(m), n = menus[(k + (e.key === "ArrowRight" ? 1 : -1) + menus.length) % menus.length]; openM(n, true); }
    });
    // Menüknopf hervorheben, wenn etwas darin aktiv ist (z. B. Lexikon offen)
    const mark = () => t.classList.toggle("has-on", items(m).some(b => b.classList.contains("on")));
    new MutationObserver(mark).observe(m.querySelector(".ab-drop"), { attributes: true, subtree: true, attributeFilter: ["class"] });
    mark();
  });
  document.addEventListener("click", e => { if (!e.target.closest("#appbar .ab-menu")) closeAll(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && anyOpen()) closeAll(); });
  window.addEventListener("blur", () => closeAll());
})();
// früher: rechte Werkzeug-Spalte ein-/ausklappen. Die Werkzeuge sind jetzt schwebende Fenster, daher ohne Wirkung.
function setToolsOpen() {}
["fach", "titel", "datum"].forEach(id => document.getElementById(id).addEventListener("input", scheduleSave));
document.getElementById("addText").onclick = () => addBlock({ type: "text", html: "" });
document.getElementById("addMath").onclick = () => addBlock({ type: "math", src: "" });
document.getElementById("addLogic").onclick = () => addBlock({ type: "logic" });
document.getElementById("addCode").onclick = () => addBlock({ type: "code", src: "" });
document.getElementById("addAsm").onclick = () => addBlock({ type: "asm", src: "" });
document.getElementById("addFile").onclick = () => {
  const scope = addTarget || blocksEl;
  const used = new Set([...scope.children].filter(x => x.classList.contains("file-block")).map(x => x._getData().name));
  let n = "daten.txt", k = 2;
  while (used.has(n)) n = "daten" + k++ + ".txt";
  addBlock({ type: "file", name: n, text: "" });
};
document.getElementById("addNumTable").onclick = () => {
  Tools.open("tabConv");
  const b = document.getElementById("ntBox");
  b.scrollIntoView({ behavior: "smooth", block: "nearest" });
  b.classList.remove("flash"); void b.offsetWidth; b.classList.add("flash");
};
document.getElementById("addDefine").onclick = () => addBlock({ type: "define" });
document.getElementById("addToc").onclick = () => {
  const el = makeBlock({ type: "toc" });
  blocksEl.prepend(el);
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  scheduleSave();
};
document.getElementById("addTable").onclick = () => addBlock({ type: "table" });
document.getElementById("addGraph").onclick = () => { const el = addBlock({ type: "graph" }); if (el && el._open) el._open(); };
document.getElementById("addPlot").onclick = () => { const el = addBlock({ type: "plot" }); if (el && el._focus) el._focus(); };
document.getElementById("addChart").onclick = () => {
  // Gibt es schon eine Tabelle mit Zahlen? Dann diese als Datenquelle vorschlagen
  const t = [...blocksEl.querySelectorAll(":scope > .table-block")].pop();
  const el = addBlock(t ? { type: "chart", chart: { src: "table:" + t.dataset.tid } } : { type: "chart" });
  if (el && el._focus) el._focus();
};
document.getElementById("addImage").onclick = () => addBlock({ type: "image" });
/* + Menü zum Einfügen mit Suche (für Mitschriften und Karteikarten) */
const AddMenu = (() => {
  const plus = document.getElementById("addPlus"), menu = document.getElementById("addMenu"), search = document.getElementById("addSearch");
  const home = document.getElementById("addBar");
  const items = [...menu.querySelectorAll(".add-item")], none = menu.querySelector(".add-none");
  const NOCARD = ["addToc"];
  const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss");
  let sel = 0, anchor = plus, closes = 0;
  const visible = () => items.filter(b => !b.hidden);
  function mark() { const v = visible(); items.forEach(b => b.classList.remove("sel")); if (v[sel]) { v[sel].classList.add("sel"); v[sel].scrollIntoView({ block: "nearest" }); } }
  function filter() {
    const words = norm(search.value).split(/\s+/).filter(Boolean);
    items.forEach(b => {
      const k = norm(b.dataset.k);
      b.hidden = (addTarget && NOCARD.includes(b.id)) || !words.every(w => k.split(" ").some(x => x.startsWith(w)) || k.includes(w));
    });
    none.hidden = visible().length > 0;
    sel = 0; mark();
  }
  function open(a, target) {
    close();
    closes++;
    anchor = a || plus;
    addTarget = target || null;
    anchor.parentNode.appendChild(menu);
    menu.hidden = false; anchor.classList.add("open");
    const r = anchor.getBoundingClientRect(), mr = document.getElementById("main").getBoundingClientRect();
    const below = Math.min(window.innerHeight, mr.bottom) - r.bottom;
    menu.classList.toggle("up", below < 380); menu.classList.toggle("down", below >= 380);
    search.value = ""; filter();
    search.focus();
  }
  function close() {
    if (menu.hidden) return;
    menu.hidden = true; anchor.classList.remove("open");
    // erst nach dem Einfügen zurücksetzen
    const n = ++closes;
    setTimeout(() => { if (menu.hidden && n === closes) { addTarget = null; if (menu.parentNode !== home) home.appendChild(menu); } }, 0);
  }
  const toggle = (a, target) => menu.hidden || anchor !== a ? open(a, target) : close();
  plus.onmousedown = e => e.preventDefault();
  plus.onclick = () => toggle(plus, null);
  search.addEventListener("input", filter);
  search.addEventListener("keydown", e => {
    const v = visible();
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (v.length) { sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + v.length) % v.length; mark(); } }
    else if (e.key === "Enter") { e.preventDefault(); if (v[sel]) v[sel].click(); }
    else if (e.key === "Escape") { e.preventDefault(); const a = anchor; close(); a.focus(); }
  });
  items.forEach(b => { b.addEventListener("click", close); b.addEventListener("mousemove", () => { sel = visible().indexOf(b); mark(); }); });
  document.addEventListener("mousedown", e => { if (!menu.hidden && !menu.contains(e.target) && !anchor.contains(e.target)) close(); });
  document.addEventListener("keydown", e => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && e.shiftKey && document.body.dataset.mode === "doc") { e.preventDefault(); e.stopPropagation(); menu.hidden ? (plus.scrollIntoView({ block: "center" }), open(plus, null)) : close(); }
  }, true);
  return { toggle, open, close };
})();
// Bilder irgendwo auf die Seite ziehen
document.getElementById("page").addEventListener("dragover", e => { if ([...e.dataTransfer.types].includes("Files")) e.preventDefault(); });
document.getElementById("page").addEventListener("drop", e => {
  const f = [...e.dataTransfer.files].find(f => f.type.startsWith("image/"));
  if (!f) return;
  e.preventDefault();
  readImage(f).then(src => { const el = addBlock({ type: "image", src, width: 75, caption: "" }); el.scrollIntoView({ block: "center" }); });
});
document.getElementById("addDraw").onclick = () => addBlock({ type: "draw", shapes: [], h: 400 });
