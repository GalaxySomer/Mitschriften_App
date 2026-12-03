"use strict";

/* ---------- Zeichnung (nur Anzeige, bearbeitet wird in Diaplot) ---------- */
const DRAW_W = 800;
// Bilder in Zeichnungen (aus Diaplot): einmal laden, danach neu zeichnen
const drawImgCache = new Map();
function drawImg(src, redraw) {
  let e = drawImgCache.get(src);
  if (!e) { e = { im: new Image(), ok: false, wait: new Set() }; e.im.onload = () => { e.ok = true; e.wait.forEach(f => f()); e.wait.clear(); }; e.im.src = src; drawImgCache.set(src, e); }
  if (!e.ok) e.wait.add(redraw);
  return e.ok ? e.im : null;
}
function makeDrawBlock(data) {
  const el = blockShell("draw-block dp-view", "Zeichnung");
  const shapes = data.shapes ? JSON.parse(JSON.stringify(data.shapes)) : [];
  const height = data.h || 400, grid = data.grid !== false;
  const canvas = document.createElement("canvas");
  canvas.className = "draw-canvas";
  const img = document.createElement("img");
  img.className = "draw-print";
  img.alt = "Zeichnung";
  const ctx = canvas.getContext("2d");
  function setupCanvas() {
    const ratio = Math.max(2, window.devicePixelRatio || 1);
    canvas.width = DRAW_W * ratio; canvas.height = height * ratio;
    canvas.style.aspectRatio = DRAW_W + " / " + height;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  }

  function bbox(s) {
    if (s.t === "pen") {
      const xs = s.pts.map(p => p[0]), ys = s.pts.map(p => p[1]);
      return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
    }
    if (s.t === "text") {
      ctx.font = textFont(s);
      const lines = s.text.split("\n");
      const w = Math.max(...lines.map(l => ctx.measureText(l).width));
      return { x1: s.x1, y1: s.y1, x2: s.x1 + w, y2: s.y1 + lines.length * s.size * 1.25 };
    }
    return { x1: Math.min(s.x1, s.x2), y1: Math.min(s.y1, s.y2), x2: Math.max(s.x1, s.x2), y2: Math.max(s.y1, s.y2) };
  }
  function textFont(s) { return (s.i ? "italic " : "") + (s.b ? "bold " : "") + s.size + "px system-ui, -apple-system, Segoe UI, Roboto, sans-serif"; }

  function drawShape(s, c) {
    c.save();
    // Zusätze aus Diaplot: Deckkraft, Strichart, eigene Füllfarbe, ohne Rand, runde Ecken, Bilder
    if (s.op != null && s.op < 1) c.globalAlpha = s.op;
    c.strokeStyle = s.color; c.fillStyle = s.color; c.lineWidth = s.w || 0.0001;
    c.lineCap = "round"; c.lineJoin = "round";
    if (s.dash === "dash") c.setLineDash([10 * Math.max(1, s.w / 2), 7 * Math.max(1, s.w / 2)]); else if (s.dash === "dot") c.setLineDash([1, 6 * Math.max(1, s.w / 2)]);
    const fillIt = () => { c.save(); c.fillStyle = s.fc || s.color; c.globalAlpha *= s.fo != null ? s.fo : s.fc ? 1 : 0.25; c.fill(); c.restore(); };
    const strokeIt = () => { if (s.w !== 0) c.stroke(); };
    drawShapeInner(s, c, fillIt, strokeIt);
    c.restore();
  }
  function drawShapeInner(s, c, fillIt, strokeIt) {
    switch (s.t) {
      case "pen":
        c.beginPath();
        s.pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
        if (s.pts.length === 1) c.lineTo(s.pts[0][0] + 0.1, s.pts[0][1]);
        c.stroke(); break;
      case "line":
        c.beginPath(); c.moveTo(s.x1, s.y1); c.lineTo(s.x2, s.y2); c.stroke(); break;
      case "arrow": {
        c.beginPath(); c.moveTo(s.x1, s.y1); c.lineTo(s.x2, s.y2); c.stroke();
        const a = Math.atan2(s.y2 - s.y1, s.x2 - s.x1), L = 10 + s.w * 2;
        c.beginPath(); c.moveTo(s.x2, s.y2);
        c.lineTo(s.x2 - L * Math.cos(a - 0.4), s.y2 - L * Math.sin(a - 0.4));
        c.lineTo(s.x2 - L * Math.cos(a + 0.4), s.y2 - L * Math.sin(a + 0.4));
        c.closePath(); c.fill(); break;
      }
      case "rect":
        c.beginPath();
        if (s.r && c.roundRect) { const b = bbox(s); c.roundRect(b.x1, b.y1, b.x2 - b.x1, b.y2 - b.y1, s.r); } else c.rect(s.x1, s.y1, s.x2 - s.x1, s.y2 - s.y1);
        if (s.fill) fillIt(); strokeIt(); break;
      case "ellipse":
        c.beginPath();
        c.ellipse((s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2, Math.abs(s.x2 - s.x1) / 2, Math.abs(s.y2 - s.y1) / 2, 0, 0, Math.PI * 2);
        if (s.fill) fillIt(); strokeIt(); break;
      case "triangle":
        c.beginPath(); c.moveTo((s.x1 + s.x2) / 2, s.y1); c.lineTo(s.x2, s.y2); c.lineTo(s.x1, s.y2); c.closePath();
        if (s.fill) fillIt(); strokeIt(); break;
      case "axes": c.setLineDash([]); drawAxes(s, c); break;
      case "img": { const b = bbox(s), im = drawImg(s.src, () => draw()); if (im) c.drawImage(im, b.x1, b.y1, b.x2 - b.x1, b.y2 - b.y1); break; }
      case "text":
        c.font = textFont(s); c.textBaseline = "top";
        s.text.split("\n").forEach((l, i) => c.fillText(l, s.x1, s.y1 + i * s.size * 1.25));
        break;
    }
  }
  function drawAxes(s, c) {
    const b = bbox(s), cx = (b.x1 + b.x2) / 2, cy = (b.y1 + b.y2) / 2, step = 20;
    c.save(); c.lineWidth = Math.max(1, s.w / 2);
    const head = (x1, y1, x2, y2) => {
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      const a = Math.atan2(y2 - y1, x2 - x1);
      c.beginPath(); c.moveTo(x2, y2);
      c.lineTo(x2 - 9 * Math.cos(a - 0.4), y2 - 9 * Math.sin(a - 0.4));
      c.lineTo(x2 - 9 * Math.cos(a + 0.4), y2 - 9 * Math.sin(a + 0.4)); c.closePath(); c.fill();
    };
    head(b.x1, cy, b.x2, cy); head(cx, b.y2, cx, b.y1);
    c.font = "10px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "top";
    for (let i = 1; cx + i * step < b.x2 - 10; i++) {
      [1, -1].forEach(d => {
        const x = cx + d * i * step;
        if (x < b.x1 + 4) return;
        c.beginPath(); c.moveTo(x, cy - 3); c.lineTo(x, cy + 3); c.stroke();
        if (i % 2 === 0 || step * 2 > 30) c.fillText(String(d * i), x, cy + 5);
      });
    }
    c.textAlign = "right"; c.textBaseline = "middle";
    for (let i = 1; cy - i * step > b.y1 + 10; i++) {
      [1, -1].forEach(d => {
        const y = cy - d * i * step;
        if (y > b.y2 - 4) return;
        c.beginPath(); c.moveTo(cx - 3, y); c.lineTo(cx + 3, y); c.stroke();
        c.fillText(String(d * i), cx - 5, y);
      });
    }
    c.font = "italic 13px system-ui, sans-serif";
    c.textAlign = "right"; c.textBaseline = "top"; c.fillText("x", b.x2 - 2, cy + 6);
    c.textAlign = "left"; c.fillText("y", cx + 7, b.y1);
    c.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, DRAW_W, height);
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, DRAW_W, height);
    if (grid) {
      ctx.strokeStyle = "#dfe6ee"; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 20; x < DRAW_W; x += 20) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, height); }
      for (let y = 20; y < height; y += 20) { ctx.moveTo(0, y + 0.5); ctx.lineTo(DRAW_W, y + 0.5); }
      ctx.stroke();
    }
    shapes.forEach(s => drawShape(s, ctx));
  }

  el.append(canvas, img);
  setupCanvas();
  el._getData = () => ({ type: "draw", shapes: JSON.parse(JSON.stringify(shapes)), h: height, grid });
  el._prepPrint = () => { img.src = canvas.toDataURL("image/png"); };
  el._focus = () => {};
  return el;
}
