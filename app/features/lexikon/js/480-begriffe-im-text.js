"use strict";

/* ---------- Lexikon-Begriffe im Text erkennen ----------
   Markiert Begriffe aus dem Lexikon dezent (gepunktet unterstrichen) in Mitschriften und Gesetzestexten.
   Der Text selbst wird dabei nicht verändert (CSS Custom Highlight API). */
const TermMarks = (() => {
  const can = typeof CSS !== "undefined" && CSS.highlights && typeof Highlight === "function";
  let on = lsGet("mitschriften-lexmarks") !== "0";
  const zones = { doc: { items: [], byNode: new Map() }, law: { items: [], byNode: new Map() } };
  const SKIP = "a, button, select, option, label, input, textarea, code, pre, svg, style, script, [data-tex], .katex, .code-block, .math-edit, .text-bar, .table-bar, .img-bar, .draw-bar, .toc-bar, .block-bar, .pb-block, .margin-add, .gl-absacts, [contenteditable=false]";
  function collect(zone, units, ctx) {
    const z = zones[zone]; z.items = []; z.byNode = new Map();
    if (!on || !can) return;
    const m = Lexikon.matcher(ctx); if (!m) return;
    units.forEach(u => {
      const seen = new Set();
      const w = document.createTreeWalker(u, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) {
        const n = w.currentNode, pe = n.parentElement;
        if (!pe || pe.closest(SKIP) || !n.nodeValue.trim()) continue;
        Lexikon.findTerms(n.nodeValue, m).forEach(h => {
          if (seen.has(h.key)) return; seen.add(h.key);
          const r = new Range(); r.setStart(n, h.s); r.setEnd(n, h.e);
          const it = { r, key: h.key, n, s: h.s, e: h.e };
          z.items.push(it);
          if (!z.byNode.has(n)) z.byNode.set(n, []); z.byNode.get(n).push(it);
        });
      }
    });
  }
  function paint() {
    if (!can) return;
    const all = on ? zones.doc.items.concat(zones.law.items).map(x => x.r) : [];
    CSS.highlights.set("lexref", new Highlight(...all));
  }
  async function scanDoc() {
    try {
      await Lexikon.ready();
      const fach = (document.getElementById("fach") || {}).value || (current && current.fach) || "";
      collect("doc", document.body.dataset.mode === "doc" ? [...blocksEl.querySelectorAll(".block")] : [], { codes: Lexikon.codesOf(fach) });
      paint();
    } catch (e) { console.warn(e); }
  }
  async function scanLaw() {
    try {
      await Lexikon.ready();
      const body = document.getElementById("glexBody");
      const v = feat("Gesetze") && Gesetze._view ? Gesetze._view() : null;
      const units = document.getElementById("glex").hidden ? [] : [...body.querySelectorAll(".gl-abstext")];
      collect("law", units, { law: (v && v.id) || "gg" });
      paint();
    } catch (e) { console.warn(e); }
  }
  let tD = 0, tL = 0;
  const soonDoc = () => { clearTimeout(tD); tD = setTimeout(scanDoc, 600); };
  const soonLaw = () => { clearTimeout(tL); tL = setTimeout(scanLaw, 120); };
  new MutationObserver(soonDoc).observe(blocksEl, { childList: true, subtree: true, characterData: true });
  new MutationObserver(soonLaw).observe(document.getElementById("glexBody"), { childList: true, subtree: true });
  new MutationObserver(soonLaw).observe(document.getElementById("glex"), { attributes: true, attributeFilter: ["hidden"] });
  document.getElementById("fach") && document.getElementById("fach").addEventListener("input", soonDoc);

  /* Darüberfahren: Begriff unter der Maus finden */
  let cur = null, showT = 0, raf = 0, lx = 0, ly = 0;
  function hitAt(x, y) {
    let node, off;
    if (document.caretPositionFromPoint) { const c = document.caretPositionFromPoint(x, y); if (!c) return null; node = c.offsetNode; off = c.offset; }
    else if (document.caretRangeFromPoint) { const c = document.caretRangeFromPoint(x, y); if (!c) return null; node = c.startContainer; off = c.startOffset; }
    else return null;
    for (const z of [zones.doc, zones.law]) {
      const list = z.byNode.get(node); if (!list) continue;
      for (const it of list) {
        if (off < it.s || off > it.e) continue;
        if ([...it.r.getClientRects()].some(rc => x >= rc.left - 1 && x <= rc.right + 1 && y >= rc.top - 1 && y <= rc.bottom + 1)) return it;
      }
    }
    return null;
  }
  function onMove() {
    raf = 0;
    const tip = document.getElementById("tip");
    const el = document.elementFromPoint(lx, ly);
    if (!el || tip.contains(el)) return;
    const inZone = el.closest("#blocks, #glexBody") && !el.closest("a");
    const it = inZone ? hitAt(lx, ly) : null;
    if (it) {
      if (cur && cur.r === it.r) return;
      cur = it; clearTimeout(showT);
      showT = setTimeout(() => { if (cur === it) lexTip(it.key, it.r.getBoundingClientRect()); }, 180);
    } else if (cur) {
      cur = null; clearTimeout(showT);
      if (tip.classList.contains("tip-lex")) tipHideSoon();
    }
  }
  document.addEventListener("mousemove", e => { if (!on || !can) return; lx = e.clientX; ly = e.clientY; if (!raf) raf = requestAnimationFrame(onMove); }, { passive: true });

  function refresh() { soonDoc(); soonLaw(); }
  function toggle() { on = !on; lsSet("mitschriften-lexmarks", on ? "1" : "0"); if (!on) { zones.doc.items = []; zones.doc.byNode.clear(); zones.law.items = []; zones.law.byNode.clear(); paint(); } else { scanDoc(); scanLaw(); } }
  setTimeout(() => { const b = document.getElementById("lexMarks"); if (b) b.classList.toggle("on", on); refresh(); }, 0);
  return { refresh, toggle, on: () => on, supported: can, _zones: zones };
})();
