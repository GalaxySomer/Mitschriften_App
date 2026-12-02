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

/* ---------- Block in der Mitschrift ---------- */
function makeGraphBlock(data) {
  const el = blockShell("graph-block", "Grafik");
  let st = GraphTool.normalize(data.graph || GraphTool.TPL.kvr());
  const bar = document.createElement("div"); bar.className = "graph-bar no-print";
  bar.innerHTML = '<button data-a="edit" class="primary">✎ Grafik bearbeiten</button><button data-a="png" title="Als PNG-Bild speichern">⬇ PNG</button><button data-a="svg" title="Als SVG speichern (verlustfrei skalierbar)">⬇ SVG</button><button data-a="copy" title="Als Bild in die Zwischenablage">⧉ Kopieren</button>';
  const view = document.createElement("div"); view.className = "graph-view viz-host";
  el.append(view, bar);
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
    svg.addEventListener("dblclick", () => open());
  }
  function open() { GraphEditor.open(st, ns => { st = ns; draw(); scheduleSave(); }); }
  bar.addEventListener("click", e => {
    const a = e.target.dataset.a; if (!a) return;
    if (a === "edit") open(); else GraphTool.exportAs(st, a);
  });
  draw();
  el._rerender = draw;
  el._open = open;
  el._getData = () => ({ type: "graph", graph: JSON.parse(JSON.stringify(st)) });
  el._focus = () => { bar.querySelector("button").focus(); };
  return el;
}

