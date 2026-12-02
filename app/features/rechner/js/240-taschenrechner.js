"use strict";

/* ================= Taschenrechner ================= */
const Calc = (() => {
  const FUNCS = {
    sin: x => Math.sin(toRad(x)), cos: x => Math.cos(toRad(x)), tan: x => Math.tan(toRad(x)),
    asin: x => fromRad(Math.asin(x)), acos: x => fromRad(Math.acos(x)), atan: x => fromRad(Math.atan(x)),
    sqrt: Math.sqrt, cbrt: Math.cbrt, ln: Math.log, log: Math.log10, log2: Math.log2, lg: Math.log10,
    abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil, exp: Math.exp
  };
  let degMode = true, ans = 0;
  function toRad(x) { return degMode ? x * Math.PI / 180 : x; }
  function fromRad(x) { return degMode ? x * 180 / Math.PI : x; }

  function tokenize(src) {
    src = src.replace(/×/g, "*").replace(/÷/g, "/").replace(/:/g, "/").replace(/−/g, "-").replace(/√/g, "sqrt").replace(/π/g, "pi").replace(/·/g, "*");
    const out = []; let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.,]/.test(c)) {
        let j = i; while (j < src.length && /[0-9.,]/.test(src[j])) j++;
        let num = src.slice(i, j).replace(",", ".");
        let plain = true;
        if (/[eE]/.test(src[j] || "") && /[-+0-9]/.test(src[j + 1] || "") && !/[a-z]/i.test(src[j + 1])) {
          let k = j + 1; if (/[-+]/.test(src[k])) k++;
          if (/[0-9]/.test(src[k] || "")) { while (/[0-9]/.test(src[k] || "")) k++; num += src.slice(j, k); j = k; plain = false; }
        }
        if (isNaN(Number(num))) throw new Error("Ungültige Zahl: " + src.slice(i, j));
        out.push({ k: "num", v: Number(num), raw: plain ? normRaw(num) : null }); i = j; continue;
      }
      if (/[a-z_]/i.test(c)) {
        let j = i; while (j < src.length && /[a-z0-9_]/i.test(src[j])) j++;
        out.push({ k: "id", v: src.slice(i, j).toLowerCase() }); i = j; continue;
      }
      if ("+-*/^()!".includes(c)) { out.push({ k: c }); i++; continue; }
      throw new Error("Unbekanntes Zeichen: " + c);
    }
    return out;
  }
  // "007.50" -> "7.50", ".5" -> "0.5", "3." -> "3"
  function normRaw(s) {
    let [i, f] = s.split(".");
    i = (i || "0").replace(/^0+(?=\d)/, "");
    return f ? i + "." + f : i;
  }

  /* Ausdruck -> Baum. Knoten: num, const, neg, fn, fact, bin */
  function parse(src) {
    const t = tokenize(src); let p = 0;
    const peek = () => t[p], next = () => t[p++];
    const expect = k => { if (!t[p] || t[p].k !== k) throw new Error("„" + k + "“ erwartet"); p++; };
    function expr() {
      let n = term();
      while (peek() && (peek().k === "+" || peek().k === "-")) n = { t: "bin", op: next().k, a: n, b: term() };
      return n;
    }
    function term() {
      let n = unary();
      for (;;) {
        const x = peek();
        if (!x) break;
        if (x.k === "*" || x.k === "/") { p++; n = { t: "bin", op: x.k, a: n, b: unary() }; }
        else if (x.k === "id" && x.v === "mod") { p++; n = { t: "bin", op: "mod", a: n, b: unary() }; }
        else if (x.k === "num" || x.k === "(" || x.k === "id") n = { t: "bin", op: "*", a: n, b: unary() };   // 2pi, 3(4+1)
        else break;
      }
      return n;
    }
    function unary() {
      if (peek() && peek().k === "-") { p++; return { t: "neg", a: unary() }; }
      if (peek() && peek().k === "+") { p++; return unary(); }
      return power();
    }
    function power() {
      const b = postfix();
      if (peek() && peek().k === "^") { p++; return { t: "bin", op: "^", a: b, b: unary() }; }
      return b;
    }
    function postfix() {
      let n = primary();
      while (peek() && peek().k === "!") { p++; n = { t: "fact", a: n }; }
      return n;
    }
    function primary() {
      const n = next();
      if (!n) throw new Error("Ausdruck unvollständig");
      if (n.k === "num") return { t: "num", v: n.v, raw: n.raw };
      if (n.k === "(") { const v = expr(); expect(")"); return v; }
      if (n.k === "id") {
        if (n.v === "pi") return { t: "const", name: "π", v: Math.PI };
        if (n.v === "e") return { t: "const", name: "e", v: Math.E };
        if (n.v === "ans") return { t: "num", v: ans, raw: null };
        if (!FUNCS[n.v]) throw new Error("Unbekannt: " + n.v);
        if (peek() && peek().k === "(") { p++; const a = expr(); expect(")"); return { t: "fn", name: n.v, a }; }
        return { t: "fn", name: n.v, a: power() };
      }
      throw new Error("Unerwartet: " + n.k);
    }
    if (!t.length) throw new Error("");
    const tree = expr();
    if (p < t.length) throw new Error("Unerwartet: " + (t[p].v ?? t[p].k));
    return tree;
  }

  function fact(n) {
    if (n < 0 || !Number.isInteger(n)) throw new Error("Fakultät nur für natürliche Zahlen");
    if (n > 170) return Infinity;
    let r = 1; for (let i = 2; i <= n; i++) r *= i; return r;
  }
  function apply(n, a, b) {
    switch (n.t) {
      case "neg": return -a;
      case "fn": return FUNCS[n.name](a);
      case "fact": return fact(a);
    }
    switch (n.op) {
      case "+": return a + b;
      case "-": return a - b;
      case "*": return a * b;
      case "/": if (b === 0) throw new Error("Division durch 0"); return a / b;
      case "mod": if (b === 0) throw new Error("Division durch 0"); return ((a % b) + b) % b;
      case "^": return Math.pow(a, b);
    }
  }
  function ev(n) {
    if (n.t === "num" || n.t === "const") return n.v;
    return apply(n, ev(n.a), n.b ? ev(n.b) : undefined);
  }
  function evaluate(src) {
    const v = ev(parse(src));
    if (Number.isNaN(v)) throw new Error("Nicht definiert");
    ans = v;
    return v;
  }
  function format(v) {
    if (!isFinite(v)) return v > 0 ? "∞" : v < 0 ? "−∞" : "nicht definiert";
    if (Math.abs(v) < 1e-12) v = 0;
    let s = Math.abs(v) >= 1e15 || (Math.abs(v) < 1e-6 && v !== 0) ? v.toExponential(10).replace(/\.?0+e/, "e") : String(parseFloat(v.toPrecision(12)));
    return s.replace(".", ",").replace("-", "−");
  }

  /* ---------- Rechenweg Schritt für Schritt ---------- */
  const PREC = { "+": 1, "-": 1, "*": 2, "/": 2, "mod": 2, "^": 4 };
  const OPS = { "+": "+", "-": "−", "*": "·", "/": ":", "mod": "mod", "^": "^" };
  const isLit = n => n.t === "num" || n.t === "const";
  const isNeg = n => n.t === "neg" || (n.t === "num" && n.v < 0);
  function prec(n) { return n.t === "bin" ? PREC[n.op] : n.t === "neg" ? 3 : 6; }
  function show(n) {
    switch (n.t) {
      case "num": return n.raw && n.v >= 0 ? n.raw.replace(".", ",") : format(n.v);
      case "const": return n.name;
      case "neg": return "−" + (prec(n.a) < 3 || isNeg(n.a) ? "(" + show(n.a) + ")" : show(n.a));
      case "fn": return n.name + "(" + show(n.a) + ")";
      case "fact": return (prec(n.a) < 6 || isNeg(n.a) ? "(" + show(n.a) + ")" : show(n.a)) + "!";
    }
    const p = PREC[n.op];
    const left = isNeg(n.a) && n.op !== "+" && n.op !== "-" || prec(n.a) < p || (n.op === "^" && prec(n.a) <= p);
    const right = isNeg(n.b) || prec(n.b) < p || (prec(n.b) === p && n.op !== "+" && n.op !== "*" && n.op !== "^");
    const wrap = (c, w) => w ? "(" + show(c) + ")" : show(c);
    return wrap(n.a, left) + " " + OPS[n.op] + " " + wrap(n.b, right);
  }
  function rank(n) {
    if (n.t === "fn" || n.t === "fact" || n.t === "neg") return 4;
    if (n.op === "^") return 3;
    if (PREC[n.op] === 2) return 2;
    return 1;
  }
  // einen Rechenschritt ausführen: höchster Rang zuerst, bei Gleichstand von links
  function reduceOnce(root) {
    let best = null, bestRank = 0;
    (function walk(n, set) {
      if (isLit(n)) return;
      const kids = n.b ? [n.a, n.b] : [n.a];
      if (kids.every(isLit)) { const r = rank(n); if (r > bestRank) { best = { n, set }; bestRank = r; } return; }
      walk(n.a, x => { n.a = x; });
      if (n.b) walk(n.b, x => { n.b = x; });
    })(root, x => { root = x; });
    if (!best) return root;
    const n = best.n;
    const v = apply(n, n.a.v, n.b ? n.b.v : undefined);
    best.set({ t: "num", v, raw: null });
    return root;
  }
  function steps(src) {
    let tree = parse(src);
    const lines = [show(tree)];
    for (let i = 0; i < 60 && !isLit(tree); i++) {
      tree = reduceOnce(tree);
      const s = show(tree);
      if (s !== lines[lines.length - 1]) lines.push(s);
    }
    if (tree.t === "const") lines.push(format(tree.v));
    return lines;
  }

  return { evaluate, format, parse, steps, setDeg: d => { degMode = d; } };
})();
