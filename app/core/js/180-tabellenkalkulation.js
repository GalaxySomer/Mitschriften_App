"use strict";

/* ---------- Tabelle ---------- */
/* ---------- Tabellenkalkulation: Formeln in Tabellenzellen ---------- */
const Sheet = (() => {
  const colName = c => { let s = ""; c++; while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; };
  const colIndex = s => { let n = 0; for (const ch of s.toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  class E { constructor(code) { this.code = code; } }
  const err = c => { throw new E(c); };
  // Zahl aus Zelltext: 1.234,5 · 1234.5 · 12 % · 3 €
  function parseNum(t) {
    let s = String(t).replace(/ /g, " ").trim();
    if (!s) return null;
    let pct = false;
    if (/%$/.test(s)) { pct = true; s = s.slice(0, -1).trim(); }
    s = s.replace(/\s*(€|EUR|\$)$/i, "").replace(/^(€|\$)\s*/, "").replace(/\s/g, "");
    let v = null;
    if (/^[-+]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) v = +s.replace(/\./g, "").replace(",", ".");
    else if (/^[-+]?\d+,\d+$/.test(s)) v = +s.replace(",", ".");
    else if (/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) v = +s;
    if (v === null || isNaN(v)) return null;
    return pct ? v / 100 : v;
  }
  function fmt(v) {
    if (v instanceof E) return v.code;
    if (typeof v === "boolean") return v ? "WAHR" : "FALSCH";
    if (typeof v === "number") {
      if (!isFinite(v)) return "#ZAHL!";
      const r = Math.abs(v) < 1e15 ? Math.round(v * 1e10) / 1e10 : v;
      return r.toLocaleString("de-DE", { maximumFractionDigits: 10 });
    }
    return String(v);
  }
  const toNum = v => {
    if (typeof v === "number") return v;
    if (typeof v === "boolean") return v ? 1 : 0;
    if (v === "" || v == null) return 0;
    if (v && v.range) { if (v.vals.length === 1) return toNum(v.vals[0]); err("#WERT!"); }
    const n = parseNum(v); if (n === null) err("#WERT!"); return n;
  };
  const toStr = v => v && v.range ? (v.vals.length === 1 ? toStr(v.vals[0]) : err("#WERT!")) : typeof v === "boolean" ? (v ? "WAHR" : "FALSCH") : typeof v === "number" ? fmt(v) : String(v ?? "");
  const toBool = v => typeof v === "boolean" ? v : typeof v === "string" && /^(wahr|true)$/i.test(v) ? true : typeof v === "string" && /^(falsch|false)$/i.test(v) ? false : toNum(v) !== 0;
  const flat = args => args.flatMap(a => a && a.range ? a.vals.map(x => ({ v: x, inRange: true })) : [{ v: a, inRange: false }]);
  const nums = args => flat(args).filter(x => !x.inRange || typeof x.v === "number" || typeof x.v === "boolean" && false).map(x => toNum(x.v));
  function crit(c) {
    if (typeof c === "number") return v => (typeof v === "number" ? v : parseNum(v)) === c;
    const m = String(c).match(/^(<=|>=|<>|<|>|=)?(.*)$/);
    const op = m[1] || "=", rhs = m[2], n = parseNum(rhs);
    return v => {
      const vn = typeof v === "number" ? v : parseNum(v);
      if (n !== null && vn !== null) return { "=": vn === n, "<>": vn !== n, "<": vn < n, ">": vn > n, "<=": vn <= n, ">=": vn >= n }[op];
      const a = String(v ?? "").toLowerCase(), b = rhs.toLowerCase();
      const re = new RegExp("^" + b.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$");
      return op === "=" ? re.test(a) : op === "<>" ? !re.test(a) : false;
    };
  }
  const FN = {
    SUMME: a => nums(a).reduce((x, y) => x + y, 0),
    MITTELWERT: a => { const n = nums(a); return n.length ? n.reduce((x, y) => x + y, 0) / n.length : err("#DIV/0!"); },
    MIN: a => { const n = nums(a); return n.length ? Math.min(...n) : 0; },
    MAX: a => { const n = nums(a); return n.length ? Math.max(...n) : 0; },
    ANZAHL: a => flat(a).filter(x => typeof x.v === "number" || (!x.inRange && parseNum(x.v) !== null)).length,
    ANZAHL2: a => flat(a).filter(x => x.v !== "" && x.v != null).length,
    ANZAHLLEEREZELLEN: a => flat(a).filter(x => x.v === "" || x.v == null).length,
    PRODUKT: a => nums(a).reduce((x, y) => x * y, 1),
    MEDIAN: a => { const n = nums(a).sort((x, y) => x - y); if (!n.length) err("#ZAHL!"); const k = n.length >> 1; return n.length % 2 ? n[k] : (n[k - 1] + n[k]) / 2; },
    STABW: a => { const n = nums(a); if (n.length < 2) err("#DIV/0!"); const m = n.reduce((x, y) => x + y, 0) / n.length; return Math.sqrt(n.reduce((s, x) => s + (x - m) ** 2, 0) / (n.length - 1)); },
    RUNDEN: a => { const f = 10 ** toNum(a[1] ?? 0); return Math.round(toNum(a[0]) * f) / f; },
    AUFRUNDEN: a => { const f = 10 ** toNum(a[1] ?? 0), x = toNum(a[0]); return Math.sign(x) * Math.ceil(Math.abs(x) * f) / f; },
    ABRUNDEN: a => { const f = 10 ** toNum(a[1] ?? 0), x = toNum(a[0]); return Math.sign(x) * Math.floor(Math.abs(x) * f) / f; },
    GANZZAHL: a => Math.floor(toNum(a[0])),
    ABS: a => Math.abs(toNum(a[0])),
    WURZEL: a => { const x = toNum(a[0]); return x < 0 ? err("#ZAHL!") : Math.sqrt(x); },
    POTENZ: a => toNum(a[0]) ** toNum(a[1]),
    REST: a => { const d = toNum(a[1]); if (!d) err("#DIV/0!"); const x = toNum(a[0]); return x - d * Math.floor(x / d); },
    PI: () => Math.PI,
    LN: a => Math.log(toNum(a[0])), LOG10: a => Math.log10(toNum(a[0])), LOG: a => Math.log(toNum(a[0])) / Math.log(a.length > 1 ? toNum(a[1]) : 10), EXP: a => Math.exp(toNum(a[0])),
    SIN: a => Math.sin(toNum(a[0])), COS: a => Math.cos(toNum(a[0])), TAN: a => Math.tan(toNum(a[0])),
    BOGENMASS: a => toNum(a[0]) * Math.PI / 180, GRAD: a => toNum(a[0]) * 180 / Math.PI,
    WENN: a => toBool(a[0]) ? (a.length > 1 ? a[1] : true) : (a.length > 2 ? a[2] : false),
    UND: a => flat(a).every(x => toBool(x.v)), ODER: a => flat(a).some(x => toBool(x.v)), NICHT: a => !toBool(a[0]),
    ZÄHLENWENN: a => { const t = crit(a[1]); return flat([a[0]]).filter(x => t(x.v)).length; },
    SUMMEWENN: a => { const t = crit(a[1]), r = flat([a[0]]), s = a[2] ? flat([a[2]]) : r; return r.reduce((sum, x, i) => sum + (t(x.v) && s[i] && typeof (s[i].v) !== "undefined" ? (parseNum(s[i].v) ?? (typeof s[i].v === "number" ? s[i].v : 0)) : 0), 0); },
    MITTELWERTWENN: a => { const t = crit(a[1]), r = flat([a[0]]), s = a[2] ? flat([a[2]]) : r; const v = r.map((x, i) => t(x.v) ? (typeof s[i].v === "number" ? s[i].v : parseNum(s[i].v)) : null).filter(x => x !== null); return v.length ? v.reduce((p, q) => p + q, 0) / v.length : err("#DIV/0!"); },
    VERKETTEN: a => flat(a).map(x => toStr(x.v)).join(""),
    LÄNGE: a => toStr(a[0]).length, GROSS: a => toStr(a[0]).toUpperCase(), KLEIN: a => toStr(a[0]).toLowerCase(),
    WAHR: () => true, FALSCH: () => false,
    RANG: a => { const x = toNum(a[0]), n = nums([a[1]]); const asc = a[2] && toNum(a[2]); return n.filter(v => asc ? v < x : v > x).length + 1; }
  };
  const ALIAS = { SUM: "SUMME", AVERAGE: "MITTELWERT", MW: "MITTELWERT", COUNT: "ANZAHL", COUNTA: "ANZAHL2", COUNTBLANK: "ANZAHLLEEREZELLEN", PRODUCT: "PRODUKT", STDEV: "STABW", ROUND: "RUNDEN", ROUNDUP: "AUFRUNDEN", ROUNDDOWN: "ABRUNDEN", INT: "GANZZAHL",
    SQRT: "WURZEL", POWER: "POTENZ", MOD: "REST", IF: "WENN", AND: "UND", OR: "ODER", NOT: "NICHT", COUNTIF: "ZÄHLENWENN", ZAEHLENWENN: "ZÄHLENWENN", SUMIF: "SUMMEWENN", AVERAGEIF: "MITTELWERTWENN",
    CONCAT: "VERKETTEN", CONCATENATE: "VERKETTEN", LEN: "LÄNGE", LAENGE: "LÄNGE", UPPER: "GROSS", LOWER: "KLEIN", TRUE: "WAHR", FALSE: "FALSCH", RADIANS: "BOGENMASS", DEGREES: "GRAD", RANK: "RANG" };
  // Hilfe für das ƒx-Menü
  const HELP = [["SUMME", "SUMME(A1:A5)", "Summe"], ["MITTELWERT", "MITTELWERT(A1:A5)", "Durchschnitt"], ["MIN", "MIN(A1:A5)", "kleinster Wert"], ["MAX", "MAX(A1:A5)", "größter Wert"],
    ["ANZAHL", "ANZAHL(A1:A5)", "Anzahl Zahlen"], ["ANZAHL2", "ANZAHL2(A1:A5)", "Anzahl gefüllter Zellen"], ["RUNDEN", "RUNDEN(A1;2)", "auf Stellen runden"], ["WENN", "WENN(A1>=50;\"bestanden\";\"nicht\")", "Bedingung"],
    ["ZÄHLENWENN", "ZÄHLENWENN(A1:A9;\">3\")", "zählen mit Bedingung"], ["SUMMEWENN", "SUMMEWENN(A1:A9;\"Obst\";B1:B9)", "summieren mit Bedingung"], ["PRODUKT", "PRODUKT(A1:A3)", "Produkt"],
    ["MEDIAN", "MEDIAN(A1:A9)", "Median"], ["STABW", "STABW(A1:A9)", "Standardabweichung"], ["WURZEL", "WURZEL(A1)", "Quadratwurzel"], ["POTENZ", "POTENZ(A1;2)", "Potenz (auch A1^2)"],
    ["REST", "REST(A1;2)", "Rest einer Division"], ["ABS", "ABS(A1)", "Betrag"], ["RANG", "RANG(A1;A1:A9)", "Platz in einer Liste"], ["VERKETTEN", "VERKETTEN(A1;\" \";B1)", "Text verbinden (auch &)"],
    ["UND", "UND(A1>0;B1>0)", "alle wahr"], ["ODER", "ODER(A1>0;B1>0)", "eine wahr"]];

  /* Formel auswerten. get(r, c) liefert den Wert einer Zelle */
  function evaluate(src, get) {
    const s = src.replace(/^=/, "");
    let i = 0;
    const toks = [];
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      let m;
      const rest = s.slice(i);
      if ((m = rest.match(/^\$?([A-Za-z]{1,3})\$?(\d+)(?![\w(])/)) && !/^[A-Za-zÄÖÜäöü]/.test(rest.slice(m[0].length))) { toks.push({ t: "ref", c: colIndex(m[1]), r: +m[2] - 1 }); i += m[0].length; continue; }
      if ((m = rest.match(/^\d+([.,]\d+)?(e[-+]?\d+)?/i))) { toks.push({ t: "num", v: +m[0].replace(",", ".") }); i += m[0].length; continue; }
      if ((m = rest.match(/^"((?:[^"]|"")*)"/))) { toks.push({ t: "str", v: m[1].replace(/""/g, '"') }); i += m[0].length; continue; }
      if ((m = rest.match(/^[A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß.]*/))) { toks.push({ t: "name", v: m[0].toUpperCase() }); i += m[0].length; continue; }
      if ((m = rest.match(/^(<=|>=|<>|[-+*/^%&=<>():;,])/))) { toks.push({ t: "op", v: m[0] }); i += m[0].length; continue; }
      err("#NAME?");
    }
    let p = 0;
    const peek = () => toks[p], eat = v => { if (toks[p] && toks[p].v === v) { p++; return true; } return false; };
    const unwrap = v => v && v.range ? (v.vals.length === 1 ? v.vals[0] : err("#WERT!")) : v;
    function cmp() {
      let a = cat();
      while (peek() && ["=", "<>", "<", ">", "<=", ">="].includes(peek().v)) {
        const op = toks[p++].v, b = cat(), x = unwrap(a), y = unwrap(b);
        const xn = typeof x === "number" ? x : parseNum(x), yn = typeof y === "number" ? y : parseNum(y);
        const [l, r] = xn !== null && yn !== null && x !== "" && y !== "" ? [xn, yn] : [toStr(x).toLowerCase(), toStr(y).toLowerCase()];
        a = { "=": l === r, "<>": l !== r, "<": l < r, ">": l > r, "<=": l <= r, ">=": l >= r }[op];
      }
      return a;
    }
    function cat() { let a = add(); while (eat("&")) a = toStr(unwrap(a)) + toStr(unwrap(add())); return a; }
    function add() { let a = mul(); while (peek() && (peek().v === "+" || peek().v === "-")) { const op = toks[p++].v, b = mul(); a = op === "+" ? toNum(a) + toNum(b) : toNum(a) - toNum(b); } return a; }
    function mul() { let a = pow(); while (peek() && (peek().v === "*" || peek().v === "/")) { const op = toks[p++].v, b = pow(); if (op === "*") a = toNum(a) * toNum(b); else { const d = toNum(b); if (d === 0) err("#DIV/0!"); a = toNum(a) / d; } } return a; }
    function pow() { let a = un(); while (eat("^")) a = toNum(a) ** toNum(un()); return a; }
    function un() { if (eat("-")) return -toNum(un()); if (eat("+")) return toNum(un()); let v = prim(); while (eat("%")) v = toNum(v) / 100; return v; }
    function prim() {
      const t = toks[p++];
      if (!t) err("#WERT!");
      if (t.t === "num" || t.t === "str") return t.v;
      if (t.t === "ref") {
        if (eat(":")) {
          const u = toks[p++];
          if (!u || u.t !== "ref") err("#BEZUG!");
          const vals = [];
          for (let r = Math.min(t.r, u.r); r <= Math.max(t.r, u.r); r++) for (let c = Math.min(t.c, u.c); c <= Math.max(t.c, u.c); c++) vals.push(get(r, c));
          return { range: true, vals };
        }
        return get(t.r, t.c);
      }
      if (t.t === "name") {
        let n = t.v.replace(/^_XLFN\./, "");
        n = ALIAS[n] || n;
        if (eat("(")) {
          const args = [];
          if (!eat(")")) { do { args.push(cmp()); } while (eat(";") || eat(",")); if (!eat(")")) err("#WERT!"); }
          if (!FN[n]) err("#NAME?");
          return FN[n](args);
        }
        if (n === "WAHR") return true;
        if (n === "FALSCH") return false;
        err("#NAME?");
      }
      if (t.v === "(") { const v = cmp(); if (!eat(")")) err("#WERT!"); return v; }
      err("#WERT!");
    }
    const v = cmp();
    if (p < toks.length) err("#WERT!");
    return unwrap(v);
  }
  /* Ganze Tabelle berechnen: grid = Rohtexte, liefert Werte (mit Zyklen-Erkennung) */
  function sheet(grid) {
    const memo = new Map(), busy = new Set();
    function get(r, c) {
      if (r < 0 || c < 0 || r >= grid.length || c >= (grid[r] || []).length) err("#BEZUG!");
      const k = r + ":" + c;
      if (memo.has(k)) { const v = memo.get(k); if (v instanceof E) throw v; return v; }
      const raw = grid[r][c];
      if (typeof raw === "string" && /^\s*=/.test(raw)) {
        if (busy.has(k)) err("#ZIRKEL!");
        busy.add(k);
        try { const v = evaluate(raw.trim(), get); memo.set(k, v); return v; }
        catch (e) { const x = e instanceof E ? e : new E("#WERT!"); memo.set(k, x); throw x; }
        finally { busy.delete(k); }
      }
      const n = parseNum(raw);
      const v = n !== null ? n : String(raw ?? "").trim();
      memo.set(k, v);
      return v;
    }
    return (r, c) => { try { return get(r, c); } catch (e) { return e instanceof E ? e : new E("#WERT!"); } };
  }
  return { colName, colIndex, sheet, fmt, parseNum, HELP, isErr: v => v instanceof E };
})();
