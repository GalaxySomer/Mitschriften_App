"use strict";

/* ================= Schriftliches Rechnen ================= */
const Written = (() => {
  class Grid {
    constructor() { this.rows = []; }
    cell(r, c) {
      while (this.rows.length <= r) this.rows.push([]);
      const row = this.rows[r];
      while (row.length <= c) row.push({ ch: "", cls: "" });
      return row[c];
    }
    put(r, c, ch, cls) { const x = this.cell(r, c); x.ch = ch; if (cls) x.cls += " " + cls; }
    text(r, c, s, cls) { [...s].forEach((ch, i) => this.put(r, c + i, ch === " " ? "" : ch, cls)); }
    mark(r, c1, c2, cls) { for (let c = c1; c <= c2; c++) this.cell(r, c).cls += " " + cls; }
    get width() { return Math.max(...this.rows.map(r => r.length)); }
    html() {
      const W = this.width;
      return '<table class="rw">' + this.rows.map(r => "<tr>" + Array.from({ length: W }, (_, c) => {
        const x = r[c] || { ch: "", cls: "" };
        return '<td' + (x.cls.trim() ? ' class="' + x.cls.trim() + '"' : "") + ">" + esc(x.ch) + "</td>";
      }).join("") + "</tr>").join("") + "</table>";
    }
  }
  const split = raw => { const [i, f = ""] = raw.split("."); return { i, f }; };
  const de = s => s.replace(".", ",");
  const note = s => '<div class="rw-note">' + esc(s) + "</div>";
  const withComma = (digits, dec) => {
    if (!dec) return digits.replace(/^0+(?=\d)/, "");
    digits = digits.padStart(dec + 1, "0");
    let i = digits.slice(0, -dec).replace(/^0+(?=\d)/, ""), f = digits.slice(-dec);
    return i + "," + f;
  };

  // Spalten für Addition/Subtraktion: p = Stelle von rechts (0 = letzte Nachkommastelle)
  function columns(nums, extraInt) {
    const F = Math.max(...nums.map(n => n.f.length));
    const I = Math.max(extraInt, ...nums.map(n => n.i.length));
    const W = 1 + I + (F ? 1 + F : 0);
    const col = p => W - 1 - p - (F && p >= F ? 1 : 0);
    const digits = n => n.i + n.f.padEnd(F, "0");
    const putNum = (g, r, ds, cls) => {
      [...ds].forEach((ch, k) => g.put(r, col(ds.length - 1 - k), ch, cls));
      if (F) g.put(r, W - 1 - F, ",", cls);
    };
    return { F, W, col, digits, putNum };
  }

  function addition(raws) {
    const nums = raws.map(split);
    const F = Math.max(...nums.map(n => n.f.length));
    const total = nums.reduce((s, n) => s + BigInt(n.i + n.f.padEnd(F, "0")), 0n).toString().padStart(F + 1, "0");
    const res = { i: F ? total.slice(0, -F) : total, f: F ? total.slice(-F) : "" };
    const C = columns(nums, res.i.length);
    const g = new Grid();
    nums.forEach((n, r) => { C.putNum(g, r, C.digits(n)); if (r) g.put(r, 0, "+"); });
    const ds = nums.map(C.digits);
    let carry = 0;
    const len = Math.max(...ds.map(d => d.length));
    for (let p = 0; p < len; p++) {
      const s = ds.reduce((a, d) => a + (+d[d.length - 1 - p] || 0), carry);
      carry = Math.floor(s / 10);
      if (carry) g.put(nums.length, C.col(p + 1), String(carry), "carry");
    }
    g.cell(nums.length, 0);
    C.putNum(g, nums.length + 1, res.i + res.f);
    g.mark(nums.length + 1, 0, C.W - 1, "ol");
    return { g, result: de(res.f ? res.i + "." + res.f : res.i) };
  }

  function subtraction(ra, rb) {
    let a = split(ra), b = split(rb);
    const F = Math.max(a.f.length, b.f.length);
    let A = BigInt(a.i + a.f.padEnd(F, "0")), B = BigInt(b.i + b.f.padEnd(F, "0"));
    let pre = "";
    if (A < B) {
      pre = "Weil " + de(ra) + " kleiner als " + de(rb) + " ist, rechnet man " + de(rb) + " − " + de(ra) + " und setzt ein Minus vor das Ergebnis.";
      [a, b] = [b, a]; [A, B] = [B, A];
    }
    const diff = (A - B).toString().padStart(F + 1, "0");
    const res = { i: (F ? diff.slice(0, -F) : diff).replace(/^0+(?=\d)/, ""), f: F ? diff.slice(-F) : "" };
    const C = columns([a, b], res.i.length);
    const g = new Grid();
    C.putNum(g, 0, C.digits(a));
    C.putNum(g, 1, C.digits(b)); g.put(1, 0, "−");
    const da = C.digits(a), db = C.digits(b);
    let carry = 0;
    for (let p = 0; p < da.length; p++) {
      const d = (+da[da.length - 1 - p] || 0) - (+db[db.length - 1 - p] || 0) - carry;
      carry = d < 0 ? 1 : 0;
      if (carry) g.put(2, C.col(p + 1), "1", "carry");
    }
    g.cell(2, 0);
    C.putNum(g, 3, res.i + res.f);
    g.mark(3, 0, C.W - 1, "ol");
    const r = (pre ? "−" : "") + de(res.f ? res.i + "." + res.f : res.i);
    return { g, pre, result: r };
  }

  function multiplication(ra, rb) {
    const a = split(ra), b = split(rb);
    const A = (a.i + a.f).replace(/^0+(?=\d)/, ""), B = (b.i + b.f).replace(/^0+(?=\d)/, "");
    const dec = a.f.length + b.f.length;
    // Kopfzeile: Ziffern ohne eigene Kommaspalte, damit die Teilprodukte genau untereinander stehen
    const top = a.i + a.f + " · " + b.i + b.f;
    const bStart = top.length - (b.i + b.f).length;
    const bDigits = (b.i + b.f).split("");
    const bCols = bDigits.map((_, k) => bStart + k);
    const partials = bDigits.map((d, k) => ({ s: (BigInt(A) * BigInt(d)).toString(), end: bCols[k] }))
      .filter((p, k) => !(bDigits.length > 1 && /^0+$/.test(b.i + b.f.slice(0, k)) && p.s === "0"));
    const total = (BigInt(A) * BigInt(B)).toString();
    const endLast = bCols[bCols.length - 1];
    const minStart = Math.min(0, ...partials.map(p => p.end - p.s.length + 1), endLast - total.length + 1);
    const sh = -minStart;
    const g = new Grid();
    g.text(0, sh, top);
    if (a.f) g.cell(0, sh + a.i.length - 1).cls += " cm";
    if (b.f) g.cell(0, sh + bStart + b.i.length - 1).cls += " cm";
    g.mark(0, sh, sh + top.length - 1, "ul");
    let r = 1;
    partials.forEach(p => { g.text(r, sh + p.end - p.s.length + 1, p.s); r++; });
    if (partials.length > 1) {
      g.text(r, sh + endLast - total.length + 1, total);
      g.mark(r, 0, sh + top.length - 1, "ol");
    }
    const result = withComma(total, dec);
    const pre = "", post = dec
      ? "Komma: " + de(ra) + " hat " + a.f.length + " und " + de(rb) + " hat " + b.f.length + " Nachkommastelle(n), also bekommt das Ergebnis " + dec + ": " + result
      : "";
    return { g, pre, post, result };
  }

  function division(ra, rb) {
    let a = split(ra), b = split(rb);
    let pre = "";
    if (b.f) {
      const k = b.f.length;
      const ai = (a.i + a.f.slice(0, k).padEnd(k, "0")).replace(/^0+(?=\d)/, ""), af = a.f.slice(k);
      const bi = (b.i + b.f).replace(/^0+(?=\d)/, "");
      pre = "Komma bei beiden Zahlen um " + k + " Stelle(n) nach rechts verschieben: " + de(ra) + " : " + de(rb) + " = " + de(af ? ai + "." + af : ai) + " : " + bi;
      a = { i: ai, f: af }; b = { i: bi, f: "" };
    }
    const divisor = BigInt(b.i);
    if (divisor === 0n) return null;
    const D = (a.i + a.f).split("").map(Number);
    const commaPos = a.i.length;
    const maxLen = commaPos + Math.max(a.f.length, 6);
    const steps = [], q = [];
    let cur = 0n, started = false, curStr = "", periodic;
    for (let i = 0; i < maxLen; i++) {
      if (i >= D.length) { if (cur === 0n && i >= commaPos) break; D.push(0); }
      cur = cur * 10n + BigInt(D[i]);
      curStr = started ? curStr + D[i] : String(cur);
      const qd = cur / divisor;
      if (!started && qd === 0n && i < commaPos - 1) { q.push(0); continue; }
      started = true;
      q.push(Number(qd));
      const prod = qd * divisor, rem = cur - prod;
      steps.push({ i, cur: curStr, prod: prod.toString(), rem: rem.toString() });
      cur = rem; curStr = rem.toString();
    }
    periodic = cur !== 0n;
    const fracLen = D.length - commaPos;
    const hasComma = fracLen > 0;
    const qi = q.slice(0, commaPos).join("").replace(/^0+(?=\d)/, "") || "0";
    const qf = q.slice(commaPos).join("");
    const result = (qf ? qi + "," + qf : qi) + (periodic ? "…" : "");
    const c = i => 1 + i;
    const g = new Grid();
    D.forEach((d, i) => g.put(0, c(i), String(d)));
    if (hasComma) g.cell(0, c(commaPos - 1)).cls += " cm";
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
    let post = "";
    if (!a.f && !b.f && !ra.includes(".") && !rb.includes(".")) {
      const A = BigInt(a.i), rest = A % divisor;
      if (rest) post = "Mit Rest geschrieben: " + a.i + " : " + b.i + " = " + (A / divisor) + " Rest " + rest;
    }
    if (periodic) post = (post ? post + ". " : "") + "Die Division geht nicht auf, nach " + (q.length - commaPos) + " Nachkommastellen abgebrochen.";
    return { g, pre, post, result };
  }

  /* Passt der Ausdruck zu einem schriftlichen Verfahren? Sonst Schritt für Schritt. */
  function build(src) {
    const tree = Calc.parse(src);
    const isN = n => n.t === "num" && n.raw && n.raw.replace(".", "").length <= 15;
    let out = null, title = "";
    const flat = [];
    (function collect(n) { if (n.t === "bin" && n.op === "+") { collect(n.a); collect(n.b); } else flat.push(n); })(tree);
    if (tree.t === "bin" && tree.op === "+" && flat.every(isN)) { out = addition(flat.map(n => n.raw)); title = "Schriftliche Addition"; }
    else if (tree.t === "bin" && isN(tree.a) && isN(tree.b)) {
      if (tree.op === "-") { out = subtraction(tree.a.raw, tree.b.raw); title = "Schriftliche Subtraktion"; }
      if (tree.op === "*") { out = multiplication(tree.a.raw, tree.b.raw); title = "Schriftliche Multiplikation"; }
      if (tree.op === "/") { out = division(tree.a.raw, tree.b.raw); title = "Schriftliche Division"; }
    }
    if (out && out.g.width <= 48) {
      return '<div class="rw-box"><div class="rw-title">' + title + "</div>" +
        (out.pre ? note(out.pre) : "") + out.g.html() + (out.post ? note(out.post) : "") + "</div>";
    }
    const lines = Calc.steps(src);
    return '<div class="rw-box"><div class="rw-title">Rechenweg Schritt für Schritt</div><div class="rw-steps">' +
      lines.map((l, i) => "<div>" + (i ? "= " : "") + esc(l) + "</div>").join("") + "</div></div>";
  }
  return { build };
})();
