"use strict";

/* ================= Bauteile aus dem Programm ableiten und automatisch aufbauen =================
   Circuit.derive(prog)  → Liste der Bauteile, die das Programm offenbar braucht
   Circuit.build(needs)  → fertige Schaltung (Uno + Steckbrett + Bauteile + Kabel)
   Wird von Assemblix (Schaltung „automatisch“, Arduino-Scan) und vom Simulations-Pop-up in Skriva benutzt. */
(() => {
  const C = Circuit;
  const PIN_REG = { 0x23: "B", 0x26: "C", 0x29: "D" };
  const DDR_REG = { 0x24: "B", 0x27: "C", 0x2A: "D" };
  const PORT_REG = { 0x25: "B", 0x28: "C", 0x2B: "D" };
  const ioName = (port, bit) => { const q = C.UNO_IO.find(x => x.port === port && x.bit === bit); return q ? q.n : null; };
  // Timer-Ausgänge: [Register TCCRxA, Bit-Position COM, Pin]
  const OC = [[0x44, 6, "D6"], [0x44, 4, "D5"], [0x80, 6, "D9"], [0x80, 4, "D10"], [0xB0, 6, "D11"], [0xB0, 4, "D3"]];
  const LED_ORDER = ["rot", "gelb", "grün", "blau"];

  /* ---------- Programm im Simulator laufen lassen und beobachten ---------- */
  function derive(prog, opt) {
    opt = opt || {};
    if (!prog || !prog.ok || typeof AvrSim === "undefined") return { needs: [], notes: [] };
    const S = AvrSim.create(prog, { freq: 16e6 });
    const cpu = S.cpu;
    const seen = { ddr: { B: 0, C: 0, D: 0 }, pull: { B: 0, C: 0, D: 0 }, readPort: { B: 0, C: 0, D: 0 }, bitTest: { B: 0, C: 0, D: 0 }, adc: new Set() };
    Object.entries(DDR_REG).forEach(([a, p]) => wrapWrite(+a, v => { seen.ddr[p] |= v; }));
    Object.entries(PORT_REG).forEach(([a, p]) => wrapWrite(+a, v => { seen.pull[p] |= v & ~cpu.data[+a - 1]; }));
    Object.entries(PIN_REG).forEach(([a, p]) => {
      const orig = cpu.readHooks[+a];
      cpu.readHooks[+a] = addr => {
        const op = cpu.progMem[cpu.pc];
        if ((op & 0xFD00) === 0x9900 && ((op >> 3) & 0x1F) === +a - 0x20) seen.bitTest[p] |= 1 << (op & 7);   // sbic/sbis PINx,b
        else seen.readPort[p] |= ~cpu.data[+a + 1] & 0xFF;                                                // in rX, PINx
        return orig ? orig(addr) : cpu.data[addr];
      };
    });
    wrapWrite(0x7A, v => { if (v & 0x40) seen.adc.add(cpu.data[0x7C] & 0x0F); });
    function wrapWrite(a, fn) {
      const orig = cpu.writeHooks[a];
      cpu.writeHooks[a] = (value, old, addr, mask) => { fn(value); return orig ? orig(value, old, addr, mask) : false; };
    }
    // Pegelwechsel pro Pin zählen (Ton oder Blinken?)
    const tog = {};
    Object.entries(S.ports).forEach(([n, port]) => port.addListener((v, old) => {
      const ch = v ^ old;
      for (let b = 0; b < 8; b++) if (ch & (1 << b)) {
        const k = n + b, t = tog[k] || (tog[k] = { n: 0, hi: 0, last: cpu.cycles, lv: (old >> b) & 1, first: cpu.cycles });
        if (t.lv) t.hi += cpu.cycles - t.last;
        t.n++; t.last = cpu.cycles; t.lv = (v >> b) & 1;
      }
    }));
    for (let i = 0; i < 6; i++) S.adc.channelValues[i] = 2.5;
    const budget = opt.cycles || 6e6, t0 = Date.now(), wall = opt.ms || 900;
    function run(cycles) {
      const end = cpu.cycles + cycles;
      let k = 0;
      while (cpu.cycles < end) {
        if (S.step() === "break") break;
        if (++k % 20000 === 0) { if (Date.now() - t0 > wall) return false; if (S.endReason()) return true; }
      }
      return true;
    }
    // Phase 1: nichts gedrückt
    run(budget * 0.45);
    // Phase 2: alle erkannten Eingänge betätigen (Pull-up → nach GND, sonst nach 5V)
    const inputs = inputBits();
    inputs.forEach(q => S.setInput(q.port, q.bit, q.pull !== "up"));
    for (let i = 0; i < 6; i++) S.adc.channelValues[i] = 4.2;
    run(budget * 0.35);
    // Phase 3: wieder loslassen
    inputs.forEach(q => S.setInput(q.port, q.bit, null));
    for (let i = 0; i < 6; i++) S.adc.channelValues[i] = 0.8;
    run(budget * 0.2);
    const inputs2 = inputBits();

    function inputBits() {
      const out = [];
      ["B", "C", "D"].forEach(port => {
        const eimsk = cpu.data[0x3D], pcmsk = { B: cpu.data[0x6B], C: cpu.data[0x6C], D: cpu.data[0x6D] }[port];
        for (let bit = 0; bit < 8; bit++) {
          const m = 1 << bit, n = ioName(port, bit);
          if (!n || (seen.ddr[port] & m)) continue;
          const pullUp = !!(seen.pull[port] & m);
          const irq = port === "D" && ((bit === 2 && eimsk & 1) || (bit === 3 && eimsk & 2));
          const used = (seen.bitTest[port] & m) || (pullUp && (seen.readPort[port] & m)) || irq || (pcmsk & m);
          if (port === "C" && seen.adc.has(bit) && !(seen.bitTest[port] & m)) continue;
          if (used) out.push({ port, bit, n, pull: pullUp ? "up" : "down" });
        }
      });
      return out;
    }

    const needs = [], notes = [];
    const serialOn = !!(cpu.data[0xC1] & 0x18);
    // Ausgänge
    ["B", "C", "D"].forEach(port => {
      for (let bit = 0; bit < 8; bit++) {
        if (!(seen.ddr[port] & (1 << bit))) continue;
        const n = ioName(port, bit);
        if (!n) continue;
        if (serialOn && (n === "D0" || n === "D1")) continue;
        if (n === "D13") { notes.push("D13 steuert die LED „L“ auf der Platine – dafür ist kein Bauteil nötig."); continue; }
        if (port === "B" && (bit === 3 || bit === 5) && cpu.data[0x4C] & 0x40) continue;            // SPI
        let kind = "led";
        const oc = OC.find(o => o[2] === n);
        const com = oc ? (cpu.data[oc[0]] >> oc[1]) & 3 : 0;
        const t = tog[port + bit];
        const secs = t && t.n > 2 ? (t.last - t.first) / 16e6 : 0;
        const f = t && secs > 0 ? (t.n - 1) / 2 / secs : 0;
        const duty = t && t.last > t.first ? t.hi / (t.last - t.first) : 0;
        if (com === 1 && f >= 30) kind = "buz";
        else if (com >= 2) kind = "led";
        else if (t && t.n > 40 && f >= 100 && f <= 9000 && duty > 0.3 && duty < 0.7) kind = "buz";
        needs.push({ kind, pin: n, freq: kind === "buz" ? Math.round(f) : 0 });
      }
    });
    // Eingänge
    const ins = new Map();
    inputs.concat(inputs2).forEach(q => ins.set(q.n, q));
    ins.forEach(q => needs.push({ kind: "btn", pin: q.n, pull: q.pull }));
    seen.adc.forEach(ch => { if (ch < 6) needs.push({ kind: "pot", pin: "A" + ch }); });
    let li = 0;
    needs.forEach(x => { if (x.kind === "led") x.color = LED_ORDER[li++ % LED_ORDER.length]; });
    return { needs: sortNeeds(needs), notes, serial: serialOn };
  }
  const pinX = n => { const q = C.pinsOf(C.blank().parts[0]).find(x => x.n === n); return q ? q.x : 0; };
  function sortNeeds(needs) {
    // digitale Pins von links nach rechts wie auf der Platine (D13 … D0), danach die analogen
    return needs.slice().sort((a, b) => (/^A/.test(a.pin) - /^A/.test(b.pin)) || pinX(a.pin) - pinX(b.pin));
  }

  /* ---------- Schaltung aufbauen ---------- */
  const WIDTH = { led: 7, btn: 4, btnd: 6, pot: 4, buz: 4 };
  const SIG = ["#2bb24c", "#2f7bff", "#ff8c1a", "#9b59b6", "#f7c600", "#2bb24c", "#2f7bff", "#ff8c1a"];
  function build(needs) {
    needs = sortNeeds((needs || []).filter(x => x && x.pin && WIDTH[x.kind === "btn" && x.pull === "down" ? "btnd" : x.kind]));
    const circ = C.blank();
    if (!needs.length) return circ;
    const BBY = -240, J = BBY + 140, BN = BBY + 170, BP = BBY + 160;
    const boards = [];
    const board = i => {
      while (boards.length <= i) { const id = "BB" + (boards.length + 1); boards.push(id); circ.parts.push({ id, t: "bb", x: boards.length === 1 ? 0 : 320 * (boards.length - 1), y: BBY, r: 0, props: {} }); }
      return boards[i];
    };
    board(0);
    const ids = {};
    const nid = pre => { ids[pre] = (ids[pre] || 0) + 1; return pre + ids[pre]; };
    let wn = 0;
    const W = (a, an, b, bn, c, pts) => circ.wires.push({ id: "w" + (++wn), a: { p: a, n: an }, b: { p: b, n: bn }, c, pts: pts || [] });
    const P = (t, b, col, row, props, r) => {
      const id = nid(C.DEFS[t].prefix || "X");
      const bx = circ.parts.find(p => p.id === b).x;
      circ.parts.push({ id, t, x: bx + col * 10, y: BBY + ({ f: 100, g: 110, h: 120, i: 130, j: 140 }[row]), r: r || 0, props: Object.assign({}, C.DEFS[t].props || {}, props || {}) });
      return id;
    };
    // Spalten vergeben (Spalte 1 bleibt für die Stromschienen)
    let bi = 0, col = 2;
    const plan = needs.map(x => {
      const w = WIDTH[x.kind === "btn" && x.pull === "down" ? "btnd" : x.kind];
      if (col + w - 2 > 30) { bi++; col = 2; }
      const p = { x, b: board(bi), bi, col };
      col += w;
      return p;
    });
    const useGnd = new Set(), use5V = new Set();
    // Kabel vom Uno zur Spalte: Fahrspuren zwischen Platine und Steckbrett
    const lanes = { r: 0, l: 0 };
    const digital = plan.filter(p => !/^A/.test(p.x.pin) || p.x.kind !== "pot");
    const right = digital.filter(p => colX(p) > pinX(p.x.pin)).sort((a, b) => pinX(b.x.pin) - pinX(a.x.pin));
    const left = digital.filter(p => colX(p) < pinX(p.x.pin)).sort((a, b) => pinX(a.x.pin) - pinX(b.x.pin));
    const laneOf = new Map();
    right.forEach(p => laneOf.set(p, -12 - 4 * (lanes.r++ % 11)));
    left.forEach(p => laneOf.set(p, -12 - 4 * (lanes.l++ % 11)));
    function colX(p) { return p.bi * 320 + p.col * 10; }
    let si = 0, ai = 0;
    plan.forEach(p => {
      const { x, b, col: c } = p;
      const sig = SIG[si++ % SIG.length];
      const isA = /^A/.test(x.pin);
      const bottom = isA;                     // analoge Pins sitzen unten an der Platine
      if (x.kind === "pot") {
        const id = P("pot", b, c, "f", { ohm: 10000, pos: 0.5 });
        W(b, "j" + c, b, "bn" + c, "#222"); useGnd.add(p.bi);
        W(b, "j" + (c + 2), b, "bp" + (c + 2), "#e5383b"); use5V.add(p.bi);
        routeBottom(p, b, "i" + (c + 1), sig);
        return id;
      }
      // Signal-Kabel vom Pin zur ersten Spalte
      if (bottom) routeBottom(p, b, "j" + c, sig);
      else {
        const px = pinX(x.pin), tx = colX(p), lane = laneOf.get(p);
        W("uno", x.pin, b, "j" + c, sig, px === tx ? [] : [[px, lane], [tx, lane]]);
      }
      if (x.kind === "led") {
        P("res", b, c, "g", { ohm: 220 });
        P("led", b, c + 4, "f", { color: x.color || "rot" });
        W(b, "j" + (c + 5), b, "bn" + (c + 5), "#222"); useGnd.add(p.bi);
      } else if (x.kind === "buz") {
        P("buz", b, c, "f");
        W(b, "j" + (c + 2), b, "bn" + (c + 2), "#222"); useGnd.add(p.bi);
      } else if (x.kind === "btn") {
        P("btn", b, c, "f");
        if (x.pull === "down") {
          W(b, "j" + (c + 2), b, "bp" + (c + 2), "#e5383b"); use5V.add(p.bi);
          P("res", b, c, "h", { ohm: 10000 });
          W(b, "j" + (c + 4), b, "bn" + (c + 4), "#222"); useGnd.add(p.bi);
        } else { W(b, "j" + (c + 2), b, "bn" + (c + 2), "#222"); useGnd.add(p.bi); }
      }
    });
    function routeBottom(p, b, hole, sig) {
      // vom Steckbrett rechts an der Platine vorbei nach unten zum Analog-Pin
      const k = ai++, tx = colX(p) + (hole[0] === "i" ? 10 : 0), px = pinX(p.x.pin);
      const lane = -12 - 4 * ((lanes.r++) % 11), sideX = Math.max(300, 320 * boards.length - 10) + 8 + k * 6, low = 222 + k * 6;
      W(b, hole, "uno", p.x.pin, sig, [[tx, lane], [sideX, lane], [sideX, low], [px, low]]);
    }
    // Stromschienen: GND oben (GND3) und 5V links herum; weitere Steckbretter über die Schienen verbinden
    const needG = useGnd.size > 0, need5 = use5V.size > 0;
    if (needG) W("uno", "GND3", boards[0], "bn1", "#222", [[110, -6], [10, -6]]);
    if (need5) W("uno", "5V", boards[0], "bp1", "#e5383b", [[130, 238 + ai * 6], [-30, 238 + ai * 6], [-30, BP], [10, BP]]);
    for (let i = 1; i < boards.length; i++) {
      if (needG) W(boards[i - 1], "bn30", boards[i], "bn1", "#222");
      if (need5) W(boards[i - 1], "bp30", boards[i], "bp1", "#e5383b");
    }
    // Namen der Bauteile nach dem Pin, an dem sie hängen
    plan.forEach((p, i) => {
      const part = circ.parts.filter(q => q.t !== "bb" && q.t !== "uno" && q.t !== "res")[i];
      if (part) part.label = ({ led: "LED", btn: "Taster", pot: "Poti", buz: "Summer" }[p.x.kind]) + " " + p.x.pin;
    });
    return C.normalize(circ);
  }

  // Beschreibung für Listen und Dialoge
  function describe(x) {
    if (x.kind === "led") return "LED (" + (x.color || "rot") + ") mit 220 Ω an " + x.pin;
    if (x.kind === "buz") return "Summer an " + x.pin + (x.freq ? " (≈ " + x.freq + " Hz)" : "");
    if (x.kind === "btn") return "Taster an " + x.pin + (x.pull === "down" ? " nach 5V (mit 10 kΩ nach GND)" : " nach GND (interner Pull-up)");
    if (x.kind === "pot") return "Potentiometer 10 kΩ an " + x.pin;
    return x.kind + " an " + x.pin;
  }
  // aus Quelltext: übersetzen und ableiten
  function fromSource(src) {
    const r = AvrAsm.assemble(src);
    if (!r.ok) return { ok: false, needs: [], notes: [] };
    const d = derive(r);
    return { ok: true, needs: d.needs, notes: d.notes, circ: build(d.needs) };
  }
  Object.assign(C, { derive, build, describe, fromSource, sortNeeds });
})();
