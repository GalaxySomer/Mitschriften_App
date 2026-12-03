"use strict";

/* ================= Koordinatensystem und Diagramme ================= */
const Viz = (() => {
  // Farben für Reihen/Funktionen: feste Reihenfolge, nie zyklisch neu gemischt
  const SERIES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6", "#e34948"];
  const NS = "http://www.w3.org/2000/svg";
  function svg(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function text(parent, x, y, s, attrs) { const t = svg("text", Object.assign({ x, y }, attrs || {}), parent); t.textContent = s; return t; }
  function niceStep(range, target) {
    const raw = range / Math.max(1, target), p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
  }
  function ticks(a, b, target) {
    if (!(b > a)) return [a];
    const st = niceStep(b - a, target), out = [];
    for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + st * 1e-9; v += st) out.push(Math.abs(v) < st * 1e-9 ? 0 : v);
    return out;
  }
  function num(v, digits) {
    if (!isFinite(v)) return v > 0 ? "∞" : v < 0 ? "−∞" : "–";
    const r = Math.abs(v) < 1e-12 ? 0 : v;
    return r.toLocaleString("de-DE", { maximumFractionDigits: digits == null ? 4 : digits }).replace("-", "−");
  }
  function tip(host) {
    let t = host.querySelector(".viz-tip");
    if (!t) { t = document.createElement("div"); t.className = "viz-tip"; host.appendChild(t); }
    return {
      show(html, x, y) {
        t.innerHTML = html; t.style.display = "block";
        const W = host.clientWidth, w = t.offsetWidth;
        t.style.left = Math.max(4, Math.min(W - w - 4, x + 14)) + "px"; t.style.top = Math.max(4, y - t.offsetHeight - 10) + "px";
      },
      hide() { t.style.display = "none"; }
    };
  }
  return { SERIES, svg, text, ticks, niceStep, num, tip };
})();

