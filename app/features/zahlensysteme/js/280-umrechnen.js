"use strict";

/* ================= Zahlensysteme ================= */
const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const BASE_NAMES = { 2: "Binär", 8: "Oktal", 10: "Dezimal", 16: "Hex" };
const SUB = n => String(n).split("").map(d => "₀₁₂₃₄₅₆₇₈₉"[d]).join("");

function parseInBase(str, base) {
  let s = str.trim().toUpperCase().replace(/\s|_|'/g, "").replace(/^−/, "-");
  if (!s) throw new Error("");
  // wie im Skript: Komma = Nachkommastellen, Punkte gliedern nur (1001.1010)
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (base !== 10 || /^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  let neg = false;
  if (s[0] === "-") { neg = true; s = s.slice(1); }
  if (base === 16) s = s.replace(/^0X/, "");
  if (base === 2) s = s.replace(/^0B/, "");
  const parts = s.split(".");
  if (parts.length > 2 || (!parts[0] && !parts[1])) throw new Error("Ungültige Zahl");
  let int = 0n;
  for (const ch of parts[0]) {
    const d = DIGITS.indexOf(ch);
    if (d < 0 || d >= base) throw new Error("„" + ch + "“ ist keine Ziffer zur Basis " + base);
    int = int * BigInt(base) + BigInt(d);
  }
  let frac = 0, fracDigits = parts[1] || "";
  for (let i = 0; i < fracDigits.length; i++) {
    const d = DIGITS.indexOf(fracDigits[i]);
    if (d < 0 || d >= base) throw new Error("„" + fracDigits[i] + "“ ist keine Ziffer zur Basis " + base);
    frac += d / Math.pow(base, i + 1);
  }
  return { neg, int, frac, intDigits: parts[0] || "0", fracDigits };
}

function toBase(n, base, maxFrac = 12) {
  let s = n.int.toString(base).toUpperCase();
  if (n.frac > 0) {
    let f = n.frac, out = "";
    for (let i = 0; i < maxFrac && f > 1e-15; i++) { f *= base; const d = Math.floor(f + 1e-12); out += DIGITS[d]; f -= d; }
    out = out.replace(/0+$/, "");
    if (out) s += "," + out + (f > 1e-12 ? "…" : "");
  }
  const neg = n.neg && (n.int > 0n || n.frac > 0);
  if (base === 2) {
    if (neg && !n.frac) {
      // negative ganze Zahlen als Zweierkomplement (kleinste passende Wortbreite)
      const bits = [8, 16, 32, 64].find(k => n.int <= 2n ** BigInt(k - 1)) || 128;
      const zk = (2n ** BigInt(bits) - n.int).toString(2).padStart(bits, "0");
      return binGroup(zk) + " (Zweierkomplement, " + bits + " Bit)";
    }
    return (neg ? "−" : "") + binGroup(s);
  }
  return (neg ? "−" : "") + s;
}
/* Binärzahl wie im Skript: Vorkommastellen in 4er-Blöcken mit führenden Nullen, z. B. 0001.0010,1 */
function binGroup(s) {
  const [i, f] = s.split(",");
  const ip = (f ? i : i.padStart(Math.ceil(i.length / 4) * 4, "0")).replace(/\B(?=(\d{4})+$)/g, ".");
  return f ? ip + "," + f.replace(/(\d{4})(?=\d)/g, "$1.") : ip;
}

function stepsFor(n, from, to) {
  const lines = [];
  if (from !== 10) {
    const digs = n.intDigits.replace(/^0+(?=.)/, "");
    const terms = [...digs].map((ch, i) => DIGITS.indexOf(ch) + "·" + from + "^" + (digs.length - 1 - i));
    const fterms = [...n.fracDigits].map((ch, i) => DIGITS.indexOf(ch) + "·" + from + "^-" + (i + 1));
    lines.push("Stellenwerte (Basis " + from + " → 10):");
    lines.push("  " + terms.concat(fterms).join(" + "));
    lines.push("  = " + toBase(n, 10).replace("−", "") + SUB(10));
  }
  if (to !== 10) {
    if (lines.length) lines.push("");
    lines.push("Division mit Rest (10 → Basis " + to + "):");
    let v = n.int;
    if (v === 0n) lines.push("  0 : " + to + " = 0  Rest 0");
    let count = 0;
    while (v > 0n && count < 64) {
      const q = v / BigInt(to), r = v % BigInt(to);
      lines.push("  " + v + " : " + to + " = " + q + "  Rest " + DIGITS[Number(r)]);
      v = q; count++;
    }
    lines.push("  Reste von unten nach oben lesen: " + n.int.toString(to).toUpperCase());
    if (n.frac > 0) {
      lines.push("Nachkommastellen (mal " + to + ", ganzzahligen Teil notieren):");
      let f = n.frac;
      for (let i = 0; i < 8 && f > 1e-12; i++) {
        const m = f * to, d = Math.floor(m + 1e-12);
        lines.push("  " + fmtNum(f) + " · " + to + " = " + fmtNum(m) + "  → " + DIGITS[d]);
        f = m - d;
      }
    }
  }
  return lines.join("\n");
}

(function initConv() {
  const inp = document.getElementById("convIn"), fromSel = document.getElementById("convFrom");
  const fromCustom = document.getElementById("convFromCustom"), extra = document.getElementById("convExtra");
  const out = document.getElementById("convOut"), err = document.getElementById("convErr"), stepsEl = document.getElementById("convSteps");
  let last = null;
  const getFrom = () => fromSel.value === "custom" ? Math.min(36, Math.max(2, +fromCustom.value || 2)) : +fromSel.value;
  const targets = () => {
    const x = Math.min(36, Math.max(2, +extra.value || 2));
    return [...new Set([2, 8, 10, 16, x])];
  };
  function update() {
    fromCustom.style.display = fromSel.value === "custom" ? "" : "none";
    out.innerHTML = ""; stepsEl.innerHTML = ""; err.textContent = ""; last = null;
    if (!inp.value.trim()) return;
    const from = getFrom();
    let n;
    try { n = parseInBase(inp.value, from); } catch (e) { err.textContent = e.message; return; }
    const rows = targets().map(b => ({ b, v: toBase(n, b) }));
    rows.forEach(r => {
      const d = document.createElement("div");
      d.className = "conv-res";
      d.innerHTML = '<span class="small">Basis ' + r.b + (BASE_NAMES[r.b] ? "<br>" + BASE_NAMES[r.b] : "") + '</span><code></code>';
      d.querySelector("code").textContent = r.v;
      out.appendChild(d);
    });
    const stepTarget = from === 10 ? 2 : 10;
    const det = document.createElement("details");
    det.innerHTML = "<summary>Rechenweg</summary>";
    const sel = document.createElement("select");
    sel.style.margin = "6px 0";
    targets().filter(b => b !== from).forEach(b => { const o = document.createElement("option"); o.value = b; o.textContent = "nach Basis " + b; if (b === stepTarget) o.selected = true; sel.appendChild(o); });
    const pre = document.createElement("pre");
    const refresh = () => { pre.textContent = stepsFor(n, from, +sel.value); last.steps = pre.textContent; last.stepTo = +sel.value; };
    sel.onchange = refresh;
    det.append(sel, pre);
    stepsEl.appendChild(det);
    last = { input: inp.value.trim(), from, rows };
    refresh();
  }
  [inp, fromSel, fromCustom, extra].forEach(x => x.addEventListener("input", update));
  fromSel.addEventListener("change", update);
  document.getElementById("convInsert").onclick = () => {
    if (!last) return;
    let html = "<div><b>" + esc(last.input) + SUB(last.from) + "</b> = " +
      last.rows.filter(r => r.b !== last.from).map(r => esc(r.v) + SUB(r.b)).join(" = ") + "</div>";
    if (document.getElementById("convInsertSteps").checked && last.steps) html += "<pre>" + esc(last.steps) + "</pre>";
    insertIntoNote(html);
  };
})();
