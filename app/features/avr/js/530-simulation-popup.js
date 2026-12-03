"use strict";

/* ================= Simulation als kleines Fenster direkt in Skriva =================
   „◉ Simulation“ am Assembler-Block: der virtuelle Arduino läuft in Echtzeit mit den Bauteilen des Blocks.
   Hat der Block keine Schaltung, leitet Skriva die nötigen Bauteile aus dem Code ab (LEDs, Taster, Potis, Summer).
   Taster drücken, Poti drehen, Schalter umlegen geht direkt im Bild. Schaltung bearbeiten, Debugger und der echte
   Arduino sind in Assemblix. */
const AvrPop = (() => {
  const C = Circuit;
  const root = document.getElementById("tabSim");
  if (!root) return { open() {}, srcChanged() {}, blockChanged() {} };
  const st = { el: null, r: null, S: null, rt: null, circ: null, auto: null, pressed: new Set(), run: false, speed: lsGet("mitschriften-sim-speed") || "real", stale: false, t0: 0, c0: 0, timer: 0, serSeen: 0, drag: null };
  let sound = lsGet("mitschriften-circ-sound") !== "0", audio = null;
  root.innerHTML = `
<div class="sp-bar">
  <button class="sp-go" data-c="run" title="Starten / Anhalten">▶ Start</button>
  <button data-c="reset" title="Neu übersetzen und von vorn starten">⟲ Neustart</button>
  <select data-c="speed" title="Tempo"><option value="real">Echtzeit</option><option value="slow">Zeitlupe (1/20)</option></select>
  <button data-c="snd" title="Ton des Summers an/aus"></button>
  <span class="sp-st small"></span><span class="sp-sp"></span>
  <button class="sp-asx" data-c="asx" title="In Assemblix öffnen: Schaltung bearbeiten, Debugger, echter Arduino">◈ Assemblix</button>
</div>
<div class="sp-msg small" hidden></div>
<div class="sp-stage"><svg class="cz-svg" xmlns="http://www.w3.org/2000/svg">${C.DEFS_SVG}<g class="sp-scene"></g></svg></div>
<div class="sp-ser" hidden><div class="sp-serh small"><span>Serielle Ausgabe</span><span class="sp-baud"></span></div><pre></pre></div>
<div class="sp-hint small">Taster gedrückt halten, Schalter anklicken, Poti ziehen oder Mausrad · Für den echten Arduino: <a href="#" data-c="ard">⚡ in Assemblix hochladen</a></div>`;
  const $ = s => root.querySelector(s);
  const scene = $(".sp-scene"), svg = $("svg");
  root.querySelectorAll("[data-c]").forEach(b => { if (b.tagName !== "SELECT") { b.addEventListener("mousedown", e => e.preventDefault()); b.onclick = e => { e.preventDefault(); cmd(b.dataset.c); }; } });
  $('[data-c="speed"]').value = st.speed;
  $('[data-c="speed"]').onchange = e => { st.speed = e.target.value; lsSet("mitschriften-sim-speed", st.speed); st.t0 = performance.now(); st.c0 = st.S ? st.S.cpu.cycles : 0; };

  function msg(html, kind) { const m = $(".sp-msg"); m.hidden = !html; m.className = "sp-msg small" + (kind ? " " + kind : ""); m.innerHTML = html || ""; }
  function open(el) {
    if (!el) return;
    Tools.open("tabSim");
    load(el);
    start();
  }
  // Block laden: übersetzen, Schaltung holen oder ableiten
  function load(el) {
    stop();
    st.el = el; st.stale = false; st.pressed.clear(); st.auto = null;
    const r = AvrAsm.assemble(el._asmSrc());
    st.r = r;
    if (!r.ok) {
      st.S = null; st.rt = null;
      msg("✗ Der Code hat " + r.errors.length + " Fehler: " + r.errors.slice(0, 4).map(e => '<a href="#" data-l="' + e.line + '">Zeile ' + e.line + "</a> " + esc(e.msg)).join(" · "), "err");
      $(".sp-msg").querySelectorAll("[data-l]").forEach(a => a.onclick = ev => { ev.preventDefault(); el._gotoLine(+a.dataset.l); });
      draw(); status(); return false;
    }
    const own = el._getData().circuit;
    if (own && !C.isEmpty(own)) st.circ = C.normalize(JSON.parse(JSON.stringify(own)));
    else {
      const d = C.derive(r);
      st.auto = d;
      st.circ = C.build(d.needs);
    }
    st.S = AvrSim.create(r, { freq: 16e6 });
    const stdin = el._stdin ? el._stdin() : "";
    if (stdin) st.S.sendSerial(stdin.replace(/\r\n?/g, "\n") + (/\n$/.test(stdin) ? "" : "\n"));
    st.rt = C.runtime(st.circ, { pressed: st.pressed }, st.S);
    st.serSeen = 0;
    $(".sp-ser pre").textContent = "";
    if (st.auto) {
      const n = st.auto.needs.length;
      msg(n ? "Der Block hat noch keine Schaltung – aus dem Code abgeleitet: " + esc(st.auto.needs.map(C.describe).join(" · ")) + ' <a href="#" class="sp-take">In den Block übernehmen</a>'
        : esc(st.auto.notes[0] || "Das Programm braucht keine Bauteile – zu sehen ist die Platine mit der LED „L“ an Pin 13."));
      const a = $(".sp-take"); if (a) a.onclick = e => { e.preventDefault(); el._setCirc(st.circ); st.auto = null; msg("✓ Schaltung in den Block übernommen."); };
    } else msg("");
    draw(); status();
    return true;
  }
  function draw() {
    if (!st.circ) { scene.innerHTML = ""; return; }
    scene.innerHTML = C.sceneSvg(st.circ, { pressed: st.pressed });
    const [x0, y0, x1, y1] = C.bounds(st.circ);
    svg.setAttribute("viewBox", [x0, y0, x1 - x0, y1 - y0].join(" "));
    paint();
  }
  function paint() {
    if (!st.rt) return;
    const d = st.rt.frame();
    C.paintLive(scene, d);
    const warn = d.warn || [];
    const w = $(".sp-msg");
    if (warn.length && (w.hidden || w.classList.contains("warn"))) msg(warn.map(x => "⚠ " + esc(x)).join("<br>"), "warn");
    playSound(d);
  }
  function status() {
    const b = $('[data-c="run"]');
    b.textContent = st.run ? "⏸ Pause" : "▶ Start";
    b.disabled = !st.S;
    $(".sp-st").textContent = !st.S ? "" : (st.run ? "● läuft · " : "angehalten · ") + fmtTime(st.S.cpu.cycles / st.S.freq) + (st.stale ? " · Code geändert, ⟲ Neustart" : "");
    const ser = st.S && st.S.serial.length;
    $(".sp-ser").hidden = !ser;
    if (ser && st.S.serial.length !== st.serSeen) {
      st.serSeen = st.S.serial.length;
      const pre = $(".sp-ser pre");
      pre.textContent = st.S.serialText().replace(/\r\n?/g, "\n").slice(-8000);
      pre.scrollTop = pre.scrollHeight;
      $(".sp-baud").textContent = avrBaud(st.S.freq, st.S.cpu.data).text;
    }
  }
  /* ---------- Laufen lassen ---------- */
  function start() {
    if (!st.S || st.run) return;
    st.run = true; st.t0 = performance.now(); st.c0 = st.S.cpu.cycles;
    ensureAudio();
    tick();
  }
  function stop() { st.run = false; clearTimeout(st.timer); stopSound(); }
  function tick() {
    if (!st.run) return;
    const win = root.closest(".fwin");
    if (!st.el || !st.el.isConnected || (win && win.hidden)) { stop(); status(); return; }
    const S = st.S, rate = st.speed === "slow" ? S.freq / 20 : S.freq;
    const target = st.c0 + (performance.now() - st.t0) / 1000 * rate;
    const tEnd = performance.now() + 30;
    let why = "";
    while (S.cpu.cycles < target && !why) {
      for (let k = 0; k < 2000; k++) { if (S.step()) { why = "break"; break; } }
      if (performance.now() > tEnd) { st.t0 = performance.now(); st.c0 = S.cpu.cycles; break; }   // Rechner zu langsam: nicht hinterherhetzen
      const e = S.endReason(); if (e && e !== "loop") why = e;
    }
    paint(); status();
    if (why) { stop(); status(); msg(esc(AvrReport.why2text(S, st.r, why, 0)[0]), why === "pc" ? "err" : ""); return; }
    st.timer = setTimeout(tick, 16);
  }
  function cmd(c) {
    if (c === "run") { if (st.run) { stop(); status(); } else { if (st.stale && st.el) load(st.el); start(); status(); } return; }
    if (c === "reset") { if (st.el) { const ok = load(st.el); if (ok) start(); status(); } return; }
    if (c === "asx") { if (st.el) AsmLink.open(st.el); return; }
    if (c === "ard") { if (st.el) AsmLink.open(st.el, "upload"); return; }
    if (c === "snd") { sound = !sound; lsSet("mitschriften-circ-sound", sound ? "1" : "0"); syncSound(); if (!sound) stopSound(); else ensureAudio(); }
  }
  /* ---------- Bedienen: Taster, Schalter, Poti, Reset ---------- */
  const partOf = node => { const g = node.closest && node.closest("[data-part]"); return g && st.circ ? st.circ.parts.find(p => p.id === g.getAttribute("data-part")) : null; };
  const inter = () => { if (st.rt) { st.rt.rebuild(); } draw(); };
  svg.addEventListener("pointerdown", e => {
    const act = e.target.closest && e.target.closest("[data-act]");
    if (!act || !st.circ) return;
    e.preventDefault();
    const p = partOf(act), a = act.getAttribute("data-act");
    if (a === "reset") { if (st.S) { st.S.reset(); if (st.rt) { st.rt.lastLevel = []; st.rt.onChange(true); } } return; }
    if (a === "press" && p) { st.pressed.add(p.id); st.drag = { kind: "press", id: p.id }; svg.setPointerCapture(e.pointerId); inter(); return; }
    if (a === "toggle" && p) { p.props.pos = p.props.pos ? 0 : 1; inter(); return; }
    if (a === "knob" && p) { st.drag = { kind: "knob", p, sy: e.clientY, pos: +p.props.pos || 0 }; svg.setPointerCapture(e.pointerId); }
  });
  svg.addEventListener("pointermove", e => { const d = st.drag; if (d && d.kind === "knob") { d.p.props.pos = Math.max(0, Math.min(1, d.pos + (d.sy - e.clientY) / 120)); inter(); } });
  const up = () => { const d = st.drag; st.drag = null; if (d && d.kind === "press") { st.pressed.delete(d.id); inter(); } };
  svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up);
  svg.addEventListener("wheel", e => {
    const k = e.target.closest && e.target.closest('[data-act="knob"]'); if (!k) return;
    e.preventDefault(); const p = partOf(k); if (p) { p.props.pos = Math.max(0, Math.min(1, (+p.props.pos || 0) - Math.sign(e.deltaY) * 0.05)); inter(); }
  }, { passive: false });
  /* ---------- Ton ---------- */
  function syncSound() { const b = $('[data-c="snd"]'); b.textContent = sound ? "🔊" : "🔇"; }
  function ensureAudio() { if (!sound || audio) return; try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "square"; o.frequency.value = 440; g.gain.value = 0; o.connect(g); g.connect(ctx.destination); o.start(); audio = { ctx, o, g }; } catch (e) {} }
  function stopSound() { if (audio) audio.g.gain.value = 0; }
  function playSound(d) {
    if (!sound || !audio) return;
    let f = 0;
    if (st.run && st.speed === "real" && d) Object.values(d.buz).forEach(z => { if (z.on > 0.05) f = f || (z.freq >= 20 ? z.freq : 2000); });
    try { audio.g.gain.setTargetAtTime(f ? 0.04 : 0, audio.ctx.currentTime, 0.01); if (f) audio.o.frequency.setTargetAtTime(Math.min(8000, f), audio.ctx.currentTime, 0.01); } catch (e) {}
  }
  syncSound();
  msg("Am Assembler-Block auf ◉ Simulation klicken – dann läuft das Programm hier mit seinen Bauteilen.");
  // Code im Block geändert: Hinweis, Neustart übernimmt ihn
  function srcChanged(el) { if (el === st.el && st.r) { st.stale = true; status(); } }
  // Schaltung im Block geändert (z. B. aus Assemblix): neu laden, falls gerade angezeigt
  function blockChanged(el) { if (el === st.el) { const was = st.run; load(el); if (was) start(); status(); } }
  const win = root.closest(".fwin");
  if (win) new MutationObserver(() => { if (win.hidden) { stop(); status(); } }).observe(win, { attributes: true, attributeFilter: ["hidden"] });
  return { open, srcChanged, blockChanged, _st: st };
})();
