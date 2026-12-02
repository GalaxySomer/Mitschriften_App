"use strict";

/* ================= Gleichungen lösen ================= */
const Algebra = (() => {
  /* ---------- Brüche ---------- */
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  class Q {
    constructor(n, d = 1) {
      if (d === 0) throw new Error("Division durch 0");
      if (d < 0) { n = -n; d = -d; }
      const g = gcd(n, d);
      this.n = n / g; this.d = d / g;
      if (!Number.isSafeInteger(this.n) || !Number.isSafeInteger(this.d)) throw new Error("Die Zahlen werden zu groß für exaktes Rechnen.");
    }
    add(o) { return new Q(this.n * o.d + o.n * this.d, this.d * o.d); }
    sub(o) { return this.add(o.neg()); }
    neg() { return new Q(-this.n, this.d); }
    mul(o) { return new Q(this.n * o.n, this.d * o.d); }
    div(o) { if (!o.n) throw new Error("Division durch 0"); return new Q(this.n * o.d, this.d * o.n); }
    get zero() { return this.n === 0; }
    get one() { return this.n === 1 && this.d === 1; }
    val() { return this.n / this.d; }
    static of(s) { const [i, f = ""] = s.split("."); return new Q(Number((i || "0") + f), Math.pow(10, f.length)); }
  }

  /* ---------- Baum ---------- */
  const N = q => ({ t: "num", q: q instanceof Q ? q : new Q(q) });
  const S = n => ({ t: "sym", n });
  const bin = t => (a, b) => ({ t, a, b });
  const add = bin("add"), sub = bin("sub"), mul = bin("mul"), div = bin("div"), pow = bin("pow");
  const neg = a => ({ t: "neg", a });
  const pm = a => ({ t: "pm", a });
  const fn = (f, a) => ({ t: "fn", f, a });
  const has = (t, x) => t.t === "sym" ? t.n === x : t.t === "num" ? false : has(t.a, x) || (!!t.b && has(t.b, x));
  const count = (t, x) => t.t === "sym" ? +(t.n === x) : t.t === "num" ? 0 : count(t.a, x) + (t.b ? count(t.b, x) : 0);
  function symbols(t, out = new Set()) {
    if (t.t === "sym") { if (t.n !== "π") out.add(t.n); }
    else if (t.t !== "num") { symbols(t.a, out); if (t.b) symbols(t.b, out); }
    return out;
  }

  /* ---------- Parser ---------- */
  const FUNCS = ["sqrt", "sin", "cos", "tan", "ln", "log", "exp", "abs"];
  function tokenize(src) {
    src = src.replace(/²/g, "^2").replace(/³/g, "^3").replace(/[×·]/g, "*").replace(/[÷:]/g, "/")
      .replace(/[−–]/g, "-").replace(/√/g, "sqrt").replace(/π/g, "pi");
    const out = []; let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.,]/.test(c)) {
        let j = i; while (j < src.length && /[0-9.,]/.test(src[j])) j++;
        const raw = src.slice(i, j).replace(",", ".");
        if (!/^(\d+\.?\d*|\.\d+)$/.test(raw)) throw new Error("Ungültige Zahl: " + src.slice(i, j));
        out.push({ k: "num", v: Q.of(raw.replace(/\.$/, "")) }); i = j; continue;
      }
      if (/[a-zäöüß]/i.test(c)) {
        let j = i; while (j < src.length && /[a-z0-9_äöüß]/i.test(src[j])) j++;
        let word = src.slice(i, j);
        // Funktionsnamen am Anfang, z. B. "sqrt", sonst Einzelbuchstaben (ab = a·b), Indizes: x1, v_0
        while (word) {
          const f = FUNCS.find(f => word.toLowerCase().startsWith(f));
          if (f) { out.push({ k: "fn", v: f }); word = word.slice(f.length); continue; }
          if (word.toLowerCase().startsWith("pi")) { out.push({ k: "sym", v: "π" }); word = word.slice(2); continue; }
          const m = word.match(/^[a-zäöüß](_[a-z0-9]+|[0-9]+)?/i);
          if (!m) throw new Error("Unbekannt: " + word);
          out.push({ k: "sym", v: m[0] }); word = word.slice(m[0].length);
        }
        i = j; continue;
      }
      if ("+-*/^()=".includes(c)) { out.push({ k: c }); i++; continue; }
      throw new Error("Unbekanntes Zeichen: " + c);
    }
    return out;
  }
  function parse(src) {
    const t = tokenize(src); let p = 0;
    const peek = () => t[p], next = () => t[p++];
    const expect = k => { if (!t[p] || t[p].k !== k) throw new Error("„" + k + "“ fehlt"); p++; };
    function expr() {
      let n = term();
      while (peek() && (peek().k === "+" || peek().k === "-")) n = next().k === "+" ? add(n, term()) : sub(n, term());
      return n;
    }
    function term() {
      let n = unary();
      for (;;) {
        const x = peek();
        if (!x) break;
        if (x.k === "*") { p++; n = mul(n, unary()); }
        else if (x.k === "/") { p++; n = div(n, unary()); }
        else if (x.k === "num" || x.k === "sym" || x.k === "fn" || x.k === "(") n = mul(n, power());
        else break;
      }
      return n;
    }
    function unary() {
      if (peek() && peek().k === "-") { p++; return neg(unary()); }
      if (peek() && peek().k === "+") { p++; return unary(); }
      return power();
    }
    function power() {
      const b = primary();
      if (peek() && peek().k === "^") { p++; return pow(b, unary()); }
      return b;
    }
    function primary() {
      const n = next();
      if (!n) throw new Error("Ausdruck unvollständig");
      if (n.k === "num") return N(n.v);
      if (n.k === "sym") return S(n.v);
      if (n.k === "(") { const v = expr(); expect(")"); return v; }
      if (n.k === "fn") {
        if (peek() && peek().k === "(") { p++; const a = expr(); expect(")"); return fn(n.v, a); }
        return fn(n.v, power());
      }
      throw new Error("Unerwartet: „" + n.k + "“");
    }
    const left = expr();
    if (!peek() || peek().k !== "=") throw new Error("Die Gleichung braucht ein „=“.");
    p++;
    const right = expr();
    if (p < t.length) throw new Error(t[p].k === "=" ? "Bitte nur ein „=“ verwenden." : "Unerwartet: „" + (t[p].v || t[p].k) + "“");
    return { L: left, R: right };
  }

  /* ---------- Polynome (Summe von Monomen mit Bruch-Koeffizient) ---------- */
  const mkey = m => Object.keys(m).sort().map(k => k + "^" + m[k]).join("*");
  function pConst(q) { const p = new Map(); if (!q.zero) p.set("", { c: q, m: {} }); return p; }
  function pSym(n) { return new Map([[n + "^1", { c: new Q(1), m: { [n]: 1 } }]]); }
  function pAdd(a, b, sign = 1) {
    const r = new Map([...a].map(([k, v]) => [k, { c: v.c, m: v.m }]));
    b.forEach((v, k) => {
      const c = sign < 0 ? v.c.neg() : v.c;
      const cur = r.get(k);
      const nc = cur ? cur.c.add(c) : c;
      if (nc.zero) r.delete(k); else r.set(k, { c: nc, m: v.m });
    });
    return r;
  }
  function pMul(a, b) {
    let r = new Map();
    a.forEach(x => b.forEach(y => {
      const m = { ...x.m };
      Object.entries(y.m).forEach(([s, e]) => { m[s] = (m[s] || 0) + e; });
      r = pAdd(r, new Map([[mkey(m), { c: x.c.mul(y.c), m }]]));
    }));
    return r;
  }
  const pScale = (a, q) => pMul(a, pConst(q));
  const pIsConst = p => [...p.keys()].every(k => k === "");
  const pConstVal = p => p.has("") ? p.get("").c : new Q(0);
  const deg = (p, x) => Math.max(0, ...[...p.values()].map(v => v.m[x] || 0));
  function toPoly(t) {
    switch (t.t) {
      case "num": return pConst(t.q);
      case "sym": return pSym(t.n);
      case "add": case "sub": { const a = toPoly(t.a), b = a && toPoly(t.b); return b ? pAdd(a, b, t.t === "sub" ? -1 : 1) : null; }
      case "neg": { const a = toPoly(t.a); return a ? pScale(a, new Q(-1)) : null; }
      case "mul": { const a = toPoly(t.a), b = a && toPoly(t.b); return b ? pMul(a, b) : null; }
      case "div": {
        const a = toPoly(t.a), b = a && toPoly(t.b);
        if (!b || !pIsConst(b) || pConstVal(b).zero) return null;
        return pScale(a, new Q(1).div(pConstVal(b)));
      }
      case "pow": {
        const a = toPoly(t.a), e = a && toPoly(t.b);
        if (!e || !pIsConst(e)) return null;
        const q = pConstVal(e);
        if (q.d !== 1 || q.n < 0 || q.n > 12) return null;
        let r = pConst(new Q(1));
        for (let i = 0; i < q.n; i++) r = pMul(r, a);
        return r;
      }
    }
    return null;
  }
  // Polynom -> Baum; Zielvariable zuerst nach Grad, im Monom zuletzt
  function fromPoly(p, x) {
    const terms = [...p.values()].sort((u, v) => ((v.m[x] || 0) - (u.m[x] || 0)) || ((u.c.n < 0) - (v.c.n < 0)) ||
      (Object.keys(v.m).length - Object.keys(u.m).length) || mkey(u.m).localeCompare(mkey(v.m)));
    if (!terms.length) return N(0);
    let tree = null;
    terms.forEach(({ c, m }) => {
      const vars = Object.keys(m).sort((a, b) => (a === x) - (b === x) || a.localeCompare(b));
      let mono = null;
      vars.forEach(v => { const f = m[v] === 1 ? S(v) : pow(S(v), N(m[v])); mono = mono ? mul(mono, f) : f; });
      const ac = c.n < 0 ? c.neg() : c;
      let term = !mono ? N(ac) : ac.one ? mono : mul(N(ac), mono);
      if (!tree) tree = c.n < 0 ? (mono ? neg(term) : N(c)) : term;
      else tree = c.n < 0 ? sub(tree, term) : add(tree, term);
    });
    return tree;
  }

  /* ---------- Vereinfachen ---------- */
  function simplify(t, x) {
    const p = toPoly(t);
    if (p) return fromPoly(p, x);
    switch (t.t) {
      case "div": {
        const a = simplify(t.a, x), b = simplify(t.b, x);
        if (a.t === "div") return simplify(div(a.a, mul(a.b, b)), x);
        if (b.t === "div") return simplify(div(mul(a, b.b), b.a), x);
        let pa = toPoly(a), pb = toPoly(b);
        if (pa && pb && pb.size === 1) {
          // Zahlenfaktor im Nenner nach oben: A / (½·g) = 2A / g
          const k = lead(pb);
          if (!k.one) { pa = pScale(pa, new Q(1).div(k)); pb = pScale(pb, new Q(1).div(k)); if (pIsConst(pb)) return fromPoly(pa, x); }
        }
        if (pa && pb) {
          const r = ratio(pa, pb);
          if (r) return N(r);
          // gemeinsamen Zahlenfaktor kürzen, Minus im Nenner nach oben
          const ka = content(pa), kb = content(pb);
          const g = new Q(gcd(ka.n, kb.n) * (lead(pb).n < 0 ? -1 : 1), 1);
          if (!g.one) return div(fromPoly(pScale(pa, new Q(1).div(g)), x), fromPoly(pScale(pb, new Q(1).div(g)), x));
          return div(fromPoly(pa, x), fromPoly(pb, x));
        }
        return div(a, b);
      }
      case "num": case "sym": return t;
      case "neg": {
        const a = simplify(t.a, x);
        return a.t === "neg" ? a.a : neg(a);
      }
      case "pm": return pm(simplify(t.a, x));
      case "fn": {
        const a = simplify(t.a, x);
        if (t.f === "sqrt" && a.t === "num" && a.q.n >= 0) {
          const rn = Math.round(Math.sqrt(a.q.n)), rd = Math.round(Math.sqrt(a.q.d));
          if (rn * rn === a.q.n && rd * rd === a.q.d) return N(new Q(rn, rd));
        }
        return fn(t.f, a);
      }
      default: {
        const a = simplify(t.a, x), b = simplify(t.b, x);
        if (t.t === "pow" && b.t === "num" && b.q.one) return a;
        if (t.t === "mul" && a.t === "num" && a.q.one) return b;
        if (t.t === "mul" && b.t === "num" && b.q.one) return a;
        if ((t.t === "add" || t.t === "sub") && b.t === "num" && b.q.zero) return a;
        if (t.t === "add" && a.t === "num" && a.q.zero) return b;
        return { t: t.t, a, b };
      }
    }
  }
  const lead = p => { const v = [...p.values()][0]; return v ? v.c : new Q(1); };
  const content = p => { let g = 0, d = 1; p.forEach(v => { g = gcd(g, v.c.n); d = v.c.d === 1 ? d : 0; }); return new Q(d ? g : 1); };
  // a = r·b für eine Zahl r?
  function ratio(a, b) {
    if (!b.size) return null;
    if (a.size !== b.size) return a.size === 0 ? new Q(0) : null;
    let r = null;
    for (const [k, v] of b) {
      const u = a.get(k);
      if (!u) return null;
      const q = u.c.div(v.c);
      if (r && (r.n !== q.n || r.d !== q.d)) return null;
      r = q;
    }
    return r;
  }

  /* ---------- Zahlenwert ---------- */
  let degMode = () => true;
  function evalAll(t, env) {
    const R = a => evalAll(a, env);
    const cross = (as, bs, f) => as.flatMap(a => bs.map(b => f(a, b)));
    const toRad = v => degMode() ? v * Math.PI / 180 : v, fromRad = v => degMode() ? v * 180 / Math.PI : v;
    switch (t.t) {
      case "num": return [t.q.val()];
      case "sym": if (t.n === "π") return [Math.PI]; if (env && t.n in env) return [env[t.n]]; return null;
      case "pm": { const a = R(t.a); return a && a.flatMap(v => v === 0 ? [0] : [v, -v]); }
      case "neg": { const a = R(t.a); return a && a.map(v => -v); }
      case "fn": {
        const a = R(t.a); if (!a) return null;
        const f = { sqrt: Math.sqrt, sin: v => Math.sin(toRad(v)), cos: v => Math.cos(toRad(v)), tan: v => Math.tan(toRad(v)),
          arcsin: v => fromRad(Math.asin(v)), arccos: v => fromRad(Math.acos(v)), arctan: v => fromRad(Math.atan(v)),
          ln: Math.log, log: Math.log10, exp: Math.exp, abs: Math.abs }[t.f];
        return a.map(f);
      }
    }
    const a = R(t.a), b = a && R(t.b);
    if (!b) return null;
    return cross(a, b, { add: (u, v) => u + v, sub: (u, v) => u - v, mul: (u, v) => u * v, div: (u, v) => u / v, pow: Math.pow }[t.t]);
  }

  /* ---------- Darstellung als HTML ---------- */
  const PREC = { add: 1, sub: 1, pm: 2, neg: 2, mul: 3, div: 5, pow: 6, fn: 7, sym: 7 };
  const prec = t => t.t === "num" ? (t.q.n < 0 ? 2 : t.q.d === 1 ? 7 : 5) : PREC[t.t];
  const isNeg = t => (t.t === "num" && t.q.n < 0) || t.t === "neg" || t.t === "pm" || (t.t === "mul" && isNeg(t.a));
  const par = (t, w) => w ? "(" + html(t) + ")" : html(t);
  const frac = (a, b) => '<span class="fr"><span>' + a + "</span><span>" + b + "</span></span>";
  function varHtml(n) {
    if (n === "π") return "π";
    const m = n.match(/^([^_0-9]+)_?(.*)$/);
    return "<i>" + esc(m[1]) + "</i>" + (m[2] ? "<sub>" + esc(m[2]) + "</sub>" : "");
  }
  const startsLetter = t => t.t === "sym" || t.t === "fn" || (t.t === "pow" && startsLetter(t.a)) || (t.t === "mul" && startsLetter(t.a));
  function html(t) {
    switch (t.t) {
      case "num": {
        const a = Math.abs(t.q.n), s = t.q.n < 0 ? "−" : "";
        return s + (t.q.d === 1 ? String(a) : frac(a, t.q.d));
      }
      case "sym": return varHtml(t.n);
      case "add": return html(t.a) + " + " + par(t.b, isNeg(t.b));
      case "sub": return html(t.a) + " − " + par(t.b, prec(t.b) <= 2 || isNeg(t.b));
      case "neg": return "−" + par(t.a, prec(t.a) <= 2);
      case "pm": return "±" + par(t.a, prec(t.a) <= 2);
      case "mul": {
        const l = par(t.a, prec(t.a) < 3);
        const rw = prec(t.b) < 3 || isNeg(t.b);
        const dot = !(t.a.t === "num" && t.a.q.n > 0 && (rw || startsLetter(t.b)));
        return l + (dot ? "·" : "") + par(t.b, rw);
      }
      case "div": return frac(html(t.a), html(t.b));
      case "pow":
        if (t.b.t === "num" && t.b.q.n === 1 && t.b.q.d === 2) return html(fn("sqrt", t.a));
        return par(t.a, prec(t.a) < 7 || isNeg(t.a)) + "<sup>" + html(t.b) + "</sup>";
      case "fn":
        if (t.f === "sqrt") return '<span class="sq">√<span>' + html(t.a) + "</span></span>";
        if (t.f === "exp") return "e<sup>" + html(t.a) + "</sup>";
        if (t.f === "abs") return "|" + html(t.a) + "|";
        return t.f + "(" + html(t.a) + ")";
    }
  }
  const opHtml = t => prec(t) <= 2 || isNeg(t) ? "(" + html(t) + ")" : html(t);

  /* ---------- Lösen ---------- */
  class Unsupported extends Error {}
  const fmt = v => Calc.format(v);

  // Variable kommt genau einmal vor: Schritt für Schritt "abschälen"
  function isolate(L, R, x, rows, conds) {
    const cond = o => {
      const ev = evalAll(o, {});
      if (ev && ev.every(v => v === 0)) throw new Error("Division durch 0");
      if (ev) return;
      const po = toPoly(o);
      if (po && po.size === 1) Object.keys([...po.values()][0].m).forEach(v => conds.push(html(S(v)) + " ≠ 0"));
      else conds.push(html(o) + " ≠ 0");
    };
    for (let guard = 0; guard < 60; guard++) {
      if (L.t === "sym" && L.n === x) return { L, R };
      let nl, nr, op;
      switch (L.t) {
        case "add": { const inA = has(L.a, x), o = inA ? L.b : L.a; nl = inA ? L.a : L.b; nr = sub(R, o); op = "− " + opHtml(o); break; }
        case "sub":
          if (has(L.a, x)) { nl = L.a; nr = add(R, L.b); op = "+ " + opHtml(L.b); }
          else { nl = L.b; nr = sub(L.a, R); op = "− " + opHtml(L.a) + " &nbsp;| ·(−1)"; }
          break;
        case "mul": { const inA = has(L.a, x), o = inA ? L.b : L.a; nl = inA ? L.a : L.b; nr = div(R, o); op = ": " + opHtml(o); cond(o); break; }
        case "div":
          if (has(L.a, x)) { nl = L.a; nr = mul(R, L.b); op = "· " + opHtml(L.b); cond(L.b); }
          else { nl = L.b; nr = div(L.a, R); op = "· " + opHtml(L.b) + " &nbsp;| : " + opHtml(R); cond(R); }
          break;
        case "neg": nl = L.a; nr = neg(R); op = "·(−1)"; break;
        case "pow":
          if (has(L.a, x) && !has(L.b, x)) {
            const e = L.b;
            nl = L.a;
            const rv = evalAll(R, {});
            if (e.t === "num" && e.q.d === 1 && e.q.n % 2 === 0 && rv && rv.every(v => v < 0)) {
              rows[rows.length - 1].op = "√";
              rows.push({ text: "Rechts steht eine negative Zahl, eine gerade Potenz ist aber nie negativ: <b>keine reelle Lösung</b>." });
              return null;
            }
            if (e.t === "num" && e.q.d === 1 && e.q.n === 2) { nr = pm(fn("sqrt", R)); op = "√"; }
            else if (e.t === "num" && e.q.d === 1 && e.q.n > 0) { nr = pow(R, N(new Q(1, e.q.n))); if (e.q.n % 2 === 0) nr = pm(nr); op = "<sup>" + e.q.n + "</sup>√"; }
            else { nr = pow(R, div(N(1), e)); op = "hoch " + frac(1, html(e)); }
          } else if (!has(L.a, x)) { nl = L.b; nr = div(fn("ln", R), fn("ln", L.a)); op = "ln (Logarithmus)"; }
          else throw new Unsupported();
          break;
        case "fn": {
          nl = L.a;
          const inv = { sqrt: [r => pow(r, N(2)), "( )²"], ln: [r => fn("exp", r), "e<sup>( )</sup>"], log: [r => pow(N(10), r), "10<sup>( )</sup>"],
            exp: [r => fn("ln", r), "ln"], sin: [r => fn("arcsin", r), "arcsin"], cos: [r => fn("arccos", r), "arccos"],
            tan: [r => fn("arctan", r), "arctan"], abs: [r => pm(r), "Betrag auflösen"] }[L.f];
          if (!inv) throw new Unsupported();
          nr = inv[0](R); op = inv[1];
          break;
        }
        default: throw new Unsupported();
      }
      rows[rows.length - 1].op = op;
      L = nl; R = simplify(nr, x);
      rows.push({ l: L, r: R });
    }
    throw new Unsupported();
  }

  function linear(PL, PR, x, rows, conds) {
    const xPart = p => new Map([...p].filter(([, v]) => v.m[x]));
    const rest = p => new Map([...p].filter(([, v]) => !v.m[x]));
    const ops = [];
    xPart(PR).forEach(v => ops.push((v.c.n < 0 ? "+ " : "− ") + html(fromPoly(new Map([["k", { c: v.c.n < 0 ? v.c.neg() : v.c, m: v.m }]]), x))));
    rest(PL).forEach(v => ops.push((v.c.n < 0 ? "+ " : "− ") + html(fromPoly(new Map([["k", { c: v.c.n < 0 ? v.c.neg() : v.c, m: v.m }]]), x))));
    const LX = pAdd(xPart(PL), xPart(PR), -1), D = pAdd(rest(PR), rest(PL), -1);
    if (ops.length) {
      rows[rows.length - 1].op = ops.join(" &nbsp;| ");
      rows.push({ l: fromPoly(LX, x), r: fromPoly(D, x) });
    }
    // Koeffizient von x
    const C = new Map([...LX].map(([, v]) => { const m = { ...v.m }; delete m[x]; return [mkey(m), { c: v.c, m }]; }));
    if (!C.size) {
      rows.push({ text: D.size ? "Widerspruch: Die Gleichung hat <b>keine Lösung</b>." : "Die Gleichung stimmt immer: <b>unendlich viele Lösungen</b>." });
      return null;
    }
    if (pIsConst(C)) {
      const c = pConstVal(C);
      if (!c.one) {
        rows[rows.length - 1].op = ": " + opHtml(N(c));
        rows.push({ l: S(x), r: simplify(div(fromPoly(D, x), N(c)), x) });
      }
      return rows[rows.length - 1].r;
    }
    const Ct = fromPoly(C, x);
    if (LX.size > 1) {
      rows[rows.length - 1].op = html(S(x)) + " ausklammern";
      rows.push({ l: mul(Ct, S(x)), r: fromPoly(D, x) });
    }
    rows[rows.length - 1].op = ": " + opHtml(Ct);
    conds.push(html(Ct) + " ≠ 0");
    const r = simplify(div(fromPoly(D, x), Ct), x);
    rows.push({ l: S(x), r });
    return r;
  }

  function quadratic(P, x, rows) {
    const co = k => { for (const v of P.values()) if ((v.m[x] || 0) === k) return v.c; return new Q(0); };
    let a = co(2), b = co(1), c = co(0);
    const X = S(x), X2 = pow(S(x), N(2));
    const sol = [];
    if (b.zero) {
      // a·x² + c = 0  ->  x² = −c/a
      const r = c.neg().div(a);
      rows[rows.length - 1].op = (c.zero ? "" : (c.n < 0 ? "+ " : "− ") + opHtml(N(c.n < 0 ? c.neg() : c)) + " &nbsp;| ") + (a.one ? "" : ": " + opHtml(N(a)) + " &nbsp;| ") + "√";
      if (!a.one || !c.zero) rows.push({ l: X2, r: N(r), op: "√" });
      if (r.n < 0) { rows.push({ text: "Eine Quadratzahl ist nie negativ: <b>keine reelle Lösung</b>." }); return []; }
      const root = simplify(fn("sqrt", N(r)), x);
      rows.push({ l: X, r: r.zero ? N(0) : pm(root) });
      return r.zero ? [N(0)] : [root, neg(root)];
    }
    if (c.zero) {
      rows[rows.length - 1].op = html(X) + " ausklammern";
      rows.push({ l: mul(X, par2(fromPoly(pAdd(pScale(pSym(x), a), pConst(b)), x))), r: N(0) });
      rows.push({ text: "Ein Produkt ist 0, wenn ein Faktor 0 ist: " + html(X) + "<sub>1</sub> = 0 oder " + html(fromPoly(pAdd(pScale(pSym(x), a), pConst(b)), x)) + " = 0" });
      const x2 = b.neg().div(a);
      rows.push({ text: html(X) + "<sub>1</sub> = 0, &nbsp; " + html(X) + "<sub>2</sub> = " + html(N(x2)) });
      return [N(0), N(x2)];
    }
    if (!a.one) {
      rows[rows.length - 1].op = ": " + opHtml(N(a));
      b = b.div(a); c = c.div(a); a = new Q(1);
      rows.push({ l: fromPoly(pAdd(pAdd(pMul(pSym(x), pSym(x)), pScale(pSym(x), b)), pConst(c)), x), r: N(0) });
    }
    const p = b, q = c, hp = p.div(new Q(2));
    rows.push({ text: "Normalform " + html(X2) + " + <i>p</i>" + html(X) + " + <i>q</i> = 0 mit <i>p</i> = " + html(N(p)) + ", <i>q</i> = " + html(N(q)) });
    rows.push({ text: "pq-Formel: " + html(X) + "<sub>1,2</sub> = −" + frac("<i>p</i>", 2) + " ± " + '<span class="sq">√<span>(' + frac("<i>p</i>", 2) + ")<sup>2</sup> − <i>q</i></span></span>" });
    const Dq = hp.mul(hp).sub(q);
    rows.push({ text: html(X) + "<sub>1,2</sub> = " + html(N(hp.neg())) + " ± " + '<span class="sq">√<span>' + opHtml(N(hp)) + "<sup>2</sup> − " + opHtml(N(q)) + "</span></span>" +
      " = " + html(N(hp.neg())) + " ± " + html(fn("sqrt", N(Dq))) });
    if (Dq.n < 0) { rows.push({ text: "Unter der Wurzel steht eine negative Zahl: <b>keine reelle Lösung</b>." }); return []; }
    if (Dq.zero) { rows.push({ text: "Die Wurzel ist 0: nur <b>eine Lösung</b>." }); return [N(hp.neg())]; }
    const root = simplify(fn("sqrt", N(Dq)), x);
    const s1 = simplify(add(N(hp.neg()), root), x), s2 = simplify(sub(N(hp.neg()), root), x);
    return [s1, s2];
  }
  const par2 = t => t;   // Klammern setzt die Darstellung selbst

  function numeric(L, R, x, rows) {
    const f = v => { const a = evalAll(L, { [x]: v }), b = evalAll(R, { [x]: v }); return a && b ? a[0] - b[0] : NaN; };
    const found = [];
    let prev = f(-100);
    for (let i = 1; i <= 40000; i++) {
      const xv = -100 + i * 0.005, cur = f(xv);
      if (isFinite(prev) && isFinite(cur) && (prev === 0 || prev * cur < 0)) {
        let lo = xv - 0.005, hi = xv, flo = prev;
        if (prev === 0) { lo = hi = xv - 0.005; }
        for (let k = 0; k < 80 && lo !== hi; k++) { const m = (lo + hi) / 2, fm = f(m); if (flo * fm <= 0) hi = m; else { lo = m; flo = fm; } }
        const r = (lo + hi) / 2;
        const fv = Math.abs(f(r));
        if (fv < 1e-6 && !found.some(v => Math.abs(v - r) < 1e-6)) found.push(r);
      }
      prev = cur;
    }
    rows.push({ text: "Diese Gleichung lässt sich nicht mit Umformungen lösen. Lösungen numerisch gesucht (zwischen −100 und 100):" });
    if (!found.length) rows.push({ text: "<b>Keine Lösung gefunden.</b>" });
    return found;
  }

  function solve(src, x) {
    const { L: L0, R: R0 } = parse(src);
    const syms = new Set([...symbols(L0), ...symbols(R0)]);
    if (!syms.has(x)) throw new Error("„" + x + "“ kommt in der Gleichung nicht vor.");
    const rows = [{ l: L0, r: R0 }], conds = [];
    let results = [], approx = null;
    const nL = count(L0, x), nR = count(R0, x);
    const onlyX = syms.size === 1;
    try {
      if (nL + nR === 1) {
        let L = L0, R = R0;
        if (nR) { rows[0].op = "Seiten tauschen"; [L, R] = [R, L]; rows.push({ l: L, r: R }); }
        const out = isolate(L, R, x, rows, conds);
        results = !out ? [] : out.R.t === "pm" ? [out.R.a, neg(out.R.a)].map(r => simplify(r, x)) : [out.R];
      } else throw new Unsupported();
    } catch (e) {
      if (!(e instanceof Unsupported)) throw e;
      rows.length = 1; conds.length = 0;
      const PL = toPoly(L0), PR = toPoly(R0);
      const P = PL && PR && pAdd(PL, PR, -1);
      const d = P ? deg(P, x) : -1;
      const numericOnly = P && [...P.values()].every(v => Object.keys(v.m).every(k => k === x));
      if (P && (fromPolyKey(PL, x) !== htmlKey(L0) || fromPolyKey(PR, x) !== htmlKey(R0))) {
        rows[0].op = "zusammenfassen";
        rows.push({ l: fromPoly(PL, x), r: fromPoly(PR, x) });
      }
      if (P && d === 0) {
        rows.push({ text: html(S(x)) + " fällt weg. " + (P.size ? "Widerspruch: Die Gleichung hat <b>keine Lösung</b>." : "Die Gleichung stimmt immer: <b>unendlich viele Lösungen</b>.") });
      } else if (P && d === 1) {
        const r = linear(PL, PR, x, rows, conds);
        results = r ? [r] : [];
      } else if (P && d === 2 && numericOnly) {
        if (!(PR.size === 0)) { rows[rows.length - 1].op = (rows[rows.length - 1].op ? rows[rows.length - 1].op + " &nbsp;| " : "") + "alles nach links"; rows.push({ l: fromPoly(P, x), r: N(0) }); }
        results = quadratic(P, x, rows);
      } else if (onlyX) {
        approx = numeric(L0, R0, x, rows);
      } else throw new Error("Diese Gleichung kann ich nicht nach „" + x + "“ umstellen.");
    }
    return { rows, conds, results, approx, x, L0, R0 };
  }
  const fromPolyKey = (p, x) => html(fromPoly(p, x));
  const htmlKey = t => html(t);

  /* Ergebnis als HTML-Block */
  function render(sol) {
    const X = html(S(sol.x));
    let h = '<div class="eq-box"><div class="rw-title">Gleichung nach ' + X + " auflösen</div>";
    // Gleichungszeilen am „=“ ausgerichtet; Textzeilen dazwischen beginnen eine neue Tabelle
    let open = false;
    sol.rows.forEach(r => {
      if (r.text) { if (open) { h += "</table>"; open = false; } h += '<div class="eq-text">' + r.text + "</div>"; return; }
      if (!open) { h += '<table class="eq-steps">'; open = true; }
      h += '<tr><td class="l">' + html(r.l) + '</td><td class="e">=</td><td class="r">' + html(r.r) + '</td><td class="op">' + (r.op ? "| " + r.op : "") + "</td></tr>";
    });
    if (open) h += "</table>";
    const out = [];
    const sub = i => sol.results.length > 1 ? "<sub>" + (i + 1) + "</sub>" : "";
    sol.results.forEach((r, i) => {
      const vals = evalAll(r, {});
      let line = X + sub(i) + " = " + html(r);
      if (vals && isFinite(vals[0]) && !(r.t === "num" && r.q.d === 1)) line += " ≈ " + fmt(vals[0]);
      out.push(line);
    });
    if (sol.approx) sol.approx.forEach((v, i) => out.push(X + (sol.approx.length > 1 ? "<sub>" + (i + 1) + "</sub>" : "") + " ≈ " + fmt(v)));
    if (out.length) h += '<div class="eq-result">' + out.join(" &nbsp;&nbsp; ") + "</div>";
    if (sol.conds.length) h += '<div class="rw-note">Bedingung: ' + [...new Set(sol.conds)].join(", ") + "</div>";
    // Probe bei reinen Zahlengleichungen
    const probe = [];
    sol.results.forEach(r => { const v = evalAll(r, {}); if (v && v.length === 1) probe.push(v[0]); });
    (sol.approx || []).forEach(v => probe.push(v));
    if (probe.length && probe.length <= 3) {
      const parts = probe.map(v => {
        const a = evalAll(sol.L0, { [sol.x]: v }), b = evalAll(sol.R0, { [sol.x]: v });
        if (!a || !b) return null;
        const ok = Math.abs(a[0] - b[0]) <= 1e-9 * Math.max(1, Math.abs(a[0]), Math.abs(b[0]));
        return X + " = " + fmt(v) + ": links " + fmt(a[0]) + ", rechts " + fmt(b[0]) + (ok ? " ✓" : " ✗");
      }).filter(Boolean);
      if (parts.length) h += '<div class="rw-note">Probe: ' + parts.join("; ") + "</div>";
    }
    return h + "</div>";
  }

  function variables(src) {
    try { const { L, R } = parse(src); return [...new Set([...symbols(L), ...symbols(R)])]; } catch (e) { return []; }
  }
  function error(src) { try { parse(src); return ""; } catch (e) { return e.message; } }
  return { solve, render, variables, error, setDegFn: f => { degMode = f; } };
})();