/* Funktionsterme wie „f(x) = 2x² − 3sin(x)“ in eine JS-Funktion übersetzen */
const FnTerm = (() => {
  const FUN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, arcsin: Math.asin, acos: Math.acos, arccos: Math.acos, atan: Math.atan, arctan: Math.atan,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sqrt: Math.sqrt, wurzel: Math.sqrt, abs: Math.abs, betrag: Math.abs, ln: Math.log, log: Math.log10, lg: Math.log10, ld: Math.log2,
    exp: Math.exp, floor: Math.floor, ceil: Math.ceil, round: Math.round, sgn: Math.sign, sign: Math.sign };
  function split(src) {
    const m = String(src).match(/^\s*(?:([A-Za-z][\w']*)\s*\(\s*x\s*\)|y)\s*=\s*([\s\S]*)$/);
    return m ? { name: m[1] || "", body: m[2] } : { name: "", body: String(src) };
  }
  function compile(src, others) {
    let s = split(src).body.replace(/²/g, "^2").replace(/³/g, "^3").replace(/[·⋅×]/g, "*").replace(/[−–]/g, "-").replace(/÷|:/g, "/").replace(/π/g, "pi").replace(/√/g, "sqrt");
    const toks = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      let m;
      if ((m = s.slice(i).match(/^(\d+(?:[.,]\d+)?|[.,]\d+)/))) { toks.push({ k: "n", v: +m[0].replace(",", ".") }); i += m[0].length; continue; }
      if ((m = s.slice(i).match(/^[A-Za-zäöü][\w']*/))) {
        // „2x“, „xsin“: zusammengeschriebene Namen trennen (x, pi, e und Funktionsnamen)
        let w = m[0], out = [];
        while (w) {
          const fn = Object.keys(FUN).concat(Object.keys(others || {})).sort((a, b) => b.length - a.length).find(f => w.toLowerCase().startsWith(f.toLowerCase()) && (w.length === f.length || !/[a-z]/i.test(w[f.length]) || f.length > 1));
          if (fn && FUN[fn.toLowerCase()] && w.length >= fn.length) { out.push(fn.toLowerCase()); w = w.slice(fn.length); continue; }
          if (fn && others && others[fn]) { out.push(fn); w = w.slice(fn.length); continue; }
          if (/^pi/i.test(w)) { out.push("pi"); w = w.slice(2); continue; }
          if (w[0] === "x" || w[0] === "e") { out.push(w[0]); w = w.slice(1); continue; }
          throw new Error("Unbekannt: " + w);
        }
        out.forEach(v => toks.push({ k: "id", v }));
        i += m[0].length; continue;
      }
      if ("+-*/^()|".includes(c)) { toks.push({ k: c }); i++; continue; }
      throw new Error("Zeichen „" + c + "“ geht hier nicht");
    }
    let p = 0;
    const peek = () => toks[p];
    const expect = k => { if (!toks[p] || toks[p].k !== k) throw new Error("„" + k + "“ fehlt"); p++; };
    function expr() { let a = term(); while (peek() && (peek().k === "+" || peek().k === "-")) { const op = toks[p++].k, l = a, r = term(); a = op === "+" ? x => l(x) + r(x) : x => l(x) - r(x); } return a; }
    function term() {
      let a = unary();
      for (;;) {
        const t = peek();
        if (!t) break;
        if (t.k === "*" || t.k === "/") { p++; const l = a, r = unary(); a = t.k === "*" ? x => l(x) * r(x) : x => l(x) / r(x); }
        else if (t.k === "n" || t.k === "(" || t.k === "id" || (t.k === "|" && false)) { const l = a, r = power(); a = x => l(x) * r(x); }
        else break;
      }
      return a;
    }
    function unary() { if (peek() && peek().k === "-") { p++; const a = unary(); return x => -a(x); } if (peek() && peek().k === "+") { p++; return unary(); } return power(); }
    function power() { const b = prim(); if (peek() && peek().k === "^") { p++; const e = unary(); return x => Math.pow(b(x), e(x)); } return b; }
    function prim() {
      const t = toks[p++];
      if (!t) throw new Error("Term unvollständig");
      if (t.k === "n") { const v = t.v; return () => v; }
      if (t.k === "(") { const a = expr(); expect(")"); return a; }
      if (t.k === "|") { const a = expr(); expect("|"); return x => Math.abs(a(x)); }
      if (t.k === "id") {
        if (t.v === "x") return x => x;
        if (t.v === "pi") return () => Math.PI;
        if (t.v === "e") return () => Math.E;
        const f = FUN[t.v] || (others && others[t.v]);
        if (f) {
          let a;
          if (peek() && peek().k === "(") { p++; a = expr(); expect(")"); } else a = power();
          return x => f(a(x));
        }
      }
      throw new Error("Unerwartet: " + (t.v || t.k));
    }
    if (!toks.length) throw new Error("leer");
    const f = expr();
    if (p < toks.length) throw new Error("Unerwartet: " + (toks[p].v || toks[p].k));
    return f;
  }
  // Text für Anzeige: x^2 → x², * → ·
  function pretty(s) { return String(s).replace(/\^2(?![\d.])/g, "²").replace(/\^3(?![\d.])/g, "³").replace(/\*/g, "·").replace(/-/g, "−").replace(/\bpi\b/g, "π").replace(/sqrt/g, "√"); }
  return { compile, split, pretty };
})();

/* Punkte wie „A(1|2); B(-3|0,5)“ */
function parsePoints(s) {
  const out = [];
  String(s || "").replace(/([A-Za-zÄÖÜ][\w']*)?\s*\(\s*(-?[\d.,]+)\s*[|;]\s*(-?[\d.,]+)\s*\)/g, (_, n, a, b) => { out.push({ name: n || "", x: +a.replace(",", "."), y: +b.replace(",", ".") }); return ""; });
  return out;
}

/* ---------- Koordinatensystem ---------- */
function makePlotBlock(data) {
  const el = blockShell("plot-block", "Koordinatensystem");
  const st = Object.assign({ fns: ["x^2 - 2"], pts: "", x0: -5, x1: 5, y0: -4, y1: 6, grid: true, special: false, h: 360, title: "" }, JSON.parse(JSON.stringify(data.plot || {})));
  if (!Array.isArray(st.fns)) st.fns = [];
  const W = 720;
  const edit = document.createElement("div"); edit.className = "plot-edit no-print";
  const host = document.createElement("div"); host.className = "viz-host";
  const info = document.createElement("div"); info.className = "plot-info small";
  el.append(edit, host, info);
  const NAMES = ["f", "g", "h", "k", "p", "q", "r", "s"];
  let fnsCompiled = [];

  function compileAll() {
    const others = {};
    fnsCompiled = st.fns.map((src, k) => {
      const sp = FnTerm.split(src);
      const name = sp.name || NAMES[k] || "f" + (k + 1);
      const color = (Array.isArray(st.colors) && st.colors[k]) || Viz.SERIES[k % 8];   // eigene Farben aus Diaplot
      try { const f = FnTerm.compile(src, others); others[name] = f; return { name, body: sp.body.trim(), f, color, ok: true }; }
      catch (e) { return { name, body: sp.body.trim(), err: e.message, color, ok: false }; }
    });
  }
  function H() { return st.h || 360; }
  const X = x => (x - st.x0) / (st.x1 - st.x0) * W, Y = y => H() - (y - st.y0) / (st.y1 - st.y0) * H();
  const IX = px => st.x0 + px / W * (st.x1 - st.x0), IY = py => st.y0 + (H() - py) / H() * (st.y1 - st.y0);

  function specials(f) {
    const res = { zeros: [], ext: [] }, n = 800, dx = (st.x1 - st.x0) / n;
    let px = st.x0, py = f(px);
    const g = x => { const h = 1e-5 * Math.max(1, Math.abs(x)); return (f(x + h) - f(x - h)) / (2 * h); };
    let pd = g(px);
    for (let k = 1; k <= n; k++) {
      const x = st.x0 + k * dx, y = f(x), d = g(x);
      if (isFinite(py) && isFinite(y)) {
        if (y === 0) res.zeros.push(x);
        else if (py * y < 0 && Math.abs(y - py) < (st.y1 - st.y0) * 2) { let a = px, b = x; for (let it = 0; it < 60; it++) { const m = (a + b) / 2; (f(a) * f(m) <= 0) ? b = m : a = m; } res.zeros.push((a + b) / 2); }
      }
      if (isFinite(pd) && isFinite(d) && ((pd < 0 && d >= 0) || (pd > 0 && d <= 0)) && Math.abs(pd - d) < 1e6) {
        let a = px, b = x; for (let it = 0; it < 60; it++) { const m = (a + b) / 2; (g(a) * g(m) <= 0) ? b = m : a = m; }
        const xe = (a + b) / 2, ye = f(xe);
        if (isFinite(ye)) res.ext.push({ x: xe, y: ye, max: pd > 0 });
      }
      px = x; py = y; pd = d;
    }
    res.zeros = res.zeros.filter((z, i, a) => i === 0 || Math.abs(z - a[i - 1]) > dx * 2);
    return res;
  }

  /* Ein festes SVG, damit Ziehen mit der Maus nicht abreißt */
  const S = Viz.svg("svg", { class: "viz-svg plot-svg", role: "img" });
  host.appendChild(S); host.tabIndex = -1;
  const tp = Viz.tip(host);
  let hov = null, drag = null;
  const toLocal = e => { const r = S.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H(), r]; };
  S.addEventListener("pointermove", e => {
    if (drag || !hov) return;
    const [px, , r] = toLocal(e), h = hov.h;
    const tEl = e.target.getAttribute && e.target.getAttribute("data-tip");
    const x = IX(px);
    hov.hover.style.display = "";
    hov.vline.setAttribute("x1", px); hov.vline.setAttribute("x2", px);
    let html = tEl ? "<b>" + esc(tEl) + "</b><br>" : "";
    html += "x = " + Viz.num(x, 3);
    hov.shown.forEach((f, k) => {
      let y; try { y = f.f(x); } catch (er) { y = NaN; }
      const d = hov.dots[k];
      if (isFinite(y) && Y(y) >= -5 && Y(y) <= h + 5) { d.setAttribute("cx", px); d.setAttribute("cy", Y(y)); d.style.display = ""; } else d.style.display = "none";
      html += "<br><span class='viz-sw' style='background:" + f.color + "'></span>" + esc(f.name) + "(x) = " + (isFinite(y) ? Viz.num(y, 3) : "nicht definiert");
    });
    tp.show(html, e.clientX - r.left, e.clientY - r.top);
  });
  S.addEventListener("pointerleave", () => { if (hov) hov.hover.style.display = "none"; tp.hide(); });
  // Verschieben mit der Maus, Zoomen mit dem Mausrad (beim Bearbeiten) oder Strg+Rad
  S.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    el.classList.add("editing"); syncEdit();
    const r = S.getBoundingClientRect();
    drag = { x: e.clientX, y: e.clientY, v: [st.x0, st.x1, st.y0, st.y1], sx: (st.x1 - st.x0) / r.width, sy: (st.y1 - st.y0) / r.height, moved: false };
    S.setPointerCapture(e.pointerId);
  });
  S.addEventListener("pointermove", e => {
    if (!drag) return;
    if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 3) drag.moved = true;
    if (!drag.moved) return;
    tp.hide(); if (hov) hov.hover.style.display = "none";
    const dx = (e.clientX - drag.x) * drag.sx, dy = (e.clientY - drag.y) * drag.sy;
    st.x0 = drag.v[0] - dx; st.x1 = drag.v[1] - dx; st.y0 = drag.v[2] + dy; st.y1 = drag.v[3] + dy;
    schedule();
  });
  S.addEventListener("pointerup", () => { if (drag && drag.moved) { roundView(); syncEdit(); scheduleSave(); } drag = null; });
  S.addEventListener("wheel", e => {
    if (!(el.classList.contains("editing") || e.ctrlKey)) return;
    e.preventDefault();
    const [px, py] = toLocal(e);
    zoomAt(IX(px), IY(py), e.deltaY > 0 ? 1.15 : 1 / 1.15);
  }, { passive: false });
  function draw() {
    compileAll();
    const h = H(), s = S;
    s.innerHTML = "";
    s.setAttribute("viewBox", "0 0 " + W + " " + h);
    s.setAttribute("aria-label", "Koordinatensystem mit " + fnsCompiled.map(f => f.name + "(x) = " + f.body).join(", "));
    const gx = Viz.ticks(st.x0, st.x1, 10), gy = Viz.ticks(st.y0, st.y1, Math.max(4, Math.round(10 * h / W * 1.4)));
    const grid = Viz.svg("g", { class: "pl-grid" }, s);
    if (st.grid) {
      const sx = gx[1] - gx[0] || 1, sy = gy[1] - gy[0] || 1;
      // feines Gitter (Kästchen) zwischen den Haupt-Linien
      Viz.ticks(st.x0, st.x1, 10 * 5).forEach(v => { if (Math.abs((v / sx) - Math.round(v / sx)) > 1e-6) Viz.svg("line", { x1: X(v), x2: X(v), y1: 0, y2: h, class: "pl-minor" }, grid); });
      Viz.ticks(st.y0, st.y1, (gy.length) * 5).forEach(v => { if (Math.abs((v / sy) - Math.round(v / sy)) > 1e-6) Viz.svg("line", { y1: Y(v), y2: Y(v), x1: 0, x2: W, class: "pl-minor" }, grid); });
      gx.forEach(v => Viz.svg("line", { x1: X(v), x2: X(v), y1: 0, y2: h, class: "pl-major" }, grid));
      gy.forEach(v => Viz.svg("line", { y1: Y(v), y2: Y(v), x1: 0, x2: W, class: "pl-major" }, grid));
    }
    // Achsen mit Pfeilen
    const ax = Viz.svg("g", { class: "pl-axes" }, s);
    const yA = Math.min(h - 1, Math.max(1, Y(0))), xA = Math.min(W - 1, Math.max(1, X(0)));
    Viz.svg("line", { x1: 0, x2: W - 2, y1: yA, y2: yA }, ax);
    Viz.svg("line", { x1: xA, x2: xA, y1: h, y2: 2 }, ax);
    Viz.svg("path", { d: `M${W - 1} ${yA} l-9 -4.5 v9 z`, class: "pl-arrow" }, ax);
    Viz.svg("path", { d: `M${xA} 1 l-4.5 9 h9 z`, class: "pl-arrow" }, ax);
    Viz.text(ax, W - 6, yA - 8, "x", { class: "pl-axname", "text-anchor": "end" });
    Viz.text(ax, xA + 8, 14, "y", { class: "pl-axname" });
    const lab = Viz.svg("g", { class: "pl-ticks" }, s);
    const below = yA > h - 18;
    gx.forEach(v => { if (v === 0 || X(v) < 8 || X(v) > W - 18) return; Viz.svg("line", { x1: X(v), x2: X(v), y1: yA - 3, y2: yA + 3, class: "pl-tick" }, lab); Viz.text(lab, X(v), below ? yA - 7 : yA + 15, Viz.num(v), { "text-anchor": "middle" }); });
    const left = xA > W - 40;
    gy.forEach(v => { if (v === 0 || Y(v) < 10 || Y(v) > h - 6) return; Viz.svg("line", { y1: Y(v), y2: Y(v), x1: xA - 3, x2: xA + 3, class: "pl-tick" }, lab); Viz.text(lab, left ? xA + 6 : xA - 6, Y(v) + 4, Viz.num(v), { "text-anchor": left ? "start" : "end" }); });
    if (st.x0 < 0 && st.x1 > 0 && st.y0 < 0 && st.y1 > 0) Viz.text(lab, xA - 5, yA + 14, "0", { "text-anchor": "end" });
    // Funktionen
    const curves = Viz.svg("g", { class: "pl-curves" }, s);
    const N = 900, infoParts = [];
    fnsCompiled.forEach(fc => {
      if (!fc.ok) return;
      let d = "", pen = false, prevY = null;
      for (let k = 0; k <= N; k++) {
        const x = st.x0 + (st.x1 - st.x0) * k / N;
        let y; try { y = fc.f(x); } catch (e) { y = NaN; }
        const py = Y(y);
        if (!isFinite(y) || Math.abs(py) > h * 20 || (prevY !== null && Math.abs(py - prevY) > h * 1.5)) { pen = false; prevY = isFinite(y) ? py : null; if (!isFinite(y)) continue; }
        const cy = Math.max(-h * 2, Math.min(h * 3, py));
        d += (pen ? "L" : "M") + (k / N * W).toFixed(2) + " " + cy.toFixed(2);
        pen = true; prevY = py;
      }
      Viz.svg("path", { d, stroke: fc.color, class: "pl-curve" }, curves);
      if (st.special) {
        const sp = specials(fc.f);
        const mk = Viz.svg("g", { class: "pl-special" }, s);
        sp.zeros.forEach(z => Viz.svg("circle", { cx: X(z), cy: Y(0), r: 4.5, stroke: fc.color, "data-tip": "Nullstelle von " + fc.name + ": x ≈ " + Viz.num(z, 3) }, mk));
        sp.ext.forEach(e => Viz.svg("circle", { cx: X(e.x), cy: Y(e.y), r: 4.5, stroke: fc.color, "data-tip": (e.max ? "Hochpunkt" : "Tiefpunkt") + " von " + fc.name + ": (" + Viz.num(e.x, 3) + " | " + Viz.num(e.y, 3) + ")" }, mk));
        let y0; try { y0 = fc.f(0); } catch (e) {}
        if (isFinite(y0) && st.x0 <= 0 && st.x1 >= 0) Viz.svg("circle", { cx: X(0), cy: Y(y0), r: 4.5, stroke: fc.color, "data-tip": "y-Achsenabschnitt von " + fc.name + ": " + Viz.num(y0, 3) }, mk);
        const parts = [];
        if (sp.zeros.length) parts.push("Nullstellen x ≈ " + sp.zeros.map(z => Viz.num(z, 3)).join("; "));
        if (sp.ext.length) parts.push(sp.ext.map(e => (e.max ? "H" : "T") + "(" + Viz.num(e.x, 3) + " | " + Viz.num(e.y, 3) + ")").join(", "));
        if (isFinite(y0)) parts.push("Sy(0 | " + Viz.num(y0, 3) + ")");
        infoParts.push("<b style='color:" + fc.color + "'>●</b> " + esc(fc.name) + ": " + esc(parts.join(" · ") || "keine besonderen Punkte im Bereich"));
      }
    });
    // Punkte
    const pts = parsePoints(st.pts), pg = Viz.svg("g", { class: "pl-points" }, s);
    pts.forEach(pt => {
      Viz.svg("circle", { cx: X(pt.x), cy: Y(pt.y), r: 4.5, "data-tip": (pt.name || "Punkt") + "(" + Viz.num(pt.x) + " | " + Viz.num(pt.y) + ")" }, pg);
      if (pt.name) Viz.text(pg, X(pt.x) + 7, Y(pt.y) - 7, pt.name);
    });
    // Legende (Funktionsterme)
    const shown = fnsCompiled.filter(f => f.ok && f.body);
    if (shown.length) {
      const lg = Viz.svg("g", { class: "pl-legend" }, s);
      const lines = shown.map(f => f.name + "(x) = " + FnTerm.pretty(f.body));
      const w = Math.min(W - 20, 26 + Math.max(...lines.map(l => l.length)) * 7.4), lh = 19;
      Viz.svg("rect", { x: 8, y: 8, width: w, height: 8 + lh * lines.length, rx: 6, class: "pl-legbox" }, lg);
      lines.forEach((l, k) => { Viz.svg("line", { x1: 16, x2: 30, y1: 8 + 14 + k * lh - 4, y2: 8 + 14 + k * lh - 4, stroke: shown[k].color, "stroke-width": 3, "stroke-linecap": "round" }, lg); Viz.text(lg, 36, 8 + 14 + k * lh, l); });
    }
    if (st.title) Viz.text(s, W - 10, 18, st.title, { class: "pl-title", "text-anchor": "end" });
    // Fadenkreuz und Werte beim Überfahren
    const hover = Viz.svg("g", { class: "pl-hover" }, s);
    hov = { hover, shown, h, vline: Viz.svg("line", { y1: 0, y2: h, class: "pl-cross" }, hover), dots: shown.map(f => Viz.svg("circle", { r: 4, fill: f.color, class: "pl-dot" }, hover)) };
    hover.style.display = "none";
    info.innerHTML = infoParts.join("<br>") + fnsCompiled.filter(f => !f.ok && f.body).map(f => "<span class='plot-err'>⚠ " + esc(f.name) + ": " + esc(f.err) + "</span>").join("<br>");
  }
  let raf = 0;
  function schedule() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }
  function roundView() { const r = v => +v.toPrecision(6); st.x0 = r(st.x0); st.x1 = r(st.x1); st.y0 = r(st.y0); st.y1 = r(st.y1); }
  function zoomAt(cx, cy, k) {
    st.x0 = cx - (cx - st.x0) * k; st.x1 = cx + (st.x1 - cx) * k; st.y0 = cy - (cy - st.y0) * k; st.y1 = cy + (st.y1 - cy) * k;
    roundView(); schedule(); syncEdit(); scheduleSave();
  }
  function fitY() {
    compileAll();
    let lo = Infinity, hi = -Infinity;
    fnsCompiled.forEach(fc => { if (!fc.ok) return; const ys = []; for (let k = 0; k <= 400; k++) { let y; try { y = fc.f(st.x0 + (st.x1 - st.x0) * k / 400); } catch (e) {} if (isFinite(y)) ys.push(y); } ys.sort((a, b) => a - b); if (ys.length) { lo = Math.min(lo, ys[Math.floor(ys.length * .02)]); hi = Math.max(hi, ys[Math.ceil(ys.length * .98) - 1]); } });
    parsePoints(st.pts).forEach(p => { lo = Math.min(lo, p.y); hi = Math.max(hi, p.y); });
    if (!isFinite(lo)) { lo = -5; hi = 5; }
    if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * .1;
    st.y0 = +(Math.min(lo - pad, 0 < lo ? -pad : lo - pad)).toPrecision(4); st.y1 = +(hi + pad).toPrecision(4);
    if (lo > 0 && lo < (hi - lo)) st.y0 = -+(pad).toPrecision(3);
    roundView();
  }
  function equalScale() {
    const cy = (st.y0 + st.y1) / 2, half = (st.x1 - st.x0) * H() / W / 2;
    st.y0 = cy - half; st.y1 = cy + half; roundView();
  }

  /* Eingabe */
  function buildEdit() {
    edit.innerHTML = "";
    const fl = document.createElement("div"); fl.className = "plot-fns";
    st.fns.forEach((src, k) => {
      const row = document.createElement("div"); row.className = "plot-fn";
      const sp = FnTerm.split(src);
      const name = sp.name || NAMES[k] || "f" + (k + 1);
      row.innerHTML = "<span class='plot-sw'></span><span class='plot-fname'></span><input spellcheck='false' autocomplete='off'><button title='Funktion entfernen'>✕</button>";
      row.querySelector(".plot-sw").style.background = (Array.isArray(st.colors) && st.colors[k]) || Viz.SERIES[k % 8];
      row.querySelector(".plot-fname").textContent = name + "(x) =";
      const inp = row.querySelector("input");
      inp.value = sp.name ? sp.body.trim() : src;
      inp.placeholder = "z. B. 0,5x^2 - 2x + 1 oder sin(x)";
      inp.oninput = () => { st.fns[k] = sp.name ? sp.name + "(x) = " + inp.value : inp.value; schedule(); scheduleSave(); };
      inp.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); add(); } };
      row.querySelector("button").onclick = () => { st.fns.splice(k, 1); buildEdit(); draw(); scheduleSave(); };
      fl.appendChild(row);
    });
    const add = () => { if (st.fns.length >= 8) return; st.fns.push(""); buildEdit(); edit.querySelectorAll(".plot-fn input")[st.fns.length - 1].focus(); };
    const addB = document.createElement("button"); addB.textContent = "＋ Funktion"; addB.onclick = add; addB.disabled = st.fns.length >= 8;
    fl.appendChild(addB);
    const opts = document.createElement("div"); opts.className = "plot-opts";
    opts.innerHTML = `<label>Punkte <input class="pl-pts" placeholder="z. B. A(1|2); B(-3|0,5)" spellcheck="false"></label>
      <label>x von <input class="pl-n" data-k="x0"> bis <input class="pl-n" data-k="x1"></label>
      <label>y von <input class="pl-n" data-k="y0"> bis <input class="pl-n" data-k="y1"></label>
      <span class="plot-btns"><button data-a="fit" title="y-Bereich an die Funktionen anpassen">↕ Einpassen</button><button data-a="eq" title="Gleiche Einheit auf x- und y-Achse">1:1</button><button data-a="std" title="Zurück auf −10 bis 10">Standard</button><button data-a="in" title="Vergrößern">＋</button><button data-a="out" title="Verkleinern">−</button></span>
      <label><input type="checkbox" class="pl-grid"> Gitter</label>
      <label title="Nullstellen, Hoch-/Tiefpunkte und Schnittpunkt mit der y-Achse markieren"><input type="checkbox" class="pl-sp"> Besondere Punkte</label>
      <label>Höhe <select class="pl-h"><option value="260">klein</option><option value="360">mittel</option><option value="480">groß</option></select></label>
      <label>Titel <input class="pl-title-in" placeholder="optional"></label>`;
    edit.append(fl, opts);
    const q = c => opts.querySelector(c);
    q(".pl-pts").value = st.pts; q(".pl-pts").oninput = () => { st.pts = q(".pl-pts").value; schedule(); scheduleSave(); };
    q(".pl-title-in").value = st.title || ""; q(".pl-title-in").oninput = () => { st.title = q(".pl-title-in").value; schedule(); scheduleSave(); };
    opts.querySelectorAll(".pl-n").forEach(i => { i.onchange = () => { const v = parseFloat(i.value.replace(",", ".")); if (isFinite(v)) { st[i.dataset.k] = v; if (st.x1 <= st.x0 || st.y1 <= st.y0) { st[i.dataset.k] = NaN; } } if (!isFinite(st[i.dataset.k])) syncEdit(); else { draw(); scheduleSave(); } }; });
    q(".pl-grid").checked = st.grid; q(".pl-grid").onchange = () => { st.grid = q(".pl-grid").checked; draw(); scheduleSave(); };
    q(".pl-sp").checked = st.special; q(".pl-sp").onchange = () => { st.special = q(".pl-sp").checked; draw(); scheduleSave(); };
    q(".pl-h").value = String(st.h); q(".pl-h").onchange = () => { st.h = +q(".pl-h").value; draw(); scheduleSave(); };
    opts.querySelectorAll("[data-a]").forEach(b => b.onclick = () => {
      const a = b.dataset.a, cx = (st.x0 + st.x1) / 2, cy = (st.y0 + st.y1) / 2;
      if (a === "fit") fitY(); else if (a === "eq") equalScale(); else if (a === "std") { st.x0 = -10; st.x1 = 10; st.y0 = -10 * H() / W * 1.3; st.y1 = -st.y0; roundView(); }
      else if (a === "in") return zoomAt(cx, cy, 1 / 1.4); else if (a === "out") return zoomAt(cx, cy, 1.4);
      syncEdit(); draw(); scheduleSave();
    });
    syncEdit();
  }
  function syncEdit() { edit.querySelectorAll(".pl-n").forEach(i => { if (document.activeElement !== i) i.value = Viz.num(+st[i.dataset.k], 4).replace(/\./g, ""); }); }
  el.addEventListener("focusin", () => el.classList.add("editing"));
  host.addEventListener("click", () => { el.classList.add("editing"); });
  onBlur(el, () => el.classList.remove("editing"));
  // Restore (alte Werte bei ungültiger Eingabe)
  ["x0", "x1", "y0", "y1"].forEach(k => { if (!isFinite(st[k])) st[k] = { x0: -5, x1: 5, y0: -4, y1: 6 }[k]; });
  buildEdit();
  requestAnimationFrame(draw);
  draw();
  // weitere Angaben (z. B. Farben aus Diaplot) bleiben erhalten
  el._getData = () => ({ type: "plot", plot: Object.assign(JSON.parse(JSON.stringify(st)), { fns: st.fns.slice(), pts: st.pts, x0: st.x0, x1: st.x1, y0: st.y0, y1: st.y1, grid: st.grid, special: st.special, h: st.h, title: st.title }) });
  el._focus = () => { el.classList.add("editing"); const i = edit.querySelector(".plot-fn input"); if (i) i.focus(); };
  return el;
}

