"use strict";

/* ================= Rechenblatt: selbst rechnen, das Blatt prüft mit =================
   Gleiche Datei in Assemblix und Skriva. Jede Zeile wird für sich gelesen:
     Zahlen mit Basis   1011_2  1011₂  0x3F  $3F  0b1010  0o17  11110111_zk (Zweierkomplement, Breite = Stellenzahl)
                        ohne Angabe gilt die Basis, die sonst in derselben Seite der Gleichung steht, sonst die des Blatts
     Gleichungen        1011_2 = 11          1011_2 + 110_2 = 10001_2        1·2^3 + 0·2^2 + 1·2^1 + 1 = 11
     Restverfahren      200 : 2 = 100 R 0     (auch „Rest“)
     Nachkomma          0,375 · 2 = 0,75      (Multiplikationsverfahren)
     Umrechnen          200 → 2 = 11001000    (auch „200 in 2“; ohne Antwort zeigt 💡 die Lösung)
   check(text, base) → je Zeile { st: "ok"|"bad"|"err"|"info"|"", msg, sol, next } */
const Rechenblatt = (() => {
  const DIG = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const SUBS = "₀₁₂₃₄₅₆₇₈₉";
  const NAMES = { 2: "Binärsystem", 8: "Oktalsystem", 10: "Dezimalsystem", 16: "Hexadezimalsystem" };
  const sysName = b => NAMES[b] || b + "er-System";
  /* ---------- Brüche mit BigInt (exakt, auch Nachkommastellen) ---------- */
  const abs = x => x < 0n ? -x : x;
  const gcd = (a, b) => { a = abs(a); b = abs(b); while (b) [a, b] = [b, a % b]; return a || 1n; };
  const Q = (n, d = 1n) => { if (d === 0n) throw new Error("Division durch 0"); if (d < 0n) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g, d: d / g }; };
  const add = (a, b) => Q(a.n * b.d + b.n * a.d, a.d * b.d), sub = (a, b) => Q(a.n * b.d - b.n * a.d, a.d * b.d);
  const mul = (a, b) => Q(a.n * b.n, a.d * b.d), div = (a, b) => { if (b.n === 0n) throw new Error("Division durch 0"); return Q(a.n * b.d, a.d * b.n); };
  const eq = (a, b) => a.n === b.n && a.d === b.d;
  function pow(a, e) {
    if (e.d !== 1n) throw new Error("Hochzahlen müssen ganze Zahlen sein.");
    let k = e.n; if (abs(k) > 256n) throw new Error("Hochzahl zu groß.");
    let r = Q(1n); const base = k < 0n ? div(Q(1n), a) : a; k = abs(k);
    for (let i = 0n; i < k; i++) r = mul(r, base);
    return r;
  }
  // Wert in Basis b schreiben (Nachkomma höchstens 16 Stellen, „…“ wenn es nicht aufgeht)
  function fmt(q, b) {
    const neg = q.n < 0n, n = abs(q.n), B = BigInt(b);
    let ip = (n / q.d).toString(b).toUpperCase(), r = n % q.d, f = "";
    for (let i = 0; i < 16 && r; i++) { r *= B; f += DIG[Number(r / q.d)]; r %= q.d; }
    return (neg ? "−" : "") + ip + (f ? "," + f + (r ? "…" : "") : "");
  }
  const show = (q, b) => fmt(q, b) + toSub(b);
  const toSub = b => String(b).split("").map(d => SUBS[d]).join("");

  /* ---------- Zeile lesen ---------- */
  function norm(line) {
    return line.replace(/[−–]/g, "-").replace(/[·×⋅]/g, "*").replace(/÷/g, "/")
      .replace(/([0-9A-Za-z])([₀-₉]+)/g, (m, a, s) => a + "_" + [...s].map(c => SUBS.indexOf(c)).join(""));
  }
  const NUM = /^(0x[0-9a-f][0-9a-f.]*|\$[0-9a-f][0-9a-f.]*|0b[01][01.]*|0o[0-7][0-7.]*|[0-9a-z]+(?:[.,][0-9a-z]+)*)(?:_(\d{1,2}|zk))?/i;
  function tokens(s) {
    const out = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if ("+-*/:^()".includes(c)) { out.push({ op: c === ":" ? "/" : c }); i++; continue; }
      const m = NUM.exec(s.slice(i));
      if (!m) throw new Error("„" + c + "“ verstehe ich hier nicht.");
      let raw = m[1], suf = m[2] ? m[2].toLowerCase() : "";
      let pre = 0;
      if (/^0x/i.test(raw)) { pre = 16; raw = raw.slice(2); } else if (raw[0] === "$") { pre = 16; raw = raw.slice(1); }
      else if (/^0b/i.test(raw)) { pre = 2; raw = raw.slice(2); } else if (/^0o/i.test(raw)) { pre = 8; raw = raw.slice(2); }
      if (!pre && !suf && /[a-z]/i.test(raw)) throw new Error("„" + raw + "“: Bei Ziffern über 9 bitte die Basis dazuschreiben, z. B. " + raw.toUpperCase() + "_16 oder 0x" + raw.toUpperCase() + ".");
      out.push({ num: raw.toUpperCase(), base: pre || (suf === "zk" ? 2 : suf ? +suf : 0), zk: suf === "zk", txt: m[0] });
      i += m[0].length;
    }
    return out;
  }
  function value(t, base) {
    const b = t.base || base;
    if (b < 2 || b > 36) throw new Error("Basis " + b + " gibt es nicht (2 bis 36).");
    let s = t.num, ip, fp = "";
    if (s.includes(",")) { const p = s.split(","); if (p.length > 2) throw new Error("„" + t.txt + "“ hat mehr als ein Komma."); ip = p[0].replace(/\./g, ""); fp = p[1].replace(/\./g, ""); }
    else if (b === 10 && /^\d+\.\d+$/.test(s) && !/^\d{1,3}(\.\d{3})+$/.test(s)) [ip, fp] = s.split(".");
    else ip = s.replace(/\./g, "");
    for (const ch of ip + fp) { const d = DIG.indexOf(ch); if (d < 0 || d >= b) throw new Error("„" + ch + "“ ist keine Ziffer im " + sysName(b) + " (erlaubt: 0 bis " + DIG[b - 1] + ")."); }
    const B = BigInt(b);
    let n = 0n; for (const ch of ip + fp) n = n * B + BigInt(DIG.indexOf(ch));
    let q = Q(n, B ** BigInt(fp.length));
    if (t.zk) { if (fp) throw new Error("Zweierkomplement nur für ganze Zahlen."); const w = BigInt(ip.length); if (ip[0] === "1") q = Q(n - (1n << w)); }
    return q;
  }
  // Rechenausdruck: + − · : ^ und Klammern
  function evaluate(toks, base) {
    let i = 0;
    const peek = () => toks[i], take = () => toks[i++];
    function power() {
      const t = peek();
      if (t && t.op === "-") { take(); return mul(Q(-1n), power()); }
      let v = primary();
      if (peek() && peek().op === "^") { take(); const e = (peek() && peek().op === "-") ? (take(), mul(Q(-1n), primary10())) : primary10(); v = pow(v, e); }
      return v;
    }
    // Hochzahlen sind immer dezimal gemeint (2^10)
    function primary10() { const t = take(); if (!t || t.op) throw new Error("Nach ^ fehlt die Hochzahl."); return value(Object.assign({}, t, { base: t.base || 10 }), 10); }
    function primary() {
      const t = take();
      if (!t) throw new Error("Da fehlt eine Zahl.");
      if (t.op === "(") { const v = sum(); if (!peek() || peek().op !== ")") throw new Error("Da fehlt eine schließende Klammer."); take(); return v; }
      if (t.op) throw new Error("„" + t.op + "“ an dieser Stelle verstehe ich nicht.");
      return value(t, base);
    }
    function prod() { let v = power(); while (peek() && (peek().op === "*" || peek().op === "/")) { const o = take().op, w = power(); v = o === "*" ? mul(v, w) : div(v, w); } return v; }
    function sum() { let v = prod(); while (peek() && (peek().op === "+" || peek().op === "-")) { const o = take().op, w = prod(); v = o === "+" ? add(v, w) : sub(v, w); } return v; }
    const v = sum();
    if (i < toks.length) throw new Error("Nach „" + (toks[i - 1] && (toks[i - 1].txt || toks[i - 1].op)) + "“ verstehe ich den Rest nicht.");
    return v;
  }
  const baseOfToks = toks => (toks.find(t => t.num && t.base) || {}).base || 0;
  // Seite einer Gleichung: { q, base (für Anzeige), single (nur eine Zahl), toks }
  function side(str, lineBase, defBase) {
    const toks = tokens(str);
    if (!toks.length) return null;
    const own = baseOfToks(toks), base = own || defBase;
    const S = { q: evaluate(toks, base), base, own, single: toks.length === 1 && !!toks[0].num, toks, str: str.trim() };
    // ohne Basisangabe darf die Seite auch in der Basis der Zeile gemeint sein (1011_2 + 1_2 = 1100)
    if (!own && lineBase && lineBase !== base) { try { S.alt = { q: evaluate(toks, lineBase), base: lineBase }; } catch (e) {} }
    return S;
  }
  // Tipp, wenn eine Zahl nicht stimmt: welche Stelle von rechts?
  function digitHint(want, got, b, arith) {
    if (want.d !== 1n || got.d !== 1n || want.n < 0n || got.n < 0n) return "";
    const w = want.n.toString(b).toUpperCase(), g = got.n.toString(b).toUpperCase();
    if (w.length !== g.length) return w.length > g.length ? "Es fehlen Stellen (richtig wären " + w.length + ")." : "Das sind zu viele Stellen (richtig wären " + w.length + ").";
    const wrong = [];
    for (let k = 1; k <= w.length; k++) if (w[w.length - k] !== g[g.length - k]) wrong.push(k);
    if (!wrong.length) return "";
    const d = abs(want.n - got.n), B = BigInt(b);
    let p = 1n, carry = false; for (let k = 0; k < 64; k++, p *= B) if (d === p) carry = k > 0;
    return (wrong.length === 1 ? "Die " + wrong[0] + ". Stelle von rechts stimmt nicht." : "Die Stellen " + wrong.join(", ") + " von rechts stimmen nicht.") + (carry && arith ? " Übertrag vergessen?" : "");
  }
  function checkLine(raw, defBase, ctx) {
    ctx = ctx || {};
    const line = norm(raw).replace(/#.*$/, "").trim();
    if (!line || /^[A-Za-zÄÖÜäöüß][A-Za-zÄÖÜäöüß\s]*:?\s*$/.test(line)) return { st: "" };
    // Text davor („a) …“, „Aufgabe 1:“) ignorieren
    const body = line.replace(/^[a-zäöü]\)\s*|^(Aufgabe|Lösung|Probe|Ergebnis)\b[^:=]*:\s*/i, "").trim();
    if (!body) return { st: "" };
    let lineBase = 0;
    try { lineBase = baseOfToks(tokens(body.replace(/(→|->|\bin\b).*$/i, "").replace(/\b(R|Rest)\b.*$/i, "").replace(/=/g, " "))); } catch (e) {}
    // Umrechnen: x → 2 (= Antwort)
    const conv = /^(.+?)\s*(?:→|->|\bin\b)\s*(?:Basis\s*)?(\d{1,2})\s*(?:=\s*(.*))?$/i.exec(body);
    if (conv) {
      const to = +conv[2];
      if (to < 2 || to > 36) return { st: "err", msg: "Basis " + to + " gibt es nicht (2 bis 36)." };
      const L = side(conv[1], lineBase, defBase);
      const sol = show(L.q, to);
      if (!conv[3] || !conv[3].trim()) {
        ctx.goal = { q: L.q, to };
        let next = null, msg = "Umrechnen ins " + sysName(to);
        const whole = L.q.d === 1n && L.q.n >= 0n, frac = L.q.n > 0n && L.q.n < L.q.d;
        if (to !== 10 && whole) { next = { kind: "rest", from: L.q.n, to }; msg += " – Enter beginnt das Restverfahren"; }
        else if (to === 10 && L.base !== 10 && whole && L.q.n > 0n) { next = { kind: "place", digits: L.q.n.toString(L.base).toUpperCase(), b: L.base }; msg += " – Enter schreibt die Stellenwerte hin"; }
        else if (to !== 10 && frac) { next = { kind: "frac", f: fmt(L.q, 10), b: to }; msg += " – Enter beginnt mit „mal Basis“"; }
        else if (to !== 10 && L.q.d !== 1n) msg += " – erst den ganzen Teil mit dem Restverfahren, dann den Nachkommateil mal Basis";
        return { st: "info", msg, sol, next };
      }
      const R = side(conv[3], to, to);
      return eq(L.q, R.q) ? { st: "ok", msg: "Richtig: " + show(R.q, 10) } : { st: "bad", msg: "Stimmt nicht. " + digitHint(L.q, R.q, R.base), sol };
    }
    // Ergebnis einer Umrechnung (nach dem Restverfahren)
    const res = /^Ergebnis\b[^:=]*:\s*(.+)$/i.exec(line);
    if (res && ctx.goal) {
      const toks = tokens(res[1]);
      const base = baseOfToks(toks) || ctx.goal.to, got = evaluate(toks, base), g = ctx.goal;
      const typed = toks.length === 1 && toks[0].num ? toks[0].num.replace(/[.,]/g, "") : "", want = g.q.d === 1n ? abs(g.q.n).toString(g.to).toUpperCase() : "";
      if (!eq(got, g.q) && typed && want && typed.split("").reverse().join("").replace(/^0+/, "") === want) return { st: "bad", msg: "Fast: Du hast die Reste von oben nach unten gelesen. Lies sie von unten nach oben.", sol: show(g.q, g.to) };
      return eq(got, g.q) ? { st: "ok", msg: "Richtig: " + show(g.q, 10) + " = " + show(g.q, g.to) } : { st: "bad", msg: "Stimmt nicht. " + digitHint(g.q, got, base) + (base === g.to ? " Reste von unten nach oben gelesen?" : ""), sol: show(g.q, g.to) };
    }
    // Restverfahren: a : b = q R r
    const rest = /^(.+?)=\s*(.+?)\s+(?:R|Rest)\s*(.+)$/i.exec(body);
    if (rest && /[/:]/.test(norm(rest[1]))) {
      const L = side(rest[1], 10, 10), toks = L.toks;
      if (toks.length !== 3 || toks[1].op !== "/") return { st: "err", msg: "Restverfahren bitte als „a : b = q R r“ schreiben." };
      const a = value(toks[0], toks[0].base || 10), b = value(toks[2], toks[2].base || 10);
      if (a.d !== 1n || b.d !== 1n || b.n <= 0n) return { st: "err", msg: "Restverfahren geht nur mit ganzen Zahlen." };
      const q = a.n / b.n, r = a.n % b.n;
      // neue Kette? Dann ist ihr Ziel: a ins System b
      if ((ctx.chain !== a.n || ctx.chainB !== b.n) && !(ctx.goal && ctx.goal.to === Number(b.n) && eq(ctx.goal.q, Q(a.n)))) ctx.goal = b.n <= 36n ? { q: Q(a.n), to: Number(b.n) } : null;
      ctx.chain = q; ctx.chainB = b.n;
      const gq = side(rest[2], 10, 10).q, rs = rest[3].trim(), gr = /^[0-9A-Z]$/i.test(rs) && b.n <= 36n ? Q(BigInt(DIG.indexOf(rs.toUpperCase()))) : side(rs, 0, 10).q;
      const sol = q + " Rest " + (b.n <= 36n ? DIG[Number(r)] : r);
      if (gq.n === q && gq.d === 1n && gr.n === r && gr.d === 1n) return { st: "ok", msg: q ? "Richtig – weiter mit " + q + " : " + b.n : "Richtig – fertig. Jetzt die Reste von unten nach oben lesen.", next: q ? { kind: "div", a: q, b: b.n } : { kind: "done" } };
      if (gq.n === q) return { st: "bad", msg: "Der Rest stimmt nicht. Rest = " + a.n + " − " + q + " · " + b.n + ".", sol };
      return { st: "bad", msg: "Das Ergebnis der ganzzahligen Division stimmt nicht (" + a.n + " : " + b.n + ", ohne Nachkomma).", sol };
    }
    // Gleichungskette
    const parts = body.split("=");
    if (parts.some(p => !p.trim())) {
      if (parts.length === 2 && !parts[1].trim()) { const L = side(parts[0], lineBase, defBase); return { st: "info", msg: "", sol: show(L.q, L.base) + (L.base !== 10 ? " = " + show(L.q, 10) : "") }; }
      return { st: "err", msg: "Da fehlt etwas neben dem =." };
    }
    const sides = parts.map(p => side(p, lineBase, defBase));
    if (sides.length === 1) {
      const S = sides[0];
      return { st: "info", msg: "", sol: S.single ? [2, 8, 10, 16].filter(b => b !== S.base).map(b => show(S.q, b)).join(" = ") : show(S.q, S.base) + (S.base !== 10 ? " = " + show(S.q, 10) : "") };
    }
    const first = sides[0];
    for (let k = 1; k < sides.length; k++) {
      let S = sides[k];
      if (!eq(first.q, S.q) && S.alt && eq(first.q, S.alt.q)) S = sides[k] = Object.assign(S, S.alt);
      else if (!eq(first.q, S.q) && S.alt && !S.alt.bad) {
        // falsch in beiden Lesarten: Tipp in der Basis geben, die eher gemeint ist (die der linken Seite)
        if (first.own && first.own === S.alt.base) Object.assign(S, S.alt);
      }
      if (!eq(first.q, S.q)) {
        const exp = show(first.q, S.base);
        const why = S.single ? digitHint(first.q, S.q, S.base, !first.single) : "";
        const mixed = sides.some(x => x.base !== first.base) ? " Links steht " + show(first.q, 10) + ", hier " + show(S.q, 10) + "." : "";
        return { st: "bad", msg: (sides.length > 2 ? (k + 1) + ". Teil: " : "") + "Stimmt nicht." + (why ? " " + why : mixed), sol: exp };
      }
    }
    // Nachkomma-Verfahren: 0,375 · 2 = 0,75 → nächste Zeile
    const mf = /^\s*0,(\d+)\s*\*\s*(\d{1,2})\s*=\s*(\d+),?(\d*)\s*$/.exec(body);
    const next = mf ? (+mf[4] ? { kind: "frac", f: "0," + mf[4], b: mf[2] } : { kind: "fracdone" }) : null;
    return { st: "ok", msg: "Richtig" + (sides.some(x => x.base !== first.base) ? " (" + show(first.q, 10) + ")" : ""), next };
  }
  // task: Aufgabe oben im Rechenblatt (z. B. „ieee32 -6,625“) → Schritt-Zeilen werden gegen den Plan geprüft (Verfahren)
  function check(text, defBase, task) {
    const b = Math.max(2, Math.min(36, +defBase || 10)), ctx = {};
    const plan = task && String(task).trim() && typeof Verfahren !== "undefined" ? Verfahren.plan(task, b) : null;
    const done = new Set();
    const out = String(text || "").split("\n").map(l => {
      try {
        if (plan && plan.steps) { const r = Verfahren.checkStep(plan, l, done); if (r) return r; }
        return checkLine(l, b, ctx);
      } catch (e) { return { st: "err", msg: e.message || String(e) }; }
    });
    if (plan) { const cur = plan.steps ? plan.steps.findIndex((_, i) => !done.has(i)) : -1; out.plan = Object.assign({}, plan, { done, cur, finished: !!plan.steps && cur < 0 }); }
    else out.plan = null;
    return out;
  }
  // Ausdruck in einer Basis auswerten (für die Verfahren)
  function evalStr(str, base) { const toks = tokens(norm(String(str))); if (!toks.length) throw new Error("Da fehlt die Antwort."); return evaluate(toks, baseOfToks(toks) || base); }
  // nächste Zeile beim Restverfahren / Nachkomma-Verfahren / leeres Umrechnen
  function continuation(r) {
    if (!r || !r.next) return "";
    if (r.next.kind === "step") return r.next.label + " ";
    if (r.next.kind === "div") return r.next.a + " : " + r.next.b + " = ";
    if (r.next.kind === "rest") return r.next.from + " : " + r.next.to + " = ";
    if (r.next.kind === "frac") return r.next.f + " · " + r.next.b + " = ";
    if (r.next.kind === "done") return "Ergebnis (Reste von unten nach oben): ";
    if (r.next.kind === "fracdone") return "Ergebnis (Ziffern vor dem Komma von oben nach unten): 0,";
    if (r.next.kind === "place") { const d = r.next.digits, n = d.length; return d.split("").map((c, i) => c + "·" + r.next.b + "^" + (n - 1 - i)).join(" + ") + " = "; }
    return "";
  }
  // Zeile hübsch (für die Anzeige in Skriva): _2 → tiefgestellt
  const pretty = line => esc(line).replace(/([0-9A-Za-z])_(\d{1,2}|zk|ZK)\b/g, (m, a, b) => a + "<sub>" + (b.toLowerCase() === "zk" ? "ZK" : b) + "</sub>").replace(/\*/g, "·");
  return { check, checkLine, continuation, pretty, fmt, sysName,
    core: { sysName, Q, add, sub, mul, div, pow, eq, abs, fmt, show, toSub, norm, tokens, evaluate, evalStr, digitHint, DIG } };
})();
