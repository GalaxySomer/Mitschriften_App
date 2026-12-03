"use strict";

/* ---------- Zeichnung ---------- */
const DRAW_W = 800;
// Bilder in Zeichnungen (aus Diaplot): einmal laden, danach neu zeichnen
const drawImgCache = new Map();
function drawImg(src, redraw) {
  let e = drawImgCache.get(src);
  if (!e) { e = { im: new Image(), ok: false, wait: new Set() }; e.im.onload = () => { e.ok = true; e.wait.forEach(f => f()); e.wait.clear(); }; e.im.src = src; drawImgCache.set(src, e); }
  if (!e.ok) e.wait.add(redraw);
  return e.ok ? e.im : null;
}
const DRAW_TOOLS = [
  ["select", "↖ Auswählen"], ["pen", "✎ Stift"], ["line", "╱ Linie"], ["arrow", "→ Pfeil"],
  ["rect", "▭ Rechteck"], ["ellipse", "◯ Kreis/Ellipse"], ["triangle", "△ Dreieck"],
  ["axes", "┼ Koordinatensystem"], ["text", "T Text"]
];

function makeDrawBlock(data) {
  const el = blockShell("draw-block", "Zeichnung");
  let shapes = data.shapes ? JSON.parse(JSON.stringify(data.shapes)) : [];
  let height = data.h || 400;
  let grid = data.grid !== false;
  let tool = "pen", color = "#1f2933", width = 2, fill = false;
  let selected = -1, drag = null, preview = null;
  const undo = [];

  const bar = document.createElement("div");
  bar.className = "draw-bar";
  const toolBtns = {};
  DRAW_TOOLS.forEach(([t, label]) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = () => { tool = t; selected = -1; Object.values(toolBtns).forEach(x => x.classList.remove("active")); b.classList.add("active"); draw(); };
    toolBtns[t] = b; bar.appendChild(b);
  });
  toolBtns.pen.classList.add("active");
  const sep = () => { const s = document.createElement("span"); s.className = "sep"; return s; };
  bar.appendChild(sep());
  const colIn = document.createElement("input");
  colIn.type = "color"; colIn.value = color; colIn.title = "Farbe";
  colIn.oninput = () => { color = colIn.value; if (selected >= 0) { pushUndo(); shapes[selected].color = color; draw(); scheduleSave(); } };
  const widthSel = document.createElement("select");
  widthSel.title = "Strichstärke";
  [1, 2, 4, 6, 10].forEach(w => { const o = document.createElement("option"); o.value = w; o.textContent = w + " px"; if (w === 2) o.selected = true; widthSel.appendChild(o); });
  widthSel.onchange = () => { width = +widthSel.value; if (selected >= 0) { pushUndo(); shapes[selected].w = width; draw(); scheduleSave(); } };
  const fillBtn = document.createElement("button");
  fillBtn.textContent = "Füllen";
  fillBtn.title = "Formen ausgefüllt zeichnen";
  fillBtn.onclick = () => {
    fill = !fill; fillBtn.classList.toggle("active", fill);
    if (selected >= 0) { pushUndo(); shapes[selected].fill = fill; draw(); scheduleSave(); }
  };
  bar.append(colIn, widthSel, fillBtn, sep());
  const mk = (label, title, fn) => { const b = document.createElement("button"); b.textContent = label; b.title = title; b.onclick = fn; bar.appendChild(b); return b; };
  mk("↶ Rückgängig", "Letzten Schritt zurücknehmen", () => { if (undo.length) { shapes = undo.pop(); selected = -1; draw(); scheduleSave(); } });
  mk("Entfernen", "Ausgewählte Form löschen (Entf)", () => deleteSelected());
  const gridBtn = mk("Kariert", "Kästchen-Hintergrund an/aus", () => { grid = !grid; gridBtn.classList.toggle("active", grid); draw(); scheduleSave(); });
  gridBtn.classList.toggle("active", grid);
  const hSel = document.createElement("select");
  hSel.title = "Höhe der Zeichenfläche";
  [[250, "klein"], [400, "mittel"], [600, "groß"], [900, "sehr groß"]].forEach(([h, l]) => {
    const o = document.createElement("option"); o.value = h; o.textContent = "Höhe: " + l; if (h === height) o.selected = true; hSel.appendChild(o);
  });
  if (![250, 400, 600, 900].includes(height)) { const o = document.createElement("option"); o.value = height; o.textContent = "Höhe: " + height; o.selected = true; hSel.appendChild(o); }
  hSel.onchange = () => { height = +hSel.value; setupCanvas(); scheduleSave(); };
  bar.appendChild(hSel);
  mk("Alles löschen", "Zeichenfläche leeren", () => { if (shapes.length && confirm("Ganze Zeichnung löschen?")) { pushUndo(); shapes = []; selected = -1; draw(); scheduleSave(); } });

  const canvas = document.createElement("canvas");
  canvas.className = "draw-canvas";
  canvas.tabIndex = 0;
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
  function pushUndo() { undo.push(JSON.parse(JSON.stringify(shapes))); if (undo.length > 100) undo.shift(); }
  function deleteSelected() { if (selected >= 0) { pushUndo(); shapes.splice(selected, 1); selected = -1; draw(); scheduleSave(); } }

  function pos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * DRAW_W / r.width, y: (e.clientY - r.top) * height / r.height };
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
  function distSeg(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy;
    let t = l ? ((px - x1) * dx + (py - y1) * dy) / l : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - x1 - t * dx, py - y1 - t * dy);
  }
  function hit(s, p) {
    const tol = Math.max(6, (s.w || 2) + 4);
    if (s.t === "line" || s.t === "arrow") return distSeg(p.x, p.y, s.x1, s.y1, s.x2, s.y2) < tol;
    if (s.t === "pen") return s.pts.some((q, i) => i && distSeg(p.x, p.y, s.pts[i - 1][0], s.pts[i - 1][1], q[0], q[1]) < tol);
    const b = bbox(s);
    return p.x >= b.x1 - tol && p.x <= b.x2 + tol && p.y >= b.y1 - tol && p.y <= b.y2 + tol;
  }
  function moveShape(s, dx, dy) {
    if (s.t === "pen") s.pts = s.pts.map(([x, y]) => [x + dx, y + dy]);
    s.x1 += dx; s.y1 += dy;
    if (s.x2 !== undefined) { s.x2 += dx; s.y2 += dy; }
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
    if (preview) drawShape(preview, ctx);
    if (selected >= 0 && shapes[selected]) {
      const b = bbox(shapes[selected]);
      ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = "#2f6fde"; ctx.lineWidth = 1;
      ctx.strokeRect(b.x1 - 5, b.y1 - 5, b.x2 - b.x1 + 10, b.y2 - b.y1 + 10); ctx.restore();
    }
  }

  canvas.addEventListener("pointerdown", e => {
    canvas.focus();
    canvas.setPointerCapture(e.pointerId);
    const p = pos(e);
    if (tool === "select") {
      selected = -1;
      for (let i = shapes.length - 1; i >= 0; i--) if (hit(shapes[i], p)) { selected = i; break; }
      if (selected >= 0) { pushUndo(); drag = { mode: "move", last: p, moved: false }; }
      draw(); return;
    }
    if (tool === "text") {
      const t = prompt("Text eingeben:");
      if (t) { pushUndo(); shapes.push({ t: "text", x1: p.x, y1: p.y, text: t, color, size: 12 + width * 2, w: width }); draw(); scheduleSave(); }
      return;
    }
    drag = { mode: "draw", start: p };
    preview = tool === "pen"
      ? { t: "pen", pts: [[p.x, p.y]], color, w: width, x1: p.x, y1: p.y }
      : { t: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y, color, w: width, fill };
    draw();
  });
  canvas.addEventListener("pointermove", e => {
    if (!drag) return;
    const p = pos(e);
    if (drag.mode === "move") {
      moveShape(shapes[selected], p.x - drag.last.x, p.y - drag.last.y);
      drag.last = p; drag.moved = true; draw(); return;
    }
    if (preview.t === "pen") preview.pts.push([p.x, p.y]);
    else {
      let x = p.x, y = p.y;
      if (e.shiftKey && (preview.t === "rect" || preview.t === "ellipse")) {
        const d = Math.max(Math.abs(x - preview.x1), Math.abs(y - preview.y1));
        x = preview.x1 + Math.sign(x - preview.x1) * d; y = preview.y1 + Math.sign(y - preview.y1) * d;
      }
      preview.x2 = x; preview.y2 = y;
    }
    draw();
  });
  const endDrag = () => {
    if (!drag) return;
    if (drag.mode === "move") { if (!drag.moved) undo.pop(); else scheduleSave(); }
    else if (preview) {
      const tiny = preview.t !== "pen" && Math.hypot(preview.x2 - preview.x1, preview.y2 - preview.y1) < 3;
      if (!tiny) {
        if (preview.t === "axes" && Math.abs(preview.x2 - preview.x1) < 40) {
          preview.x1 -= 150; preview.x2 = preview.x1 + 300; preview.y1 -= 120; preview.y2 = preview.y1 + 240;
        }
        pushUndo(); shapes.push(preview); scheduleSave();
      }
      preview = null;
    }
    drag = null; draw();
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("keydown", e => {
    if ((e.key === "Delete" || e.key === "Backspace") && selected >= 0) { e.preventDefault(); deleteSelected(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (undo.length) { shapes = undo.pop(); selected = -1; draw(); scheduleSave(); } }
  });

  el.append(bar, canvas, img);
  setupCanvas();
  el._getData = () => ({ type: "draw", shapes, h: height, grid });
  el._prepPrint = () => { const s = selected; selected = -1; draw(); img.src = canvas.toDataURL("image/png"); selected = s; draw(); };
  el._focus = () => canvas.focus();
  return el;
}
