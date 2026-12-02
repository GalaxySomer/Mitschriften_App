"use strict";

/* ================= Zahlensystem-Tabellen ================= */
const NumTable = (() => {
  const DIG = BaseCalc.DIG;
  const conv = (v, b, pad) => { const s = (v < 0 ? -v : v).toString(b).toUpperCase().padStart(pad || 0, "0"); return (v < 0 ? "−" : "") + s; };
  const zk = (v, n) => v < -(2 ** (n - 1)) || v >= 2 ** (n - 1) ? "—" : ((v + 2 ** n) % 2 ** n).toString(2).padStart(n, "0");
  function build(o) {
    if (o.preset === "zk") {
      const n = o.bits, rows = [["Binärwert", "Interpretation als Zweierkomplement", "Interpretation als vorzeichenlose Zahl"]];
      for (let u = 0; u < 2 ** n; u++) rows.push([binGroup(u.toString(2).padStart(n, "0")), String(u >= 2 ** (n - 1) ? u - 2 ** n : u).replace("-", "−"), String(u)]);
      return rows;
    }
    if (o.preset === "pow") {
      const rows = [["Potenz", "Dezimal", "Binär", "Hexadezimal"]];
      for (let k = o.from; k <= o.to; k++) rows.push(["2^" + k, (2 ** k).toLocaleString("de-DE"), binGroup((2 ** k).toString(2)), (2 ** k).toString(16).toUpperCase()]);
      return rows;
    }
    const cols = [];
    if (o.dec) cols.push(["Dezimal", v => String(v).replace("-", "−")]);
    if (o.bin) cols.push(["Binär", v => {
      if (v < 0) { const z = zk(v, Math.max(o.bits, o.pad || 0, 4)); return z === "—" ? "—" : binGroup(z) + " (ZK)"; }
      const b = conv(v, 2, o.pad);
      return o.pad % 4 ? b : binGroup(b);          // 3-Bit-Tabelle (Oktal) ungegliedert lassen
    }]);
    if (o.oct) cols.push(["Oktal", v => conv(v, 8, o.pad ? Math.ceil(o.pad / 3) : 0)]);
    if (o.hex) cols.push(["Hexadezimal", v => conv(v, 16, o.pad ? Math.ceil(o.pad / 4) : 0)]);
    if (o.zk) cols.push(["Zweierkomplement (" + o.bits + " Bit)", v => { const z = zk(v, o.bits); return z === "—" ? z : binGroup(z); }]);
    if (o.other) cols.push(["Basis " + o.other, v => conv(v, o.other, 0)]);
    if (!cols.length) throw new Error("Wähle mindestens eine Spalte.");
    const rows = [cols.map(c => c[0])];
    for (let v = o.from; v <= o.to; v++) rows.push(cols.map(c => c[1](v)));
    return rows;
  }
  function init() {
    const $ = id => document.getElementById(id);
    const read = () => ({
      from: Math.trunc(+$("ntFrom").value), to: Math.trunc(+$("ntTo").value), pad: Math.max(0, Math.min(64, +$("ntPad").value || 0)),
      bits: Math.max(2, Math.min(16, +$("ntBits").value || 8)),
      dec: $("ntDec").checked, bin: $("ntBin").checked, oct: $("ntOct").checked, hex: $("ntHex").checked, zk: $("ntZk").checked,
      other: $("ntOtherOn").checked ? Math.max(2, Math.min(36, +$("ntOther").value || 3)) : 0, preset: null
    });
    const info = $("ntInfo");
    const check = o => {
      if (o.preset) return "";
      if (!(o.to >= o.from)) return "„bis“ muss mindestens so groß wie „von“ sein.";
      if (o.to - o.from > 511) return "Höchstens 512 Zeilen auf einmal.";
      return "";
    };
    const refresh = () => { const o = read(), e = check(o); info.textContent = e || (o.to - o.from + 1) + " Zeilen"; info.classList.toggle("err", !!e); };
    document.querySelectorAll("#ntBox input").forEach(x => x.addEventListener("input", refresh));
    function insert(o) {
      if (!current) { alert("Öffne zuerst eine Mitschrift."); return; }
      const e = check(o);
      if (e) { alert(e); return; }
      let rows;
      try { rows = build(o); } catch (err) { alert(err.message); return; }
      addBlock({ type: "table", header: true, rows: rows.map(r => r.map(c => esc(c))) });
    }
    $("ntInsert").onclick = () => insert(read());
    document.querySelectorAll("#ntPresets button").forEach(b => b.onclick = () => {
      const p = b.dataset.p, o = read();
      if (p === "oct") Object.assign(o, { from: 0, to: 7, dec: false, bin: true, oct: true, hex: false, zk: false, other: 0, pad: 3 });
      if (p === "hex") Object.assign(o, { from: 0, to: 15, dec: true, bin: true, oct: false, hex: true, zk: false, other: 0, pad: 4 });
      if (p === "zk") Object.assign(o, { preset: "zk", bits: 4 });
      if (p === "pow") Object.assign(o, { preset: "pow", from: 0, to: 16 });
      if (p === "oct") { const rows = build(o); rows[0] = ["Binärzahl", "Oktalziffer"]; return insertRows(rows); }
      if (p === "hex") { const rows = build(o).map(r => [r[1], r[2], r[0]]); rows[0] = ["Binärzahl", "Hexadezimalziffer", "Dezimal"]; return insertRows(rows); }
      insert(o);
    });
    function insertRows(rows) {
      if (!current) { alert("Öffne zuerst eine Mitschrift."); return; }
      addBlock({ type: "table", header: true, rows: rows.map(r => r.map(c => esc(c))) });
    }
    refresh();
  }
  return { build, init };
})();

(function initBaseCalc() {
  const $ = id => document.getElementById(id);
  const inp = $("nsIn"), base = $("nsBase"), zkOn = $("nsZk"), bits = $("nsBits"), out = $("nsOut"), err = $("nsErr");
  let last = null;
  function update() {
    bits.disabled = !zkOn.checked;
    out.innerHTML = ""; err.textContent = ""; last = null;
    if (!inp.value.trim()) return;
    try { last = BaseCalc.compute(inp.value, +base.value, zkOn.checked ? +bits.value : 0); }
    catch (e) { err.textContent = e.message; return; }
    out.innerHTML = '<div class="ns-sum">= ' + last.summary + "</div>" + last.html;
  }
  [inp, base, zkOn, bits].forEach(x => { x.addEventListener("input", update); x.addEventListener("change", update); });
  document.querySelectorAll("#nsExamples button").forEach(b => b.onclick = () => {
    inp.value = b.dataset.x; base.value = b.dataset.b; zkOn.checked = !!b.dataset.zk; if (b.dataset.zk) bits.value = b.dataset.zk; update();
  });
  $("nsInsert").onclick = () => { if (last) insertIntoNote(last.html); };
  NumTable.init();
})();