/* ---------- Diagramm ---------- */
const CHART_KINDS = [["col", "Säulen"], ["bar", "Balken"], ["line", "Linie"], ["pie", "Kreis"], ["scatter", "Punkte (Streudiagramm)"]];
function makeChartBlock(data) {
  const el = blockShell("chart-block", "Diagramm");
  const st = Object.assign({ kind: "col", src: "own", rows: [["", "Reihe 1"], ["A", "3"], ["B", "5"], ["C", "2"]], title: "", xlabel: "", ylabel: "", stacked: false, h: 320 }, JSON.parse(JSON.stringify(data.chart || {})));
  const W = 720;
  const edit = document.createElement("div"); edit.className = "chart-edit no-print";
  const host = document.createElement("div"); host.className = "viz-host";
  const note = document.createElement("div"); note.className = "plot-info small";
  el.append(edit, host, note);
  const P = v => typeof v === "number" ? v : (typeof Sheet !== "undefined" ? Sheet.parseNum(v) : parseFloat(String(v).replace(",", ".")));
  const colorOf = k => (Array.isArray(st.colors) && st.colors[k]) || Viz.SERIES[k % 8];   // eigene Farben aus Diaplot
  const strip = h => { const d = document.createElement("div"); d.innerHTML = h || ""; return d.textContent.trim(); };
  function tables() { const scope = el.parentNode || blocksEl; return [...scope.children].filter(x => x.classList && x.classList.contains("table-block")); }
  function rowsNow() {
    if (st.src && st.src.startsWith("table:")) {
      const t = tables().find(x => x.dataset.tid === st.src.slice(6));
      if (!t) return null;
      return t._values().map(r => r.map(v => v == null ? "" : typeof v === "number" ? v : strip(String(v))));
    }
    return st.rows;
  }
  function model() {
    const rows = rowsNow();
    if (!rows || !rows.length) return null;
    // Kopfzeile: erste Zeile mit Text in den Wertspalten
    const hasHead = rows[0].slice(1).some(v => v !== "" && P(v) == null) || rows[0].slice(1).every(v => v === "");
    const head = hasHead ? rows[0] : rows[0].map((_, i) => i ? "Reihe " + i : "");
    const body = (hasHead ? rows.slice(1) : rows).filter(r => r.some(v => v !== "" && v != null));
    const series = [];
    for (let c = 1; c < head.length; c++) {
      const vals = body.map(r => { const v = P(r[c]); return v == null || !isFinite(v) ? null : v; });
      if (vals.some(v => v != null)) series.push({ name: String(head[c] || "Reihe " + c).trim() || "Reihe " + c, vals, color: colorOf(series.length) });
    }
    const cats = body.map(r => String(r[0] ?? "").trim());
    const xnum = body.map(r => P(r[0]));
    return { cats, series, xnum, numericX: body.length > 0 && xnum.every(v => v != null && isFinite(v)) };
  }
  function draw() {
    host.innerHTML = "";
    const m = model(), h = st.h || 320;
    if (!m || !m.series.length) { host.innerHTML = '<div class="viz-empty">Keine Zahlen gefunden. ' + (st.src === "own" ? "Trage unten Werte ein." : "Die gewählte Tabelle braucht Zahlen ab der zweiten Spalte.") + "</div>"; return; }
    const s = Viz.svg("svg", { viewBox: "0 0 " + W + " " + h, class: "viz-svg chart-svg", role: "img", "aria-label": (st.title || "Diagramm") + ": " + m.series.map(x => x.name).join(", ") });
    host.appendChild(s);
    const tp = Viz.tip(host);
    const hoverTip = (elx, html) => {
      elx.addEventListener("pointermove", e => { const r = host.getBoundingClientRect(); tp.show(html, e.clientX - r.left, e.clientY - r.top); });
      elx.addEventListener("pointerleave", () => tp.hide());
    };
    let top = 12;
    if (st.title) { Viz.text(s, W / 2, 20, st.title, { class: "ch-title", "text-anchor": "middle" }); top = 34; }
    // Legende ab zwei Reihen
    if (m.series.length >= 2 && st.kind !== "pie") {
      const lg = Viz.svg("g", { class: "ch-legend" }, s);
      let x = 0; const items = m.series.map(se => { const w = 22 + se.name.length * 7; const it = { se, x, w }; x += w + 14; return it; });
      const off = Math.max(8, (W - x + 14) / 2);
      items.forEach(it => { Viz.svg("rect", { x: off + it.x, y: top, width: 12, height: 12, rx: 3, fill: it.se.color }, lg); Viz.text(lg, off + it.x + 18, top + 10.5, it.se.name); });
      top += 26;
    }
    if (st.kind === "pie") return pie(s, m, top, h, hoverTip);
    const horiz = st.kind === "bar";
    const L = horiz ? Math.min(160, 16 + Math.max(...m.cats.map(c => c.length)) * 7) : 54, R = 16, B = st.xlabel ? 46 : 30, T = top + 6 + (st.values && !horiz ? 8 : 0);
    const pw = W - L - R - (st.values && horiz ? 30 : 0), ph = h - T - B;
    const valLabels = Viz.svg("g", { class: "ch-vals" });   // Werte an den Säulen/Punkten (Diaplot: „Werte anzeigen“)
    // Wertebereich
    let lo = 0, hi = 0;
    const stack = st.stacked && (st.kind === "col" || st.kind === "bar");
    if (stack) m.cats.forEach((_, i) => { let p = 0, n = 0; m.series.forEach(se => { const v = se.vals[i] || 0; v >= 0 ? p += v : n += v; }); hi = Math.max(hi, p); lo = Math.min(lo, n); });
    else m.series.forEach(se => se.vals.forEach(v => { if (v != null) { hi = Math.max(hi, v); lo = Math.min(lo, v); } }));
    if (st.kind === "line" || st.kind === "scatter") { const all = m.series.flatMap(se => se.vals.filter(v => v != null)); lo = Math.min(...all); hi = Math.max(...all); if (lo > 0 && lo < (hi - lo) * .6) lo = 0; const pad = (hi - lo || 1) * .08; if (lo !== 0) lo -= pad; hi += pad; }
    if (hi === lo) hi = lo + 1;
    const vt = Viz.ticks(lo, hi, horiz ? 6 : Math.max(3, Math.round(ph / 50)));
    const vst = vt.length > 1 ? vt[1] - vt[0] : 1;
    if (vt[vt.length - 1] < hi - vst * 1e-9) vt.push(+(vt[vt.length - 1] + vst).toPrecision(12));
    if (vt[0] > lo + vst * 1e-9) vt.unshift(+(vt[0] - vst).toPrecision(12));
    lo = Math.min(lo, vt[0]); hi = Math.max(hi, vt[vt.length - 1]);
    const V = v => horiz ? L + (v - lo) / (hi - lo) * pw : T + ph - (v - lo) / (hi - lo) * ph;
    const g = Viz.svg("g", { class: "ch-grid" }, s);
    vt.forEach(v => {
      if (horiz) { Viz.svg("line", { x1: V(v), x2: V(v), y1: T, y2: T + ph, class: v === 0 ? "ch-base" : "" }, g); Viz.text(g, V(v), T + ph + 16, Viz.num(v), { "text-anchor": "middle" }); }
      else { Viz.svg("line", { x1: L, x2: L + pw, y1: V(v), y2: V(v), class: v === 0 ? "ch-base" : "" }, g); Viz.text(g, L - 8, V(v) + 4, Viz.num(v), { "text-anchor": "end" }); }
    });
    if (st.ylabel) Viz.text(s, horiz ? L + pw / 2 : 14, horiz ? h - 8 : T + ph / 2, st.ylabel, { class: "ch-axtitle", "text-anchor": "middle", transform: horiz ? null : "rotate(-90 14 " + (T + ph / 2) + ")" });
    if (st.xlabel) Viz.text(s, horiz ? 14 : L + pw / 2, horiz ? T + ph / 2 : h - 8, st.xlabel, { class: "ch-axtitle", "text-anchor": "middle", transform: horiz ? "rotate(-90 14 " + (T + ph / 2) + ")" : null });
    const n = m.cats.length;
    if (st.kind === "col" || st.kind === "bar") {
      const band = (horiz ? ph : pw) / n, inner = band * .72, gap = 2;
      const k = stack ? 1 : m.series.length, bw = Math.max(2, (inner - gap * (k - 1)) / k);
      const marks = Viz.svg("g", { class: "ch-marks" }, s);
      m.cats.forEach((c, i) => {
        const c0 = (horiz ? T : L) + band * i + (band - inner) / 2;
        let pos = 0, neg = 0;
        m.series.forEach((se, j) => {
          const v = se.vals[i]; if (v == null) return;
          let a, b;
          if (stack) { if (v >= 0) { a = pos; b = pos + v; pos = b; } else { a = neg; b = neg + v; neg = b; } } else { a = 0; b = v; }
          const p0 = V(a), p1 = V(b), off = stack ? 0 : j * (bw + gap);
          const isEnd = !stack || j === m.series.length - 1 || m.series.slice(j + 1).every(x => x.vals[i] == null || Math.sign(x.vals[i]) !== Math.sign(v));
          const d = barPath(horiz, c0 + off, bw, p0, p1, isEnd ? 4 : 0, stack && a !== 0 ? 2 : 0);
          const path = Viz.svg("path", { d, fill: se.color, class: "ch-bar" }, marks);
          hoverTip(path, "<b>" + esc(c) + "</b><br><span class='viz-sw' style='background:" + se.color + "'></span>" + esc(se.name) + ": " + Viz.num(v));
          if (st.values) {
            if (stack) Viz.text(valLabels, horiz ? (p0 + p1) / 2 : c0 + bw / 2, horiz ? c0 + bw / 2 + 4 : (p0 + p1) / 2 + 4, Viz.num(v), { "text-anchor": "middle", class: "ch-val in" });
            else if (horiz) Viz.text(valLabels, p1 + (v >= 0 ? 5 : -5), c0 + off + bw / 2 + 4, Viz.num(v), { "text-anchor": v >= 0 ? "start" : "end", class: "ch-val" });
            else Viz.text(valLabels, c0 + off + bw / 2, p1 + (v >= 0 ? -5 : 13), Viz.num(v), { "text-anchor": "middle", class: "ch-val" });
          }
        });
        if (horiz) Viz.text(s, L - 8, c0 + inner / 2 + 4, c, { class: "ch-cat", "text-anchor": "end" });
        else Viz.text(s, c0 + inner / 2, T + ph + 16, c.length > Math.max(4, band / 7) ? c.slice(0, Math.max(3, Math.floor(band / 7) - 1)) + "…" : c, { class: "ch-cat", "text-anchor": "middle" });
      });
      s.appendChild(valLabels);
      return;
    }
    // Linie / Punkte
    const numX = m.numericX && (st.kind === "scatter" || n > 1);
    let xl = 0, xh = 1;
    if (numX) { xl = Math.min(...m.xnum); xh = Math.max(...m.xnum); if (xl === xh) { xl -= 1; xh += 1; } }
    const xt = numX ? Viz.ticks(xl, xh, 8) : null;
    if (numX) { xl = Math.min(xl, xt[0]); xh = Math.max(xh, xt[xt.length - 1]); }
    const XP = i => numX ? L + (m.xnum[i] - xl) / (xh - xl) * pw : L + pw * (i + 0.5) / n;
    if (numX) xt.forEach(v => Viz.text(s, L + (v - xl) / (xh - xl) * pw, T + ph + 16, Viz.num(v), { class: "ch-cat", "text-anchor": "middle" }));
    else { const every = Math.ceil(n / Math.max(1, Math.floor(pw / 60))); m.cats.forEach((c, i) => { if (i % every === 0) Viz.text(s, XP(i), T + ph + 16, c, { class: "ch-cat", "text-anchor": "middle" }); }); }
    const marks = Viz.svg("g", { class: "ch-marks" }, s);
    m.series.forEach(se => {
      if (st.kind === "line") {
        let d = "", pen = false;
        const idx = m.cats.map((_, i) => i).sort((a, b) => numX ? m.xnum[a] - m.xnum[b] : a - b);
        idx.forEach(i => { const v = se.vals[i]; if (v == null) { pen = false; return; } d += (pen ? "L" : "M") + XP(i).toFixed(1) + " " + V(v).toFixed(1); pen = true; });
        Viz.svg("path", { d, stroke: se.color, class: "ch-line" }, marks);
      }
      se.vals.forEach((v, i) => { if (v == null) return; const c = Viz.svg("circle", { cx: XP(i), cy: V(v), r: st.kind === "line" ? 4 : 5, fill: se.color, class: "ch-dot" }, marks); hoverTip(c, "<b>" + esc(numX ? Viz.num(m.xnum[i]) : m.cats[i]) + "</b><br><span class='viz-sw' style='background:" + se.color + "'></span>" + esc(se.name) + ": " + Viz.num(v)); if (st.values) Viz.text(valLabels, XP(i), V(v) - 9, Viz.num(v), { "text-anchor": "middle", class: "ch-val" }); });
    });
    s.appendChild(valLabels);
  }
  function barPath(horiz, c0, bw, p0, p1, r, inset) {
    const lo = Math.min(p0, p1), hiP = Math.max(p0, p1), len = hiP - lo;
    r = Math.min(r, bw / 2, len);
    if (horiz) {
      const toRight = p1 >= p0, x0 = toRight ? p0 + inset : p0 - inset, x1 = p1, y0 = c0, y1 = c0 + bw;
      if (!r) return `M${x0} ${y0}H${x1}V${y1}H${x0}Z`;
      return toRight ? `M${x0} ${y0}H${x1 - r}Q${x1} ${y0} ${x1} ${y0 + r}V${y1 - r}Q${x1} ${y1} ${x1 - r} ${y1}H${x0}Z`
        : `M${x0} ${y0}H${x1 + r}Q${x1} ${y0} ${x1} ${y0 + r}V${y1 - r}Q${x1} ${y1} ${x1 + r} ${y1}H${x0}Z`;
    }
    const up = p1 <= p0, y0 = up ? p0 - inset : p0 + inset, y1 = p1, x0 = c0, x1 = c0 + bw;
    if (!r) return `M${x0} ${y0}V${y1}H${x1}V${y0}Z`;
    return up ? `M${x0} ${y0}V${y1 + r}Q${x0} ${y1} ${x0 + r} ${y1}H${x1 - r}Q${x1} ${y1} ${x1} ${y1 + r}V${y0}Z`
      : `M${x0} ${y0}V${y1 - r}Q${x0} ${y1} ${x0 + r} ${y1}H${x1 - r}Q${x1} ${y1} ${x1} ${y1 - r}V${y0}Z`;
  }
  function pie(s, m, top, h, hoverTip) {
    const se = m.series[0];
    let items = m.cats.map((c, i) => ({ c, v: se.vals[i] })).filter(x => x.v != null && x.v > 0);
    if (items.length > 8) { const rest = items.slice(7).reduce((a, x) => a + x.v, 0); items = items.slice(0, 7).concat({ c: "Andere", v: rest }); }
    const sum = items.reduce((a, x) => a + x.v, 0);
    if (!sum) return;
    const cx = W / 2, cy = top + (h - top) / 2, R = Math.min((h - top) / 2 - 22, 150);
    let a = -Math.PI / 2;
    const g = Viz.svg("g", { class: "ch-pie" }, s);
    items.forEach((it, k) => {
      const da = it.v / sum * Math.PI * 2, a2 = a + da, col = colorOf(k);
      const p = (ang, r) => [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r];
      const [x1, y1] = p(a, R), [x2, y2] = p(a2, R);
      const d = items.length === 1 ? `M${cx - R} ${cy}A${R} ${R} 0 1 1 ${cx + R} ${cy}A${R} ${R} 0 1 1 ${cx - R} ${cy}Z` : `M${cx} ${cy}L${x1} ${y1}A${R} ${R} 0 ${da > Math.PI ? 1 : 0} 1 ${x2} ${y2}Z`;
      const path = Viz.svg("path", { d, fill: col, class: "ch-slice" }, g);
      const pct = Viz.num(it.v / sum * 100, 1) + " %";
      hoverTip(path, "<b>" + esc(it.c) + "</b><br>" + Viz.num(it.v) + " (" + pct + ")");
      const mid = (a + a2) / 2, [lx, ly] = p(mid, R + 14), right = Math.cos(mid) >= 0;
      if (da > 0.12) {
        Viz.svg("line", { x1: p(mid, R + 2)[0], y1: p(mid, R + 2)[1], x2: lx, y2: ly, class: "ch-leader" }, g);
        Viz.text(g, lx + (right ? 4 : -4), ly + 4, it.c + " " + (st.values ? Viz.num(it.v) + " · " : "") + pct, { "text-anchor": right ? "start" : "end", class: "ch-plabel" });
      }
      a = a2;
    });
    if (m.series.length > 1) Viz.text(s, W / 2, h - 6, "Kreisdiagramm zeigt nur die erste Reihe: " + se.name, { class: "ch-note", "text-anchor": "middle" });
  }

  /* Eingabe */
  function buildEdit() {
    edit.innerHTML = `<div class="chart-row">
        <label>Art <select class="ch-kind">${CHART_KINDS.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label>
        <label>Daten <select class="ch-src"></select></label>
        <label class="ch-stackl"><input type="checkbox" class="ch-stack"> gestapelt</label>
        <label>Höhe <select class="ch-h"><option value="240">klein</option><option value="320">mittel</option><option value="440">groß</option></select></label></div>
      <div class="chart-row"><label>Titel <input class="ch-t" placeholder="optional"></label><label class="ch-axl">x-Achse <input class="ch-x" placeholder="optional"></label><label class="ch-axl">y-Achse <input class="ch-y" placeholder="optional"></label></div>
      <div class="ch-own"><div class="small">Eine Zeile pro Kategorie, Werte mit <b>;</b> trennen. Die erste Zeile enthält die Namen der Reihen. Daten aus Excel kannst du direkt einfügen.</div><textarea class="ch-data" rows="5" spellcheck="false"></textarea></div>`;
    const q = c => edit.querySelector(c);
    q(".ch-kind").value = st.kind;
    const srcSel = q(".ch-src");
    const fillSrc = () => {
      srcSel.innerHTML = '<option value="own">Eigene Werte</option>' + tables().map((t, k) => { const r = t._getData().rows[0] || []; return `<option value="table:${t.dataset.tid}">Tabelle ${k + 1}: ${esc(r.map(strip).filter(Boolean).slice(0, 3).join(", ").slice(0, 40))}</option>`; }).join("");
      if (st.src !== "own" && !srcSel.querySelector(`option[value="${CSS.escape(st.src)}"]`)) srcSel.insertAdjacentHTML("beforeend", `<option value="${esc(st.src)}">(Tabelle nicht gefunden)</option>`);
      srcSel.value = st.src;
    };
    fillSrc(); srcSel.addEventListener("focus", fillSrc); srcSel.addEventListener("mousedown", fillSrc);
    const syncVis = () => { q(".ch-own").hidden = st.src !== "own"; q(".ch-stackl").hidden = !(st.kind === "col" || st.kind === "bar"); edit.querySelectorAll(".ch-axl").forEach(x => x.hidden = st.kind === "pie"); };
    q(".ch-kind").onchange = () => { st.kind = q(".ch-kind").value; syncVis(); draw(); scheduleSave(); };
    srcSel.onchange = () => { st.src = srcSel.value; syncVis(); draw(); scheduleSave(); };
    q(".ch-stack").checked = !!st.stacked; q(".ch-stack").onchange = () => { st.stacked = q(".ch-stack").checked; draw(); scheduleSave(); };
    q(".ch-h").value = String(st.h); q(".ch-h").onchange = () => { st.h = +q(".ch-h").value; draw(); scheduleSave(); };
    [["ch-t", "title"], ["ch-x", "xlabel"], ["ch-y", "ylabel"]].forEach(([c, k]) => { q("." + c).value = st[k] || ""; q("." + c).oninput = () => { st[k] = q("." + c).value; draw(); scheduleSave(); }; });
    const ta = q(".ch-data");
    ta.value = st.rows.map(r => r.join("; ")).join("\n");
    ta.oninput = () => { st.rows = ta.value.split("\n").filter(l => l.trim()).map(l => l.split(/\t|;/).map(x => x.trim())); draw(); scheduleSave(); };
    syncVis();
  }
  el.addEventListener("focusin", () => el.classList.add("editing"));
  host.addEventListener("click", () => el.classList.add("editing"));
  onBlur(el, () => el.classList.remove("editing"));
  const onTable = e => { if (!el.isConnected) return; if (st.src === "table:" + e.detail) draw(); };
  document.addEventListener("mitschriften-table", onTable);
  buildEdit();
  draw();
  requestAnimationFrame(() => { draw(); });
  // weitere Angaben (z. B. Farben und Wertebeschriftung aus Diaplot) bleiben erhalten
  el._getData = () => ({ type: "chart", chart: Object.assign(JSON.parse(JSON.stringify(st)), { kind: st.kind, src: st.src, rows: st.rows.map(r => r.slice()), title: st.title, xlabel: st.xlabel, ylabel: st.ylabel, stacked: st.stacked, h: st.h }) });
  el._rows = rowsNow;   // aktuelle Werte (auch aus einer verknüpften Tabelle), z. B. für Diaplot
  el._focus = () => { el.classList.add("editing"); const t = edit.querySelector(".ch-data"); if (t) t.focus(); };
  return el;
}
