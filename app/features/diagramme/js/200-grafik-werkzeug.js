"use strict";

/* ================= Grafik-Werkzeug (Funktionsgrafiken wie in Wirtschaft/Mathe) ================= */
const GraphTool = (() => {
  const FONT = "Calibri, Carlito, 'Segoe UI', Arial, sans-serif";
  const INK = "#1f2933";
  const DASH = { solid: null, dash: "9 6", dot: "2 4", dashdot: "9 4 2 4" };
  const RATIOS = { "2:1": .5, "16:9": .5625, "3:2": .6667, "4:3": .75, "1:1": 1 };
  const W = 760;
  // Zahl in deutscher Schreibweise: „200.000“, „0,02“, „1.234,5“, aber auch „0.5“
  function parseDe(s) {
    s = String(s == null ? "" : s).trim().replace(/\s/g, "").replace(/[−–]/g, "-");
    if (!s) return NaN;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    return Number(s);
  }
  const fmt = (v, d) => Viz.num(v, d == null ? 4 : d);
  // Tausenderpunkte in Termen entfernen, z. B. 4.000 + 0,02x
  const prep = src => String(src).replace(/(^|[^\d.,])([1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?)(?![\d.])/g, (m, a, n) => a + String(parseDe(n)));
  function defaults() {
    return { title: "", titleBg: "#f6993f", bg: "#ffffff", frame: true, ratio: "3:2", fs: 14,
      ax: { style: "schule", x0: -5, x1: 5, y0: -4, y1: 6, xs: "", ys: "", xname: "x", yname: "y", grid: "fine", arrows: true, nums: true, zero: true },
      fns: [], xs: [], pts: [], areas: [], lines: [], notes: [] };
  }
  function normalize(g) {
    const d = defaults(), o = Object.assign(d, JSON.parse(JSON.stringify(g || {})));
    o.ax = Object.assign(defaults().ax, o.ax || {});
    ["fns", "xs", "pts", "areas", "lines", "notes"].forEach(k => { if (!Array.isArray(o[k])) o[k] = []; });
    return o;
  }
  /* ---------- Funktionen ---------- */
  function compileAll(st) {
    const others = {};
    return st.fns.map((fn, k) => {
      const sp = FnTerm.split(prep(fn.src || ""));
      const name = (fn.label || "").replace(/\s*\(\s*x\s*\)\s*$/, "").trim() || sp.name || "fghkpqrs"[k] || "f";
      try {
        if (!sp.body.trim()) throw new Error("leer");
        const raw = FnTerm.compile(prep(fn.src), others);
        if (sp.name) others[sp.name] = raw;
        const lo = isFinite(parseDe(fn.from)) ? parseDe(fn.from) : -Infinity, hi = isFinite(parseDe(fn.to)) ? parseDe(fn.to) : Infinity;
        const f = x => (x < lo || x > hi) ? NaN : raw(x);
        return { fn, name, f, ok: true };
      } catch (e) { return { fn, name, f: () => NaN, ok: false, err: e.message }; }
    });
  }
  function intersections(f, g, a, b) {
    const out = [], n = 2000, h = x => f(x) - g(x);
    let px = a, py = h(a);
    for (let k = 1; k <= n; k++) {
      const x = a + (b - a) * k / n, y = h(x);
      if (isFinite(py) && isFinite(y)) {
        if (y === 0) out.push(x);
        else if (py * y < 0) {
          let lo = px, hi = x;
          for (let i = 0; i < 70; i++) { const m = (lo + hi) / 2; (h(lo) * h(m) <= 0) ? hi = m : lo = m; }
          const xm = (lo + hi) / 2;
          if (Math.abs(h(xm)) < 1e-6 * (1 + Math.abs(f(xm)))) out.push(xm);
        }
      }
      px = x; py = y;
    }
    return out.filter((x, i) => i === 0 || Math.abs(x - out[i - 1]) > (b - a) / n * 2).map(x => +x.toPrecision(10));
  }
  /* ---------- Text mit Tief-/Hochstellung: K_A(x), x^2, K_{fix} ---------- */
  function rich(parent, x, y, str, o) {
    const fs = o.fs, t = Viz.svg("text", { x, y, "font-size": fs, fill: o.fill || INK, "text-anchor": o.anchor || "start", "font-weight": o.weight || null, "font-style": o.italic ? "italic" : null }, parent);
    let shift = 0, buf = "", i = 0;
    const s = String(str == null ? "" : str);
    const push = (txt, mode) => {
      if (!txt) return;
      const ts = Viz.svg("tspan", {}, t), target = mode === "sub" ? fs * .3 : mode === "sup" ? -fs * .42 : 0, dy = target - shift;
      if (dy) ts.setAttribute("dy", +dy.toFixed(2));
      if (mode) ts.setAttribute("font-size", +(fs * .72).toFixed(2));
      ts.textContent = txt; shift = target;
    };
    while (i < s.length) {
      const c = s[i];
      if ((c === "_" || c === "^") && i + 1 < s.length) {
        push(buf); buf = "";
        let arg;
        if (s[i + 1] === "{") { const j = s.indexOf("}", i + 2); arg = j < 0 ? s.slice(i + 2) : s.slice(i + 2, j); i = j < 0 ? s.length : j + 1; }
        else { arg = s[i + 1]; i += 2; }
        push(arg, c === "_" ? "sub" : "sup");
        continue;
      }
      buf += c; i++;
    }
    push(buf);
    return t;
  }
  let meas = null;
  function textW(str, fs, weight) {
    if (!meas) { meas = Viz.svg("svg", { width: 10, height: 10, style: "position:absolute;left:-9999px;top:-9999px;visibility:hidden", "font-family": FONT }); document.body.appendChild(meas); }
    const t = rich(meas, 0, 0, str, { fs, weight });
    let w = 0; try { w = t.getComputedTextLength(); } catch (e) {}
    t.remove();
    return w || String(str).length * fs * .55;
  }
  /* ---------- Zeichnen ---------- */
  function render(st0, opt) {
    opt = opt || {};
    const st = normalize(st0), A = st.ax, fs = +st.fs || 14;
    const H = Math.round(W * (RATIOS[st.ratio] || .6667));
    const pid = "gr" + uid();
    const svg = Viz.svg("svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: `0 0 ${W} ${H}`, width: W, height: H, "font-family": FONT, "font-size": fs, class: "gr-svg" });
    const x0 = +A.x0, x1 = +A.x1, y0 = +A.y0, y1 = +A.y1;
    Viz.svg("rect", { x: .5, y: .5, width: W - 1, height: H - 1, rx: 6, fill: st.bg || "#fff", stroke: st.frame ? "#c9ced6" : "none" }, svg);
    let top = 14;
    if (st.title) {
      const tw = textW(st.title, fs * 1.15, 600);
      Viz.svg("rect", { x: 14, y: 12, width: tw + 22, height: fs * 1.15 + 14, fill: st.titleBg || "#f6993f", rx: 2 }, svg);
      rich(svg, 25, 12 + fs * 1.15 + 3, st.title, { fs: fs * 1.15, weight: 600 });
      top = 12 + fs * 1.15 + 14 + 10;
    }
    const econ = A.style === "wirtschaft";
    const step = (lo, hi, str, target) => { const v = parseDe(str); return isFinite(v) && v > 0 && (hi - lo) / v <= 200 ? v : Viz.niceStep(hi - lo, target); };
    const ticksOf = (lo, hi, s) => { const out = []; for (let v = Math.ceil(lo / s - 1e-9) * s; v <= hi + s * 1e-9; v += s) out.push(Math.abs(v) < s * 1e-9 ? 0 : +v.toPrecision(12)); return out; };
    const sx = step(x0, x1, A.xs, 8), sy = step(y0, y1, A.ys, 6);
    const tx = ticksOf(x0, x1, sx), ty = ticksOf(y0, y1, sy);
    const ylabW = A.nums ? Math.max(0, ...ty.map(v => textW(fmt(v), fs * .9))) : 0;
    const L = econ ? 24 + ylabW + 10 : 16, R = 26, T = top + (A.yname ? fs * 1.4 : 6) + 10, B = econ ? (A.nums ? fs * 1.9 + 10 : 16) : 16;
    const pw = W - L - R, ph = H - T - B;
    const X = v => L + (v - x0) / (x1 - x0) * pw, Y = v => T + ph - (v - y0) / (y1 - y0) * ph;
    const IX = px => x0 + (px - L) / pw * (x1 - x0), IY = py => y0 + (T + ph - py) / ph * (y1 - y0);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const yA = econ ? Y(y0) : Y(clamp(0, y0, y1)), xA = econ ? X(x0) : X(clamp(0, x0, x1));
    const defs = Viz.svg("defs", {}, svg);
    const clip = Viz.svg("clipPath", { id: pid + "c" }, defs);
    Viz.svg("rect", { x: L, y: T, width: pw, height: ph }, clip);
    const cf = compileAll(st);
    // Gitter
    if (A.grid !== "none") {
      const g = Viz.svg("g", { stroke: INK }, svg);
      if (A.grid === "fine") {
        const fx = ticksOf(x0, x1, sx / 5), fy = ticksOf(y0, y1, sy / 5);
        fx.forEach(v => Viz.svg("line", { x1: X(v), x2: X(v), y1: T, y2: T + ph, "stroke-opacity": .06 }, g));
        fy.forEach(v => Viz.svg("line", { y1: Y(v), y2: Y(v), x1: L, x2: L + pw, "stroke-opacity": .06 }, g));
      }
      tx.forEach(v => Viz.svg("line", { x1: X(v), x2: X(v), y1: T, y2: T + ph, "stroke-opacity": .16 }, g));
      ty.forEach(v => Viz.svg("line", { y1: Y(v), y2: Y(v), x1: L, x2: L + pw, "stroke-opacity": .16 }, g));
    }
    // Flächen
    const ag = Viz.svg("g", { "clip-path": `url(#${pid}c)` }, svg);
    st.areas.forEach((ar, i) => {
      const fa = ar.a >= 0 && cf[ar.a] ? cf[ar.a].f : () => 0, fb = ar.b >= 0 && cf[ar.b] ? cf[ar.b].f : () => 0;
      let a = parseDe(ar.from), b = parseDe(ar.to);
      if (!isFinite(a)) a = x0; if (!isFinite(b)) b = x1;
      if (b < a) [a, b] = [b, a];
      const n = 300, up = [], dn = [];
      for (let k = 0; k <= n; k++) { const x = a + (b - a) * k / n, ya = fa(x), yb = fb(x); if (isFinite(ya) && isFinite(yb)) { up.push(X(x).toFixed(2) + " " + clamp(Y(ya), -H, 2 * H).toFixed(2)); dn.unshift(X(x).toFixed(2) + " " + clamp(Y(yb), -H, 2 * H).toFixed(2)); } }
      if (up.length < 2) return;
      const col = ar.color || "#e34948", op = ar.op == null ? .35 : +ar.op;
      let fill = col;
      if (ar.pat && ar.pat !== "solid") {
        const id = pid + "p" + i, sz = ar.pat === "dense" ? 5 : 8;
        const p = Viz.svg("pattern", { id, width: sz, height: sz, patternUnits: "userSpaceOnUse", patternTransform: ar.pat === "back" ? "rotate(-45)" : "rotate(45)" }, defs);
        Viz.svg("line", { x1: 0, y1: 0, x2: 0, y2: sz, stroke: col, "stroke-width": 1.8 }, p);
        if (ar.pat === "cross") Viz.svg("line", { x1: 0, y1: 0, x2: sz, y2: 0, stroke: col, "stroke-width": 1.8 }, p);
        fill = `url(#${id})`;
        if (op > 0 && ar.tint) Viz.svg("path", { d: "M" + up.concat(dn).join("L") + "Z", fill: col, "fill-opacity": op * .4 }, ag);
      }
      Viz.svg("path", { d: "M" + up.concat(dn).join("L") + "Z", fill, "fill-opacity": ar.pat && ar.pat !== "solid" ? 1 : op, "data-drag": "area:" + i }, ag);
      if (ar.label) rich(ag, X((a + b) / 2), Y((fa((a + b) / 2) + fb((a + b) / 2)) / 2) + fs * .35, ar.label, { fs, anchor: "middle", weight: 600 });
    });
    // Hilfslinien (senkrecht/waagrecht)
    const lg = Viz.svg("g", {}, svg);
    st.lines.forEach((ln, i) => {
      const v = parseDe(ln.v); if (!isFinite(v)) return;
      const col = ln.color || "#5f6b7a", at = { stroke: col, "stroke-width": ln.width || 1.5, "stroke-dasharray": DASH[ln.dash || "dash"] };
      if (ln.dir === "h") { if (v < y0 || v > y1) return; Viz.svg("line", Object.assign({ x1: L, x2: L + pw, y1: Y(v), y2: Y(v) }, at), lg); if (ln.label) rich(lg, L + pw - 4, Y(v) - 6, ln.label, { fs: fs * .9, anchor: "end", fill: col }); }
      else { if (v < x0 || v > x1) return; Viz.svg("line", Object.assign({ x1: X(v), x2: X(v), y1: T, y2: T + ph }, at), lg); if (ln.label) rich(lg, X(v) + 5, T + fs, ln.label, { fs: fs * .9, fill: col }); }
    });
    // Schnittpunkte und Punkte: Lot auf die Achsen
    const guides = Viz.svg("g", { stroke: INK, "stroke-width": 1.2, "stroke-dasharray": "3 4" }, svg);
    const marks = [];
    st.xs.forEach((s, i) => {
      const fa = cf[s.a], fb = s.b === -1 ? { f: () => 0, ok: true, name: "x-Achse" } : cf[s.b];
      if (!fa || !fb || !fa.ok || !fb.ok) return;
      intersections(fa.f, fb.f, x0, x1).forEach(x => { const y = fa.f(x); if (isFinite(y)) marks.push({ x, y, label: s.label, guides: s.guides, mark: s.mark !== false, color: s.color || INK, key: "xs:" + i, onX: s.onX }); });
    });
    st.pts.forEach((p, i) => { const x = parseDe(p.x), y = parseDe(p.y); if (isFinite(x) && isFinite(y)) marks.push({ x, y, label: p.label, guides: p.guides, mark: true, color: p.color || INK, key: "pt:" + i, onX: p.onX }); });
    marks.forEach(m => {
      if (!m.guides || m.x < x0 || m.x > x1 || m.y < y0 || m.y > y1) return;
      Viz.svg("line", { x1: X(m.x), x2: X(m.x), y1: Y(m.y), y2: yA }, guides);
      Viz.svg("line", { x1: X(m.x), x2: xA, y1: Y(m.y), y2: Y(m.y) }, guides);
    });
    // Funktionen
    const cg = Viz.svg("g", { "clip-path": `url(#${pid}c)`, fill: "none", "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
    cf.forEach((c, k) => {
      if (!c.ok) return;
      const N = 900; let d = "", pen = false, prev = null;
      for (let i = 0; i <= N; i++) {
        const x = x0 + (x1 - x0) * i / N; let y; try { y = c.f(x); } catch (e) { y = NaN; }
        if (!isFinite(y)) { pen = false; prev = null; continue; }
        const py = Y(y);
        if (prev !== null && Math.abs(py - prev) > ph * 1.5) pen = false;
        d += (pen ? "L" : "M") + X(x).toFixed(2) + " " + clamp(py, -2 * H, 3 * H).toFixed(2);
        pen = true; prev = py;
      }
      Viz.svg("path", { d, stroke: c.fn.color || Viz.SERIES[k % 8], "stroke-width": c.fn.width || 2, "stroke-dasharray": DASH[c.fn.dash || "solid"] }, cg);
    });
    // Achsen
    const axg = Viz.svg("g", { stroke: INK, "stroke-width": 1.4, fill: INK }, svg);
    const ext = A.arrows ? 16 : 0;
    Viz.svg("line", { x1: econ ? L : L, x2: L + pw + ext - (A.arrows ? 2 : 0), y1: yA, y2: yA }, axg);
    Viz.svg("line", { x1: xA, x2: xA, y1: T + ph, y2: T - ext + (A.arrows ? 2 : 0) }, axg);
    if (A.arrows) {
      Viz.svg("path", { d: `M${L + pw + ext} ${yA} l-10 -4.5 v9 z`, stroke: "none" }, axg);
      Viz.svg("path", { d: `M${xA} ${T - ext} l-4.5 10 h9 z`, stroke: "none" }, axg);
    }
    const tg = Viz.svg("g", { "font-size": fs * .9, fill: INK }, svg);
    tx.forEach(v => {
      if (v === 0 && !econ) return;
      if (econ && v === x0 && !A.zero) return;
      Viz.svg("line", { x1: X(v), x2: X(v), y1: yA - 4, y2: yA + 4, stroke: INK, "stroke-width": 1.2 }, tg);
      if (A.nums && !(econ && v === x0)) Viz.text(tg, X(v), yA + fs * .9 + 9, fmt(v), { "text-anchor": "middle", stroke: econ ? null : st.bg || "#fff", "stroke-width": econ ? null : 3, "paint-order": "stroke" });
    });
    ty.forEach(v => {
      if (v === 0 && !econ) return;
      if (econ && v === y0) return;
      Viz.svg("line", { x1: xA - 4, x2: xA + 4, y1: Y(v), y2: Y(v), stroke: INK, "stroke-width": 1.2 }, tg);
      if (A.nums) Viz.text(tg, xA - 8, Y(v) + fs * .32, fmt(v), { "text-anchor": "end", stroke: econ ? null : st.bg || "#fff", "stroke-width": econ ? null : 3, "paint-order": "stroke" });
    });
    if (A.nums && !econ && x0 < 0 && x1 > 0 && y0 < 0 && y1 > 0) Viz.text(tg, xA - 6, yA + fs * .9 + 6, "0", { "text-anchor": "end" });
    if (A.nums && econ && A.zero) Viz.text(tg, xA - 6, yA + fs * .9 + 6, fmt(y0 === 0 && x0 === 0 ? 0 : x0), { "text-anchor": "end" });
    if (A.yname) { const w = textW(A.yname, fs); const right = xA - 10 - w < 6; rich(svg, right ? xA + 10 : xA - 10, T - ext + fs * .55, A.yname, { fs, anchor: right ? "start" : "end" }); }
    if (A.xname) rich(svg, L + pw + ext - 4, yA - 10, A.xname, { fs, anchor: "end" });
    // Markierte Punkte
    const pg = Viz.svg("g", {}, svg);
    marks.forEach(m => {
      if (m.x < x0 || m.x > x1 || m.y < y0 || m.y > y1) return;
      if (m.mark) Viz.svg("circle", { cx: X(m.x), cy: Y(m.y), r: 4.5, fill: m.color, stroke: st.bg || "#fff", "stroke-width": 1.5 }, pg);
      if (m.label) { const lt = m.label.replace(/\{x\}/g, fmt(m.x, 3)).replace(/\{y\}/g, fmt(m.y, 3)), lw = textW(lt, fs), left = X(m.x) + 8 + lw > W - 6; rich(pg, left ? X(m.x) - 8 : X(m.x) + 8, Y(m.y) - 8, lt, { fs, fill: INK, anchor: left ? "end" : "start" }); }
      if (m.onX) { const s = fmt(m.x, 3); Viz.svg("rect", { x: X(m.x) - textW(s, fs * .9, 700) / 2 - 3, y: yA + 4, width: textW(s, fs * .9, 700) + 6, height: fs * 1.2, fill: st.bg || "#fff" }, pg); Viz.text(pg, X(m.x), yA + fs * .9 + 9, s, { "text-anchor": "middle", "font-weight": 700, "font-size": fs * .9 }); }
    });
    // Beschriftung der Funktionen
    const fl = Viz.svg("g", {}, svg);
    cf.forEach((c, k) => {
      if (!c.ok || !c.fn.label) return;
      let lx = parseDe(c.fn.lx); if (!isFinite(lx)) lx = x0 + (x1 - x0) * (.25 + .12 * k);
      let y = c.f(lx); if (!isFinite(y)) y = (y0 + y1) / 2;
      const ldy = isFinite(+c.fn.ldy) ? +c.fn.ldy : (k % 2 ? 22 : -12);
      const t = rich(fl, X(lx), clamp(Y(y) + ldy, T + fs, T + ph - 4), c.fn.label, { fs, fill: c.fn.lcolor || INK, anchor: "middle" });
      t.setAttribute("data-drag", "flab:" + k);
    });
    // Kästen mit Pfeilen
    const ng = Viz.svg("g", {}, svg);
    st.notes.forEach((n, i) => {
      let lines;
      if (n.kind === "werte") {
        const at = parseDe(n.at);
        const which = Array.isArray(n.fns) && n.fns.length ? n.fns : cf.map((_, k) => k);
        lines = isFinite(at) ? which.filter(k => cf[k] && cf[k].ok).map(k => { const y = cf[k].f(at); return cf[k].name + " (" + fmt(at, 4) + ") = " + (isFinite(y) ? fmt(+y.toFixed(n.dec == null ? 2 : +n.dec), n.dec == null ? 2 : +n.dec) : "–"); }) : ["x-Wert fehlt"];
      } else lines = String(n.text || "").split("\n");
      const nfs = n.fs || fs, lh = nfs * 1.55, pad = 9;
      const w = Math.max(30, ...lines.map(l => textW(l, nfs))) + pad * 2, h = lines.length * lh + pad * 2 - (lh - nfs * 1.2);
      let bx = parseDe(n.x), by = parseDe(n.y);
      if (!isFinite(bx)) bx = x0 + (x1 - x0) * .6; if (!isFinite(by)) by = y0 + (y1 - y0) * .9;
      const px = clamp(X(bx), 2, W - w - 2), py = clamp(Y(by), 2, H - h - 2);
      const g = Viz.svg("g", { "data-drag": "note:" + i, style: opt.edit ? "cursor:move" : null }, ng);
      // Pfeil
      let tgt = null;
      if (n.arrow && n.arrow !== "none") {
        if (n.arrow === "pt") { const ax = parseDe(n.ax), ay = parseDe(n.ay); if (isFinite(ax) && isFinite(ay)) tgt = [X(ax), Y(ay)]; }
        else { const k = +String(n.arrow).slice(1), c = cf[k]; const ax = n.kind === "werte" && !isFinite(parseDe(n.ax)) ? parseDe(n.at) : parseDe(n.ax); if (c && c.ok && isFinite(ax)) { const yy = c.f(ax); if (isFinite(yy)) tgt = [X(ax), Y(yy)]; } }
      }
      if (tgt) {
        const cx = px + w / 2, cy = py + h / 2, dx = tgt[0] - cx, dy = tgt[1] - cy;
        const s = Math.min(dx ? (w / 2) / Math.abs(dx) : Infinity, dy ? (h / 2) / Math.abs(dy) : Infinity);
        if (s < 1) {
          const sx0 = cx + dx * s, sy0 = cy + dy * s, len = Math.hypot(tgt[0] - sx0, tgt[1] - sy0), ux = (tgt[0] - sx0) / len, uy = (tgt[1] - sy0) / len;
          const ex = tgt[0] - ux * 3, ey = tgt[1] - uy * 3, hl = 11, hw = 4.5;
          Viz.svg("line", { x1: sx0, y1: sy0, x2: ex - ux * hl * .8, y2: ey - uy * hl * .8, stroke: INK, "stroke-width": 1.6 }, g);
          Viz.svg("path", { d: `M${ex} ${ey}L${ex - ux * hl - uy * hw} ${ey - uy * hl + ux * hw}L${ex - ux * hl + uy * hw} ${ey - uy * hl - ux * hw}Z`, fill: INK }, g);
        }
      }
      Viz.svg("rect", { x: px, y: py, width: w, height: h, fill: n.bg || "#f7e3a6", stroke: n.border ? INK : "none", rx: 2 }, g);
      lines.forEach((l, j) => rich(g, px + pad, py + pad + nfs * .95 + j * lh, l, { fs: nfs, fill: INK, weight: n.bold ? 600 : null }));
    });
    const map = { X, Y, IX, IY, L, T, pw, ph, W, H, x0, x1, y0, y1, cf };
    return { svg, map };
  }
  /* ---------- Export ---------- */
  function svgString(st) { const { svg } = render(st); return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(svg); }
  function pngBlob(st, scale) {
    return new Promise((res, rej) => {
      const { svg, map } = render(st);
      const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" }));
      const img = new Image();
      img.onload = () => { const c = document.createElement("canvas"); c.width = map.W * scale; c.height = map.H * scale; const x = c.getContext("2d"); x.scale(scale, scale); x.drawImage(img, 0, 0); URL.revokeObjectURL(url); c.toBlob(b => b ? res(b) : rej(new Error("Bild fehlgeschlagen")), "image/png"); };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Bild fehlgeschlagen")); };
      img.src = url;
    });
  }
  function save(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
  const fileName = st => ((st.title || "Grafik").replace(/[^\wäöüÄÖÜß -]+/g, "").trim().slice(0, 50) || "Grafik");
  function flash(t) {
    let d = document.getElementById("grToast");
    if (!d) { d = document.createElement("div"); d.id = "grToast"; document.body.appendChild(d); }
    d.textContent = t; d.classList.add("show"); clearTimeout(flash.t); flash.t = setTimeout(() => d.classList.remove("show"), 3200);
  }
  async function exportAs(st, kind) {
    try {
      if (kind === "svg") return save(new Blob([svgString(st)], { type: "image/svg+xml" }), fileName(st) + ".svg");
      const b = await pngBlob(st, 3);
      if (kind === "png") return save(b, fileName(st) + ".png");
      await navigator.clipboard.write([new ClipboardItem({ "image/png": b })]);
      flash("Grafik kopiert. Mit Strg+V z. B. in Word oder PowerPoint einfügen.");
    } catch (e) { flash("Ging nicht: " + e.message); }
  }

  /* ---------- Vorlagen ---------- */
  const TPL = {
    kvr: () => ({ title: "Graphische Bestimmung der kritischen Menge:", titleBg: "#f6993f", bg: "#fdd585", frame: true, ratio: "3:2", fs: 14,
      ax: { style: "wirtschaft", x0: 0, x1: 320000, y0: 0, y1: 11000, xs: "100.000", ys: "2.000", xname: "Kopien/Jahr", yname: "€/Jahr", grid: "none", arrows: true, nums: true, zero: false },
      fns: [{ src: "4.000 + 0,02x", label: "K_A(x)", color: INK, width: 1.6, dash: "solid", lx: "75.000", ldy: 26 },
        { src: "5.000 + 0,015x", label: "K_B(x)", color: INK, width: 1.6, dash: "solid", lx: "45.000", ldy: -16 }],
      xs: [{ a: 0, b: 1, guides: true, mark: false, label: "" }],
      areas: [{ a: 1, b: 0, from: "8.000", to: "120.000", color: "#e34948", pat: "hatch", op: .35 }],
      lines: [], pts: [],
      notes: [{ kind: "werte", at: "150.000", fns: [0, 1], dec: 0, x: "120.000", y: "10.600", arrow: "f1", ax: "165.000", bg: "#f7e3a6" },
        { kind: "werte", at: "250.000", fns: [0, 1], dec: 0, x: "248.000", y: "11.300", arrow: "f0", ax: "245.000", bg: "#f7e3a6" },
        { kind: "werte", at: "200.000", fns: [0, 1], dec: 0, x: "235.000", y: "6.700", arrow: "f0", ax: "205.000", bg: "#f7e3a6" }] }),
    bep: () => ({ title: "Gewinnschwelle (Break-even-Point)", titleBg: "#9cc9f0", bg: "#ffffff", frame: true, ratio: "3:2", fs: 14,
      ax: { style: "wirtschaft", x0: 0, x1: 200, y0: 0, y1: 10000, xs: "", ys: "", xname: "Menge x", yname: "€", grid: "major", arrows: true, nums: true, zero: true },
      fns: [{ src: "50x", label: "E(x)", color: "#1baf7a", width: 2.2, lx: "170", ldy: -14 }, { src: "2.000 + 30x", label: "K(x)", color: "#e34948", width: 2.2, lx: "170", ldy: 24 },
        { src: "2.000", label: "K_f", color: "#5f6b7a", width: 1.5, dash: "dash", lx: "20", ldy: -10 }],
      xs: [{ a: 0, b: 1, guides: true, mark: true, label: "BEP", onX: true }],
      areas: [{ a: 1, b: 0, from: "0", to: "100", color: "#e34948", pat: "hatch", op: .3, label: "" }, { a: 0, b: 1, from: "100", to: "200", color: "#1baf7a", pat: "hatch", op: .3 }],
      lines: [], pts: [],
      notes: [{ kind: "text", text: "Verlustzone", x: "15", y: "5.200", arrow: "none", bg: "#fde2e2" }, { kind: "text", text: "Gewinnzone", x: "150", y: "4.000", arrow: "none", bg: "#dcf5e9" }] }),
    markt: () => ({ title: "Marktgleichgewicht", titleBg: "#c9b8f2", bg: "#ffffff", frame: true, ratio: "4:3", fs: 14,
      ax: { style: "wirtschaft", x0: 0, x1: 100, y0: 0, y1: 12, xs: "", ys: "2", xname: "Menge", yname: "Preis in €", grid: "none", arrows: true, nums: true, zero: true },
      fns: [{ src: "10 - 0,1x", label: "Nachfrage", color: "#2a78d6", width: 2.2, lx: "85", ldy: -12 }, { src: "2 + 0,06x", label: "Angebot", color: "#eb6834", width: 2.2, lx: "85", ldy: -14 }],
      xs: [{ a: 0, b: 1, guides: true, mark: true, label: "GG({x} | {y})" }], areas: [], lines: [], pts: [], notes: [] }),
    schule: () => ({ title: "", titleBg: "#f6993f", bg: "#ffffff", frame: true, ratio: "4:3", fs: 14,
      ax: { style: "schule", x0: -4, x1: 5, y0: -3, y1: 5, xs: "1", ys: "1", xname: "x", yname: "y", grid: "fine", arrows: true, nums: true, zero: true },
      fns: [{ src: "0,5x^2 - x - 1,5", label: "f(x)", color: "#2a78d6", width: 2.2, lx: "-2,3", ldy: 0 }, { src: "0,5x + 1", label: "g(x)", color: "#eb6834", width: 2.2, lx: "2", ldy: -12 }],
      xs: [{ a: 0, b: -1, guides: false, mark: true, label: "N({x}|0)" }, { a: 0, b: 1, guides: true, mark: true, label: "S({x}|{y})" }],
      areas: [{ a: 1, b: 0, from: "-1,1926", to: "4,1926", color: "#1baf7a", pat: "solid", op: .18, label: "" }], lines: [], pts: [], notes: [] }),
    leer: () => ({ ax: { style: "wirtschaft", x0: 0, x1: 10, y0: 0, y1: 10, xs: "", ys: "", xname: "x", yname: "y", grid: "none", arrows: true, nums: true, zero: true }, fns: [] })
  };
  // Bereich der Schnittpunkte bei Flächen „zwischen den Schnittpunkten“ automatisch füllen
  function fitArea(st, ar) {
    const cf = compileAll(st), fa = ar.a >= 0 ? cf[ar.a] : null, fb = ar.b >= 0 ? cf[ar.b] : null;
    const f = fa && fa.ok ? fa.f : () => 0, g = fb && fb.ok ? fb.f : () => 0;
    const xs = intersections(f, g, +st.ax.x0, +st.ax.x1);
    if (xs.length >= 2) { ar.from = fmt(xs[0], 4); ar.to = fmt(xs[1], 4); }
    else if (xs.length === 1) { ar.from = fmt(+st.ax.x0, 4); ar.to = fmt(xs[0], 4); }
  }
  function fitView(st, axisToo) {
    const cf = compileAll(st), A = st.ax;
    let lo = Infinity, hi = -Infinity;
    cf.forEach(c => { if (!c.ok) return; for (let k = 0; k <= 300; k++) { const y = c.f(+A.x0 + (A.x1 - A.x0) * k / 300); if (isFinite(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); } } });
    if (!isFinite(lo)) return;
    if (A.style === "wirtschaft" && lo >= 0) lo = 0;
    const pad = (hi - lo || 1) * .12;
    const s = Viz.niceStep(hi - lo + pad, 6);
    A.y0 = A.style === "wirtschaft" && lo >= 0 ? 0 : Math.floor((lo - pad) / s) * s; A.y1 = Math.ceil((hi + pad) / s) * s;
    void axisToo;
  }
  return { render, normalize, defaults, exportAs, TPL, parseDe, fmt, compileAll, intersections, fitArea, fitView, W, RATIOS, DASH };
})();

/* ---------- Block in der Mitschrift (nur Anzeige, bearbeitet wird in Diaplot) ---------- */
function makeGraphBlock(data) {
  const el = blockShell("graph-block", "Funktionsgrafik");
  const st = GraphTool.normalize(data.graph || GraphTool.TPL.kvr());
  const view = document.createElement("div"); view.className = "graph-view viz-host";
  el.append(view);
  function draw() {
    view.innerHTML = "";
    const { svg, map } = GraphTool.render(st);
    view.appendChild(svg);
    // Werte beim Überfahren
    const tp = Viz.tip(view);
    svg.addEventListener("pointermove", e => {
      const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * map.W, py = (e.clientY - r.top) / r.height * map.H;
      if (px < map.L || px > map.L + map.pw || py < map.T || py > map.T + map.ph) return tp.hide();
      const x = map.IX(px);
      const rows = map.cf.filter(c => c.ok).map(c => { const y = c.f(x); return esc(c.name) + " = " + (isFinite(y) ? GraphTool.fmt(y, 3) : "–"); });
      tp.show("x = " + GraphTool.fmt(x, 3) + (rows.length ? "<br>" + rows.join("<br>") : ""), e.clientX - r.left, e.clientY - r.top);
    });
    svg.addEventListener("pointerleave", () => tp.hide());
  }
  draw();
  el._rerender = draw;
  el._getData = () => ({ type: "graph", graph: JSON.parse(JSON.stringify(st)) });
  el._focus = () => {};
  return el;
}