/* ---------- Werkzeug-Fenster ---------- */
const GraphEditor = (() => {
  let dlg = null, st = null, done = null, hist = [], fut = [], pending = 0, openSec = new Set(["vorl", "allg", "achs", "fns"]);
  const P = GraphTool.parseDe, F = v => (v === "" || v == null || !isFinite(P(v))) ? (v == null ? "" : String(v)) : GraphTool.fmt(P(v), 6);
  function build() {
    dlg = document.createElement("div"); dlg.id = "grDlg";
    dlg.innerHTML = `<div class="gr-box" role="dialog" aria-label="Grafik-Werkzeug">
      <div class="gr-head"><b>📐 Grafik-Werkzeug</b><span class="gr-hint small">Kästen und Beschriftungen in der Vorschau mit der Maus verschieben · leere Fläche ziehen = verschieben · Mausrad = zoomen</span><span class="ab-spacer"></span>
        <button data-a="undo" title="Rückgängig (Strg+Z)">↶</button><button data-a="redo" title="Wiederholen (Strg+Y)">↷</button>
        <button data-a="png">⬇ PNG</button><button data-a="svg">⬇ SVG</button><button data-a="copy">⧉ Kopieren</button><button data-a="close" class="primary">Fertig</button></div>
      <div class="gr-body"><div class="gr-side"></div><div class="gr-main"><div class="gr-prev viz-host"></div><div class="gr-status small"></div></div></div></div>`;
    document.body.appendChild(dlg);
    window.addEventListener("resize", () => { if (dlg.classList.contains("open")) fit(); });
    dlg.querySelector(".gr-head").addEventListener("click", e => {
      const a = e.target.dataset.a; if (!a) return;
      if (a === "close") close(); else if (a === "undo") undo(); else if (a === "redo") redo(); else GraphTool.exportAs(st, a);
    });
    dlg.addEventListener("keydown", e => {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y" && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { e.preventDefault(); redo(); }
    });
    preview();
  }
  function open(data, cb) {
    if (!dlg) build();
    st = GraphTool.normalize(data); done = cb; hist = [JSON.stringify(st)]; fut = [];
    dlg.classList.add("open");
    side(); draw(); requestAnimationFrame(fit);
    setTimeout(() => dlg.querySelector(".gr-head [data-a=close]").focus(), 0);
  }
  function close() { if (!dlg || !dlg.classList.contains("open")) return; commitNow(); dlg.classList.remove("open"); if (done) done(GraphTool.normalize(st)); done = null; }
  // Änderungen: Vorschau sofort, Verlauf gebündelt
  let raf = 0;
  function changed(rebuildSide) {
    if (rebuildSide) side();
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); });
    clearTimeout(pending); pending = setTimeout(commitNow, 450);
  }
  function commitNow() { clearTimeout(pending); const s = JSON.stringify(st); if (hist[hist.length - 1] !== s) { hist.push(s); if (hist.length > 80) hist.shift(); fut = []; } if (done) done(GraphTool.normalize(st)); }
  function undo() { commitNow(); if (hist.length < 2) return; fut.push(hist.pop()); st = JSON.parse(hist[hist.length - 1]); side(); draw(); if (done) done(GraphTool.normalize(st)); }
  function redo() { if (!fut.length) return; const s = fut.pop(); hist.push(s); st = JSON.parse(s); side(); draw(); if (done) done(GraphTool.normalize(st)); }

  /* Vorschau mit Ziehen */
  let map = null, drag = null;
  function draw() {
    const host = dlg.querySelector(".gr-prev");
    const old = host.querySelector("svg");
    const r = GraphTool.render(st, { edit: true });
    map = r.map;
    if (old) old.replaceWith(r.svg); else host.prepend(r.svg);
    fit();
    const errs = map.cf.filter(c => !c.ok && c.fn.src).map(c => "⚠ " + c.name + ": " + c.err);
    dlg.querySelector(".gr-status").dataset.err = errs.join(" · ");
    status();
  }
  function fit() {
    const host = dlg.querySelector(".gr-prev"), svg = host.querySelector("svg");
    if (!svg || !map) return;
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    const k = Math.min(w / map.W, h / map.H, 1.6);
    svg.style.width = Math.floor(map.W * k) + "px"; svg.style.height = Math.floor(map.H * k) + "px";
  }
  function status(x, y) {
    const s = dlg.querySelector(".gr-status");
    const err = s.dataset.err;
    if (x == null) { s.innerHTML = err ? "<span class='plot-err'>" + esc(err) + "</span>" : "Fahre über die Grafik, um Werte abzulesen."; return; }
    const parts = ["x = " + GraphTool.fmt(x, 3), "y = " + GraphTool.fmt(y, 3)].concat(map.cf.filter(c => c.ok).map(c => { const v = c.f(x); return esc(c.name) + "(x) = " + (isFinite(v) ? GraphTool.fmt(v, 3) : "–"); }));
    s.innerHTML = parts.join(" &nbsp;·&nbsp; ") + (err ? " &nbsp; <span class='plot-err'>" + esc(err) + "</span>" : "");
  }
  function local(e) { const svg = dlg.querySelector(".gr-prev svg"), r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * map.W, (e.clientY - r.top) / r.height * map.H, r]; }
  function preview() {
    const host = dlg.querySelector(".gr-prev");
    host.addEventListener("pointerdown", e => {
      if (e.button !== 0 || !map) return;
      const [px, py, r] = local(e);
      const hit = e.target.closest && e.target.closest("[data-drag]");
      const k = hit ? hit.getAttribute("data-drag").split(":") : null;
      const sxv = (map.x1 - map.x0) / map.pw, syv = (map.y1 - map.y0) / map.ph;
      if (k && k[0] === "note") { const n = st.notes[+k[1]]; drag = { kind: "note", n, bx: P(n.x), by: P(n.y), px, py }; if (!isFinite(drag.bx) || !isFinite(drag.by)) { const b = hit.querySelector("rect").getBBox(); drag.bx = map.IX(b.x); drag.by = map.IY(b.y); } }
      else if (k && k[0] === "flab") { const fn = st.fns[+k[1]]; const c = map.cf[+k[1]]; let lx = P(fn.lx); if (!isFinite(lx)) lx = map.IX(+hit.getAttribute("x")); const yy = c.f(lx); drag = { kind: "flab", fn, c, px, py, lx, ldy: isFinite(+fn.ldy) ? +fn.ldy : (+hit.getAttribute("y") - map.Y(yy)) }; }
      else drag = { kind: "pan", px, py, v: [map.x0, map.x1, map.y0, map.y1], sxv, syv };
      drag.moved = false;
      host.setPointerCapture(e.pointerId);
      void r;
    });
    host.addEventListener("pointermove", e => {
      if (!map) return;
      const [px, py] = local(e);
      if (!drag) { if (px >= map.L && px <= map.L + map.pw && py >= map.T && py <= map.T + map.ph) status(map.IX(px), map.IY(py)); else status(); return; }
      const dx = px - drag.px, dy = py - drag.py;
      if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
      if (!drag.moved) return;
      const sxv = (map.x1 - map.x0) / map.pw, syv = (map.y1 - map.y0) / map.ph;
      const round = (v, s) => { const st2 = Math.pow(10, Math.floor(Math.log10(s * 4))); return Math.round(v / st2) * st2; };
      if (drag.kind === "note") { drag.n.x = F(round(drag.bx + dx * sxv, sxv)); drag.n.y = F(round(drag.by - dy * syv, syv)); }
      else if (drag.kind === "flab") { const lx = round(drag.lx + dx * sxv, sxv); drag.fn.lx = F(lx); const y0 = drag.c.f(drag.lx), y1 = drag.c.f(lx); drag.fn.ldy = Math.round(drag.ldy + dy - (isFinite(y0) && isFinite(y1) ? (map.Y(y1) - map.Y(y0)) : 0)); }
      else { const A = st.ax; A.x0 = +(drag.v[0] - dx * drag.sxv).toPrecision(8); A.x1 = +(drag.v[1] - dx * drag.sxv).toPrecision(8); A.y0 = +(drag.v[2] + dy * drag.syv).toPrecision(8); A.y1 = +(drag.v[3] + dy * drag.syv).toPrecision(8); }
      changed(false);
    });
    host.addEventListener("pointerup", () => { if (drag && drag.moved) { side(); commitNow(); } drag = null; });
    host.addEventListener("pointerleave", () => { if (!drag) status(); });
    host.addEventListener("wheel", e => {
      if (!map) return; e.preventDefault();
      const [px, py] = local(e), cx = map.IX(px), cy = map.IY(py), k = e.deltaY > 0 ? 1.15 : 1 / 1.15, A = st.ax;
      const econ = A.style === "wirtschaft";
      A.x0 = +(econ && A.x0 === 0 ? 0 : cx - (cx - A.x0) * k).toPrecision(6); A.x1 = +(cx + (A.x1 - cx) * k).toPrecision(6);
      A.y0 = +(econ && A.y0 === 0 ? 0 : cy - (cy - A.y0) * k).toPrecision(6); A.y1 = +(cy + (A.y1 - cy) * k).toPrecision(6);
      changed(false); clearTimeout(wheelT); wheelT = setTimeout(() => side(), 300);
    }, { passive: false });
  }
  let wheelT = 0;

  /* Einstellungen links */
  function fnOptions(withAxis, withNone) {
    return (withNone ? [["none", "keiner"]] : []).concat(withAxis ? [["-1", "x-Achse (y = 0)"]] : []).concat(st.fns.map((f, k) => [String(k), (f.label || "Funktion " + (k + 1)) + (f.src ? ": " + f.src : "")]));
  }
  // Ein Feld: [Schlüssel, Beschriftung, Art, Optionen]
  function field(obj, key, label, type, o) {
    o = o || {};
    const lab = document.createElement("label"); lab.className = "gr-f" + (o.wide ? " wide" : "") + (o.narrow ? " narrow" : "");
    if (label) { const s = document.createElement("span"); s.textContent = label; lab.appendChild(s); }
    let inp;
    const get = () => obj[key], set = v => { obj[key] = v; changed(!!o.rebuild); };
    if (type === "sel") {
      inp = document.createElement("select");
      const opts = typeof o.opts === "function" ? o.opts() : o.opts;
      inp.innerHTML = opts.map(([v, l]) => `<option value="${esc(String(v))}">${esc(l)}</option>`).join("");
      inp.value = String(get() == null ? opts[0][0] : get());
      inp.onchange = () => set(o.num ? +inp.value : inp.value);
    } else if (type === "chk") {
      inp = document.createElement("input"); inp.type = "checkbox"; inp.checked = !!get(); inp.onchange = () => set(inp.checked);
      lab.classList.add("chk"); lab.prepend(inp); return lab;
    } else if (type === "color") {
      inp = document.createElement("input"); inp.type = "color"; inp.value = get() || o.def || "#1f2933"; inp.oninput = () => set(inp.value);
    } else if (type === "area") {
      inp = document.createElement("textarea"); inp.rows = o.rows || 3; inp.value = get() || ""; inp.oninput = () => set(inp.value);
    } else if (type === "range") {
      inp = document.createElement("input"); inp.type = "range"; inp.min = o.min; inp.max = o.max; inp.step = o.step; inp.value = get() == null ? o.def : get(); inp.oninput = () => set(+inp.value);
    } else {
      inp = document.createElement("input"); inp.spellcheck = false; inp.autocomplete = "off";
      inp.value = type === "num" ? F(get()) : (get() == null ? "" : get());
      if (o.ph) inp.placeholder = o.ph;
      inp.oninput = () => {
        if (type === "num") { const v = P(inp.value); inp.classList.toggle("bad", inp.value.trim() !== "" && !isFinite(v)); if (o.req && !isFinite(v)) return; set(o.req ? v : inp.value.trim()); }
        else set(inp.value);
      };
      if (type === "num") inp.classList.add("gr-num");
    }
    lab.appendChild(inp);
    return lab;
  }
  function row(...els) { const d = document.createElement("div"); d.className = "gr-row"; d.append(...els.filter(Boolean)); return d; }
  function section(id, title, fill, count) {
    const d = document.createElement("details"); d.className = "gr-sec"; d.open = openSec.has(id);
    d.innerHTML = `<summary>${title}${count != null ? ` <span class="gr-cnt">${count}</span>` : ""}</summary>`;
    d.addEventListener("toggle", () => d.open ? openSec.add(id) : openSec.delete(id));
    const body = document.createElement("div"); body.className = "gr-sbody"; d.appendChild(body);
    fill(body);
    return d;
  }
  function listItems(body, arr, title, fill, make, addLabel, max) {
    arr.forEach((it, i) => {
      const card = document.createElement("div"); card.className = "gr-card";
      const h = document.createElement("div"); h.className = "gr-chead";
      h.innerHTML = `<b>${esc(title(it, i))}</b><span class="ab-spacer"></span><button data-a="up" title="Nach oben">↑</button><button data-a="dup" title="Duplizieren">⧉</button><button data-a="del" title="Entfernen" class="danger">✕</button>`;
      h.onclick = e => {
        const a = e.target.dataset.a; if (!a) return;
        if (a === "del") arr.splice(i, 1);
        if (a === "up" && i > 0) arr.splice(i - 1, 0, arr.splice(i, 1)[0]);
        if (a === "dup" && arr.length < max) arr.splice(i + 1, 0, JSON.parse(JSON.stringify(it)));
        changed(true);
      };
      card.appendChild(h);
      fill(card, it, i);
      body.appendChild(card);
    });
    const add = document.createElement("button"); add.className = "gr-add"; add.textContent = "＋ " + addLabel; add.disabled = arr.length >= max;
    add.onclick = () => { arr.push(make()); changed(true); };
    body.appendChild(add);
  }
  function side() {
    const host = dlg.querySelector(".gr-side"), sc = host.scrollTop;
    // Fokus merken, damit das Neuzeichnen beim Tippen nicht stört
    const ae = document.activeElement, path = ae && host.contains(ae) ? [...host.querySelectorAll("input,select,textarea,button")].indexOf(ae) : -1;
    host.innerHTML = "";
    const A = st.ax, econ = A.style === "wirtschaft";
    host.appendChild(section("vorl", "Vorlagen", b => {
      const d = document.createElement("div"); d.className = "gr-tpls";
      [["kvr", "Kostenvergleich (kritische Menge)"], ["bep", "Gewinnschwelle (Break-even)"], ["markt", "Angebot und Nachfrage"], ["schule", "Funktionen (Schule)"], ["leer", "Leer"]].forEach(([k, l]) => {
        const bt = document.createElement("button"); bt.textContent = l;
        bt.onclick = () => { if (st.fns.length && !confirm("Die aktuelle Grafik durch die Vorlage ersetzen? (Rückgängig mit ↶)")) return; st = GraphTool.normalize(GraphTool.TPL[k]()); changed(true); };
        d.appendChild(bt);
      });
      b.appendChild(d);
    }));
    host.appendChild(section("allg", "Allgemein", b => {
      b.append(row(field(st, "title", "Überschrift", "text", { wide: true, ph: "optional, z. B. Graphische Bestimmung …" })),
        row(field(st, "titleBg", "Farbe Überschrift", "color"), field(st, "bg", "Hintergrund", "color"), field(st, "frame", "Rahmen", "chk")),
        row(field(st, "ratio", "Format", "sel", { opts: [["2:1", "sehr breit 2:1"], ["16:9", "breit 16:9"], ["3:2", "3:2"], ["4:3", "4:3"], ["1:1", "quadratisch"]] }),
          field(st, "fs", "Schriftgröße", "sel", { num: true, opts: [[12, "klein"], [14, "normal"], [16, "groß"], [18, "sehr groß"]] })));
      const bgs = document.createElement("div"); bgs.className = "gr-swatches";
      ["#ffffff", "#fdd585", "#fff4d6", "#e8f1fc", "#eaf7ef", "#f3effd", "#f2f4f7"].forEach(c => { const s = document.createElement("button"); s.style.background = c; s.title = "Hintergrund " + c; s.onclick = () => { st.bg = c; changed(true); }; bgs.appendChild(s); });
      b.appendChild(bgs);
    }));
    host.appendChild(section("achs", "Achsen", b => {
      b.append(row(field(A, "style", "Stil", "sel", { rebuild: true, opts: [["wirtschaft", "Wirtschaft: Achsen links und unten"], ["schule", "Mathe: Achsen durch den Ursprung"]] })),
        row(field(A, "x0", "x von", "num", { req: true, narrow: true }), field(A, "x1", "bis", "num", { req: true, narrow: true }), field(A, "xs", "Schritt", "num", { narrow: true, ph: "auto" })),
        row(field(A, "y0", "y von", "num", { req: true, narrow: true }), field(A, "y1", "bis", "num", { req: true, narrow: true }), field(A, "ys", "Schritt", "num", { narrow: true, ph: "auto" })),
        row(field(A, "xname", "Name x-Achse", "text", { ph: "z. B. Kopien/Jahr" }), field(A, "yname", "Name y-Achse", "text", { ph: "z. B. €/Jahr" })),
        row(field(A, "grid", "Gitter", "sel", { opts: [["none", "keins"], ["major", "Linien"], ["fine", "Kästchen"]] }), field(A, "arrows", "Pfeile", "chk"), field(A, "nums", "Zahlen", "chk"), econ ? field(A, "zero", "0 am Ursprung", "chk") : null));
      const fit = document.createElement("button"); fit.textContent = "↕ y-Bereich einpassen"; fit.onclick = () => { GraphTool.fitView(st); changed(true); };
      b.appendChild(row(fit));
    }));
    host.appendChild(section("fns", "Funktionen", b => {
      const hint = document.createElement("div"); hint.className = "small gr-hintline"; hint.innerHTML = "Term mit x, z. B. <code>4.000 + 0,02x</code>, <code>0,5x^2 - 3</code>, <code>sqrt(x)</code>. Tausenderpunkte und Dezimalkomma gehen. In Beschriftungen ergibt <code>K_A</code> ein tiefgestelltes A, <code>x^2</code> ein hochgestelltes.";
      b.appendChild(hint);
      listItems(b, st.fns, (f, i) => (f.label || "Funktion " + (i + 1)), (c, f, i) => {
        c.append(row(field(f, "src", "Term", "text", { wide: true, ph: "z. B. 5.000 + 0,015x" })),
          row(field(f, "label", "Beschriftung", "text", { ph: "z. B. K_B(x)", rebuild: false }), field(f, "color", "Farbe", "color", { def: Viz.SERIES[i % 8] }), field(f, "width", "Stärke", "sel", { num: true, opts: [[1.2, "dünn"], [1.6, "normal"], [2.2, "kräftig"], [3.2, "dick"]] }), field(f, "dash", "Linie", "sel", { opts: [["solid", "durchgezogen"], ["dash", "gestrichelt"], ["dot", "gepunktet"], ["dashdot", "Strich-Punkt"]] })),
          row(field(f, "from", "nur von", "num", { narrow: true, ph: "–∞" }), field(f, "to", "bis", "num", { narrow: true, ph: "∞" }), field(f, "lx", "Beschriftung bei x =", "num", { narrow: true, ph: "auto" })));
      }, () => ({ src: "", label: "", color: Viz.SERIES[st.fns.length % 8], width: 2.2, dash: "solid" }), "Funktion", 8);
    }, st.fns.length));
    host.appendChild(section("xs", "Schnittpunkte", b => {
      listItems(b, st.xs, (s) => "Schnitt " + ((st.fns[s.a] || {}).label || "f" + (s.a + 1)) + " mit " + (s.b === -1 ? "x-Achse" : (st.fns[s.b] || {}).label || "f" + (s.b + 1)), (c, s) => {
        c.append(row(field(s, "a", "", "sel", { num: true, rebuild: true, opts: () => fnOptions(false) }), field(s, "b", "mit", "sel", { num: true, rebuild: true, opts: () => fnOptions(true) })),
          row(field(s, "mark", "Punkt zeigen", "chk"), field(s, "guides", "Hilfslinien zu den Achsen", "chk"), field(s, "onX", "x-Wert fett auf der Achse", "chk")),
          row(field(s, "label", "Beschriftung", "text", { ph: "z. B. S({x}|{y}) oder BEP" })));
        const xsList = (() => { const cf = GraphTool.compileAll(st), fa = cf[s.a], fb = s.b === -1 ? { ok: true, f: () => 0 } : cf[s.b]; return fa && fb && fa.ok && fb.ok ? GraphTool.intersections(fa.f, fb.f, +A.x0, +A.x1) : []; })();
        const inf = document.createElement("div"); inf.className = "small gr-hintline";
        const cf = GraphTool.compileAll(st);
        inf.textContent = xsList.length ? "Gefunden: " + xsList.map(x => "(" + GraphTool.fmt(x, 3) + " | " + GraphTool.fmt(cf[s.a].f(x), 3) + ")").join(", ") : "Kein Schnittpunkt im sichtbaren Bereich.";
        c.appendChild(inf);
      }, () => ({ a: 0, b: st.fns.length > 1 ? 1 : -1, mark: true, guides: true, label: "" }), "Schnittpunkt", 12);
      const hint = document.createElement("div"); hint.className = "small gr-hintline"; hint.innerHTML = "<code>{x}</code> und <code>{y}</code> in der Beschriftung werden durch die Koordinaten ersetzt.";
      b.appendChild(hint);
    }, st.xs.length));
    host.appendChild(section("areas", "Flächen und Schraffur", b => {
      listItems(b, st.areas, (ar, i) => "Fläche " + (i + 1), (c, ar) => {
        c.append(row(field(ar, "a", "zwischen", "sel", { num: true, opts: () => fnOptions(true) }), field(ar, "b", "und", "sel", { num: true, opts: () => fnOptions(true) })),
          row(field(ar, "from", "von x =", "num", { narrow: true, ph: "Anfang" }), field(ar, "to", "bis x =", "num", { narrow: true, ph: "Ende" }), (() => { const bt = document.createElement("button"); bt.textContent = "zwischen Schnittpunkten"; bt.title = "Von und bis auf die Schnittpunkte der beiden Kurven setzen"; bt.onclick = () => { GraphTool.fitArea(st, ar); changed(true); }; return bt; })()),
          row(field(ar, "pat", "Muster", "sel", { opts: [["hatch", "schraffiert ////"], ["back", "schraffiert \\\\\\\\"], ["dense", "eng schraffiert"], ["cross", "kariert"], ["solid", "gefüllt"]] }), field(ar, "color", "Farbe", "color", { def: "#e34948" }), field(ar, "op", "Deckkraft", "range", { min: .05, max: 1, step: .05, def: .35 }), field(ar, "tint", "Farbton unterlegen", "chk")),
          row(field(ar, "label", "Beschriftung", "text", { ph: "optional, z. B. Gewinn" })));
      }, () => ({ a: 0, b: st.fns.length > 1 ? 1 : -1, from: "", to: "", color: "#e34948", pat: "hatch", op: .35 }), "Fläche", 8);
    }, st.areas.length));
    host.appendChild(section("notes", "Kästen und Pfeile", b => {
      const hint = document.createElement("div"); hint.className = "small gr-hintline"; hint.textContent = "Kästen in der Vorschau mit der Maus an ihren Platz ziehen. „Werte bei x“ rechnet die Funktionswerte selbst aus.";
      b.appendChild(hint);
      listItems(b, st.notes, (n, i) => (n.kind === "werte" ? "Werte bei x = " + (n.at || "?") : "Text: " + (String(n.text || "").split("\n")[0].slice(0, 24) || "Kasten " + (i + 1))), (c, n) => {
        c.append(row(field(n, "kind", "Art", "sel", { rebuild: true, opts: [["werte", "Werte bei x (automatisch)"], ["text", "eigener Text"]] })));
        if (n.kind === "werte") {
          c.append(row(field(n, "at", "x =", "num", { narrow: true, ph: "z. B. 150.000" }), field(n, "dec", "Nachkommastellen", "sel", { num: true, opts: [[0, "0"], [1, "1"], [2, "2"], [3, "3"]] })));
          const fr = document.createElement("div"); fr.className = "gr-row gr-fchecks"; fr.append("Funktionen:");
          st.fns.forEach((f, k) => { const l = document.createElement("label"); l.className = "gr-f chk"; const cb = document.createElement("input"); cb.type = "checkbox"; const sel = Array.isArray(n.fns) ? n.fns : null; cb.checked = !sel || sel.includes(k); cb.onchange = () => { const cur = new Set(Array.isArray(n.fns) ? n.fns : st.fns.map((_, j) => j)); cb.checked ? cur.add(k) : cur.delete(k); n.fns = [...cur].sort((a, b2) => a - b2); changed(false); }; l.append(cb, " " + (f.label || "f" + (k + 1))); fr.appendChild(l); });
          c.appendChild(fr);
        } else c.append(row(field(n, "text", "Text (mehrere Zeilen möglich)", "area", { wide: true, rows: 2 })));
        c.append(row(field(n, "arrow", "Pfeil auf", "sel", { rebuild: true, opts: () => [["none", "keinen Pfeil"]].concat(st.fns.map((f, k) => ["f" + k, "Kurve " + (f.label || "f" + (k + 1))])).concat([["pt", "Punkt (x | y)"]]) }),
          n.arrow && n.arrow !== "none" ? field(n, "ax", "bei x =", "num", { narrow: true, ph: n.kind === "werte" ? "wie oben" : "" }) : null, n.arrow === "pt" ? field(n, "ay", "y =", "num", { narrow: true }) : null),
          row(field(n, "bg", "Farbe", "color", { def: "#f7e3a6" }), field(n, "border", "Rahmen", "chk"), field(n, "bold", "fett", "chk"), field(n, "x", "Lage x", "num", { narrow: true }), field(n, "y", "y", "num", { narrow: true })));
      }, () => ({ kind: "werte", at: F((+A.x0 + +A.x1) / 2), fns: null, dec: 2, x: F(+A.x0 + (A.x1 - A.x0) * .55), y: F(+A.y0 + (A.y1 - A.y0) * .95), arrow: st.fns.length ? "f0" : "none", bg: "#f7e3a6" }), "Kasten", 12);
    }, st.notes.length));
    host.appendChild(section("pts", "Punkte", b => {
      listItems(b, st.pts, (p, i) => (p.label || "Punkt " + (i + 1)), (c, p) => {
        c.append(row(field(p, "x", "x", "num", { narrow: true }), field(p, "y", "y", "num", { narrow: true }), field(p, "label", "Name", "text", { ph: "z. B. A oder P({x}|{y})" }), field(p, "color", "Farbe", "color")),
          row(field(p, "guides", "Hilfslinien zu den Achsen", "chk"), field(p, "onX", "x-Wert fett", "chk")));
      }, () => ({ x: F((+A.x0 + +A.x1) / 2), y: F((+A.y0 + +A.y1) / 2), label: "P", guides: true }), "Punkt", 20);
    }, st.pts.length));
    host.appendChild(section("lines", "Senkrechte und waagrechte Linien", b => {
      listItems(b, st.lines, (l, i) => (l.dir === "h" ? "y = " : "x = ") + (l.v || "?"), (c, l) => {
        c.append(row(field(l, "dir", "", "sel", { opts: [["v", "senkrecht (x = …)"], ["h", "waagrecht (y = …)"]] }), field(l, "v", "Wert", "num", { narrow: true }), field(l, "label", "Beschriftung", "text", { ph: "optional" })),
          row(field(l, "color", "Farbe", "color", { def: "#5f6b7a" }), field(l, "dash", "Linie", "sel", { opts: [["dash", "gestrichelt"], ["dot", "gepunktet"], ["solid", "durchgezogen"]] })));
      }, () => ({ dir: "v", v: F((+A.x0 + +A.x1) / 2), label: "", color: "#5f6b7a", dash: "dash" }), "Linie", 12);
    }, st.lines.length));
    host.scrollTop = sc;
    if (path >= 0) { const el = host.querySelectorAll("input,select,textarea,button")[path]; if (el) el.focus(); }
  }
  return { open, close };
})();
