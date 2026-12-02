"use strict";

/* ================= Schaltungs-Fenster (Editor + Live-Ansicht) ================= */
const CircuitEd = (() => {
  const C = Circuit;
  let root = null, built = false;
  const ed = { el: null, circ: null, st: { pressed: new Set() }, sel: null, view: { x: 40, y: 60, z: 2 }, wire: null, drag: null, hist: [], fut: [], rt0: null, disp: null, hover: null };
  let sound = lsGet("mitschriften-circ-sound") !== "0";
  let audio = null;
  const $ = s => root.querySelector(s);
  const snap = v => Math.round(v / C.GRID) * C.GRID;

  function build() {
    if (built) return;
    root = document.getElementById("tabCirc");
    if (!root) return;
    built = true;
    root.innerHTML = `
<div class="cz-bar">
  <select class="cz-pick" title="Welcher Assembler-Block läuft auf der Platine"></select>
  <button data-c="run" class="ad-go" title="Programm auf der Platine starten / weiterlaufen lassen">▶ Start</button>
  <button data-c="pause" title="Anhalten">⏸</button>
  <button data-c="reset" title="Neu übersetzen und von vorn starten">⟲ Neustart</button>
  <select data-c="speed" title="Tempo"><option value="real">Echtzeit</option><option value="fast">So schnell wie möglich</option><option value="slow">Zeitlupe</option></select>
  <button data-c="dbg" title="Debugger mit Registern und Schrittbetrieb öffnen">🐞 Debugger</button>
  <span class="ad-sep"></span>
  <button data-c="undo" title="Rückgängig (Strg+Z)">↶</button><button data-c="redo" title="Wiederholen (Strg+Y)">↷</button>
  <button data-c="rot" title="Ausgewähltes Bauteil drehen (R)">⟳</button><button data-c="del" title="Ausgewähltes löschen (Entf)">🗑</button>
  <span class="ad-sep"></span>
  <button data-c="zout" title="Verkleinern">−</button><button data-c="zin" title="Vergrößern">+</button><button data-c="fit" title="Alles einpassen">⤢</button>
  <button data-c="snd" title="Ton des Summers an/aus"></button>
  <span class="ad-sp"></span><span class="cz-status small"></span>
</div>
<div class="cz-warn" hidden></div>
<div class="cz-main">
  <div class="cz-pal"></div>
  <div class="cz-stage" tabindex="0">
    <svg class="cz-svg" xmlns="http://www.w3.org/2000/svg">${C.DEFS_SVG}<g class="cz-world"><g class="cz-scene"></g><g class="cz-pins"></g><g class="cz-temp"></g></g></svg>
    <div class="cz-tip" hidden></div>
    <div class="cz-empty" hidden></div>
  </div>
  <div class="cz-props"></div>
</div>
<div class="cz-hint small">Bauteil links anklicken oder auf die Fläche ziehen · Kabel: von Pin zu Pin ziehen (oder Pin anklicken, Knickpunkte setzen, Ziel-Pin anklicken) · R dreht · Entf löscht · Mausrad zoomt · leere Fläche ziehen verschiebt die Ansicht</div>`;
    const pal = $(".cz-pal");
    C.PALETTE.forEach(([t, name, props, ic], i) => {
      const b = document.createElement("button");
      b.className = "cz-palitem"; b.dataset.i = i;
      b.innerHTML = '<span class="cz-palic">' + ic + "</span><span>" + esc(name) + "</span>";
      b.title = C.DEFS[t].title + " einfügen – anklicken oder auf die Fläche ziehen";
      b.addEventListener("pointerdown", e => { if (e.button !== 0) return; e.preventDefault(); ed.palDrag = { i, x: e.clientX, y: e.clientY }; });
      pal.appendChild(b);
    });
    document.addEventListener("pointerup", e => {
      const pd = ed.palDrag; ed.palDrag = null;
      if (!pd || !built) return;
      const st = $(".cz-stage").getBoundingClientRect();
      const moved = Math.hypot(e.clientX - pd.x, e.clientY - pd.y) > 6;
      const inside = e.clientX >= st.left && e.clientX <= st.right && e.clientY >= st.top && e.clientY <= st.bottom;
      if (moved && inside) addPart(pd.i, toWorld(e.clientX, e.clientY));
      else if (!moved) addPart(pd.i, null);
    });
    root.querySelectorAll(".cz-bar [data-c]").forEach(b => { if (b.tagName === "BUTTON") { b.addEventListener("mousedown", e => e.preventDefault()); b.onclick = () => cmd(b.dataset.c); } });
    $('[data-c="speed"]').onchange = e => AvrDebug.setSpeed(e.target.value);
    $(".cz-pick").onchange = e => { const b = asmBlocks()[+e.target.value]; if (b) load(b); };
    const stage = $(".cz-stage");
    stage.addEventListener("pointerdown", down);
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
    stage.addEventListener("pointerleave", () => { $(".cz-tip").hidden = true; setHover(null); });
    stage.addEventListener("contextmenu", e => e.preventDefault());
    stage.addEventListener("wheel", e => {
      e.preventDefault();
      const knob = e.target.closest && e.target.closest('[data-act="knob"]');
      if (knob) { const p = partOf(knob); if (p) { p.props.pos = Math.max(0, Math.min(1, (+p.props.pos || 0) - Math.sign(e.deltaY) * 0.05)); interChanged(p); } return; }
      const r = stage.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      const z0 = ed.view.z, z = Math.max(0.4, Math.min(8, z0 * Math.pow(1.0015, -e.deltaY)));
      ed.view.x = mx - (mx - ed.view.x) * z / z0; ed.view.y = my - (my - ed.view.y) * z / z0; ed.view.z = z;
      applyView();
    }, { passive: false });
    stage.addEventListener("keydown", e => {
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (e.key === "Escape") { if (ed.wire) { ed.wire = null; drawTemp(); } else { ed.sel = null; render(); } e.preventDefault(); }
      else if ((e.key === "Delete" || e.key === "Backspace") && ed.sel) { e.preventDefault(); cmd("del"); }
      else if ((e.key === "r" || e.key === "R") && !e.ctrlKey && !e.metaKey) { e.preventDefault(); cmd("rot"); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); cmd(e.shiftKey ? "redo" : "undo"); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); cmd("redo"); }
    });
    new ResizeObserver(() => { if (ed.needFit && stage.clientWidth > 50) { ed.needFit = false; fit(); } }).observe(stage);
    syncSound();
    AvrDebug.on(onSim);
  }
  function asmBlocks() { return [...document.querySelectorAll(".asm-block")].filter(b => b.isConnected && b._asmSrc); }
  function renderPick() {
    if (!built) return;
    const sel = $(".cz-pick"), blocks = asmBlocks();
    sel.innerHTML = blocks.length ? blocks.map((b, i) => '<option value="' + i + '"' + (ed.el === b ? " selected" : "") + ">" + (i + 1) + ". " + esc(b._asmTitle()) + "</option>").join("") : "<option>Kein Assembler-Block</option>";
    sel.disabled = !blocks.length;
  }

  /* ---------- Öffnen und Laden ---------- */
  function open(el) {
    build();
    Tools.open("tabCirc");
    if (!el) el = ed.el && ed.el.isConnected ? ed.el : (AvrDebug._state() && AvrDebug._state().el && AvrDebug._state().el.isConnected ? AvrDebug._state().el : asmBlocks()[0]);
    load(el || null);
  }
  function load(el) {
    ed.el = el; ed.sel = null; ed.wire = null; ed.hist = []; ed.fut = []; ed.st.pressed.clear();
    const empty = $(".cz-empty");
    if (!el) {
      ed.circ = null; ed.rt0 = null;
      empty.hidden = false;
      empty.innerHTML = '<div><b>Noch kein Assembler-Block.</b><br>Die Schaltung gehört immer zu einem AVR-Assembler-Block.<br><br><button class="cz-demo">＋ Block mit Beispiel einfügen (LED, Taster)</button></div>';
      empty.querySelector(".cz-demo").onclick = insertDemo;
      $(".cz-scene").innerHTML = ""; $(".cz-pins").innerHTML = ""; renderPick(); renderProps(); status(); return;
    }
    empty.hidden = true;
    ed.circ = el._circ();
    ed.rt0 = C.runtime(ed.circ, ed.st, null);
    const cur = AvrDebug._state();
    if (cur && cur.el === el && cur.S && !cur.rt) attach(cur);
    renderPick(); render(); ed.needFit = true; fit(); renderProps(); status(); paint();
  }
  function insertDemo() {
    const circ = C.blank();
    circ.parts.push({ id: "BB1", t: "bb", x: 0, y: 260, r: 0, props: {} },
      { id: "R1", t: "res", x: 100, y: 320, r: 0, props: { ohm: 220 } }, { id: "LED1", t: "led", x: 140, y: 340, r: 0, props: { color: "rot" } },
      { id: "T1", t: "btn", x: 220, y: 340, r: 0, props: {} });
    const W = (a, an, b, bn, c, pts) => circ.wires.push({ id: "w" + (circ.wires.length + 1), a: { p: a, n: an }, b: { p: b, n: bn }, c, pts: pts || [] });
    W("uno", "D13", "BB1", "a10", "#2bb24c", [[120, -10], [300, -10], [300, 250], [100, 250]]);
    W("BB1", "a15", "BB1", "tn15", "#222");
    W("uno", "D2", "BB1", "a22", "#2f7bff", [[250, -20], [310, -20], [310, 250], [220, 250]]);
    W("BB1", "a24", "BB1", "tn24", "#222");
    W("uno", "GND1", "BB1", "tn3", "#222", [[140, 230], [30, 230]]);
    const src = AVR_EXAMPLES.find(x => /^Taster/.test(x[0]))[1];
    if (document.body.dataset.mode === "doc" && current) {
      const el = addBlock({ type: "asm", src, circuit: circ });
      setTimeout(() => load(el), 50);
    } else alert("Öffne zuerst eine Mitschrift.");
  }

  /* ---------- Verbindung zum Simulator ---------- */
  function attach(cur) {
    if (!cur || !cur.S || !cur.el || !cur.el._circ) return;
    const circ = cur.el._circ();
    if (C.isEmpty(circ) && cur.el !== ed.el) return;
    cur.rt = C.runtime(circ, cur.el === ed.el ? ed.st : { pressed: new Set() }, cur.S);
  }
  function onSim(t, cur) {
    if (t === "load") { attach(cur); if (cur && cur.el === ed.el) { paint(); status(); } return; }
    if (t === "reset") { if (cur && cur.rt) { cur.rt.lastLevel = []; cur.rt.onChange(true); } paint(); return; }
    if (t === "unload") { paint(); status(); return; }
    if (t === "frame") { if (cur && cur.rt) { const d = cur.rt.frame(); if (cur.el === ed.el) { ed.disp = d; paint(d); status(); } } return; }
    if (t === "state") status();
  }
  const liveRt = () => { const cur = AvrDebug._state(); return cur && cur.el === ed.el && cur.rt ? cur.rt : null; };
  function rebuildRts() {
    const rt = liveRt(); if (rt) rt.rebuild();
    if (ed.rt0) ed.rt0.rebuild();
  }
  function paint(d) {
    if (!built || !ed.circ) return;
    const rt = liveRt();
    if (!d) d = rt ? rt.frame() : ed.rt0 ? ed.rt0.frame() : null;
    ed.disp = d;
    C.paintLive($(".cz-scene"), d);
    const w = $(".cz-warn");
    const warn = d ? d.warn : [];
    w.hidden = !warn.length;
    w.innerHTML = warn.map(x => "⚠ " + esc(x)).join("<br>");
    playSound(d);
    if (ed.sel && ed.sel.type === "part") liveProps();
  }
  function status() {
    if (!built) return;
    const cur = AvrDebug._state(), mine = cur && cur.el === ed.el;
    const s = $(".cz-status");
    let t = "";
    if (!ed.el) t = "";
    else if (mine && cur.r && !cur.r.ok) t = "⚠ Der Code hat Fehler – im Block korrigieren";
    else if (mine && cur.S) t = (AvrDebug.isRunning() ? "● Läuft" : cur.stateText || "Angehalten") + " · " + fmtTime(cur.S.cpu.cycles / AvrDebug.freq()) + (cur.stale ? " · Code geändert, ⟲ Neustart" : "");
    else t = "Programm nicht gestartet – ▶ Start";
    s.textContent = t;
    root.querySelector('[data-c="run"]').disabled = !ed.el || (mine && AvrDebug.isRunning());
    root.querySelector('[data-c="pause"]').disabled = !(mine && AvrDebug.isRunning());
    $('[data-c="speed"]').value = AvrDebug.speed();
  }
  function cmd(c) {
    if (c === "run") { if (!ed.el) return; const cur = AvrDebug.prepare(ed.el); if (cur.S) { if (cur.stale) AvrDebug.act("reset"); AvrDebug.act("run"); } status(); ensureAudio(); return; }
    if (c === "pause") { AvrDebug.act("pause"); return; }
    if (c === "reset") { if (!ed.el) return; const was = AvrDebug.isRunning(); AvrDebug.prepare(ed.el); AvrDebug.act("reset"); if (was) AvrDebug.act("run"); return; }
    if (c === "dbg") { if (ed.el) AvrDebug.open(ed.el); return; }
    if (c === "undo" || c === "redo") { const from = c === "undo" ? ed.hist : ed.fut, to = c === "undo" ? ed.fut : ed.hist; if (!from.length || !ed.circ) return; to.push(snapshot()); restore(from.pop()); return; }
    if (c === "rot") { const p = selPart(); if (!p) return; remember(); p.r = ((p.r || 0) + 90) % 360; changed(); return; }
    if (c === "del") {
      if (!ed.sel || !ed.circ) return;
      remember();
      if (ed.sel.type === "wire") ed.circ.wires = ed.circ.wires.filter(w => w.id !== ed.sel.id);
      else { const p = selPart(); if (!p || p.t === "uno") { ed.hist.pop(); return; } ed.circ.parts = ed.circ.parts.filter(x => x !== p); ed.circ.wires = ed.circ.wires.filter(w => w.a.p !== p.id && w.b.p !== p.id); }
      ed.sel = null; changed(); return;
    }
    if (c === "zin" || c === "zout") { const st = $(".cz-stage"), mx = st.clientWidth / 2, my = st.clientHeight / 2, z0 = ed.view.z, z = Math.max(0.4, Math.min(8, z0 * (c === "zin" ? 1.25 : 0.8))); ed.view.x = mx - (mx - ed.view.x) * z / z0; ed.view.y = my - (my - ed.view.y) * z / z0; ed.view.z = z; applyView(); return; }
    if (c === "fit") { fit(); return; }
    if (c === "snd") { sound = !sound; lsSet("mitschriften-circ-sound", sound ? "1" : "0"); syncSound(); if (!sound) stopSound(); else ensureAudio(); }
  }

  /* ---------- Bearbeiten ---------- */
  const snapshot = () => JSON.stringify({ parts: ed.circ.parts, wires: ed.circ.wires });
  function remember() { ed.hist.push(snapshot()); if (ed.hist.length > 80) ed.hist.shift(); ed.fut = []; }
  function restore(json) { const o = JSON.parse(json); ed.circ.parts = o.parts; ed.circ.wires = o.wires; C.normalize(ed.circ); ed.sel = null; changed(); }
  function changed() { rebuildRts(); render(); renderProps(); paint(); if (ed.el && ed.el._circChanged) ed.el._circChanged(); }
  function interChanged(p) { rebuildRts(); render(); paint(); if (p && ed.sel && ed.sel.id === p.id) renderProps(); if (ed.el && ed.el._circChanged) ed.el._circChanged(true); }
  const selPart = () => ed.sel && ed.sel.type === "part" ? ed.circ.parts.find(p => p.id === ed.sel.id) : null;
  const partOf = node => { const g = node.closest("[data-part]"); return g && ed.circ ? ed.circ.parts.find(p => p.id === g.getAttribute("data-part")) : null; };
  function nextId(prefix) { let n = 1; while (ed.circ.parts.some(p => p.id === prefix + n)) n++; return prefix + n; }
  function addPart(i, at) {
    if (!ed.circ) return;
    const dropped = !!at;
    const [t, , props] = C.PALETTE[i], d = C.DEFS[t];
    remember();
    if (!at) { const st = $(".cz-stage"); at = toWorld(st.getBoundingClientRect().left + st.clientWidth / 2, st.getBoundingClientRect().top + st.clientHeight / 2); }
    const b = d.box;
    const p = { id: nextId(d.prefix || "X"), t, x: snap(at.x - (b[0] + b[2]) / 2), y: snap(at.y - (b[1] + b[3]) / 2), r: 0, props: Object.assign({}, d.props || {}, props) };
    // beim Anklicken einen freien Platz suchen (Ziehen legt genau dorthin, z. B. aufs Steckbrett)
    if (!dropped) {
      const boxOf = q => { const b = C.DEFS[q.t].box, pts = [[b[0], b[1]], [b[2], b[3]]].map(([x, y]) => C.rot(x, y, q.r || 0)); return [q.x + Math.min(pts[0][0], pts[1][0]) - 6, q.y + Math.min(pts[0][1], pts[1][1]) - 6, q.x + Math.max(pts[0][0], pts[1][0]) + 6, q.y + Math.max(pts[0][1], pts[1][1]) + 6]; };
      const others = ed.circ.parts.map(boxOf);
      const free = () => { const a = boxOf(p); return !others.some(o => a[0] < o[2] && a[2] > o[0] && a[1] < o[3] && a[3] > o[1]); };
      const x0 = p.x, y0 = p.y;
      outer: for (let rad = 0; rad < 80; rad++) for (let k = -rad; k <= rad; k++) for (const [dx, dy] of [[k, -rad], [k, rad], [-rad, k], [rad, k]]) { p.x = x0 + dx * 20; p.y = y0 + dy * 20; if (free()) break outer; }
    }
    ed.circ.parts.push(p);
    ed.sel = { type: "part", id: p.id };
    changed();
    $(".cz-stage").focus({ preventScroll: true });
  }
  function toWorld(cx, cy) { const r = $(".cz-stage").getBoundingClientRect(); return { x: (cx - r.left - ed.view.x) / ed.view.z, y: (cy - r.top - ed.view.y) / ed.view.z }; }
  function applyView() { $(".cz-world").setAttribute("transform", "translate(" + ed.view.x + " " + ed.view.y + ") scale(" + ed.view.z + ")"); }
  function fit() {
    if (!built || !ed.circ) return;
    const st = $(".cz-stage"), W = st.clientWidth, H = st.clientHeight;
    if (W < 50 || H < 50) { ed.needFit = true; return; }
    const [x0, y0, x1, y1] = C.bounds(ed.circ);
    const z = Math.max(0.4, Math.min(4, Math.min((W - 30) / (x1 - x0), (H - 30) / (y1 - y0))));
    ed.view = { z, x: (W - (x1 - x0) * z) / 2 - x0 * z, y: (H - (y1 - y0) * z) / 2 - y0 * z };
    applyView();
  }
  function render() {
    if (!built || !ed.circ) return;
    const pins = p => C.pinsOf(p).map(q => '<rect class="cz-pin" data-pin="' + q.key + '" x="' + (q.x - 3.5) + '" y="' + (q.y - 3.5) + '" width="7" height="7" rx="1.5"/>').join("");
    $(".cz-scene").innerHTML = C.sceneSvg(ed.circ, ed.st, { sel: ed.sel, pins });
    applyView(); drawTemp();
    if (ed.disp) C.paintLive($(".cz-scene"), ed.disp);
  }
  function drawTemp() {
    const g = $(".cz-temp");
    if (!ed.wire) { g.innerHTML = ""; return; }
    const a = C.pinPos(ed.circ, ed.wire.from);
    const pts = [a, ...ed.wire.pts, ed.wire.cur || a];
    g.innerHTML = '<path d="' + C.wirePath(pts) + '" class="cz-tempw" stroke="' + ed.wire.c + '"/>';
  }
  const refOf = key => { const [p, n] = key.split("|"); return { p, n }; };
  function defaultColor(key) { const n = key.split("|")[1]; return /^GND|^-|^tn|^bn|^K$/.test(n) ? "#222" : /^(5V|3V3|VIN|tp|bp)/.test(n) ? "#e5383b" : "#2bb24c"; }

  /* ---------- Maus ---------- */
  function down(e) {
    if (!ed.circ) return;
    const stage = $(".cz-stage");
    stage.focus({ preventScroll: true });
    const w = toWorld(e.clientX, e.clientY);
    const t = e.target;
    if (e.button === 1 || e.button === 2) {
      if (ed.wire && e.button === 2) { ed.wire = null; drawTemp(); return; }
      ed.drag = { kind: "pan", sx: e.clientX, sy: e.clientY, vx: ed.view.x, vy: ed.view.y }; stage.setPointerCapture(e.pointerId); return;
    }
    const pin = t.closest && t.closest("[data-pin]");
    if (ed.wire) {
      if (pin) finishWire(pin.getAttribute("data-pin"));
      else { ed.wire.pts.push([snap(w.x), snap(w.y)]); drawTemp(); }
      return;
    }
    if (pin) {
      const key = pin.getAttribute("data-pin");
      ed.wire = { from: refOf(key), fromKey: key, pts: [], cur: [w.x, w.y], c: defaultColor(key), sx: e.clientX, sy: e.clientY, dragging: true };
      stage.setPointerCapture(e.pointerId);
      drawTemp(); return;
    }
    const act = t.closest && t.closest("[data-act]");
    if (act) {
      const p = partOf(act), a = act.getAttribute("data-act");
      if (a === "reset") { AvrDebug.resetCpu(); return; }
      if (a === "press" && p) { ed.st.pressed.add(p.id); ed.drag = { kind: "press", id: p.id }; stage.setPointerCapture(e.pointerId); interChanged(null); return; }
      if (a === "toggle" && p) { p.props.pos = p.props.pos ? 0 : 1; interChanged(p); return; }
      if (a === "knob" && p) { ed.drag = { kind: "knob", p, sy: e.clientY, pos: +p.props.pos || 0 }; stage.setPointerCapture(e.pointerId); return; }
    }
    const wg = t.closest && t.closest("[data-wire]");
    const p = partOf(t);
    if (wg && !p) { ed.sel = { type: "wire", id: wg.getAttribute("data-wire") }; render(); renderProps(); return; }
    if (p) {
      if (!(ed.sel && ed.sel.id === p.id)) { ed.sel = { type: "part", id: p.id }; render(); renderProps(); }
      ed.drag = { kind: "move", p, dx: w.x - p.x, dy: w.y - p.y, moved: false, x0: p.x, y0: p.y };
      stage.setPointerCapture(e.pointerId); return;
    }
    if (wg) { ed.sel = { type: "wire", id: wg.getAttribute("data-wire") }; render(); renderProps(); return; }
    if (ed.sel) { ed.sel = null; render(); renderProps(); }
    ed.drag = { kind: "pan", sx: e.clientX, sy: e.clientY, vx: ed.view.x, vy: ed.view.y };
    stage.setPointerCapture(e.pointerId);
  }
  function move(e) {
    if (!ed.circ) return;
    const w = toWorld(e.clientX, e.clientY);
    const d = ed.drag;
    if (d && d.kind === "pan") { ed.view.x = d.vx + e.clientX - d.sx; ed.view.y = d.vy + e.clientY - d.sy; applyView(); return; }
    if (d && d.kind === "move") {
      const nx = snap(w.x - d.dx), ny = snap(w.y - d.dy);
      if (nx !== d.p.x || ny !== d.p.y) {
        if (!d.moved) { remember(); d.moved = true; }
        d.p.x = nx; d.p.y = ny; render();
      }
      return;
    }
    if (d && d.kind === "knob") { d.p.props.pos = Math.max(0, Math.min(1, d.pos + (d.sy - e.clientY) / 150)); interChanged(d.p); return; }
    if (ed.wire) { ed.wire.cur = [snap(w.x), snap(w.y)]; const pin = pinAt(e); if (pin) { const q = C.pinPos(ed.circ, refOf(pin)); if (q) ed.wire.cur = q; } drawTemp(); }
    hoverTip(e);
  }
  function up(e) {
    const d = ed.drag; ed.drag = null;
    if (d && d.kind === "press") { ed.st.pressed.delete(d.id); interChanged(null); return; }
    if (d && d.kind === "move" && d.moved) { changed(); return; }
    if (d && d.kind === "knob") { if (ed.el && ed.el._circChanged) ed.el._circChanged(); return; }
    if (ed.wire && ed.wire.dragging) {
      ed.wire.dragging = false;
      const moved = Math.hypot(e.clientX - ed.wire.sx, e.clientY - ed.wire.sy) > 6;
      const pin = pinAt(e);
      if (moved && pin && pin !== ed.wire.fromKey) finishWire(pin);
      else if (moved && !pin) { ed.wire = null; drawTemp(); }
      // sonst: Klick-Modus, weitere Klicks setzen Knickpunkte
    }
  }
  function pinAt(e) { const el = document.elementFromPoint(e.clientX, e.clientY); const p = el && el.closest && el.closest("[data-pin]"); return p ? p.getAttribute("data-pin") : null; }
  function finishWire(key) {
    const w = ed.wire; ed.wire = null;
    if (!w || key === w.fromKey) { drawTemp(); return; }
    remember();
    const id = (() => { let n = ed.circ.wires.length + 1; while (ed.circ.wires.some(x => x.id === "w" + n)) n++; return "w" + n; })();
    const c = w.c === "#2bb24c" ? defaultColor(key) : w.c;
    ed.circ.wires.push({ id, a: w.from, b: refOf(key), pts: w.pts, c });
    ed.sel = { type: "wire", id };
    changed();
  }
  function setHover(key) {
    if (ed.hover === key) return;
    ed.hover = key;
    $(".cz-scene").querySelectorAll(".net").forEach(x => x.classList.remove("net"));
    if (!key) return;
    const rt = liveRt() || ed.rt0;
    if (!rt) return;
    const net = rt.topo.netOf.get(key);
    if (net == null) return;
    rt.topo.netPins[net].forEach(q => { const r = $(".cz-scene").querySelector('[data-pin="' + CSS.escape(q.key) + '"]'); if (r) r.classList.add("net"); });
  }
  function hoverTip(e) {
    const tip = $(".cz-tip");
    const pin = e.target.closest && e.target.closest("[data-pin]");
    if (!pin) { tip.hidden = true; setHover(null); return; }
    const key = pin.getAttribute("data-pin");
    setHover(key);
    const [pid, n] = key.split("|");
    const p = ed.circ.parts.find(x => x.id === pid);
    const q = p && C.pinsOf(p).find(x => x.n === n);
    let txt = (p ? (p.t === "uno" ? "" : C.labelOf(p) + " · ") : "") + (q ? q.lab : n);
    if (p && p.t === "uno") { const io = C.IO_BY_NAME[n]; txt = io ? io.n + " = P" + io.port + io.bit + (io.pwm ? " (PWM)" : "") + (/^A/.test(n) ? " (analog)" : "") : q.lab; }
    const rt = liveRt() || ed.rt0;
    if (rt) {
      const net = rt.topo.netOf.get(key), r = rt.get(rt.key || "2".repeat(20));
      txt += " · " + (rt.topo.ground.has(net) ? "0 V (GND)" : r.floating[net] ? "offen (nicht angeschlossen)" : r.v[net].toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " V");
      const cur = AvrDebug._state();
      if (p && p.t === "uno" && C.IO_BY_NAME[n] && cur && cur.S && cur.el === ed.el) {
        const io = C.IO_BY_NAME[n], s = cur.S.ports[io.port].pinState(io.bit);
        txt += " · " + ["Ausgang LOW", "Ausgang HIGH", "Eingang", "Eingang mit Pull-up"][s];
      }
    }
    tip.textContent = txt;
    const r = $(".cz-stage").getBoundingClientRect();
    tip.hidden = false;
    tip.style.left = Math.min(e.clientX - r.left + 14, r.width - tip.offsetWidth - 4) + "px";
    tip.style.top = (e.clientY - r.top + 16) + "px";
  }

  /* ---------- Eigenschaften ---------- */
  function renderProps() {
    if (!built) return;
    const box = $(".cz-props");
    if (!ed.circ) { box.innerHTML = ""; return; }
    if (ed.sel && ed.sel.type === "wire") {
      const w = ed.circ.wires.find(x => x.id === ed.sel.id);
      if (!w) { box.innerHTML = ""; return; }
      const nm = r => (r.p === "uno" ? "" : r.p + ".") + r.n;
      box.innerHTML = '<div class="cz-ph">Kabel</div><div class="small">' + esc(nm(w.a)) + " → " + esc(nm(w.b)) + '</div><div class="cz-sw">' +
        C.WIRE_COLORS.map(([c, n]) => '<button title="' + n + '" data-col="' + c + '" style="background:' + c + '"' + (w.c === c ? ' class="on"' : "") + "></button>").join("") +
        '</div><button class="cz-pbtn" data-pa="del">🗑 Kabel löschen</button>';
      box.querySelectorAll("[data-col]").forEach(b => b.onclick = () => { remember(); w.c = b.dataset.col; changed(); });
      box.querySelector('[data-pa="del"]').onclick = () => cmd("del");
      return;
    }
    const p = selPart();
    if (!p) {
      box.innerHTML = '<div class="cz-ph">Schaltung</div><div class="small cz-help">• Bauteile mit der Maus verschieben, sie rasten im 2,54-mm-Raster ein.<br>• Steckt ein Bauteil im Steckbrett, ist es mit der Reihe verbunden (a–e und f–j je Spalte, + und − je Schiene).<br>• Fährst du über einen Pin, leuchtet alles grün, was damit verbunden ist, und du siehst die Spannung.<br>• Taster: gedrückt halten. Schalter: anklicken. Poti: Knopf ziehen oder Mausrad.<br>• Die Reset-Taste auf der Platine startet das Programm neu.</div>';
      return;
    }
    const d = C.DEFS[p.t];
    let h = '<div class="cz-ph">' + esc(d.title) + "</div>";
    if (p.t !== "uno" && p.t !== "bb") h += '<label class="cz-f">Name <input data-k="label" value="' + esc(C.labelOf(p)) + '"></label>';
    if (p.t === "led") h += '<label class="cz-f">Farbe <select data-k="color">' + Object.keys(C.LED_COLORS).map(c => "<option" + (p.props.color === c ? " selected" : "") + ">" + c + "</option>").join("") + "</select></label>";
    if (p.t === "res" || p.t === "pot") {
      const vals = p.t === "res" ? [100, 150, 220, 330, 470, 680, 1000, 2200, 4700, 10000, 47000, 100000] : [1000, 10000, 100000];
      h += '<label class="cz-f">Widerstand <select data-k="ohmsel">' + vals.map(v => '<option value="' + v + '"' + (+p.props.ohm === v ? " selected" : "") + ">" + C.fmtOhm(v) + "</option>").join("") + '<option value="x"' + (vals.includes(+p.props.ohm) ? "" : " selected") + '>anderer …</option></select></label>' +
        '<label class="cz-f" data-ohmx' + (vals.includes(+p.props.ohm) ? " hidden" : "") + '>Ohm <input type="number" min="1" data-k="ohm" value="' + (+p.props.ohm) + '"></label>';
    }
    if (p.t === "pot") h += '<label class="cz-f">Stellung <input type="range" min="0" max="1" step="0.01" data-k="pos" value="' + (+p.props.pos || 0) + '"></label>';
    if (p.t === "sw") h += '<label class="cz-f">Stellung <select data-k="pos"><option value="0"' + (p.props.pos ? "" : " selected") + '>Mitte ↔ 1</option><option value="1"' + (p.props.pos ? " selected" : "") + ">Mitte ↔ 2</option></select></label>";
    if (p.t === "seg") h += '<label class="cz-f">Typ <select data-k="common"><option value="K"' + (p.props.common !== "A" ? " selected" : "") + '>gemeinsame Kathode (COM an GND)</option><option value="A"' + (p.props.common === "A" ? " selected" : "") + ">gemeinsame Anode (COM an 5V)</option></select></label>";
    h += '<div class="cz-live small"></div>';
    if (p.t !== "uno") h += '<div class="cz-pbtns"><button class="cz-pbtn" data-pa="rot">⟳ Drehen</button><button class="cz-pbtn" data-pa="del">🗑 Entfernen</button></div>';
    const pins = C.pinsOf(p);
    if (p.t !== "bb" && p.t !== "uno") h += '<div class="cz-ph2">Anschlüsse</div><div class="small">' + pins.map(q => "<b>" + esc(q.n) + "</b>: " + esc(q.lab)).join("<br>") + "</div>";
    box.innerHTML = h;
    box.querySelectorAll("[data-k]").forEach(inp => {
      const k = inp.dataset.k;
      const ev = inp.type === "range" ? "input" : "change";
      inp.addEventListener(ev, () => {
        if (k === "ohmsel") { if (inp.value === "x") { box.querySelector("[data-ohmx]").hidden = false; return; } remember(); p.props.ohm = +inp.value; changed(); return; }
        if (k === "pos" && p.t === "pot") { p.props.pos = +inp.value; interChanged(null); return; }
        remember();
        if (k === "label") p.label = inp.value.trim().slice(0, 20) || p.id;
        else if (k === "ohm") p.props.ohm = Math.max(1, +inp.value || 1);
        else if (k === "pos") p.props.pos = +inp.value;
        else p.props[k] = inp.value;
        changed();
      });
    });
    box.querySelectorAll("[data-pa]").forEach(b => b.onclick = () => cmd(b.dataset.pa));
    liveProps();
  }
  function liveProps() {
    const p = selPart(), box = built && $(".cz-props .cz-live");
    if (!p || !box || !ed.disp) return;
    let t = "";
    const mA = c => (c * 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " mA";
    if (p.t === "led") t = "Strom: " + mA(ed.disp.led[p.id + ":0"] || 0) + (ed.disp.ledMax[p.id + ":0"] > 0.0002 ? " (Spitze " + mA(ed.disp.ledMax[p.id + ":0"]) + ")" : "");
    if (p.t === "rgb") t = "R " + mA(ed.disp.led[p.id + ":R"] || 0) + " · G " + mA(ed.disp.led[p.id + ":G"] || 0) + " · B " + mA(ed.disp.led[p.id + ":B"] || 0);
    if (p.t === "pot") { const rt = liveRt() || ed.rt0; const net = rt && rt.topo.netOf.get(p.id + "|S"); if (net != null && rt) t = "Schleifer: " + (rt.get(rt.key || "2".repeat(20)).v[net] || 0).toLocaleString("de-DE", { maximumFractionDigits: 2 }) + " V"; }
    if (p.t === "buz") { const z = ed.disp.buz[p.id]; t = z && z.on > 0.01 ? (z.freq >= 20 ? "Ton: " + Math.round(z.freq) + " Hz" : "an") : "still"; }
    if (box.textContent !== t) box.textContent = t;
  }

  /* ---------- Ton ---------- */
  function syncSound() { if (built) { const b = $('[data-c="snd"]'); b.textContent = sound ? "🔊" : "🔇"; b.classList.toggle("on", sound); } }
  function ensureAudio() { if (!sound || audio) return; try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "square"; o.frequency.value = 440; g.gain.value = 0; o.connect(g); g.connect(ctx.destination); o.start(); audio = { ctx, o, g }; } catch (e) {} }
  function stopSound() { if (audio) audio.g.gain.value = 0; }
  function playSound(d) {
    if (!sound || !audio) return;
    const cur = AvrDebug._state();
    const live = cur && cur.el === ed.el && AvrDebug.isRunning() && AvrDebug.speed() === "real";
    let f = 0;
    if (live && d) Object.values(d.buz).forEach(z => { if (z.on > 0.05) f = f || (z.freq >= 20 ? z.freq : 2000); });
    try { audio.g.gain.setTargetAtTime(f ? 0.04 : 0, audio.ctx.currentTime, 0.01); if (f) audio.o.frequency.setTargetAtTime(Math.min(8000, f), audio.ctx.currentTime, 0.01); } catch (e) {}
  }

  function docChanged() {
    if (!built) return;
    renderPick();
    if (ed.el && !ed.el.isConnected) { const w = root.closest(".fwin"); load(w && !w.hidden ? asmBlocks()[0] || null : null); }
    else if (!ed.el) { const w = root.closest(".fwin"); if (w && !w.hidden && asmBlocks().length) load(asmBlocks()[0]); }
  }
  // Ein Block hat sich geändert (z. B. Schaltung im Block neu) → Anzeige auffrischen
  function blockChanged(el) { if (built && el === ed.el) { rebuildRts(); render(); paint(); } }
  document.getElementById("btnCirc").onclick = () => open();
  let dcT = 0;
  new MutationObserver(() => { clearTimeout(dcT); dcT = setTimeout(docChanged, 160); }).observe(blocksEl, { childList: true });
  if (Tools._wins.tabCirc && !Tools._wins.tabCirc.el.hidden) setTimeout(() => open(), 400);
  return { open, blockChanged, _ed: ed, cmd };
})();
