"use strict";

/* ================= Tabs, Knöpfe, Start ================= */
/* ---------- Werkzeuge als schwebende Fenster (verschieben, Größe ändern, im Vordergrund) ---------- */
const Tools = (() => {
  const DEF = {
    tabCalc: { icon: "🧮", title: "Taschenrechner", w: 320, h: 560 },
    tabConv: { icon: "🔢", title: "Zahlensysteme", w: 390, h: 580 },
    tabEq: { icon: "x=", title: "Gleichungen", w: 390, h: 500 },
    tabAvr: { icon: "🐞", title: "AVR-Simulator (ATmega328P)", w: 1000, h: 640 },
    tabCirc: { icon: "🔌", title: "Arduino-Schaltung", w: 1120, h: 700 }
  };
  const wins = {};
  let z = 700;
  const key = id => "mitschriften-fwin-" + id;
  const load = id => { try { return JSON.parse(lsGet(key(id)) || "null"); } catch (e) { return null; } };
  const store = id => { const w = wins[id]; if (!w) return; const r = w.el; lsSet(key(id), JSON.stringify({ x: r.offsetLeft, y: r.offsetTop, w: r.offsetWidth, h: w.min ? w.h : r.offsetHeight, open: !r.hidden, min: w.min })); };
  function clamp(el) {
    const W = innerWidth, H = innerHeight;
    el.style.width = Math.min(el.offsetWidth, W - 16) + "px";
    if (!el.classList.contains("min")) el.style.height = Math.min(el.offsetHeight, H - 16) + "px";
    el.style.left = Math.max(8, Math.min(el.offsetLeft, W - el.offsetWidth - 8)) + "px";
    el.style.top = Math.max(8, Math.min(el.offsetTop, H - 40)) + "px";
  }
  function front(id) { const w = wins[id]; if (!w) return; w.el.style.zIndex = ++z; Object.values(wins).forEach(x => x.el.classList.toggle("front", x === w)); }
  function build(id) {
    const d = DEF[id], tab = document.getElementById(id);
    const el = document.createElement("div");
    el.className = "fwin"; el.dataset.tool = id; el.hidden = true;
    el.setAttribute("role", "dialog"); el.setAttribute("aria-label", d.title);
    el.innerHTML = "<div class='fw-head'><span class='fw-ic'></span><span class='fw-t'></span><span class='fw-sp'></span>" +
      "<button class='fw-min' title='Einklappen'>–</button><button class='fw-x' title='Schließen'>✕</button></div><div class='fw-body'></div>" +
      "<div class='fw-rs fw-e'></div><div class='fw-rs fw-s'></div><div class='fw-rs fw-w'></div><div class='fw-rs fw-se' title='Größe ändern'></div>";
    el.querySelector(".fw-ic").textContent = d.icon;
    el.querySelector(".fw-t").textContent = d.title;
    tab.classList.add("active");
    el.querySelector(".fw-body").appendChild(tab);
    document.body.appendChild(el);
    const w = wins[id] = { el, min: false, h: d.h };
    const s = load(id) || {};
    const n = Object.keys(wins).length - 1;
    el.style.width = (s.w || d.w) + "px"; el.style.height = (s.h || d.h) + "px";
    el.style.left = (s.x != null ? s.x : innerWidth - (s.w || d.w) - 24 - n * 28) + "px";
    el.style.top = (s.y != null ? s.y : 104 + n * 28) + "px";
    w.h = s.h || d.h;
    if (s.min) setMin(id, true, true);
    el.addEventListener("pointerdown", () => front(id), true);
    el.querySelector(".fw-x").onclick = () => close(id);
    el.querySelector(".fw-min").onclick = () => setMin(id, !w.min);
    // Verschieben an der Titelleiste
    const head = el.querySelector(".fw-head");
    head.addEventListener("pointerdown", e => {
      if (e.button !== 0 || e.target.closest("button")) return;
      e.preventDefault();
      const sx = e.clientX - el.offsetLeft, sy = e.clientY - el.offsetTop;
      head.setPointerCapture(e.pointerId);
      document.body.classList.add("fw-dragging");
      const mv = ev => { el.style.left = Math.max(8 - el.offsetWidth + 80, Math.min(innerWidth - 80, ev.clientX - sx)) + "px"; el.style.top = Math.max(0, Math.min(innerHeight - 32, ev.clientY - sy)) + "px"; };
      const up = () => { head.removeEventListener("pointermove", mv); head.removeEventListener("pointerup", up); head.removeEventListener("pointercancel", up); document.body.classList.remove("fw-dragging"); store(id); };
      head.addEventListener("pointermove", mv); head.addEventListener("pointerup", up); head.addEventListener("pointercancel", up);
    });
    head.addEventListener("dblclick", e => { if (!e.target.closest("button")) setMin(id, !w.min); });
    // Größe ändern an Rand und Ecke
    el.querySelectorAll(".fw-rs").forEach(g => g.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      if (w.min) setMin(id, false);
      const r0 = { x: e.clientX, y: e.clientY, l: el.offsetLeft, w: el.offsetWidth, h: el.offsetHeight };
      const E = g.classList.contains("fw-e") || g.classList.contains("fw-se"), S = g.classList.contains("fw-s") || g.classList.contains("fw-se"), Wd = g.classList.contains("fw-w");
      g.setPointerCapture(e.pointerId);
      document.body.classList.add("fw-dragging");
      const mv = ev => {
        if (E) el.style.width = Math.max(240, Math.min(innerWidth - el.offsetLeft - 4, r0.w + ev.clientX - r0.x)) + "px";
        if (Wd) { const nw = Math.max(240, Math.min(r0.l + r0.w - 4, r0.w - (ev.clientX - r0.x))); el.style.width = nw + "px"; el.style.left = (r0.l + r0.w - nw) + "px"; }
        if (S) el.style.height = Math.max(140, Math.min(innerHeight - el.offsetTop - 4, r0.h + ev.clientY - r0.y)) + "px";
      };
      const up = () => { g.removeEventListener("pointermove", mv); g.removeEventListener("pointerup", up); g.removeEventListener("pointercancel", up); document.body.classList.remove("fw-dragging"); w.h = el.offsetHeight; store(id); window.dispatchEvent(new Event("resize")); };
      g.addEventListener("pointermove", mv); g.addEventListener("pointerup", up); g.addEventListener("pointercancel", up);
    }));
    return w;
  }
  function setMin(id, on, quiet) {
    const w = wins[id]; if (!w) return;
    if (on && !w.min) w.h = w.el.offsetHeight;
    w.min = on;
    w.el.classList.toggle("min", on);
    w.el.style.height = on ? "" : w.h + "px";
    const b = w.el.querySelector(".fw-min"); b.textContent = on ? "▢" : "–"; b.title = on ? "Ausklappen" : "Einklappen";
    if (!quiet) { if (!on) clamp(w.el); store(id); }
  }
  function sync() { document.querySelectorAll(".ab-tool").forEach(b => b.classList.toggle("on", !!(wins[b.dataset.tool] && !wins[b.dataset.tool].el.hidden))); }
  function open(id) {
    const w = wins[id] || build(id);
    w.el.hidden = false;
    if (w.min) setMin(id, false);
    clamp(w.el); front(id); store(id); sync();
    const f = w.el.querySelector("input:not([type=radio]):not([type=checkbox]), select");
    if (f && !w.el.contains(document.activeElement)) setTimeout(() => f.focus({ preventScroll: true }), 0);
    return w;
  }
  function close(id) { const w = wins[id]; if (!w) return; w.el.hidden = true; store(id); sync(); }
  function toggle(id) { const w = wins[id]; if (w && !w.el.hidden && w.el.classList.contains("front") && !w.min) close(id); else open(id); }
  document.querySelectorAll(".ab-tool").forEach(b => b.onclick = () => toggle(b.dataset.tool));
  window.addEventListener("resize", () => Object.values(wins).forEach(w => { if (!w.el.hidden) clamp(w.el); }));
  // Alle Werkzeug-Inhalte gleich in Fenster verpacken, damit sie wie vorher funktionieren; geöffnete Fenster wiederherstellen
  Object.keys(DEF).forEach(id => { build(id); const s = load(id); if (s && s.open) { wins[id].el.hidden = false; clamp(wins[id].el); } });
  sync();
  return { open, close, toggle, front, _wins: wins };
})();