(function initCalc() {
  const disp = document.getElementById("calcDisplay");
  const res = document.getElementById("calcResult");
  const hist = document.getElementById("calcHistory");
  const history = [];
  let lastEntry = null;
  const keys = [
    ["sin", "sin("], ["cos", "cos("], ["tan", "tan("], ["√", "sqrt("], ["xʸ", "^"],
    ["ln", "ln("], ["log", "log("], ["π", "pi"], ["e", "e"], ["n!", "!"],
    ["7", "7"], ["8", "8"], ["9", "9"], ["(", "("], [")", ")"],
    ["4", "4"], ["5", "5"], ["6", "6"], ["×", "*"], ["÷", "/"],
    ["1", "1"], ["2", "2"], ["3", "3"], ["+", "+"], ["−", "-"],
    ["0", "0"], [",", ","], ["ans", "ans"], ["⌫", "BS"], ["C", "C"],
    ["mod", " mod "], ["x²", "^2"], ["1/x", "1/("], ["%", "/100"], ["=", "="]
  ];
  const box = document.getElementById("calcKeys");
  keys.forEach(([label, ins]) => {
    const b = document.createElement("button");
    b.textContent = label;
    if ("×÷+−".includes(label) || label === "xʸ") b.className = "op";
    if (label === "=") b.className = "eq";
    b.onclick = () => {
      if (ins === "=") return compute();
      if (ins === "C") { disp.value = ""; res.textContent = ""; res.className = ""; }
      else if (ins === "BS") disp.value = disp.value.slice(0, -1);
      else {
        const s = disp.selectionStart ?? disp.value.length, e = disp.selectionEnd ?? s;
        disp.value = disp.value.slice(0, s) + ins + disp.value.slice(e);
        disp.setSelectionRange(s + ins.length, s + ins.length);
      }
      disp.focus(); live();
    };
    box.appendChild(b);
  });
  const wayOn = document.getElementById("calcWayOn"), way = document.getElementById("calcWay");
  function showWay() {
    way.innerHTML = "";
    if (!wayOn.checked || !disp.value.trim()) return;
    try { Calc.evaluate(disp.value); way.innerHTML = Written.build(disp.value); } catch (e) {}
  }
  wayOn.onchange = showWay;
  function live() {
    try { const v = Calc.evaluate(disp.value); res.className = ""; res.textContent = "= " + Calc.format(v); }
    catch (e) { res.textContent = ""; }
    showWay();
  }
  function compute() {
    if (!disp.value.trim()) return;
    try {
      const v = Calc.evaluate(disp.value);
      res.className = ""; res.textContent = "= " + Calc.format(v);
      lastEntry = { expr: disp.value.trim(), result: Calc.format(v) };
      if (!history[0] || history[0].expr !== lastEntry.expr) history.unshift(lastEntry);
      if (history.length > 30) history.pop();
      renderHist();
    } catch (e) { res.className = "err"; res.textContent = e.message || "Fehler"; }
  }
  function renderHist() {
    hist.innerHTML = "";
    history.forEach(h => {
      const d = document.createElement("div");
      d.textContent = h.expr + " = " + h.result;
      d.title = "Klicken, um die Rechnung zu übernehmen";
      d.onclick = () => { disp.value = h.expr; live(); disp.focus(); };
      hist.appendChild(d);
    });
  }
  disp.addEventListener("input", live);
  disp.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); compute(); }
    if (e.key === "Escape") { disp.value = ""; res.textContent = ""; }
  });
  document.querySelectorAll('input[name=angle]').forEach(r => r.onchange = () => { Calc.setDeg(r.value === "deg" && r.checked); live(); });
  document.getElementById("calcInsert").onclick = () => {
    compute();
    if (!lastEntry) return;
    let html = "<div>" + esc(lastEntry.expr.replace(/\*/g, "·")) + " = <b>" + esc(lastEntry.result) + "</b></div>";
    if (wayOn.checked) { try { html += Written.build(lastEntry.expr) + "<div><br></div>"; } catch (e) {} }
    insertIntoNote(html);
  };
})();

