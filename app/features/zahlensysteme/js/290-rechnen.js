"use strict";

/* ================= Rechnen in Zahlensystemen (mit Rechenweg wie im Skript) ================= */
const BaseCalc = (() => {
  const DIG = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const sub = b => "<sub>" + b + "</sub>";
  const big = (s, base) => [...s].reduce((v, ch) => v * BigInt(base) + BigInt(DIG.indexOf(ch)), 0n);
  const str = (v, base) => (v < 0n ? -v : v).toString(base).toUpperCase();
  const pow = (base, n) => BigInt(base) ** BigInt(n);
  const dg = ch => ch ? DIG.indexOf(ch) : 0;

  /* Zahl lesen: Komma = Nachkomma, Punkte/Leerzeichen gliedern nur (1001.1010) – außer im Zehnersystem ein einzelner Dezimalpunkt */
  function parse(raw, base) {
    let s = raw.trim().replace(/[\s_']/g, "").toUpperCase();
    let neg = false;
    if (/^[-−]/.test(s)) { neg = true; s = s.slice(1); } else if (s[0] === "+") s = s.slice(1);
    if (!s) throw new Error("Da fehlt eine Zahl.");
    let i = s, f = "";
    if (s.includes(",")) { [i, f = ""] = s.split(","); i = i.replace(/\./g, ""); f = f.replace(/\./g, ""); if (s.split(",").length > 2) throw new Error("„" + raw.trim() + "“ hat mehr als ein Komma."); }
    else if (base === 10 && /^\d+\.\d+$/.test(s) && !/^\d{1,3}(\.\d{3})+$/.test(s)) [i, f] = s.split(".");
    else i = s.replace(/\./g, "");
    for (const ch of i + f) {
      const d = DIG.indexOf(ch);
      if (d < 0 || d >= base) throw new Error("„" + ch + "“ ist keine Ziffer im " + (NAMES[base] || base + "er-System") + ".");
    }
    i = i.replace(/^0+(?=.)/, "") || "0";
    return { neg, i, f, raw: raw.trim() };
  }
  const NAMES = { 2: "Binärsystem", 8: "Oktalsystem", 10: "Dezimalsystem", 16: "Hexadezimalsystem" };

  // Skalierter Wert: Zahl · base^F als BigInt
  const scaled = (n, F, base) => (n.neg ? -1n : 1n) * big(n.i + n.f.padEnd(F, "0"), base);
  function fmt(v, F, base) {
    let s = str(v, base).padStart(F + 1, "0");
    const i = s.slice(0, s.length - F), f = F ? s.slice(-F).replace(/0+$/, "") : "";
    return (v < 0n ? "−" : "") + i + (f ? "," + f : "");
  }
  // Dezimalwert eines skalierten Werts (exakt, wenn möglich)
  function dec(v, F, base) {
    if (!F) return (v < 0n ? "−" : "") + str(v, 10);
    const den = pow(base, F), neg = v < 0n, a = neg ? -v : v;
    const ip = a / den;
    let r = a % den, f = "";
    for (let k = 0; k < 24 && r; k++) { r *= 10n; f += (r / den).toString(); r %= den; }
    return (neg ? "−" : "") + ip + (f ? "," + f + (r ? "…" : "") : "");
  }
  const group = (s, k) => s.length <= k ? s : s.replace(new RegExp("\\B(?=(.{" + k + "})+$)", "g"), ".");

  /* ---------- Raster mit Zeilenbeschriftung links und Anmerkung rechts ---------- */
  class Sheet {
    constructor() { this.rows = []; }
    row(r) { while (this.rows.length <= r) this.rows.push({ label: "", note: "", cells: [] }); return this.rows[r]; }
    cell(r, c) { const row = this.row(r).cells; while (row.length <= c) row.push({ ch: "", cls: "" }); return row[c]; }
    put(r, c, ch, cls) { const x = this.cell(r, c); x.ch = ch; if (cls) x.cls += " " + cls; }
    text(r, c, s, cls) { [...s].forEach((ch, k) => this.put(r, c + k, ch === " " ? "" : ch, cls)); }
    mark(r, c1, c2, cls) { for (let c = c1; c <= c2; c++) this.cell(r, c).cls += " " + cls; }
    label(r, s) { this.row(r).label = s; }
    note(r, s) { this.row(r).note = s; }
    get width() { return Math.max(0, ...this.rows.map(r => r.cells.length)); }
    html() {
      const W = this.width, lab = this.rows.some(r => r.label);
      return '<table class="rw ns">' + this.rows.map(r => "<tr>" + (lab ? '<td class="lb">' + esc(r.label) + "</td>" : "") +
        Array.from({ length: W }, (_, c) => { const x = r.cells[c] || { ch: "", cls: "" }; return "<td" + (x.cls.trim() ? ' class="' + x.cls.trim() + '"' : "") + ">" + esc(x.ch) + "</td>"; }).join("") +
        '<td class="nt">' + esc(r.note) + "</td></tr>").join("") + "</table>";
    }
  }
  const box = (title, parts) => '<div class="rw-box"><div class="rw-title">' + title + "</div>" + parts.filter(Boolean).join("") + "</div>";
  const note = s => '<div class="rw-note">' + s + "</div>";
  const LBL = "ABCDEFGH";

  /* ---------- Addition ---------- */
  function addition(nums, base, opt = {}) {
    const F = Math.max(...nums.map(n => n.f.length));
    const vals = nums.map(n => scaled(n, F, base));
    const sum = vals.reduce((a, b) => a + b, 0n);
    let ds = vals.map(v => str(v, base).padStart(F + 1, "0"));
    const DL = Math.max(...ds.map(d => d.length));
    ds = ds.map(d => d.padStart(DL, "0"));                 // wie im Skript mit führenden Nullen
    const width = opt.bits || Math.max(...ds.map(d => d.length));
    const P = Math.max(width, str(sum, base).length) + (opt.bits ? 1 : 0);   // Stellen inkl. Übertrag
    const col = p => P - 1 - p;
    const g = new Sheet();
    const put = (r, s, cls) => [...s].forEach((ch, k) => g.put(r, col(s.length - 1 - k), ch, cls));
    const pad = s => opt.bits ? s.padStart(opt.bits, "0") : s;
    nums.forEach((n, r) => {
      put(r, pad(ds[r]));
      g.label(r, (nums.length > 2 ? LBL[r] : r ? "B" : "A") + " =");
      g.note(r, "(" + (opt.notes ? opt.notes[r] : dec(vals[r], F, base)) + ")");
    });
    // Merker: Übertrag in jede Stelle
    let carry = 0, merk = "";
    const L = Math.max(...ds.map(d => pad(d).length));
    const carries = [0];
    for (let p = 0; p < L; p++) {
      const s = ds.reduce((a, d) => a + dg(pad(d)[pad(d).length - 1 - p]), carry);
      carry = Math.floor(s / base);
      carries.push(carry);
    }
    while (carries.length > 1 && carries[carries.length - 1] === 0 && carries.length > L) carries.pop();
    const mr = nums.length;
    carries.forEach((c, p) => g.put(mr, col(p), c < base ? DIG[c] : String(c), "carry"));
    g.label(mr, "Merker =");
    let res = str(sum, base).padStart(F + 1, "0");
    if (opt.bits) res = res.padStart(opt.bits, "0");
    put(mr + 1, res);
    g.mark(mr + 1, 0, P - 1, "ol");
    g.label(mr + 1, "Ergebnis =");
    if (F) for (let r = 0; r <= mr + 1; r++) if (r !== mr) g.cell(r, col(F)).cls += " cm";
    g.note(mr + 1, opt.bits ? "" : "(" + dec(sum, F, base) + ")");
    return { g, sum, F, res };
  }

  /* ---------- Subtraktion ---------- */
  function subtraction(a, b, base) {
    const F = Math.max(a.f.length, b.f.length);
    let A = scaled(a, F, base), B = scaled(b, F, base), pre = "";
    if (A < B) { pre = "Weil " + a.raw + " kleiner als " + b.raw + " ist, wird " + b.raw + " − " + a.raw + " gerechnet und das Ergebnis bekommt ein Minus."; [A, B] = [B, A]; }
    const da = str(A, base).padStart(F + 1, "0"), db = str(B, base).padStart(F + 1, "0").padStart(da.length, "0");
    const P = da.length, col = p => P - 1 - p;
    const g = new Sheet();
    const put = (r, s, cls) => [...s].forEach((ch, k) => g.put(r, col(s.length - 1 - k), ch, cls));
    put(0, da); g.label(0, "A ="); g.note(0, "(" + dec(A, F, base) + ")");
    put(1, db); g.label(1, "B ="); g.note(1, "(" + dec(B, F, base) + ")");
    let borrow = 0;
    const mk = [0];
    for (let p = 0; p < P; p++) {
      const d = dg(da[P - 1 - p]) - dg(db[db.length - 1 - p]) - borrow;
      borrow = d < 0 ? 1 : 0;
      if (p < P - 1) mk.push(borrow);
    }
    mk.forEach((c, p) => g.put(2, col(p), String(c), "carry"));
    g.label(2, "Merker =");
    const D = A - B;
    put(3, str(D, base).padStart(F + 1, "0").padStart(P, "0"));
    g.mark(3, 0, P - 1, "ol"); g.label(3, "Ergebnis ="); g.note(3, "(" + dec(D, F, base) + ")");
    if (F) [0, 1, 3].forEach(r => { g.cell(r, col(F)).cls += " cm"; });
    return { g, pre, val: pre ? -D : D, F };
  }

  /* ---------- Multiplikation ---------- */
  function multiplication(a, b, base, opt = {}) {
    const A = opt.bits ? a.i : (a.i + a.f).replace(/^0+(?=.)/, ""), B = opt.bits ? b.i : (b.i + b.f).replace(/^0+(?=.)/, "");
    const decs = opt.bits ? 0 : a.f.length + b.f.length;
    const Av = big(A, base);
    const top = A + " · " + B;
    const bStart = top.length - B.length;
    const parts = [...B].map((d, k) => {
      let s = str(Av * BigInt(DIG.indexOf(d)), base);
      if (base === 2 || opt.bits) s = s.padStart(A.length, "0");      // wie im Skript: Nullzeilen ausschreiben
      return { s, end: bStart + k, shift: B.length - 1 - k };
    });
    const total = Av * big(B, base);
    let tot = str(total, base);
    const endLast = bStart + B.length - 1;
    const minStart = Math.min(0, ...parts.map(p => p.end - p.s.length + 1), endLast - tot.length + 1);
    const sh = -minStart;
    const g = new Sheet();
    g.text(0, sh, top);
    g.mark(0, sh, sh + top.length - 1, "ul");
    g.note(0, "(" + dec(Av, 0, base) + " · " + dec(big(B, base), 0, base) + ")");
    let r = 1;
    parts.forEach((p, k) => { g.text(r, sh + p.end - p.s.length + 1, p.s); if (k) g.put(r, sh + p.end - p.s.length, "+"); r++; });
    if (parts.length > 1) {
      // Merker der Summe der Teilprodukte
      const right = sh + endLast;
      let carry = 0, any = false;
      const W = tot.length;
      for (let p = 0; p < W; p++) {
        let s = carry;
        parts.forEach(pt => { const idx = pt.s.length - 1 - (p - pt.shift); if (p >= pt.shift && idx >= 0) s += DIG.indexOf(pt.s[idx]); });
        carry = Math.floor(s / base);
        if (carry) { g.put(r, right - p - 1, String(carry), "carry"); any = true; }
      }
      if (any) { g.label(r, "Merker"); r++; }
      g.text(r, sh + endLast - tot.length + 1, tot);
      g.mark(r, Math.min(sh + endLast - tot.length + 1, sh), sh + top.length - 1, "ol");
      g.note(r, "(" + dec(total, 0, base) + ")");
    }
    let post = "";
    if (decs) post = "Komma: zusammen " + decs + " Nachkommastelle(n), also " + fmt(total, decs, base) + sub(base);
    return { g, post, val: total, F: decs, r };
  }

  /* ---------- Division ---------- */
  function division(a, b, base) {
    let pre = "";
    if (b.f) {
      const k = b.f.length;
      const ai = (a.i + a.f.slice(0, k).padEnd(k, "0")).replace(/^0+(?=.)/, ""), af = a.f.slice(k);
      pre = "Komma bei beiden Zahlen um " + k + " Stelle(n) nach rechts verschieben.";
      a = { i: ai, f: af }; b = { i: (b.i + b.f).replace(/^0+(?=.)/, ""), f: "" };
    }
    const divisor = big(b.i, base);
    if (divisor === 0n) throw new Error("Durch 0 kann man nicht teilen.");
    const D = [...(a.i + a.f)].map(ch => DIG.indexOf(ch));
    const commaPos = a.i.length, maxLen = commaPos + Math.max(a.f.length, 8);
    const steps = [], q = [];
    let cur = 0n, started = false, curStr = "";
    for (let i = 0; i < maxLen; i++) {
      if (i >= D.length) { if (cur === 0n && i >= commaPos) break; D.push(0); }
      cur = cur * BigInt(base) + BigInt(D[i]);
      curStr = started ? curStr + DIG[D[i]] : str(cur, base);
      const qd = cur / divisor;
      if (!started && qd === 0n && i < commaPos - 1) { q.push(0); continue; }
      started = true;
      q.push(Number(qd));
      const prod = qd * divisor, rem = cur - prod;
      steps.push({ i, cur: curStr, prod: str(prod, base), rem: str(rem, base) });
      cur = rem; curStr = str(rem, base);
    }
    const periodic = cur !== 0n;
    const qi = q.slice(0, commaPos).map(d => DIG[d]).join("").replace(/^0+(?=.)/, "") || "0";
    const qf = q.slice(commaPos).map(d => DIG[d]).join("");
    const result = (qf ? qi + "," + qf : qi) + (periodic ? "…" : "");
    const c = i => 1 + i;
    const g = new Sheet();
    D.forEach((d, i) => g.put(0, c(i), DIG[d]));
    if (D.length > commaPos) g.cell(0, c(commaPos - 1)).cls += " cm";
    g.text(0, c(D.length - 1) + 1, " : " + b.i + " = " + result);
    const putRight = (r, i, s) => [...s].forEach((ch, k) => g.put(r, c(i - s.length + 1 + k), ch));
    let r = 1;
    steps.forEach((s, k) => {
      if (k > 0) { putRight(r, s.i, s.cur); r++; }
      putRight(r, s.i, s.prod);
      g.put(r, c(s.i - s.prod.length + 1) - 1, "−");
      g.mark(r, c(s.i - s.cur.length + 1) - 1, c(s.i), "ul");
      r++;
      if (k === steps.length - 1) putRight(r, s.i, s.rem);
    });
    const Fq = qf.length;
    const val = big(qi + qf, base);
    let post = periodic ? "Die Division geht nicht auf, nach " + qf.length + " Nachkommastellen abgebrochen." : "";
    return { g, pre, post, val, F: Fq, result, periodic };
  }

  /* ---------- Zweierkomplement ---------- */
  function zkOf(x, n) {           // x: BigInt mit Vorzeichen → Bitmuster (String) mit Rechenweg
    const lines = [];
    const abs = x < 0n ? -x : x;
    const b = str(abs, 2).padStart(n, "0");
    if (x >= 0n) { lines.push(x + sub(10) + " ≙ " + group(b, 4) + sub(2) + " (positive Zahlen bleiben unverändert)"); return { bits: b, lines }; }
    const inv = [...b].map(ch => ch === "1" ? "0" : "1").join("");
    const res = str((big(inv, 2) + 1n) & (pow(2, n) - 1n), 2).padStart(n, "0");
    lines.push("Vorzeichen ignorieren und ins Binärsystem umrechnen: " + abs + sub(10) + " ≙ " + group(b, 4) + sub(2));
    lines.push("Invertieren: Not[" + group(b, 4) + sub(2) + "] = " + group(inv, 4) + sub(2));
    lines.push("Eins addieren: " + group(inv, 4) + sub(2) + " + " + group("1".padStart(n, "0"), 4) + sub(2) + " = " + group(res, 4) + sub("ZK"));
    return { bits: res, lines };
  }
  function zkVal(bits) {          // Bitmuster → Dezimalwert mit Rechenweg
    const n = bits.length, lines = [];
    if (bits[0] === "0") { const v = big(bits, 2); lines.push("Führende Stelle ist 0, also positiv: " + group(bits, 4) + sub("ZK") + " = " + v + sub(10)); return { v, lines }; }
    const inv = [...bits].map(ch => ch === "1" ? "0" : "1").join("");
    const plus = str(big(inv, 2) + 1n, 2).padStart(n, "0");
    const v = -big(plus, 2);
    lines.push("Führende Stelle ist 1, also negativ. Invertieren: Not[" + group(bits, 4) + sub(2) + "] = " + group(inv, 4) + sub(2));
    lines.push("Eins addieren: " + group(inv, 4) + sub(2) + " + 1 = " + group(plus, 4) + sub(2));
    lines.push("Ins Dezimalsystem umrechnen und Minus davor: " + group(plus, 4) + sub(2) + " ≙ " + v.toString().replace("-", "−") + sub(10));
    return { v, lines };
  }
  const ol = lines => "<ol class=\"zk-steps\">" + lines.map(l => "<li>" + l + "</li>").join("") + "</ol>";

  function zk(nums, op, base, n) {
    const min = -pow(2, n - 1), max = pow(2, n - 1) - 1n;
    const parts = [];
    // Operanden: Binär ohne Vorzeichen = Bitmuster, sonst Zahlenwert
    const ops = nums.map((x, k) => {
      if (x.f) throw new Error("Im Zweierkomplement gehen nur ganze Zahlen.");
      if (base === 2 && !x.neg) {
        if (x.i.length > n) throw new Error("Das Bitmuster " + x.raw + " hat mehr als " + n + " Bit.");
        const bits = x.i.padStart(n, "0"), r = zkVal(bits);
        return { bits, v: r.v, lines: r.lines };
      }
      const v = scaled(x, 0, base);
      if (v < min || v > max) throw new Error(x.raw + " passt nicht in " + n + " Bit (Bereich " + min.toString().replace("-", "−") + " bis " + max + ").");
      const r = zkOf(v, n);
      return { bits: r.bits, v, lines: r.lines };
    });
    if (nums.length === 1) {
      const o = ops[0];
      const title = base === 2 && !nums[0].neg ? "Zweierkomplement → Dezimalsystem (" + n + " Bit)" : "Dezimalsystem → Zweierkomplement (" + n + " Bit)";
      return { html: box(title, [ol(o.lines)]), summary: base === 2 && !nums[0].neg ? o.v.toString().replace("-", "−") + sub(10) : group(o.bits, 4) + sub("ZK") };
    }
    const vStr = v => v.toString().replace("-", "−");
    ops.forEach((o, k) => parts.push("<div class=\"rw-note\"><b>" + (k + 1) + ". Wert (" + vStr(o.v) + "):</b></div>" + ol(o.lines)));
    let resBits, resV, trueV;
    if (op === "+" || op === "-") {
      let B = ops[1];
      if (op === "-") {
        trueV = ops[0].v - ops[1].v;
        if (-ops[1].v < min || -ops[1].v > max) throw new Error("−(" + vStr(ops[1].v) + ") passt nicht in " + n + " Bit.");
        const r = zkOf(-ops[1].v, n);
        parts.push(note("<b>Subtraktion wird zur Addition:</b> " + vStr(ops[0].v) + " − " + vStr(ops[1].v) + " = " + vStr(ops[0].v) + " + (" + vStr(-ops[1].v) + ")") + ol(r.lines));
        B = { bits: r.bits, v: -ops[1].v };
      } else trueV = ops[0].v + ops[1].v;
      const A = ops[0];
      const ad = addition([{ i: A.bits, f: "", raw: A.bits }, { i: B.bits, f: "", raw: B.bits }], 2, { bits: n, notes: [vStr(A.v), vStr(B.v)] });
      const full = ad.res;
      resBits = full.slice(-n);
      parts.push(note("<b>Addition der Bitmuster:</b>") + ad.g.html());
      if (full.length > n && full.slice(0, full.length - n).includes("1")) parts.push(note("Über " + n + " Bit hinausgehende Stellen werden abgeschnitten: " + group(resBits, 4) + sub("ZK")));
    } else if (op === "*") {
      if (n > 16) throw new Error("Multiplikation im Zweierkomplement zeige ich bis 16 Bit.");
      trueV = ops[0].v * ops[1].v;
      const m = multiplication({ i: ops[0].bits, f: "" }, { i: ops[1].bits, f: "" }, 2, { bits: n });
      const full = str(m.val, 2);
      resBits = full.slice(-n).padStart(n, "0");
      parts.push(note("<b>Multiplikation der Bitmuster:</b>") + m.g.html());
      parts.push(note(n + "-Bit-Grenze: alle darüber hinausgehenden Stellen werden abgeschnitten → " + group(resBits, 4) + sub("ZK")));
    } else throw new Error("Division im Zweierkomplement gibt es hier nicht (im Skript: „machen wir nicht“).");
    const back = zkVal(resBits);
    resV = back.v;
    parts.push(note("<b>Ergebnis ins Dezimalsystem:</b>") + ol(back.lines));
    if (trueV !== resV) parts.push(note("<b>Achtung, Überlauf:</b> Das richtige Ergebnis " + vStr(trueV) + " liegt nicht im Bereich " + vStr(min) + " bis " + vStr(max) + " von " + n + " Bit."));
    const sym = { "+": "+", "-": "−", "*": "·" }[op];
    return {
      html: box("Zweierkomplement mit " + n + " Bit: " + ops.map(o => vStr(o.v)).join(" " + sym + " "), parts),
      summary: group(resBits, 4) + sub("ZK") + " = " + vStr(resV) + sub(10)
    };
  }

  /* ---------- Ausdruck auswerten ---------- */
  function split(src, base) {
    const s = src.replace(/[×·∙]/g, "*").replace(/[÷:]/g, "/").replace(/−/g, "-").trim();
    const nums = [], ops = [];
    let k = 0;
    const numRe = base > 10 ? /^[-+]?\s*[0-9A-Za-z.,_' ]+?(?=\s*[-+*/]|\s*$)/ : /^[-+]?\s*[0-9.,_' ]+?(?=\s*[-+*/]|\s*$)/;
    let rest = s;
    while (rest.length) {
      const m = rest.match(numRe);
      if (!m) throw new Error("Das verstehe ich nicht: „" + rest + "“");
      nums.push(m[0].replace(/^([-+])\s+/, "$1"));
      rest = rest.slice(m[0].length).trim();
      if (!rest) break;
      ops.push(rest[0]);
      rest = rest.slice(1).trim();
      if (++k > 12) break;
    }
    return { nums, ops };
  }

  function compute(src, base, zkBits) {
    const { nums: raws, ops } = split(src, base);
    const nums = raws.map(r => parse(r, base));
    const op = ops[0];
    if (ops.some(o => o !== op)) throw new Error("Bitte nur eine Rechenart auf einmal (mehrere Summanden mit + gehen).");
    if (ops.length > 1 && op !== "+") throw new Error("Mit " + { "-": "−", "*": "·", "/": ":" }[op] + " bitte nur zwei Zahlen.");
    if (zkBits) return zk(nums, op, base, zkBits);
    if (!op) throw new Error("Schreib eine Rechnung, z. B. 1001.1010 + 0011.0110. Zum Umrechnen einer einzelnen Zahl ist der Bereich oben da.");
    const B = sub(base);
    const bg = (t, b) => b === 2 ? t.replace(/^(−?)([01,]+)/, (_, m, d) => m + binGroup(d)) : t;
    const show = n => (n.neg ? "−" : "") + n.i + (n.f ? "," + n.f : "");
    let out, title, val, F, extra = "";
    const neg = nums.some(n => n.neg);
    if (neg && op !== "*" && op !== "/") throw new Error("Negative Zahlen rechnest du am besten im Zweierkomplement (Haken setzen).");
    if (op === "+") { out = addition(nums, base); title = "Schriftliche Addition"; val = out.sum; F = out.F; }
    if (op === "-") { out = subtraction(nums[0], nums[1], base); title = "Schriftliche Subtraktion"; val = out.val; F = out.F; }
    if (op === "*") { out = multiplication(nums[0], nums[1], base); title = "Schriftliche Multiplikation"; val = out.val; F = out.F; }
    if (op === "/") { out = division(nums[0], nums[1], base); title = "Schriftliche Division"; val = out.val; F = out.F; }
    const sign = (op === "*" || op === "/") && nums[0].neg !== nums[1].neg ? "−" : "";
    if (sign) { extra = note("Vorzeichen: Minus mal Plus ergibt Minus."); val = -val; }
    const sym = { "+": "+", "-": "−", "*": "·", "/": ":" }[op];
    const head = nums.map(n => bg(show(n), base) + B).join(" " + sym + " ");
    const res = bg(fmt(val, F, base), base) + (out.periodic ? "…" : "");
    const others = [2, 8, 10, 16].filter(b => b !== base).map(b => {
      const v = val < 0n ? -val : val, den = pow(base, F);
      const ip = v / den;
      let s = str(ip, b);
      if (F && v % den) { let r = v % den, f = ""; for (let k = 0; k < 10 && r; k++) { r *= BigInt(b); f += DIG[Number(r / den)]; r %= den; } s += "," + f + (r ? "…" : ""); }
      return (val < 0n ? "−" : "") + bg(s, b) + sub(b);
    });
    const html = box(title + " im " + (NAMES[base] || base + "er-System"),
      [note(head + " = <b>" + res + B + "</b>"), out.pre ? note(out.pre) : "", out.g.html(), out.post ? note(out.post) : "", extra,
       note("Probe in anderen Systemen: " + res + B + " = " + others.join(" = "))]);
    return { html, summary: res + B };
  }
  return { compute, parse, group, DIG };
})();
