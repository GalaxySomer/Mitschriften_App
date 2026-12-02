"use strict";

/* ================= @-Erwähnung von Gesetzen im Text ================= */
const LawMention = (() => {
  let pop = null, st = null, hits = [], sel = 0, seq = 0;
  function el() {
    if (!pop) { pop = document.createElement("div"); pop.id = "lawMen"; document.body.appendChild(pop); pop.addEventListener("mousedown", e => e.preventDefault()); }
    return pop;
  }
  function editable(node) {
    const e = node && (node.nodeType === 1 ? node : node.parentElement);
    const ed = e && e.closest && e.closest("[contenteditable=true]");
    if (!ed || ed.closest("#glex, #lex, #ai, #term, .code-block, .math-edit, .table-block")) return null;
    if (ed.spellcheck === false || ed.getAttribute("spellcheck") === "false") return null;
    return ed;
  }
  function hide() { if (pop) pop.style.display = "none"; st = null; }
  async function check() {
    const s = getSelection();
    if (!s.rangeCount || !s.isCollapsed) return hide();
    const n = s.anchorNode, ed = editable(n);
    if (!ed || n.nodeType !== 3) return hide();
    const before = n.nodeValue.slice(0, s.anchorOffset);
    const m = before.match(/(^|[\s(„"])@([^@\n]{0,40})$/);
    if (!m || /\s{2}/.test(m[2]) || m[2].split(" ").length > 6) return hide();
    st = { node: n, end: s.anchorOffset, start: s.anchorOffset - m[2].length - 1, q: m[2], ed };
    const my = ++seq;
    const qs = m[2].trim();
    if (!qs) Gesetze.preload();
    hits = qs ? await Gesetze.mentionHits(qs) : [];
    if (my !== seq || !st) return;
    sel = 0; draw();
  }
  function draw() {
    const p = el(); p.innerHTML = "";
    if (!st.q.trim()) p.innerHTML = '<div class="lm-hint">Gesetz erwähnen: z. B. <b>@§ 48 VwVfG</b>, <b>@Art 20 Abs 3 GG</b>, <b>@§ 823 BGB</b> oder <b>@Rücknahme</b></div>';
    else if (!hits.length) p.innerHTML = '<div class="lm-hint">Keine Vorschrift gefunden.</div>';
    hits.forEach((h, k) => {
      const d = document.createElement("div"); d.className = "lm-it" + (k === sel ? " sel" : "");
      d.innerHTML = "<b>" + esc(h.label) + "</b>" + (h.sub ? ' <span class="lm-sub">' + esc(h.sub) + "</span>" : "");
      d.onclick = () => pick(k); p.appendChild(d);
    });
    if (hits.length) p.insertAdjacentHTML("beforeend", '<div class="lm-hint">↑↓ wählen · Enter oder Tab einfügen · Esc schließen</div>');
    const r = document.createRange(); r.setStart(st.node, st.start); r.setEnd(st.node, st.end);
    const b = r.getBoundingClientRect();
    p.style.display = "block";
    p.style.left = Math.max(6, Math.min(b.left, innerWidth - p.offsetWidth - 8)) + "px";
    p.style.top = (b.bottom + 6 + p.offsetHeight > innerHeight ? b.top - p.offsetHeight - 6 : b.bottom + 6) + "px";
  }
  function pick(k) {
    const h = hits[k]; if (!h || !st) return;
    const { node, start, end, ed } = st;
    hide();
    ed.focus();
    const r = document.createRange(); r.setStart(node, start); r.setEnd(node, Math.min(end, node.nodeValue.length));
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    document.execCommand("insertHTML", false, h.html + "&nbsp;");
    ed.dispatchEvent(new Event("input", { bubbles: true }));
  }
  document.addEventListener("input", e => { if (editable(e.target)) check(); else hide(); }, true);
  document.addEventListener("keydown", e => {
    if (!st || !pop || pop.style.display !== "block") return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (!hits.length) return; e.preventDefault(); e.stopImmediatePropagation(); sel = (sel + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length; draw(); }
    else if ((e.key === "Enter" || e.key === "Tab") && hits.length) { e.preventDefault(); e.stopImmediatePropagation(); pick(sel); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); hide(); }
  }, true);
  document.addEventListener("mousedown", e => { if (pop && !pop.contains(e.target)) hide(); }, true);
  document.addEventListener("selectionchange", () => { if (!st) return; const s = getSelection(); if (!s.rangeCount || s.anchorNode !== st.node) hide(); });
  return { _state: () => st, hide };
})();