/* ---------- Reiter „Gleichungen“ ---------- */
(function initEq() {
  Algebra.setDegFn(() => document.querySelector("input[name=angle][value=deg]").checked);
  const inp = document.getElementById("eqIn"), sel = document.getElementById("eqVar");
  const out = document.getElementById("eqOut"), err = document.getElementById("eqErr");
  let last = null, timer = null;
  ["3x + 5 = 20", "2(x − 3) = x + 4", "x² − 5x + 6 = 0", "v = s/t", "E = m·c²", "a·x + b = c·x"].forEach(ex => {
    const b = document.createElement("button");
    b.textContent = ex;
    b.onclick = () => { inp.value = ex; fillVars(true); solve(); };
    document.querySelector(".eq-examples").appendChild(b);
  });
  function fillVars(reset) {
    const vars = Algebra.variables(inp.value);
    const prev = sel.value;
    sel.innerHTML = "";
    vars.forEach(v => { const o = document.createElement("option"); o.value = v; o.textContent = v; sel.appendChild(o); });
    if (!vars.length) return;
    const left = inp.value.split("=")[0].trim();
    const guess = vars.includes("x") ? "x" : vars.find(v => v !== left) || vars[0];
    sel.value = !reset && vars.includes(prev) ? prev : guess;
  }
  function solve() {
    err.textContent = ""; out.innerHTML = ""; last = null;
    if (!inp.value.trim()) return;
    if (!sel.value) { err.textContent = Algebra.error(inp.value) || "Die Gleichung enthält keine Variable."; return; }
    try { last = Algebra.render(Algebra.solve(inp.value, sel.value)); out.innerHTML = last; }
    catch (e) { err.textContent = e.message || "Das kann ich nicht lösen."; }
  }
  inp.addEventListener("input", () => { fillVars(false); clearTimeout(timer); timer = setTimeout(solve, 400); });
  inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); clearTimeout(timer); solve(); } });
  sel.onchange = solve;
  document.getElementById("eqSolve").onclick = solve;
  document.getElementById("eqInsert").onclick = () => { solve(); if (last) insertIntoNote(last + "<div><br></div>"); };
})();
