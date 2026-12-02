"use strict";

/* ================= Arduino-Schaltung: Bauteile, Kabel, Elektrik ================= */
const Circuit = (() => {
  const GRID = 10;
  const VCC = 5;
  /* ---------- Uno-Platine ---------- */
  const UNO_IO = [];
  const UNO_PINS = [];
  (() => {
    const top = ["SCL", "SDA", "AREF", "GND", "D13", "D12", "D11", "D10", "D9", "D8"];
    top.forEach((n, i) => UNO_PINS.push({ n: n === "GND" ? "GND3" : n, x: 80 + i * 10, y: 10, lab: n.replace(/^D/, ""), top: true }));
    for (let i = 7; i >= 0; i--) UNO_PINS.push({ n: "D" + i, x: 190 + (7 - i) * 10, y: 10, lab: String(i), top: true });
    ["IOREF", "RESET", "3V3", "5V", "GND", "GND", "VIN"].forEach((n, i) => UNO_PINS.push({ n: n === "GND" ? "GND" + (i - 3) : n, x: 100 + i * 10, y: 200, lab: n === "3V3" ? "3.3V" : n }));
    for (let i = 0; i < 6; i++) UNO_PINS.push({ n: "A" + i, x: 180 + i * 10, y: 200, lab: "A" + i });
    for (let i = 0; i < 8; i++) UNO_IO.push({ n: "D" + i, port: "D", bit: i });
    for (let i = 8; i < 14; i++) UNO_IO.push({ n: "D" + i, port: "B", bit: i - 8 });
    for (let i = 0; i < 6; i++) UNO_IO.push({ n: "A" + i, port: "C", bit: i });
    UNO_IO.forEach(p => { p.pwm = /^D(3|5|6|9|10|11)$/.test(p.n); p.label = p.n + " (P" + p.port + p.bit + ")"; });
  })();
  const IO_BY_NAME = Object.fromEntries(UNO_IO.map(p => [p.n, p]));
  // Steckbrett (halbe Größe): 30 Spalten, Reihen a–j, je zwei Stromschienen oben und unten
  const BB_ROWS = { tp: 10, tn: 20, a: 40, b: 50, c: 60, d: 70, e: 80, f: 100, g: 110, h: 120, i: 130, j: 140, bp: 160, bn: 170 };
  const LED_COLORS = { rot: ["#e5383b", 1.8], gelb: ["#f7c600", 2.0], "grün": ["#2bb24c", 2.1], blau: ["#2f7bff", 3.0], "weiß": ["#f4f4ff", 3.0] };
  const BANDS = ["#000", "#7b3f00", "#e00", "#f80", "#ee0", "#0a0", "#00f", "#a0f", "#888", "#fff"];
  const fmtOhm = r => r >= 1e6 ? (r / 1e6).toLocaleString("de-DE") + " MΩ" : r >= 1000 ? (r / 1000).toLocaleString("de-DE") + " kΩ" : r + " Ω";

  /* ---------- Bauteil-Beschreibungen ---------- */
  // pins(p) lokale Koordinaten · box: Auswahlrahmen · draw(p, st) SVG · els(p, P, st) elektrische Elemente
  const DEFS = {
    uno: {
      title: "Uno-Platine (ATmega328P)", fixed: true, box: [-14, 0, 284, 210],
      pins: () => UNO_PINS,
      groups: () => [["GND1", "GND2", "GND3"]],
      draw: (p, st) => {
        let s = '<rect x="0" y="0" width="270" height="210" rx="9" fill="#11708a" stroke="#0b5368" stroke-width="1.5"/>';
        [[14, 196], [256, 196], [256, 14], [62, 14]].forEach(([x, y]) => s += '<circle cx="' + x + '" cy="' + y + '" r="5" fill="#fff" stroke="#c9d3d8"/>');
        s += '<rect x="-14" y="30" width="46" height="38" rx="2" fill="#c3cad1" stroke="#8a949e"/><rect x="-10" y="36" width="34" height="26" fill="#a9b2bb"/>';
        s += '<rect x="-12" y="148" width="40" height="34" rx="3" fill="#2b2f33"/><circle cx="8" cy="165" r="7" fill="#111"/>';
        s += '<rect x="75" y="4" width="102" height="12" rx="1" fill="#1d1f22"/><rect x="185" y="4" width="82" height="12" rx="1" fill="#1d1f22"/>';
        s += '<rect x="95" y="194" width="72" height="12" rx="1" fill="#1d1f22"/><rect x="175" y="194" width="62" height="12" rx="1" fill="#1d1f22"/>';
        UNO_PINS.forEach(q => {
          s += '<rect x="' + (q.x - 3) + '" y="' + (q.y - 3) + '" width="6" height="6" fill="#3a3d41" stroke="#666" stroke-width=".6"/>';
          const pwm = /^(3|5|6|9|10|11)$/.test(q.lab) ? "~" : "";
          s += q.top ? '<text class="cz-ulab" transform="translate(' + (q.x + 1.8) + ' 20) rotate(90)">' + pwm + q.lab + "</text>"
            : '<text class="cz-ulab" transform="translate(' + (q.x + 1.8) + ' 190) rotate(-90)">' + q.lab + "</text>";
        });
        s += '<text class="cz-uhead" x="225" y="44">DIGITAL (PWM ~)</text><text class="cz-uhead" x="130" y="150" text-anchor="middle">POWER</text><text class="cz-uhead" x="205" y="150" text-anchor="middle">ANALOG IN</text>';
        s += '<text x="150" y="98" fill="#fff" font-size="26" font-weight="800" font-style="italic" text-anchor="middle" font-family="Arial, sans-serif">UNO</text>';
        s += '<text x="150" y="110" fill="#bfe3ec" font-size="6.5" text-anchor="middle" font-family="Arial, sans-serif">Mikrocontroller-Board · 16 MHz</text>';
        s += '<rect x="135" y="122" width="110" height="24" rx="2" fill="#1b1c1e"/>';
        for (let i = 0; i < 14; i++) s += '<rect x="' + (139 + i * 7.5) + '" y="118" width="3" height="4" fill="#bbb"/><rect x="' + (139 + i * 7.5) + '" y="146" width="3" height="4" fill="#bbb"/>';
        s += '<text x="190" y="137" fill="#ccc" font-size="7" text-anchor="middle" font-family="monospace">ATMEGA328P</text>';
        s += '<rect x="56" y="70" width="22" height="10" rx="1" fill="#c0c6cc"/><text class="cz-uhead" x="67" y="88" text-anchor="middle">16 MHz</text>';
        // LEDs auf der Platine
        const led = (x, y, lab, key, col) => '<rect x="' + x + '" y="' + y + '" width="8" height="5" rx="1" fill="#e8ecef" stroke="#999" stroke-width=".5"/>' +
          '<rect data-led="' + p.id + ':' + key + '" x="' + (x - 2) + '" y="' + (y - 2) + '" width="12" height="9" rx="3" fill="' + col + '" opacity="0" filter="url(#czGlow)"/>' +
          '<text class="cz-uhead" x="' + (x + 11) + '" y="' + (y + 4.5) + '">' + lab + "</text>";
        s += led(112, 30, "L", "L", "#ff9d00") + led(112, 42, "TX", "TX", "#ffcf3d") + led(112, 54, "RX", "RX", "#ffcf3d") + led(236, 60, "ON", "ON", "#3ddc5f");
        s += '<g data-act="reset" class="cz-act"><rect x="40" y="6" width="16" height="16" rx="2" fill="#c8ced4" stroke="#8a949e"/><circle cx="48" cy="14" r="5" fill="#d9363e"/></g><text class="cz-uhead" x="48" y="30" text-anchor="middle">RESET</text>';
        return s;
      },
      els: (p, P) => [{ t: "src", n: P("5V"), v: 5, g: 1 / 0.05, id: "5V" }, { t: "src", n: P("IOREF"), v: 5, g: 1 / 0.5 }, { t: "src", n: P("3V3"), v: 3.3, g: 1 / 1 }, { t: "src", n: P("RESET"), v: 5, g: 1 / 10000 }]
    },
    bb: {
      title: "Steckbrett", box: [0, 0, 310, 180], prefix: "BB",
      pins: () => {
        const out = [];
        for (let c = 1; c <= 30; c++) Object.entries(BB_ROWS).forEach(([r, y]) => out.push({ n: r + c, x: c * 10, y, lab: (r.length > 1 ? { tp: "+ oben", tn: "− oben", bp: "+ unten", bn: "− unten" }[r] : r + c) }));
        return out;
      },
      groups: () => {
        const g = [];
        for (let c = 1; c <= 30; c++) { g.push("abcde".split("").map(r => r + c)); g.push("fghij".split("").map(r => r + c)); }
        ["tp", "tn", "bp", "bn"].forEach(r => g.push([...Array(30)].map((_, i) => r + (i + 1))));
        return g;
      },
      draw: () => {
        let s = '<rect x="0" y="0" width="310" height="180" rx="4" fill="#f3f1ea" stroke="#d6d2c4"/>';
        s += '<rect x="2" y="86" width="306" height="8" fill="#e4e0d3"/>';
        [[5, "#d33"], [25, "#36c"], [155, "#d33"], [175, "#36c"]].forEach(([y, c]) => s += '<line x1="6" y1="' + y + '" x2="304" y2="' + y + '" stroke="' + c + '" stroke-width="1"/>');
        s += '<text class="cz-bbl" x="3" y="12" fill="#d33">+</text><text class="cz-bbl" x="3" y="22" fill="#36c">−</text><text class="cz-bbl" x="3" y="162" fill="#d33">+</text><text class="cz-bbl" x="3" y="172" fill="#36c">−</text>';
        let holes = "";
        for (let c = 1; c <= 30; c++) Object.values(BB_ROWS).forEach(y => { holes += "M" + (c * 10 - 2) + " " + (y - 2) + "h4v4h-4z"; });
        s += '<path d="' + holes + '" fill="#4a4a4a"/>';
        "abcdefghij".split("").forEach(r => s += '<text class="cz-bbl" x="3" y="' + (BB_ROWS[r] + 2.5) + '">' + r + "</text>");
        for (let c = 1; c <= 30; c += (c === 1 ? 4 : 5)) s += '<text class="cz-bbl" x="' + (c * 10) + '" y="33" text-anchor="middle">' + c + '</text><text class="cz-bbl" x="' + (c * 10) + '" y="152" text-anchor="middle">' + c + "</text>";
        return s;
      },
      els: () => []
    },
    led: {
      title: "LED", prefix: "LED", box: [-5, -38, 15, 4], props: { color: "rot" },
      pins: () => [{ n: "A", x: 0, y: 0, lab: "Anode (+, langes Bein)" }, { n: "K", x: 10, y: 0, lab: "Kathode (−, kurzes Bein)" }],
      draw: p => {
        const [col] = LED_COLORS[p.props.color] || LED_COLORS.rot;
        return '<path d="M0 0V-12M10 0V-10" stroke="#9aa3ab" stroke-width="1.6" fill="none"/>' +
          '<path d="M-3 -12 h16 v2 h-16z" fill="' + col + '" opacity=".9"/>' +
          '<path d="M-1 -12 V-26 a6 6 0 0 1 12 0 V-12z" fill="' + col + '" fill-opacity=".55" stroke="' + col + '" stroke-width="1"/>' +
          '<circle data-led="' + p.id + ':0" cx="5" cy="-22" r="12" fill="' + col + '" opacity="0" filter="url(#czGlow)"/>' +
          '<text class="cz-pm" x="-5" y="4">+</text>';
      },
      els: (p, P) => { const [, vf] = LED_COLORS[p.props.color] || LED_COLORS.rot; return [{ t: "led", a: P("A"), k: P("K"), vf, rs: 12, id: p.id + ":0" }]; }
    },
    rgb: {
      title: "RGB-LED (gemeinsame Kathode)", prefix: "RGB", box: [-4, -40, 34, 4],
      pins: () => [{ n: "R", x: 0, y: 0, lab: "Rot (Anode)" }, { n: "K", x: 10, y: 0, lab: "Gemeinsame Kathode (−)" }, { n: "G", x: 20, y: 0, lab: "Grün (Anode)" }, { n: "B", x: 30, y: 0, lab: "Blau (Anode)" }],
      draw: p => '<path d="M0 0V-12M10 0V-12M20 0V-12M30 0V-12" stroke="#9aa3ab" stroke-width="1.6"/>' +
        '<path d="M3 -12 V-28 a12 12 0 0 1 24 0 V-12z" fill="#eef1f4" fill-opacity=".8" stroke="#b8c0c8"/>' +
        '<circle data-rgb="' + p.id + '" cx="15" cy="-24" r="13" fill="#fff" opacity="0" filter="url(#czGlow)"/>',
      els: (p, P) => [["R", 1.8], ["G", 2.6], ["B", 2.8]].map(([c, vf]) => ({ t: "led", a: P(c), k: P("K"), vf, rs: 15, id: p.id + ":" + c }))
    },
    res: {
      title: "Widerstand", prefix: "R", box: [-2, -7, 42, 7], props: { ohm: 220 },
      pins: () => [{ n: "1", x: 0, y: 0, lab: "Anschluss 1" }, { n: "2", x: 40, y: 0, lab: "Anschluss 2" }],
      draw: p => {
        const r = Math.max(1, +p.props.ohm || 220);
        const e = Math.floor(Math.log10(r)) - 1, d = Math.round(r / 10 ** e);
        const d1 = Math.floor(d / 10) % 10, d2 = d % 10, m = Math.max(0, Math.min(9, e));
        return '<path d="M0 0H9M31 0H40" stroke="#9aa3ab" stroke-width="1.6"/><rect x="8" y="-4.5" width="24" height="9" rx="4" fill="#e3c98f" stroke="#b99c5a" stroke-width=".7"/>' +
          [d1, d2, m].map((b, i) => '<rect x="' + (12 + i * 4) + '" y="-4.3" width="2.2" height="8.6" fill="' + BANDS[b] + '"/>').join("") + '<rect x="26" y="-4.3" width="2.2" height="8.6" fill="#c9a43a"/>';
      },
      els: (p, P) => [{ t: "r", a: P("1"), b: P("2"), g: 1 / Math.max(0.01, +p.props.ohm || 220) }]
    },
    btn: {
      title: "Taster", prefix: "T", box: [-3, -25, 23, 2], act: true,
      pins: () => [{ n: "1", x: 0, y: 0, lab: "Anschluss 1" }, { n: "2", x: 20, y: 0, lab: "Anschluss 2" }],
      draw: (p, st) => {
        const on = st.pressed.has(p.id);
        return '<path d="M0 0V-4M20 0V-4" stroke="#9aa3ab" stroke-width="1.6"/><rect x="-2" y="-24" width="24" height="21" rx="2" fill="#2d3136" stroke="#1a1c1f"/>' +
          '<g data-act="press" class="cz-act"><circle cx="10" cy="-13.5" r="' + (on ? 6 : 7) + '" fill="' + (on ? "#9a2027" : "#d6343d") + '" stroke="#7e1a20"/></g>';
      },
      els: (p, P, st) => st.pressed.has(p.id) ? [{ t: "r", a: P("1"), b: P("2"), g: 1 / 0.05 }] : []
    },
    sw: {
      title: "Schiebeschalter (Umschalter)", prefix: "S", box: [-5, -18, 25, 2], act: true, props: { pos: 0 },
      pins: () => [{ n: "1", x: 0, y: 0, lab: "Anschluss 1" }, { n: "C", x: 10, y: 0, lab: "Mitte (gemeinsam)" }, { n: "2", x: 20, y: 0, lab: "Anschluss 2" }],
      draw: p => '<path d="M0 0V-3M10 0V-3M20 0V-3" stroke="#9aa3ab" stroke-width="1.6"/><rect x="-4" y="-16" width="28" height="13" rx="2" fill="#2f74c0" stroke="#1d4f86"/>' +
        '<g data-act="toggle" class="cz-act"><rect x="-1" y="-14" width="22" height="9" rx="1.5" fill="#173a63"/><rect x="' + (p.props.pos ? 11 : 0) + '" y="-13" width="9" height="7" rx="1" fill="#e9edf1"/></g>',
      els: (p, P) => [{ t: "r", a: P("C"), b: P(p.props.pos ? "2" : "1"), g: 1 / 0.05 }]
    },
    pot: {
      title: "Potentiometer", prefix: "POT", box: [-7, -32, 27, 2], act: true, props: { ohm: 10000, pos: 0.5 },
      pins: () => [{ n: "1", x: 0, y: 0, lab: "Ende 1 (z. B. GND)" }, { n: "S", x: 10, y: 0, lab: "Schleifer (Mitte)" }, { n: "3", x: 20, y: 0, lab: "Ende 2 (z. B. 5V)" }],
      draw: p => {
        const a = -135 + 270 * (+p.props.pos || 0), rad = a * Math.PI / 180;
        return '<path d="M0 0V-3M10 0V-3M20 0V-3" stroke="#9aa3ab" stroke-width="1.6"/><rect x="-6" y="-31" width="32" height="28" rx="3" fill="#2a63b7" stroke="#1b4580"/>' +
          '<g data-act="knob" class="cz-act cz-knob"><circle cx="10" cy="-17" r="10" fill="#d9dde2" stroke="#8a949e"/><line x1="10" y1="-17" x2="' + (10 + 8 * Math.sin(rad)).toFixed(2) + '" y2="' + (-17 - 8 * Math.cos(rad)).toFixed(2) + '" stroke="#333" stroke-width="2" stroke-linecap="round"/></g>' +
          '<text class="cz-pm" x="10" y="-33" text-anchor="middle">' + Math.round((+p.props.pos || 0) * 100) + " %</text>";
      },
      els: (p, P) => {
        const R = Math.max(10, +p.props.ohm || 10000), x = Math.min(0.999, Math.max(0.001, +p.props.pos || 0));
        return [{ t: "r", a: P("1"), b: P("S"), g: 1 / (R * x) }, { t: "r", a: P("S"), b: P("3"), g: 1 / (R * (1 - x)) }];
      }
    },
    seg: {
      title: "7-Segment-Anzeige", prefix: "SEG", box: [-6, -3, 46, 73], props: { common: "K" },
      pins: () => [["g", 0, 0], ["f", 10, 0], ["COM", 20, 0], ["a", 30, 0], ["b", 40, 0], ["e", 0, 70], ["d", 10, 70], ["COM2", 20, 70], ["c", 30, 70], ["dp", 40, 70]]
        .map(([n, x, y]) => ({ n, x, y, lab: /^COM/.test(n) ? "gemeinsamer Anschluss" : "Segment " + n })),
      groups: () => [["COM", "COM2"]],
      draw: p => {
        let s = '<path d="M0 0V6M10 0V6M20 0V6M30 0V6M40 0V6M0 64V70M10 64V70M20 64V70M30 64V70M40 64V70" stroke="#9aa3ab" stroke-width="1.6"/><rect x="-5" y="6" width="50" height="58" rx="2" fill="#1d1f22"/>';
        const S = { a: "M11 14h18l-3 4h-12z", b: "M30 15l-3 4v12l3 3z", c: "M30 37l-3 3v12l3 4z", d: "M11 58h18l-3-4h-12z", e: "M10 37l3 3v12l-3 4z", f: "M10 15l3 4v12l-3 3z", g: "M12 35l3-2.5h10l3 2.5-3 2.5h-10z" };
        Object.entries(S).forEach(([k, d]) => { s += '<path d="' + d + '" fill="#3a1416"/><path data-led="' + p.id + ":" + k + '" d="' + d + '" fill="#ff2b2b" opacity="0"/>'; });
        s += '<circle cx="35" cy="57" r="2" fill="#3a1416"/><circle data-led="' + p.id + ':dp" cx="35" cy="57" r="2" fill="#ff2b2b" opacity="0"/>';
        s += '<text class="cz-pm" x="42" y="12" fill="#888">' + (p.props.common === "A" ? "CA" : "CC") + "</text>";
        return s;
      },
      els: (p, P) => "abcdefg".split("").concat("dp").map(k => p.props.common === "A" ? { t: "led", a: P("COM"), k: P(k), vf: 1.9, rs: 12, id: p.id + ":" + k } : { t: "led", a: P(k), k: P("COM"), vf: 1.9, rs: 12, id: p.id + ":" + k })
    },
    buz: {
      title: "Summer (Buzzer)", prefix: "BZ", box: [-6, -32, 26, 2],
      pins: () => [{ n: "+", x: 0, y: 0, lab: "Plus (+)" }, { n: "-", x: 20, y: 0, lab: "Minus (−)" }],
      draw: p => '<path d="M0 0V-4M20 0V-4" stroke="#9aa3ab" stroke-width="1.6"/><circle cx="10" cy="-17" r="15" fill="#1d1f22"/><circle cx="10" cy="-17" r="3" fill="#444"/>' +
        '<circle data-buz="' + p.id + '" cx="10" cy="-17" r="15" fill="none" stroke="#ffb020" stroke-width="2" opacity="0"/><text class="cz-pm" x="-6" y="-26">+</text>' +
        '<text data-buzt="' + p.id + '" class="cz-pm" x="10" y="10" text-anchor="middle"></text>',
      els: (p, P) => [{ t: "r", a: P("+"), b: P("-"), g: 1 / 200, id: p.id, buz: true }]
    }
  };
  const PALETTE = [["led", "LED", { color: "rot" }, "🔴"], ["led", "LED grün", { color: "grün" }, "🟢"], ["led", "LED gelb", { color: "gelb" }, "🟡"], ["led", "LED blau", { color: "blau" }, "🔵"],
    ["rgb", "RGB-LED", {}, "🌈"], ["res", "Widerstand", { ohm: 220 }, "▭"], ["btn", "Taster", {}, "⏺"], ["sw", "Schalter", { pos: 0 }, "⎍"],
    ["pot", "Potentiometer", { ohm: 10000, pos: 0.5 }, "◔"], ["seg", "7-Segment", { common: "K" }, "8"], ["buz", "Summer", {}, "🔔"], ["bb", "Steckbrett", {}, "▦"]];

  /* ---------- Hilfen ---------- */
  const rot = (x, y, r) => r === 90 ? [-y, x] : r === 180 ? [-x, -y] : r === 270 ? [y, -x] : [x, y];
  const defOf = p => DEFS[p.t];
  function pinsOf(p) { return defOf(p).pins(p).map(q => { const [dx, dy] = rot(q.x, q.y, p.r || 0); return { part: p, n: q.n, x: p.x + dx, y: p.y + dy, lab: q.lab, key: p.id + "|" + q.n }; }); }
  function blank() { return { v: 1, parts: [{ id: "uno", t: "uno", x: 0, y: 0, r: 0, props: {} }], wires: [] }; }
  function normalize(c) {
    c = c && typeof c === "object" ? c : blank();
    if (!Array.isArray(c.parts)) c.parts = [];
    if (!Array.isArray(c.wires)) c.wires = [];
    if (!c.parts.some(p => p.t === "uno")) c.parts.unshift({ id: "uno", t: "uno", x: 0, y: 0, r: 0, props: {} });
    c.parts = c.parts.filter(p => DEFS[p.t]);
    c.parts.forEach(p => { p.props = Object.assign({}, DEFS[p.t].props || {}, p.props || {}); p.r = p.r || 0; });
    return c;
  }
  const isEmpty = c => !c || (!(c.wires || []).length && !(c.parts || []).some(p => p.t !== "uno"));

  /* ---------- Netze bilden ---------- */
  function topology(circ, st) {
    const pins = [], byKey = new Map(), byPos = new Map();
    circ.parts.forEach(p => pinsOf(p).forEach(q => { pins.push(q); byKey.set(q.key, q); const k = q.x + "," + q.y; (byPos.get(k) || byPos.set(k, []).get(k)).push(q); }));
    const parent = new Map(pins.map(q => [q.key, q.key]));
    const find = k => { let r = k; while (parent.get(r) !== r) r = parent.get(r); let x = k; while (parent.get(x) !== r) { const n = parent.get(x); parent.set(x, r); x = n; } return r; };
    const union = (a, b) => { if (!parent.has(a) || !parent.has(b)) return; const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
    byPos.forEach(list => list.slice(1).forEach(q => union(list[0].key, q.key)));
    circ.wires.forEach(w => union(w.a.p + "|" + w.a.n, w.b.p + "|" + w.b.n));
    circ.parts.forEach(p => { const g = defOf(p).groups; if (g) g(p).forEach(grp => grp.slice(1).forEach(n => union(p.id + "|" + grp[0], p.id + "|" + n))); });
    const netIdx = new Map(), netOf = new Map(), netPins = [];
    pins.forEach(q => { const r = find(q.key); if (!netIdx.has(r)) { netIdx.set(r, netPins.length); netPins.push([]); } const i = netIdx.get(r); netOf.set(q.key, i); netPins[i].push(q); });
    const ground = new Set();
    pins.forEach(q => { if (q.part.t === "uno" && /^GND/.test(q.n)) ground.add(netOf.get(q.key)); });
    const els = [];
    circ.parts.forEach(p => { const P = n => netOf.get(p.id + "|" + n); defOf(p).els(p, P, st).forEach(e => { e.part = p; els.push(e); }); });
    const io = UNO_IO.map(q => Object.assign({}, q, { net: netOf.get("uno|" + q.n) }));
    // ein Arduino-Pin gilt als angeschlossen, wenn an seinem Netz noch etwas anderes hängt
    io.forEach(q => { q.connected = netPins[q.net].length > 1; });
    return { pins, byKey, netOf, netPins, ground, els, io, n: netPins.length, resetNet: netOf.get("uno|RESET") };
  }

  /* ---------- Gleichstrom-Rechnung (Knotenpotentialverfahren) ---------- */
  function solve(topo, states) {
    const n = topo.n, gnd = topo.ground;
    const els = topo.els.slice();
    topo.io.forEach((q, i) => {
      const s = states ? states[i] : 2;
      if (s === 1 || s === 0) els.push({ t: "src", n: q.net, v: s ? VCC : 0, g: 1 / 25, io: i });
      else if (s === 3) els.push({ t: "src", n: q.net, v: VCC, g: 1 / 35000, io: i, pull: true });
    });
    const idx = new Int32Array(n).fill(-1);
    let m = 0;
    const strength = new Float64Array(n);
    const use = k => { if (k == null || gnd.has(k)) return; if (idx[k] < 0) idx[k] = m++; };
    els.forEach(e => { if (e.t === "src") use(e.n); else { use(e.a); use(e.b != null ? e.b : e.k); } });
    const ledOn = new Uint8Array(els.length);
    let v = new Float64Array(n);
    for (let iter = 0; iter < 25; iter++) {
      const A = Array.from({ length: m }, () => new Float64Array(m)), B = new Float64Array(m);
      const st = (a, b, g) => { const ia = a == null || gnd.has(a) ? -1 : idx[a], ib = b == null || gnd.has(b) ? -1 : idx[b]; if (ia >= 0) A[ia][ia] += g; if (ib >= 0) A[ib][ib] += g; if (ia >= 0 && ib >= 0) { A[ia][ib] -= g; A[ib][ia] -= g; } };
      const inj = (a, cur) => { const ia = a == null || gnd.has(a) ? -1 : idx[a]; if (ia >= 0) B[ia] += cur; };
      els.forEach((e, i) => {
        if (e.t === "src") { st(e.n, null, e.g); inj(e.n, e.v * e.g); }
        else if (e.t === "r") st(e.a, e.b, e.g);
        else if (e.t === "led") { if (ledOn[i]) { const g = 1 / e.rs; st(e.a, e.k, g); inj(e.a, g * e.vf); inj(e.k, -g * e.vf); } else st(e.a, e.k, 1e-9); }
      });
      for (let i = 0; i < m; i++) A[i][i] += 1e-9;
      const x = gauss(A, B, m);
      v = new Float64Array(n);
      for (let k = 0; k < n; k++) v[k] = idx[k] >= 0 ? x[idx[k]] : 0;
      let changed = false;
      els.forEach((e, i) => {
        if (e.t !== "led") return;
        const vd = v[e.a] - v[e.k];
        if (!ledOn[i] && vd > e.vf + 1e-4) { ledOn[i] = 1; changed = true; }
        else if (ledOn[i] && vd < e.vf - 1e-4) { ledOn[i] = 0; changed = true; }
      });
      if (!changed) break;
    }
    // Ergebnisse
    const res = { v, led: {}, buz: {}, io: [], floating: new Uint8Array(n), warn: [], src5: 0 };
    els.forEach((e, i) => {
      if (e.t === "src") { strength[e.n] += e.g; const cur = e.g * (e.v - v[e.n]); if (e.io != null) res.io[e.io] = cur; if (e.id === "5V") res.src5 = cur; }
      else if (e.t === "r") { strength[e.a] += e.g; strength[e.b] += e.g; if (e.buz) res.buz[e.id] = (v[e.a] - v[e.b]) * e.g; }
      else if (e.t === "led") { const cur = ledOn[i] ? (v[e.a] - v[e.k] - e.vf) / e.rs : 0; res.led[e.id] = Math.max(0, cur); if (ledOn[i]) { strength[e.a] += 1 / e.rs; strength[e.k] += 1 / e.rs; } }
    });
    for (let k = 0; k < n; k++) res.floating[k] = !gnd.has(k) && strength[k] < 1e-7 ? 1 : 0;
    return res;
  }
  function gauss(A, B, m) {
    for (let c = 0; c < m; c++) {
      let piv = c, best = Math.abs(A[c][c]);
      for (let r = c + 1; r < m; r++) if (Math.abs(A[r][c]) > best) { best = Math.abs(A[r][c]); piv = r; }
      if (piv !== c) { [A[c], A[piv]] = [A[piv], A[c]]; [B[c], B[piv]] = [B[piv], B[c]]; }
      const d = A[c][c] || 1e-30;
      for (let r = c + 1; r < m; r++) {
        const f = A[r][c] / d;
        if (!f) continue;
        const Ar = A[r], Ac = A[c];
        for (let k = c; k < m; k++) Ar[k] -= f * Ac[k];
        B[r] -= f * B[c];
      }
    }
    const x = new Float64Array(m);
    for (let r = m - 1; r >= 0; r--) { let s = B[r]; for (let k = r + 1; k < m; k++) s -= A[r][k] * x[k]; x[r] = s / (A[r][r] || 1e-30); }
    return x;
  }

  /* ---------- Laufzeit: Schaltung an den Simulator hängen ---------- */
  // st: gemeinsamer Bedien-Zustand (gedrückte Taster)
  function runtime(circ, st, S) {
    const rt = { circ, st, S, topo: null, cache: new Map(), key: "", lastT: 0, acc: new Map(), toggles: {}, lastLevel: [], tx: 0, txSeen: 0, txAt: -1e12, lastFrameT: 0, totalAcc: new Map() };
    const stateArr = () => {
      if (!rt.S) return UNO_IO.map(() => 2);
      return UNO_IO.map(q => rt.S.ports[q.port].pinState(q.bit));
    };
    rt.rebuild = () => { rt.topo = topology(rt.circ, rt.st); rt.cache.clear(); rt.key = ""; rt.onChange(true); };
    rt.get = key => {
      let r = rt.cache.get(key);
      if (!r) { r = solve(rt.topo, key.split("").map(Number)); rt.cache.set(key, r); if (rt.cache.size > 4000) rt.cache.clear(); }
      return r;
    };
    rt.onChange = force => {
      const arr = stateArr(), key = arr.join("");
      if (key === rt.key && !force) return;
      const now = rt.S ? rt.S.cpu.cycles : 0;
      if (rt.key) { const dt = now - rt.lastT; rt.acc.set(rt.key, (rt.acc.get(rt.key) || 0) + dt); rt.totalAcc.set(rt.key, (rt.totalAcc.get(rt.key) || 0) + dt); }
      const prev = rt.key ? rt.get(rt.key) : null, res = rt.get(key);
      if (prev) Object.keys(res.buz).forEach(id => { if ((prev.buz[id] > 0.005) !== (res.buz[id] > 0.005)) rt.toggles[id] = (rt.toggles[id] || 0) + 1; });
      rt.key = key; rt.lastT = now;
      applyInputs(res, arr);
    };
    function applyInputs(res, arr) {
      const S = rt.S; if (!S) return;
      rt.topo.io.forEach((q, i) => {
        if (!q.connected) return;
        const s = arr[i];
        const v = res.v[q.net], fl = res.floating[q.net];
        if (q.port === "C") S.adc.channelValues[q.bit] = fl ? 0 : Math.max(0, Math.min(5, v));
        if (s === 0 || s === 1) return;                          // Ausgang: nichts einzulesen
        let lvl;
        if (fl) lvl = null; else if (v >= 3) lvl = true; else if (v <= 1.5) lvl = false; else lvl = rt.lastLevel[i] != null ? rt.lastLevel[i] : false;
        if (lvl !== rt.lastLevel[i] || S.inputs[q.port][q.bit] !== lvl) { rt.lastLevel[i] = lvl; S.setInput(q.port, q.bit, lvl); }
      });
    }
    // Hooks: Schreibzugriffe auf DDR/PORT/PIN und Timer-Ausgänge
    if (S) {
      const cpu = S.cpu;
      for (let a = 0x23; a <= 0x2B; a++) {
        const orig = cpu.writeHooks[a];
        cpu.writeHooks[a] = (value, old, addr, mask) => {
          const r = orig ? orig(value, old, addr, mask) : false;
          if (!r) cpu.data[addr] = value;
          if (S.circuit === rt) rt.onChange();
          return true;
        };
      }
      Object.values(S.ports).forEach(p => p.addListener(() => { if (S.circuit === rt) rt.onChange(); }));
      S.circuit = rt;
      rt.txSeen = S.serial.length;
    }
    // Mittelwerte seit dem letzten Bild (PWM → Helligkeit)
    rt.frame = (total) => {
      const now = rt.S ? rt.S.cpu.cycles : 0;
      if (rt.key) { const dt = now - rt.lastT; rt.acc.set(rt.key, (rt.acc.get(rt.key) || 0) + dt); rt.totalAcc.set(rt.key, (rt.totalAcc.get(rt.key) || 0) + dt); rt.lastT = now; }
      const src = total ? rt.totalAcc : rt.acc;
      let sum = 0; src.forEach(t => sum += t);
      const weights = sum > 0 ? [...src.entries()].filter(([, t]) => t > 0).map(([k, t]) => [k, t / sum]) : [[rt.key || stateArr().join(""), 1]];
      const out = { led: {}, ledMax: {}, buz: {}, warn: [], cur: rt.get(rt.key || stateArr().join("")) };
      let ioMax = [], src5 = 0;
      weights.forEach(([k, w]) => {
        const r = rt.get(k);
        Object.entries(r.led).forEach(([id, c]) => { out.led[id] = (out.led[id] || 0) + c * w; out.ledMax[id] = Math.max(out.ledMax[id] || 0, c); });
        r.io.forEach((c, i) => { if (c != null) ioMax[i] = Math.max(ioMax[i] || 0, Math.abs(c)); });
        src5 = Math.max(src5, r.src5);
        Object.entries(r.buz).forEach(([id, c]) => { if (!(id in out.buz)) out.buz[id] = { on: 0 }; if (c > 0.005) out.buz[id].on += w; });
      });
      const dtS = rt.S && now > rt.lastFrameT ? (now - rt.lastFrameT) / rt.S.freq : 0;
      Object.keys(out.buz).forEach(id => { const t = rt.toggles[id] || 0; out.buz[id].freq = dtS > 0 && t >= 2 ? t / 2 / dtS : 0; });
      if (!total) { rt.acc.clear(); rt.toggles = {}; rt.lastFrameT = now; }
      // Warnungen
      const hot = {};
      Object.entries(out.ledMax).forEach(([id, c]) => { if (c > 0.03) { const pid = id.split(":")[0]; hot[pid] = Math.max(hot[pid] || 0, c); } });
      Object.entries(hot).forEach(([pid, c]) => { const p = rt.circ.parts.find(x => x.id === pid); out.warn.push((p ? labelOf(p) : pid) + ": bis zu " + Math.round(c * 1000) + " mA – zu viel Strom, ein Vorwiderstand fehlt (echt würde die LED durchbrennen)."); });
      const over = []; let overMax = 0;
      ioMax.forEach((c, i) => { if (c > 0.04) { over.push(UNO_IO[i].n); overMax = Math.max(overMax, c); } });
      if (over.length) out.warn.push((over.length > 1 ? "Pins " + over.join(", ") + " liefern" : "Pin " + over[0] + " liefert") + " bis zu " + Math.round(overMax * 1000) + " mA (erlaubt sind höchstens 40 mA pro Pin) – Kurzschluss oder fehlender Widerstand?");
      if (src5 > 0.5) out.warn.push("Kurzschluss: 5V ist direkt mit GND verbunden!");
      out.warn = [...new Set(out.warn)];
      // Platinen-LEDs
      const S = rt.S;
      out.onboard = { L: S ? (S.ports.B.pinState(5) === 1 ? 1 : 0) : 0, ON: 1, TX: 0, RX: 0 };
      if (S) {
        if (S.serial.length !== rt.txSeen) { rt.txSeen = S.serial.length; rt.txAt = performance.now(); }
        out.onboard.TX = performance.now() - rt.txAt < 120 ? 1 : 0;
      }
      return out;
    };
    rt.detach = () => { if (rt.S && rt.S.circuit === rt) rt.S.circuit = null; };
    rt.rebuild();
    return rt;
  }
  function labelOf(p) { return p.label || p.id; }

  /* ---------- Zeichnen ---------- */
  const WIRE_COLORS = [["#2bb24c", "grün"], ["#e5383b", "rot"], ["#222", "schwarz"], ["#2f7bff", "blau"], ["#f7c600", "gelb"], ["#ff8c1a", "orange"], ["#9b59b6", "lila"], ["#fff", "weiß"]];
  function pinPos(circ, ref) { const p = circ.parts.find(x => x.id === ref.p); if (!p) return null; const q = pinsOf(p).find(x => x.n === ref.n); return q ? [q.x, q.y] : null; }
  function wirePath(pts) { return "M" + pts.map(p => p[0] + " " + p[1]).join("L"); }
  function partSvg(p, st, sel) {
    const d = defOf(p), b = d.box;
    let s = '<g class="cz-part' + (sel ? " sel" : "") + '" data-part="' + p.id + '" transform="translate(' + p.x + " " + p.y + ")" + (p.r ? " rotate(" + p.r + ")" : "") + '">';
    s += '<rect class="cz-hit" x="' + b[0] + '" y="' + b[1] + '" width="' + (b[2] - b[0]) + '" height="' + (b[3] - b[1]) + '"/>';
    s += d.draw(p, st);
    if (sel) s += '<rect class="cz-selbox" x="' + (b[0] - 3) + '" y="' + (b[1] - 3) + '" width="' + (b[2] - b[0] + 6) + '" height="' + (b[3] - b[1] + 6) + '" rx="3"/>';
    s += "</g>";
    if (p.t !== "uno" && p.t !== "bb") {
      const [lx, ly] = rot((b[0] + b[2]) / 2, b[1] - 4, p.r || 0);
      s += '<text class="cz-lab" x="' + (p.x + lx) + '" y="' + (p.y + ly) + '" text-anchor="middle">' + esc(labelOf(p)) + (p.t === "res" ? " " + fmtOhm(+p.props.ohm) : "") + "</text>";
    }
    return s;
  }
  function sceneSvg(circ, st, opt) {
    opt = opt || {};
    const order = p => p.t === "bb" ? 0 : p.t === "uno" ? 1 : 2;
    let s = "";
    // Ebenen: Steckbrett, seine Löcher, Platine und Bauteile, Kabel, Pins der Bauteile
    const sorted = circ.parts.slice().sort((a, b) => order(a) - order(b));
    sorted.forEach(p => { if (p.t === "bb") s += partSvg(p, st, opt.sel && opt.sel.type === "part" && opt.sel.id === p.id); });
    if (opt.pins) sorted.forEach(p => { if (p.t === "bb") s += opt.pins(p); });
    sorted.forEach(p => { if (p.t !== "bb") s += partSvg(p, st, opt.sel && opt.sel.type === "part" && opt.sel.id === p.id); });
    circ.wires.forEach(w => {
      const a = pinPos(circ, w.a), b = pinPos(circ, w.b);
      if (!a || !b) return;
      const d = wirePath([a, ...(w.pts || []), b]);
      const sel = opt.sel && opt.sel.type === "wire" && opt.sel.id === w.id;
      s += '<g class="cz-wire' + (sel ? " sel" : "") + '" data-wire="' + w.id + '"><path class="cz-whit" d="' + d + '"/><path class="cz-wout" d="' + d + '"/><path class="cz-win" d="' + d + '" stroke="' + (w.c || "#2bb24c") + '"/>' +
        '<circle cx="' + a[0] + '" cy="' + a[1] + '" r="2.2" fill="' + (w.c || "#2bb24c") + '"/><circle cx="' + b[0] + '" cy="' + b[1] + '" r="2.2" fill="' + (w.c || "#2bb24c") + '"/></g>';
    });
    if (opt.pins) sorted.forEach(p => { if (p.t !== "bb") s += opt.pins(p); });
    return s;
  }
  function bounds(circ) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    circ.parts.forEach(p => { const b = defOf(p).box; [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].forEach(([x, y]) => { const [dx, dy] = rot(x, y, p.r || 0); x0 = Math.min(x0, p.x + dx); y0 = Math.min(y0, p.y + dy); x1 = Math.max(x1, p.x + dx); y1 = Math.max(y1, p.y + dy); }); });
    circ.wires.forEach(w => (w.pts || []).forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }));
    return [x0 - 14, y0 - 16, x1 + 14, y1 + 14];
  }
  const DEFS_SVG = '<defs><filter id="czGlow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3"/></filter></defs>';
  // statisches Bild für die Vorschau im Block und im PDF
  function previewSvg(circ) {
    circ = normalize(circ);
    const [x0, y0, x1, y1] = bounds(circ);
    // ohne Leucht-Filter: die Filter-Definition gibt es nur einmal im Schaltungs-Fenster
    return '<svg class="cz-svg" viewBox="' + [x0, y0, x1 - x0, y1 - y0].join(" ") + '" xmlns="http://www.w3.org/2000/svg">' + sceneSvg(circ, { pressed: new Set() }).replace(/ filter="url\(#czGlow\)"/g, "") + "</svg>";
  }
  // Live-Anzeige: LEDs, Summer, Platinen-LEDs
  function paintLive(root, disp) {
    if (!root || !disp) return;
    root.querySelectorAll("[data-led]").forEach(el => {
      const id = el.getAttribute("data-led");
      let b;
      if (/^uno:/.test(id)) b = disp.onboard ? disp.onboard[id.slice(4)] || 0 : 0;
      else { const c = disp.led[id] || 0; b = c <= 0.0002 ? 0 : Math.min(1, 0.25 + Math.pow(c / 0.015, 0.6) * 0.75); }
      el.setAttribute("opacity", b.toFixed(3));
    });
    const lb = c => c <= 0.0002 ? 0 : Math.min(1, 0.25 + Math.pow(c / 0.015, 0.6) * 0.75);
    root.querySelectorAll("[data-rgb]").forEach(el => {
      const id = el.getAttribute("data-rgb"), r = lb(disp.led[id + ":R"] || 0), g = lb(disp.led[id + ":G"] || 0), b = lb(disp.led[id + ":B"] || 0), m = Math.max(r, g, b);
      el.setAttribute("opacity", m.toFixed(3));
      if (m > 0) el.setAttribute("fill", "rgb(" + [r, g, b].map(x => Math.round(255 * x / m)).join(",") + ")");
    });
    root.querySelectorAll("[data-buz]").forEach(el => {
      const z = disp.buz[el.getAttribute("data-buz")] || { on: 0, freq: 0 };
      el.setAttribute("opacity", z.on > 0.01 ? Math.min(1, 0.3 + z.on).toFixed(2) : "0");
      const t = root.querySelector('[data-buzt="' + el.getAttribute("data-buz") + '"]');
      if (t) t.textContent = z.freq >= 20 ? "♪ " + Math.round(z.freq) + " Hz" : z.on > 0.5 ? "♪ an" : "";
    });
  }
  return { DEFS, PALETTE, UNO_IO, IO_BY_NAME, LED_COLORS, WIRE_COLORS, GRID, fmtOhm, rot, pinsOf, blank, normalize, isEmpty, topology, solve, runtime,
    sceneSvg, previewSvg, paintLive, bounds, DEFS_SVG, pinPos, wirePath, labelOf };
})();
