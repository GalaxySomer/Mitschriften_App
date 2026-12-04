"use strict";

/* ================= Verfahren: Aufgabe oben im Rechenblatt, Schritt für Schritt begleitet =================
   Gleiche Datei in Assemblix und Skriva. Die Aufgabe ist eine Zeile mit Kurzbefehl, z. B.
     ieee32 -6,625      ieee64 0,1      ieee16 0xC6A0      ieee32 0x40490FDB  (IEEE 754, hin und zurück)
     zk8 -9   zk8 11110111   ek8 -9   vb8 -9   exzess127 5   bcd 47   gray 13   ascii A   ascii 0x41
     200 → 2   1011_2 → 10   0,375 → 2   12,375 → 2   1011_2 → 16   C8_16 → 2   horner 2A_16   1011_2 + 110_2
   plan(task) → { title, steps: [{ label, help, sol, test(answer) }], result } oder { error }
   Jeder Schritt ist eine Zeile „Label: Antwort“. Enter nach einem richtigen Schritt schreibt das nächste Label hin. */
const Verfahren = (() => {
  const K = () => Rechenblatt.core;
  const ok = (msg) => ({ ok: true, msg: msg || "" }), bad = msg => ({ ok: false, msg });
  const big = x => BigInt(x);
  const pow2 = e => { const { Q } = K(); return e >= 0 ? Q(1n << big(e)) : Q(1n, 1n << big(-e)); };
  const cmp = (a, b) => { const x = a.n * b.d - b.n * a.d; return x < 0n ? -1 : x > 0n ? 1 : 0; };
  const bitlen = n => n <= 0n ? 0 : n.toString(2).length;
  function floorLog2(q) {   // q > 0
    let e = bitlen(q.n) - bitlen(q.d);
    while (cmp(pow2(e), q) > 0) e--;
    while (cmp(pow2(e + 1), q) <= 0) e++;
    return e;
  }
  function roundEven(q) {   // q ≥ 0 → BigInt, bei genau .5 zur geraden Zahl
    const fl = q.n / q.d, r2 = (q.n % q.d) * 2n;
    return r2 > q.d || (r2 === q.d && fl % 2n === 1n) ? fl + 1n : fl;
  }
  // Binärdarstellung (oder Basis b) mit höchstens max Nachkommastellen
  function expand(q, b, max) {
    const B = big(b), n = q.n < 0n ? -q.n : q.n;
    const ip = (n / q.d).toString(b).toUpperCase();
    let r = n % q.d, f = "";
    for (let i = 0; i < max && r; i++) { r *= B; f += K().DIG[Number(r / q.d)]; r %= q.d; }
    return { ip, f, exact: !r, str: ip + (f ? "," + f : "") + (r ? "…" : "") };
  }
  const pad = (s, n) => s.length >= n ? s : "0".repeat(n - s.length) + s;
  const group = (s, g) => s.replace(new RegExp("(.{" + g + "})(?=.)", "g"), "$1 ");
  const sup = s => String(s).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, m => "^" + [...m].map(c => c === "⁻" ? "-" : "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c)).join(""));

  /* ---------- Antworten prüfen ---------- */
  const lastPart = a => { const p = String(a).split("="); return p[p.length - 1].trim(); };
  function bitsTest(want, what) {
    return a => {
      const s = String(a).trim().replace(/(_2|₂)$/, "").replace(/^0b/i, "").replace(/[\s.'|_]/g, "");
      if (!s) return bad("Da fehlt die Antwort.");
      if (!/^[01]+$/.test(s)) return bad("Bitte nur 0 und 1 schreiben.");
      if (s.length !== want.length) return bad((what || "Das") + " hat genau " + want.length + " Bit, du hast " + s.length + "." + (s.length < want.length ? " Mit Nullen auffüllen?" : ""));
      const wrong = []; for (let i = 0; i < want.length; i++) if (s[i] !== want[i]) wrong.push(i + 1);
      if (!wrong.length) return ok();
      if (s.split("").map(c => c === "1" ? "0" : "1").join("") === want) return bad("Genau umgekehrt: jedes Bit ist vertauscht.");
      return bad(wrong.length <= 3 ? "Bit " + wrong.join(", ") + " von links stimmt nicht." : wrong.length + " Bits stimmen nicht.");
    };
  }
  function hexTest(want) {
    return a => {
      const s = String(a).replace(/[\s.]/g, "").replace(/^0x|^\$/i, "").replace(/_16$|₁₆$/, "").toUpperCase();
      if (!/^[0-9A-F]+$/.test(s)) return bad("Bitte nur Hexziffern 0–9 und A–F schreiben.");
      if (s.length !== want.length) return bad("Es sind genau " + want.length + " Hexziffern (je 4 Bit eine).");
      const wrong = []; for (let i = 0; i < want.length; i++) if (s[i] !== want[i]) wrong.push(i + 1);
      return wrong.length ? bad("Hexziffer " + wrong.join(", ") + " von links stimmt nicht – je 4 Bit von links zusammenfassen.") : ok();
    };
  }
  // Wert vergleichen; o.prefix: abgebrochene (periodische) Darstellung reicht, wenn sie mindestens o.minSig gültige Stellen hat
  function valTest(q, base, o) {
    o = o || {};
    return a => {
      const C = K(), s = lastPart(sup(a));
      if (!s) return bad("Da fehlt die Antwort.");
      let e = s.replace(/…|\.\.\.$/g, "");
      if (base > 10 && /^[0-9A-Za-z]+(,[0-9A-Za-z]+)?$/.test(e)) e += "_" + base;   // Hexziffern ohne Basisangabe
      const v = C.evalStr(e, base);
      if (C.eq(v, q)) return ok();
      if (o.rel && q.n !== 0n) { const d = C.sub(v, q), rel = C.div(d.n < 0n ? C.Q(-d.n, d.d) : d, q.n < 0n ? C.Q(-q.n, q.d) : q); if (cmp(rel, C.Q(1n, 10n ** 7n)) <= 0) return ok("Richtig (gerundet)"); }
      if (o.prefix) {
        const m = /,([0-9A-Z]+)/i.exec(s.replace(/…|\.\.\./g, "")), fd = m ? m[1].length : 0;
        const diff = C.sub(q, v), sig = s.replace(/[^0-9A-Z]/gi, "").replace(/^0+/, "").length;
        if (diff.n >= 0n && cmp(diff, C.pow(C.Q(big(base)), C.Q(big(-fd)))) < 0) return sig >= (o.minSig || 0) ? ok("Richtig (abgebrochen, die Zahl ist periodisch)") : bad("Bis hierher richtig, aber die Zahl ist periodisch: schreib mindestens " + o.minSig + " gültige Stellen.");
      }
      if (o.rev) { const t = s.replace(/[^0-9A-Z]/gi, "").toUpperCase(); if (t.split("").reverse().join("").replace(/^0+/, "") === o.rev) return bad("Fast: falsch herum gelesen. Die Reste von unten nach oben lesen."); }
      if ((v.n < 0n) !== (q.n < 0n) && C.eq(C.Q(-v.n, v.d), q)) return bad("Das Vorzeichen stimmt nicht.");
      const hint = C.digitHint(q, v, base, false);
      return bad("Stimmt nicht." + (hint ? " " + hint : ""));
    };
  }
  function signTest(s) {
    return a => {
      const t = String(a).trim().toLowerCase();
      const v = /^(1|-|−|negativ|minus)/.test(t) ? 1 : /^(0|\+|positiv|plus)/.test(t) ? 0 : -1;
      if (v < 0) return bad("Schreib 0 (positiv) oder 1 (negativ).");
      return v === s ? ok(s ? "negativ" : "positiv") : bad(s ? "Die Zahl ist negativ → 1." : "Die Zahl ist positiv → 0.");
    };
  }
  // „q R r“ beim Restverfahren
  function restTest(q, r, b) {
    return a => {
      const m = /^(.+?)\s+(?:R|Rest)\s*([0-9A-Za-z]+)\s*$/i.exec(String(a).trim());
      if (!m) return bad("Schreib „Ergebnis R Rest“, z. B. 100 R 0.");
      const gq = K().evalStr(m[1], 10), rs = m[2].toUpperCase(), gr = rs.length === 1 ? K().DIG.indexOf(rs) : parseInt(rs, 10);
      if (gq.d !== 1n || gq.n !== q) return bad("Das Ergebnis der ganzzahligen Division stimmt nicht (ohne Nachkomma rechnen).");
      if (big(gr) !== r) return bad("Der Rest stimmt nicht: Rest = Zahl − Ergebnis · " + b + ".");
      return ok();
    };
  }

  /* ---------- Pläne ---------- */
  const step = (label, test, sol, help) => ({ label, test, sol: String(sol), help: help || "" });
  const IEEE = { 16: { E: 5, M: 10, bias: 15, name: "Half (16 Bit)" }, 32: { E: 8, M: 23, bias: 127, name: "Single (32 Bit)" }, 64: { E: 11, M: 52, bias: 1023, name: "Double (64 Bit)" } };
  function ieeeEncode(q, B, txt) {
    const F = IEEE[B], C = K(), s = q.n < 0n ? 1 : 0, a = q.n < 0n ? C.Q(-q.n, q.d) : q;
    const title = "IEEE 754 " + F.name + ": " + (txt || C.fmt(q, 10)) + " → Bitmuster";
    const steps = [step("Vorzeichen:", signTest(s), s, "Positiv → 0, negativ → 1.")];
    const done = (bits, extra) => {
      const hex = BigInt("0b" + bits).toString(16).toUpperCase().padStart(B / 4, "0");
      steps.push(step("Ergebnis:", bitsTest(bits, "Das Bitmuster"), group(bits.slice(0, 1), 1) + " " + bits.slice(1, 1 + F.E) + " " + bits.slice(1 + F.E), "Vorzeichen | Exponent | Mantisse aneinanderhängen (" + B + " Bit)." + (extra || "")));
      steps.push(step("Hex:", hexTest(hex), hex, "Je 4 Bit von links zu einer Hexziffer zusammenfassen."));
      return { title, steps, result: hex };
    };
    if (a.n === 0n) return done(String(s) + "0".repeat(B - 1), " Null ist ein Sonderfall: Exponent und Mantisse sind alle 0.");
    let e = floorLog2(a);
    if (e >= 1 - F.bias && e <= F.bias) {
      const ex = expand(a, 2, F.M + 4 + Math.max(0, -e));
      steps.push(step("Betrag binär:", valTest(a, 2, { prefix: !ex.exact, minSig: F.M + 2 }), ex.str,
        "Ganzen Teil mit dem Restverfahren, Nachkommateil mit „mal 2“ umrechnen" + (ex.exact ? "" : " (periodisch: " + (F.M + 2) + " gültige Stellen reichen)") + ". Nebenrechnungen darfst du in eigene Zeilen schreiben."));
    }
    if (e < 1 - F.bias) {   // subnormal
      const m = roundEven(C.mul(C.div(a, pow2(1 - F.bias)), pow2(F.M)));
      if (m >= (1n << big(F.M))) e = 1 - F.bias; else {
        const mant = pad(m.toString(2), F.M);
        steps.push(step("Exponent binär (" + F.E + " Bit):", bitsTest("0".repeat(F.E)), "0".repeat(F.E), "Die Zahl ist zu klein für die normale Form (subnormal): der Exponent ist ganz 0, gerechnet wird mit 2^" + (1 - F.bias) + " und 0,… statt 1,…"));
        steps.push(step("Mantisse (" + F.M + " Bit):", bitsTest(mant, "Die Mantisse"), mant, "Betrag geteilt durch 2^" + (1 - F.bias) + ", davon die Nachkommastellen (" + F.M + " Bit)."));
        return done(String(s) + "0".repeat(F.E) + mant);
      }
    }
    const mq = C.div(a, pow2(e));
    let M = roundEven(C.mul(C.sub(mq, C.Q(1n)), pow2(F.M))), rounded = !C.eq(C.mul(C.sub(mq, C.Q(1n)), pow2(F.M)), C.Q(M)), eR = e;
    if (M === 1n << big(F.M)) { M = 0n; eR = e + 1; }
    if (eR > F.bias) {
      steps.push(step("Ergebnis:", bitsTest(String(s) + "1".repeat(F.E) + "0".repeat(F.M)), String(s) + " " + "1".repeat(F.E) + " " + "0".repeat(F.M), "Zu groß für " + B + " Bit: das Ergebnis ist ±unendlich (Exponent alle 1, Mantisse 0)."));
      return { title, steps, result: (s ? "−" : "+") + "∞" };
    }
    const mex = expand(mq, 2, F.M + 4);
    steps.push(step("Normalisiert:", normTest(mq, e, F), mex.str + " · 2^" + e, "Komma verschieben, bis genau eine 1 davor steht: 1,… · 2^Exponent (nach links verschieben → Exponent wird größer)."));
    steps.push(step("Exponent + Bias:", valTest(C.Q(big(eR + F.bias)), 10), eR + " + " + F.bias + " = " + (eR + F.bias), "Bias bei " + B + " Bit = " + F.bias + " (2^(" + F.E + "−1) − 1). Der Exponent wird ohne Vorzeichen gespeichert."));
    const eb = pad((eR + F.bias).toString(2), F.E), mb = pad(M.toString(2), F.M);
    steps.push(step("Exponent binär (" + F.E + " Bit):", bitsTest(eb, "Der Exponent"), eb, "Exponent + Bias ins Binärsystem, auf " + F.E + " Bit mit führenden Nullen."));
    steps.push(step("Mantisse (" + F.M + " Bit):", bitsTest(mb, "Die Mantisse"), mb, "Die Stellen nach dem Komma der normalisierten Zahl, ohne die führende 1 (hidden bit), hinten mit Nullen auf " + F.M + " Bit auffüllen." +
      (rounded ? " Achtung: hier musst du runden (Stelle " + (F.M + 1) + " ansehen, bei genau der Hälfte zur geraden Zahl)." + (eR !== e ? " Durch das Runden wird der Exponent um 1 größer!" : "") : "")));
    return done(String(s) + eb + mb);
  }
  function normTest(mq, e, F) {
    return a => {
      const s = sup(String(a)).replace(/[·×⋅]/g, "*").replace(/\s+/g, " ").trim();
      const m = /^(.+?)\s*\*\s*2\s*\^\s*\(?\s*([-−]?\d+)\s*\)?\s*$/.exec(s);
      if (!m) return bad("Schreib die Form 1,… · 2^Exponent, z. B. 1,101 · 2^2.");
      const ms = m[1].trim().replace(/_2$|₂$/, ""), ee = parseInt(m[2].replace("−", "-"), 10);
      if (!/^1(,[01]*)?…?$/.test(ms)) return bad("Vor dem Komma muss genau eine 1 stehen (1,…).");
      const r = valTest(mq, 2, { prefix: true, minSig: F.M + 1 })(ms);
      if (ee !== e) return bad("Der Exponent stimmt nicht: um wie viele Stellen hast du das Komma verschoben?" + (r.ok ? "" : " Die Ziffern auch prüfen."));
      return r.ok ? ok() : bad("Exponent richtig, aber die Ziffern stimmen nicht. " + r.msg);
    };
  }
  function ieeeDecode(bits, B) {
    const F = IEEE[B], C = K(), s = +bits[0], eb = bits.slice(1, 1 + F.E), mb = bits.slice(1 + F.E), ev = parseInt(eb, 2);
    const title = "IEEE 754 " + F.name + ": " + group(bits, 4) + " → Dezimalzahl";
    const steps = [step("Vorzeichen:", signTest(s), s ? "1 (negativ)" : "0 (positiv)", "Das erste Bit: 0 positiv, 1 negativ."),
      step("Exponent binär:", bitsTest(eb, "Der Exponent"), eb, "Die nächsten " + F.E + " Bit."),
      step("Exponent dezimal:", valTest(C.Q(big(ev)), 10), ev, "Die " + F.E + " Exponent-Bits ins Dezimalsystem umrechnen.")];
    if (ev === (1 << F.E) - 1) {
      const nan = /1/.test(mb);
      steps.push(step("Ergebnis:", a => { const t = String(a).toLowerCase().replace(/\s/g, ""); return nan ? (/nan/.test(t) ? ok() : bad("Exponent alle 1 und Mantisse nicht 0 → NaN.")) : (/inf|unendlich|∞/.test(t) && (/^[-−]/.test(t) === !!s) ? ok() : bad("Exponent alle 1 und Mantisse 0 → " + (s ? "−" : "+") + "unendlich.")); }, nan ? "NaN" : (s ? "−" : "+") + "∞", "Sonderfall: Exponent alle 1."));
      return { title, steps, result: nan ? "NaN" : (s ? "−" : "+") + "∞" };
    }
    const sub = ev === 0, e = sub ? 1 - F.bias : ev - F.bias;
    const mant = C.add(sub ? C.Q(0n) : C.Q(1n), C.div(C.Q(BigInt("0b" + (mb || "0"))), pow2(F.M)));
    const val = C.mul(mant, pow2(e)), signed = s ? C.Q(-val.n, val.d) : val;
    steps.push(step(sub ? "Exponent (subnormal):" : "Exponent − Bias:", valTest(C.Q(big(e)), 10), sub ? String(e) : ev + " − " + F.bias + " = " + e, sub ? "Exponent-Bits alle 0 → subnormal: Exponent = 1 − Bias = " + e + "." : "Bias abziehen (" + F.bias + " bei " + B + " Bit)."));
    const mstr = (sub ? "0," : "1,") + (mb.replace(/0+$/, "") || "0");
    steps.push(step(sub ? "Mantisse mit 0:" : "Mantisse mit 1:", valTest(mant, 2), mstr, sub ? "Subnormal: 0, vor die Mantissen-Bits." : "Die versteckte 1 vor das Komma, dahinter die Mantissen-Bits (Nullen am Ende darfst du weglassen)."));
    steps.push(step("Betrag binär:", valTest(val, 2), expand(val, 2, 1200).str, "Komma um " + Math.abs(e) + " Stellen nach " + (e >= 0 ? "rechts" : "links") + " verschieben (· 2^" + e + ")."));
    steps.push(step("Ergebnis:", valTest(signed, 10, { rel: true }), C.fmt(signed, 10), "Ins Dezimalsystem umrechnen und das Vorzeichen davor (Stellenwerte: 2^-1 = 0,5, 2^-2 = 0,25 …)."));
    return { title, steps, result: C.fmt(signed, 10) };
  }
  // Zweierkomplement / Einerkomplement / Vorzeichen-Betrag / Exzess
  const inv = s => s.split("").map(c => c === "1" ? "0" : "1").join("");
  function compEncode(kind, n, x) {
    const C = K(), names = { zk: "Zweierkomplement", ek: "Einerkomplement", vb: "Vorzeichen-Betrag" };
    const title = names[kind] + " " + n + " Bit: " + x.toString().replace("-", "−") + " → Bitmuster";
    const lo = kind === "zk" ? -(1n << big(n - 1)) : -((1n << big(n - 1)) - 1n), hi = (1n << big(n - 1)) - 1n;
    if (x < lo || x > hi) return { error: x.toString().replace("-", "−") + " passt nicht in " + n + " Bit " + names[kind] + " (Bereich " + lo.toString().replace("-", "−") + " bis " + hi + ")." };
    const a = x < 0n ? -x : x, steps = [];
    if (kind === "vb") {
      const ab = pad(a.toString(2), n - 1);
      steps.push(step("Vorzeichen:", signTest(x < 0n ? 1 : 0), x < 0n ? 1 : 0, "Das erste Bit ist nur das Vorzeichen: 0 positiv, 1 negativ."));
      steps.push(step("Betrag binär (" + (n - 1) + " Bit):", bitsTest(ab, "Der Betrag"), ab, "Den Betrag ins Binärsystem, mit führenden Nullen auf " + (n - 1) + " Bit."));
      const r = (x < 0n ? "1" : "0") + ab;
      steps.push(step("Ergebnis:", bitsTest(r), r, "Vorzeichenbit und Betrag zusammensetzen."));
      return { title, steps, result: r };
    }
    const ab = pad(a.toString(2), n);
    steps.push(step("Betrag binär (" + n + " Bit):", bitsTest(ab, "Der Betrag"), ab, "Den Betrag (ohne Minus) ins Binärsystem, mit führenden Nullen auf " + n + " Bit."));
    let r = ab;
    if (x < 0n) {
      r = inv(ab);
      steps.push(step("Invertiert:", bitsTest(r), r, "Jedes Bit umdrehen: 0 → 1, 1 → 0." + (kind === "ek" ? " Das ist schon das Einerkomplement." : "")));
      if (kind === "zk") { r = pad(((BigInt("0b" + r) + 1n) % (1n << big(n))).toString(2), n); steps.push(step("Plus 1:", bitsTest(r), r, "Zum invertierten Muster 1 addieren (Übertrag beachten).")); }
    }
    steps.push(step("Ergebnis:", bitsTest(r), r, x < 0n ? "Das Bitmuster aus dem letzten Schritt." : "Positive Zahlen bleiben einfach der Betrag."));
    return { title, steps, result: r };
  }
  function compDecode(kind, bits) {
    const C = K(), n = bits.length, names = { zk: "Zweierkomplement", ek: "Einerkomplement", vb: "Vorzeichen-Betrag" };
    const title = names[kind] + " " + n + " Bit: " + group(bits, 4) + " → Dezimalzahl", neg = bits[0] === "1", steps = [];
    steps.push(step("Vorzeichenbit:", signTest(neg ? 1 : 0), neg ? "1 (negativ)" : "0 (positiv)", "Das erste Bit sagt, ob die Zahl negativ ist."));
    let val;
    if (kind === "vb") { val = BigInt("0b" + bits.slice(1)); steps.push(step("Betrag dezimal:", valTest(C.Q(val), 10), val, "Die übrigen " + (n - 1) + " Bit ins Dezimalsystem.")); val = neg ? -val : val; }
    else if (!neg) val = BigInt("0b" + bits);
    else {
      let r = inv(bits);
      steps.push(step("Invertiert:", bitsTest(r), r, "Jedes Bit umdrehen."));
      if (kind === "zk") { r = pad((BigInt("0b" + r) + 1n).toString(2), n); steps.push(step("Plus 1:", bitsTest(r), r, "1 addieren.")); }
      steps.push(step("Betrag dezimal:", valTest(C.Q(BigInt("0b" + r)), 10), BigInt("0b" + r), "Dieses Muster ins Dezimalsystem."));
      val = -BigInt("0b" + r);
    }
    steps.push(step("Ergebnis:", valTest(C.Q(val), 10), val.toString().replace("-", "−"), neg ? "Minus davor." : "Positiv: einfach ins Dezimalsystem (Stellenwerte)."));
    return { title, steps, result: val.toString().replace("-", "−") };
  }
  function excess(k, n, arg) {
    const C = K();
    if (arg.bits) {
      const b = arg.bits, u = BigInt("0b" + b), x = u - big(k);
      return { title: "Exzess-" + k + " (" + b.length + " Bit): " + group(b, 4) + " → Dezimalzahl", result: x.toString(), steps: [
        step("Dezimal:", valTest(C.Q(u), 10), u, "Das Bitmuster als vorzeichenlose Zahl lesen."),
        step("Minus Bias:", valTest(C.Q(x), 10), u + " − " + k + " = " + x, "Den Bias " + k + " abziehen.")] };
    }
    const x = arg.int, u = x + big(k);
    if (u < 0n || u >= 1n << big(n)) return { error: "Passt nicht: Exzess-" + k + " mit " + n + " Bit reicht von −" + k + " bis " + ((1n << big(n)) - 1n - big(k)) + "." };
    const b = pad(u.toString(2), n);
    return { title: "Exzess-" + k + " (" + n + " Bit): " + x + " → Bitmuster", result: b, steps: [
      step("Plus Bias:", valTest(C.Q(u), 10), x + " + " + k + " = " + u, "Zur Zahl den Bias " + k + " addieren."),
      step("Ergebnis (" + n + " Bit):", bitsTest(b), b, "Die Summe ins Binärsystem, auf " + n + " Bit mit führenden Nullen.")] };
  }
  function bcd(x) {
    const ds = x.toString(), steps = ds.split("").map((d, i) => step((i + 1) + ". Ziffer (" + d + "):", bitsTest(pad((+d).toString(2), 4)), pad((+d).toString(2), 4), "Jede Dezimalziffer einzeln als 4 Bit (8-4-2-1)."));
    const r = ds.split("").map(d => pad((+d).toString(2), 4)).join("");
    steps.push(step("Ergebnis:", bitsTest(r), group(r, 4), "Die 4-Bit-Gruppen hintereinander schreiben."));
    return { title: "BCD: " + x + " → Bitmuster", steps, result: group(r, 4) };
  }
  function gray(x) {
    const b = x.toString(2), sh = pad((x >> 1n).toString(2), b.length), g = pad((x ^ (x >> 1n)).toString(2), b.length);
    return { title: "Gray-Code: " + x + " → Bitmuster", result: g, steps: [
      step("Binär:", bitsTest(b), b, "Die Zahl ins Binärsystem."),
      step("Um 1 nach rechts:", bitsTest(sh), sh, "Dasselbe Muster eine Stelle nach rechts schieben (vorne 0, hinten fällt ein Bit weg)."),
      step("Ergebnis (XOR):", bitsTest(g), g, "Beide Muster Bit für Bit mit XOR verknüpfen: gleich → 0, verschieden → 1.")] };
  }
  function ascii(arg) {
    const C = K();
    if (arg.char != null) {
      const c = arg.char.codePointAt(0);
      if (c > 127) return { error: "„" + arg.char + "“ ist kein ASCII-Zeichen (nur Codes 0 bis 127)." };
      return { title: "ASCII: „" + arg.char + "“ → Code", result: "0x" + c.toString(16).toUpperCase(), steps: [
        step("Dezimal:", valTest(C.Q(big(c)), 10), c, "In der ASCII-Tabelle nachsehen (A = 65, a = 97, 0 = 48)."),
        step("Binär (8 Bit):", bitsTest(pad(c.toString(2), 8)), pad(c.toString(2), 8), "Den Code ins Binärsystem, 8 Bit."),
        step("Hex:", hexTest(pad(c.toString(16).toUpperCase(), 2)), pad(c.toString(16).toUpperCase(), 2), "Je 4 Bit eine Hexziffer.")] };
    }
    const c = Number(arg.int);
    if (!(c >= 32 && c < 127)) return { error: "Code " + c + " ist kein druckbares ASCII-Zeichen (32 bis 126)." };
    return { title: "ASCII: Code " + c + " → Zeichen", result: String.fromCharCode(c), steps: [
      step("Dezimal:", valTest(C.Q(big(c)), 10), c, "Den Code ins Dezimalsystem."),
      step("Zeichen:", a => String(a).trim().replace(/^[„"']|[“"']$/g, "") === String.fromCharCode(c) ? ok() : bad("Nicht das richtige Zeichen. Groß-/Kleinschreibung beachten (A = 65, a = 97)."), String.fromCharCode(c), "In der ASCII-Tabelle nachsehen.")] };
  }
  // Umrechnen: Restverfahren, Horner, Nachkomma, Gruppieren
  function convert(q, from, to, how) {
    const C = K(), steps = [], src = C.show(q, from), title = "Umrechnen: " + src + " → " + C.sysName(to);
    if (q.n < 0n) return { error: "Negative Zahlen bitte ohne Minus umrechnen oder z. B. „zk8 " + C.fmt(q, 10) + "“ nehmen." };
    const ip = q.n / q.d, fr = C.sub(q, C.Q(ip)), want = expand(q, to, 24);
    const g = { 2: { 8: 3, 16: 4 }, 8: { 2: 3 }, 16: { 2: 4 } };
    if (!how && fr.n === 0n && g[from] && g[from][to] && from === 2) {   // Binär → Oktal/Hex: Gruppen
      const k = g[from][to], b = pad(ip.toString(2), Math.ceil(ip.toString(2).length / k) * k);
      b.match(new RegExp(".{" + k + "}", "g")).forEach((grp, i) => { const d = parseInt(grp, 2).toString(to).toUpperCase(); steps.push(step((i + 1) + ". Gruppe " + grp + " =", valTest(C.Q(big(parseInt(grp, 2))), to), d, "Von rechts je " + k + " Bit zusammenfassen (vorne mit Nullen auffüllen), jede Gruppe ist eine Ziffer.")); });
      steps.push(step("Ergebnis:", valTest(q, to), want.str + C.toSub(to), "Die Ziffern hintereinander schreiben."));
      return { title, steps, result: want.str + C.toSub(to) };
    }
    if (!how && fr.n === 0n && g[from] && g[from][to] && to === 2) {   // Oktal/Hex → Binär
      const k = g[from][to];
      ip.toString(from).toUpperCase().split("").forEach((d, i) => { const v = parseInt(d, from); steps.push(step((i + 1) + ". Ziffer " + d + " =", valTest(C.Q(big(v)), 2), pad(v.toString(2), k), "Jede Ziffer einzeln als " + k + " Bit.")); });
      steps.push(step("Ergebnis:", valTest(q, 2), want.str + "₂", "Die Bitgruppen hintereinander (führende Nullen darfst du weglassen)."));
      return { title, steps, result: want.str + "₂" };
    }
    let dec = q;
    if (from !== 10) {   // Horner ins Dezimalsystem
      const ds = ip.toString(from).toUpperCase();
      let acc = big(parseInt(ds[0], from));
      for (let i = 1; i < ds.length; i++) { const d = big(parseInt(ds[i], from)), nx = acc * big(from) + d; steps.push(step(acc + " · " + from + " + " + d + " =", valTest(C.Q(nx), 10), nx, "Horner-Schema: bisheriges Ergebnis mal " + from + " plus die nächste Ziffer" + (from > 10 ? " (A = 10, B = 11, …, F = 15)" : "") + ".")); acc = nx; }
      if (fr.n) steps.push(step("Nachkomma dezimal:", valTest(fr, 10, { rel: true }), C.fmt(fr, 10), "Nachkommastellen mit Stellenwerten: 1. Stelle · " + from + "^-1, 2. Stelle · " + from + "^-2, …"));
      if (to === 10) { steps.push(step("Ergebnis:", valTest(q, 10, { rel: true }), C.fmt(q, 10), ds.length > 1 ? "Das letzte Horner-Ergebnis" + (fr.n ? " plus Nachkomma." : ".") : "Die Ziffer im Dezimalsystem.")); return { title, steps, result: C.fmt(q, 10) }; }
      steps.push(step("Dezimal:", valTest(q, 10, { rel: true }), C.fmt(q, 10), "Zwischenergebnis im Dezimalsystem."));
    }
    // Restverfahren für den ganzen Teil
    let n = ip; const B = big(to);
    if (n === 0n && !fr.n) steps.push(step("Ergebnis:", valTest(q, to), "0", "Null bleibt null."));
    while (n > 0n) { const qq = n / B, r = n % B; steps.push(step(n + " : " + to + " =", restTest(qq, r, to), qq + " R " + K().DIG[Number(r)], "Restverfahren: ganzzahlig durch " + to + " teilen, den Rest notieren. Weiter mit dem Ergebnis, bis 0 herauskommt.")); n = qq; }
    // Nachkomma: mal Basis
    let f = fr, seen = new Map(), periodic = "";
    for (let i = 0; f.n && i < 14; i++) {
      const key = f.n + "/" + f.d;
      if (seen.has(key)) { periodic = " Ab hier wiederholt es sich: die Zahl ist periodisch."; break; }
      seen.set(key, i);
      const p = C.mul(f, C.Q(B));
      steps.push(step(C.fmt(f, 10) + " · " + to + " =", valTest(p, 10), C.fmt(p, 10), "Nachkommateil mal " + to + ": die Stelle vor dem Komma ist die nächste Ziffer, mit dem Rest nach dem Komma weiter."));
      f = C.sub(p, C.Q(p.n / p.d));
    }
    const res = want.str + C.toSub(to);
    steps.push(step("Ergebnis:", valTest(q, to, { prefix: !want.exact || !!periodic, minSig: 6, rev: ip > 0n && !fr.n ? ip.toString(to).toUpperCase() : "" }), res,
      (ip > 0n ? "Die Reste von unten nach oben lesen" : "") + (fr.n ? (ip > 0n ? ", dann" : "") + " Komma und die Ziffern vor dem Komma der „mal " + to + "“-Zeilen von oben nach unten" : "") + "." + periodic));
    return { title, steps, result: res };
  }
  function arith(str, base) {
    const C = K(), q = C.evalStr(str, base), toks = C.tokens(C.norm(str)), b = (toks.find(t => t.num && t.base) || {}).base || base;
    const r = C.show(q, b);
    return { title: "Rechnen im " + C.sysName(b) + ": " + str.trim(), result: r, steps: [
      step("Ergebnis:", valTest(q, b, { prefix: q.d !== 1n, minSig: 6 }), r, "Schriftlich rechnen wie im Dezimalsystem, nur mit Übertrag bei " + b + ". Nebenrechnungen darfst du in eigene Zeilen schreiben, die prüfe ich auch."),
      step("Probe dezimal:", valTest(q, 10, { rel: true }), C.fmt(q, 10), "Zur Kontrolle alles ins Dezimalsystem umrechnen.")] };
  }

  /* ---------- Aufgabe lesen ---------- */
  const BASEWORD = { bin: 2, "binär": 2, binaer: 2, okt: 8, oktal: 8, oct: 8, dez: 10, dezimal: 10, dec: 10, hex: 16, hexadezimal: 16 };
  function bitsArg(s, n) {   // Bitmuster? (0b…, …_2, 0x… mit passender Länge, oder genau n Bit aus 0/1)
    const t = s.replace(/[\s.']/g, "");
    let m;
    if ((m = /^0b([01]+)$/i.exec(t)) || (m = /^([01]+)(?:_2|₂)$/.exec(t))) return m[1];
    if ((m = /^(?:0x|\$)([0-9a-f]+)$/i.exec(t)) || (m = /^([0-9a-f]+)(?:_16|₁₆)$/i.exec(t))) { if (!n || m[1].length * 4 === n) return BigInt("0x" + m[1]).toString(2).padStart(m[1].length * 4, "0"); }
    if (n && /^[01]+$/.test(t) && t.length === n) return t;
    return null;
  }
  const sci = s => String(s).trim().replace(/^([-+−]?\d+(?:[.,]\d+)?)e([-+−]?\d+)$/i, "$1 * 10^$2");   // 1e-40, 6,02E23
  const intArg = s => { const q = K().evalStr(s, 10); if (q.d !== 1n) throw new Error("Hier geht nur eine ganze Zahl."); return q.n; };
  const cache = new Map();
  function plan(task, defBase) {
    const key = defBase + "|" + task;
    if (cache.has(key)) return cache.get(key);
    const p = makePlan(task, defBase);
    if (cache.size > 40) cache.delete(cache.keys().next().value);
    cache.set(key, p);
    return p;
  }
  function makePlan(task, defBase) {
    const raw = String(task || "").trim(), t = raw.replace(/\s+/g, " ");
    if (!t) return null;
    try {
      let m;
      if ((m = /^(ieee(?:[\s-]*754)?|float|single|double|half|fp)\s*[-_]?\s*(16|32|64)?\s*(?:bit)?\s*:?\s+(.+)$/i.exec(t))) {
        const w = m[1].toLowerCase(), B = m[2] ? +m[2] : w === "double" ? 64 : w === "half" ? 16 : 32;
        const bits = bitsArg(m[3], B);
        if (bits) return bits.length === B ? ieeeDecode(bits, B) : { error: "Für IEEE 754 mit " + B + " Bit brauche ich genau " + B + " Bit (oder " + B / 4 + " Hexziffern)." };
        return ieeeEncode(K().evalStr(sci(m[3]), 10), B, m[3].trim());
      }
      if ((m = /^(zk|zweierkomplement|2k|k2|ek|einerkomplement|1k|k1|vb|vz|vorzeichen[- ]?betrag|betrag[- ]?vorzeichen)\s*[-_]?\s*(\d+)?\s*(?:bit)?\s*:?\s+(.+)$/i.exec(t))) {
        const w = m[1].toLowerCase(), kind = /^(zk|zwei|2k|k2)/.test(w) ? "zk" : /^(ek|einer|1k|k1)/.test(w) ? "ek" : "vb";
        const bits = bitsArg(m[3], m[2] ? +m[2] : 0);
        if (bits && m[2] && bits.length !== +m[2]) return { error: "Das Bitmuster hat " + bits.length + " Bit, die Aufgabe sagt " + m[2] + " Bit." };
        if (bits) return compDecode(kind, bits);
        const n = m[2] ? +m[2] : 8;
        if (n < 2 || n > 64) return { error: "Bitbreite 2 bis 64." };
        return compEncode(kind, n, intArg(m[3]));
      }
      if ((m = /^(?:exzess|excess|bias)\s*[-_]?\s*(\d+)\s*(?:\(?\s*(\d+)\s*bit\s*\)?)?\s*:?\s+(.+)$/i.exec(t))) {
        const k = +m[1], n = m[2] ? +m[2] : Math.max(2, (2 * k + 1).toString(2).length);
        const bits = bitsArg(m[3], n);
        return excess(k, n, bits ? { bits } : { int: intArg(m[3]) });
      }
      if ((m = /^bcd\s*:?\s+(.+)$/i.exec(t))) { const x = intArg(m[1]); if (x < 0n) return { error: "BCD nur für Zahlen ab 0." }; return bcd(x); }
      if ((m = /^gray(?:code)?\s*:?\s+(.+)$/i.exec(t))) { const x = intArg(m[1]); if (x < 0n) return { error: "Gray-Code nur für Zahlen ab 0." }; return gray(x); }
      if ((m = /^ascii\s*:?\s+(.+)$/i.exec(raw))) { const a = m[1].trim(); if (/^[„"'].[“"']$/.test(a)) return ascii({ char: a[1] }); if ([...a].length === 1 && !/\d/.test(a)) return ascii({ char: a }); return ascii({ int: intArg(a) }); }
      if ((m = /^horner\s*:?\s+(.+)$/i.exec(t))) { const toks = K().tokens(K().norm(m[1])), b = (toks.find(x => x.num && x.base) || {}).base || defBase; return convert(K().evalStr(m[1], b), b, 10, "horner"); }
      if ((m = /^(.+?)\s*(?:→|->|=>|\bin\b|\bnach\b|\bins\b)\s*(?:basis\s*|das\s*)?(\d{1,2}|[a-zä]+)(?:system)?\s*$/i.exec(t))) {
        const to = /^\d+$/.test(m[2]) ? +m[2] : BASEWORD[m[2].toLowerCase().replace(/system$/, "")];
        if (!to || to < 2 || to > 36) return { error: "Zielbasis „" + m[2] + "“ verstehe ich nicht (2 bis 36 oder bin, okt, dez, hex)." };
        const toks = K().tokens(K().norm(m[1])), from = (toks.find(x => x.num && x.base) || {}).base || defBase;
        if (from === to) return { error: "Das ist schon im " + K().sysName(to) + "." };
        return convert(K().evalStr(m[1], from), from, to);
      }
      const toks = K().tokens(K().norm(t));
      if (toks.some(x => x.op && x.op !== "(" && x.op !== ")") && toks.filter(x => x.num).length > 1) return arith(t, defBase);
      return { error: "Was soll ich damit machen? Schreib z. B. „" + t + " → 2“, „ieee32 " + t + "“ oder „zk8 " + t + "“." };
    } catch (e) { return { error: e.message || String(e) }; }
  }

  /* ---------- Zeilen gegen den Plan prüfen ---------- */
  const rx = new WeakMap();
  function labelRx(st) {
    if (!rx.has(st)) rx.set(st, new RegExp("^\\s*" + [...K().norm(st.label)].map(c => /\s/.test(c) ? "\\s*" : c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("") + "\\s*", "i"));
    return rx.get(st);
  }
  function checkStep(p, line, done) {
    const L = K().norm(line);
    for (let i = 0; i < p.steps.length; i++) {
      const st = p.steps[i], m = labelRx(st).exec(L);
      if (!m) continue;
      const ans = L.slice(m[0].length).trim();
      if (!ans) return { st: "info", msg: (i + 1) + "/" + p.steps.length + ": " + st.help, sol: st.sol, step: i };
      let r; try { r = st.test(ans); } catch (e) { r = bad(e.message || String(e)); }
      if (!r.ok) return { st: "bad", msg: r.msg, sol: st.sol, step: i };
      done.add(i);
      const last = i === p.steps.length - 1;
      return { st: "ok", msg: (r.msg ? r.msg.charAt(0).toUpperCase() + r.msg.slice(1) : "Richtig") + (last ? " – fertig!" : ""), step: i, next: last ? { kind: "finished" } : { kind: "step", label: p.steps[i + 1].label } };
    }
    return null;
  }

  /* ---------- Liste für die Hilfeleiste ---------- */
  const LIST = [
    ["Umrechnen", "Restverfahren (Dezimal → Basis)", "200 → 2", "200"],
    ["Umrechnen", "Horner-Schema (→ Dezimal)", "1011_2 → 10", "1011"],
    ["Umrechnen", "Nachkomma (mal Basis)", "0,375 → 2", "0,375"],
    ["Umrechnen", "Mit Nachkomma", "12,375 → 2", "12,375"],
    ["Umrechnen", "Binär → Hex (4er-Gruppen)", "11001000_2 → 16", "11001000"],
    ["Umrechnen", "Hex → Binär", "C8_16 → 2", "C8"],
    ["Rechnen", "Schriftlich im Binärsystem", "1011_2 + 110_2", "1011_2 + 110_2"],
    ["IEEE 754", "Dezimal → Single (32 Bit)", "ieee32 -6,625", "-6,625"],
    ["IEEE 754", "Dezimal → Double (64 Bit)", "ieee64 0,1", "0,1"],
    ["IEEE 754", "Dezimal → Half (16 Bit)", "ieee16 1,5", "1,5"],
    ["IEEE 754", "Bitmuster → Dezimal", "ieee32 0xC0D40000", "0xC0D40000"],
    ["Ganze Zahlen", "Zweierkomplement", "zk8 -9", "-9"],
    ["Ganze Zahlen", "Zweierkomplement → Dezimal", "zk8 11110111", "11110111"],
    ["Ganze Zahlen", "Einerkomplement", "ek8 -9", "-9"],
    ["Ganze Zahlen", "Vorzeichen-Betrag", "vb8 -9", "-9"],
    ["Ganze Zahlen", "Exzess-k (Bias)", "exzess127 5", "5"],
    ["Codes", "BCD", "bcd 47", "47"],
    ["Codes", "Gray-Code", "gray 13", "13"],
    ["Codes", "ASCII", "ascii A", "A"]
  ];
  return { plan, checkStep, LIST };
})();
