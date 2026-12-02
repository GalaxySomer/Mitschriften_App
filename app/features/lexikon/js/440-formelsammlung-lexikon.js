"use strict";

/* ================= Lexikon: eigene Begriffe und Definitionen ================= */
/* ================= Formelsammlung =================
   Formeln werden über das Lexikon verwaltet. „Anwenden“ sucht in der offenen Mitschrift
   nach Stellen, an denen alle Größen einer Formel eindeutig gegeben sind und das Ergebnis
   noch fehlt, und setzt dort Rechenweg bzw. Tabellenformeln ein. „Rückgängig“ nimmt das zurück. */
const Formel = (() => {
  /* ---------- Ausdrücke: Zerlegen, Rechnen, Ausgeben ---------- */
  const FN = { sqrt: ["Math.sqrt", "WURZEL", "√"], ln: ["Math.log", "LN", "ln"], log: ["Math.log10", "LOG10", "log"], lg: ["Math.log10", "LOG10", "lg"], exp: ["Math.exp", "EXP", "exp"], sin: ["Math.sin", "SIN", "sin"], cos: ["Math.cos", "COS", "cos"], tan: ["Math.tan", "TAN", "tan"], abs: ["Math.abs", "ABS", "abs"] };
  function tokenize(src) {
    const out = []; let i = 0; const s = String(src);
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      let m = s.slice(i).match(/^\d+(?:[.,]\d+)?/);
      if (m) { out.push({ t: "num", v: +m[0].replace(",", ".") }); i += m[0].length; continue; }
      m = s.slice(i).match(/^[A-Za-zÄÖÜäöüαβγδεηθλμπρστφωΔΩ][A-Za-zÄÖÜäöüß]*(?:_(?:\{[^}]*\}|[A-Za-z0-9]+))?'*/);
      if (m) { out.push({ t: "id", v: m[0].replace(/_\{([^}]*)\}/, "_$1") }); i += m[0].length; continue; }
      if ("+-*/^(),".includes(c)) { out.push({ t: "op", v: c }); i++; continue; }
      throw new Error("Zeichen „" + c + "“ nicht verstanden");
    }
    return out;
  }
  function parse(src) {
    const tk = tokenize(src); let p = 0;
    const peek = () => tk[p], eat = v => tk[p] && tk[p].t === "op" && tk[p].v === v ? (p++, true) : false;
    const startsPrim = t => t && (t.t === "num" || t.t === "id" || (t.t === "op" && t.v === "("));
    function add() { let a = mul(); for (;;) { if (eat("+")) a = { k: "bin", op: "+", a, b: mul() }; else if (eat("-")) a = { k: "bin", op: "-", a, b: mul() }; else return a; } }
    function mul() {
      let a = un();
      for (;;) {
        if (eat("*")) a = { k: "bin", op: "*", a, b: un() };
        else if (eat("/")) a = { k: "bin", op: "/", a, b: un() };
        else if (startsPrim(peek())) a = { k: "bin", op: "*", a, b: pow() };   // 2 r, 2(x+1)
        else return a;
      }
    }
    function un() { if (eat("-")) return { k: "neg", a: un() }; if (eat("+")) return un(); return pow(); }
    function pow() { const b = prim(); if (eat("^")) return { k: "bin", op: "^", a: b, b: un() }; return b; }
    function prim() {
      const t = tk[p++];
      if (!t) throw new Error("Ausdruck unvollständig");
      if (t.t === "num") return { k: "num", v: t.v };
      if (t.t === "id") {
        const f = t.v.toLowerCase();
        if (FN[f] && peek() && peek().v === "(") { p++; const a = add(); if (!eat(")")) throw new Error("Klammer fehlt"); return { k: "fn", f, a }; }
        if (t.v === "PI" || t.v === "pi" || t.v === "π") return { k: "pi" };
        return { k: "var", n: t.v };
      }
      if (t.v === "(") { const a = add(); if (!eat(")")) throw new Error("Klammer fehlt"); return a; }
      throw new Error("Ausdruck nicht verstanden");
    }
    const ast = add();
    if (p < tk.length) throw new Error("Ausdruck nicht verstanden");
    return ast;
  }
  function varsOf(ast, out = new Set()) { if (!ast) return out; if (ast.k === "var") out.add(ast.n); varsOf(ast.a, out); varsOf(ast.b, out); return out; }
  function ev(ast, v) {
    switch (ast.k) {
      case "num": return ast.v;
      case "pi": return Math.PI;
      case "var": { const x = v[ast.n]; if (typeof x !== "number" || !isFinite(x)) throw new Error("Wert fehlt: " + ast.n); return x; }
      case "neg": return -ev(ast.a, v);
      case "fn": return ({ sqrt: Math.sqrt, ln: Math.log, log: Math.log10, lg: Math.log10, exp: Math.exp, sin: Math.sin, cos: Math.cos, tan: Math.tan, abs: Math.abs })[ast.f](ev(ast.a, v));
      case "bin": { const a = ev(ast.a, v), b = ev(ast.b, v); return ast.op === "+" ? a + b : ast.op === "-" ? a - b : ast.op === "*" ? a * b : ast.op === "/" ? a / b : Math.pow(a, b); }
    }
    throw new Error("?");
  }
  const PREC = { "+": 1, "-": 1, "*": 2, "/": 2, "^": 3 };
  // Ausgabe: mode "sheet" (Tabellenformel), "text" (Rechenweg); leaf(name) liefert den Text für eine Größe
  function out(ast, leaf, mode, parent, right) {
    let s, pr = 9;
    switch (ast.k) {
      case "num": s = mode === "sheet" ? String(ast.v) : fmtNum(ast.v); break;
      case "pi": s = mode === "sheet" ? "PI()" : "π"; break;
      case "var": s = leaf(ast.n); if (/[\s+\-−·*/]/.test(s.trim().replace(/^-/, ""))) s = "(" + s + ")"; break;
      case "neg": s = "−" + out(ast.a, leaf, mode, { k: "neg" }, false); if (mode === "sheet") s = s.replace("−", "-"); pr = 2.5; break;
      case "fn": s = (mode === "sheet" ? FN[ast.f][1] : FN[ast.f][2]) + "(" + out(ast.a, leaf, mode) + ")"; break;
      case "bin": {
        pr = PREC[ast.op];
        const op = mode === "sheet" ? ast.op : ({ "+": " + ", "-": " − ", "*": " · ", "/": " / ", "^": "^" })[ast.op];
        let a = out(ast.a, leaf, mode, ast, false), b = out(ast.b, leaf, mode, ast, true);
        if (mode !== "sheet" && ast.op === "*" && ast.a.k === "num" && (ast.b.k === "var" || ast.b.k === "pi") && !/[()]/.test(b) && /^[A-Za-zπ]/.test(b)) s = a + " " + b;
        else s = a + op + b;
        if (mode !== "sheet" && ast.op === "^") s = a + "^" + b;
        break;
      }
    }
    if (parent && parent.k === "bin") {
      const pp = PREC[parent.op];
      if (pr < pp || (right && pr === pp && (parent.op === "-" || parent.op === "/" || parent.op === "^")) || (parent.op === "^" && !right && pr <= pp)) s = "(" + s + ")";
    }
    return s;
  }
  function fmtNum(v, unit) {
    if (!isFinite(v)) return String(v);
    const d = unit === "€" ? 2 : Math.abs(v) >= 100 ? 2 : 4;
    return v.toLocaleString("de-DE", { maximumFractionDigits: d });
  }
  // LaTeX aus einer Erklärungsbox in die einfache Schreibweise übersetzen
  function texToExpr(tex) {
    let s = String(tex).replace(/\\left|\\right/g, "").replace(/\\[,;:! ]/g, " ").replace(/\\(cdot|times|ast)/g, "*").replace(/\\div/g, "/")
      .replace(/\\pi\b/g, " PI ").replace(/\{,\}/g, ",").replace(/\\(text|mathrm|mathit|operatorname)\{([^{}]*)\}/g, "$2").replace(/\\%/g, "%").replace(/·|×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
    const arg = (str, i) => { if (str[i] !== "{") return [str[i], i + 1]; let d = 0, j = i; for (; j < str.length; j++) { if (str[j] === "{") d++; else if (str[j] === "}" && --d === 0) break; } return [str.slice(i + 1, j), j + 1]; };
    let guard = 0;
    for (;;) {
      if (++guard > 200) break;
      let i = s.search(/\\[dt]?frac/);
      if (i >= 0) { const k = s.indexOf("frac", i) + 4; const [a, j] = arg(s, k); const [b, j2] = arg(s, j); s = s.slice(0, i) + "((" + a + ")/(" + b + "))" + s.slice(j2); continue; }
      i = s.indexOf("\\sqrt");
      if (i >= 0) { let k = i + 5, n = null; if (s[k] === "[") { const e = s.indexOf("]", k); n = s.slice(k + 1, e); k = e + 1; } const [a, j] = arg(s, k); s = s.slice(0, i) + (n ? "((" + a + ")^(1/(" + n + ")))" : "sqrt(" + a + ")") + s.slice(j); continue; }
      break;
    }
    s = s.replace(/\^\{([^{}]*)\}/g, "^($1)").replace(/_\{([^{}]*)\}/g, "_$1").replace(/\\(sin|cos|tan|ln|log|exp)\b/g, "$1").replace(/[{}]/g, m => m === "{" ? "(" : ")").replace(/\\/g, "");
    return s.replace(/(\d),(\d)/g, "$1.$2");
  }
  // Rechentext („A = (AW − RW) / n“, „c = √(a² + b²)“) in die einfache Schreibweise
  const plainExpr = t => String(t).replace(/·|×|⋅/g, "*").replace(/÷|:/g, "/").replace(/−|–/g, "-").replace(/²/g, "^2").replace(/³/g, "^3").replace(/√\s*\(/g, "sqrt(").replace(/√\s*([A-Za-z0-9_]+)/g, "sqrt($1)").replace(/π/g, "PI").replace(/(\d),(\d)/g, "$1.$2").replace(/\s*[.;]\s*$/, "");

  /* ---------- Grundstock ---------- */
  // Größen: Symbol, Name, Stichwörter (Zeilen-/Spaltenköpfe und Text), Einheit, Prozent („frac“ = 4 % → 0,04; „num“ = 4 % → 4)
  const V = (sym, name, keys, unit, pct) => ({ sym, name, keys: keys ? keys.split(",").map(x => x.trim()).filter(Boolean) : [], unit: unit || "", pct: pct || "" });
  const AW = V("AW", "Anschaffungswert", "Anschaffungskosten,Anschaffungswert,Anschaffungspreis,Anschaffungsausgabe,Kapitaleinsatz", "€");
  const RW = V("RW", "Restwert", "Restwert,Liquidationserlös,Schrottwert,Resterlös", "€");
  const ND = V("n", "Nutzungsdauer", "Nutzungsdauer,Laufzeit", "Jahre");
  const ZS = V("i", "kalkulatorischer Zinssatz", "Kalkulatorischer Zinssatz,Kalk. Zinssatz,Zinssatz,Zinsfuß", "", "frac");
  const GW = V("G", "Gewinn", "Gewinn,Jahresgewinn,Gewinn pro Jahr", "€");
  const AB = V("A", "Abschreibung", "Abschreibung,Abschreibung/Jahr,Abschreibung pro Jahr,Kalkulatorische Abschreibung,AfA", "€");
  const F = (code, names, tex, text, res, expr, vars, extra) => Object.assign({ code, names: names.split(";"), tex, text, res, expr, vars }, extra || {});
  const BASE = [
    F("W", "Kalkulatorische Abschreibung;Lineare Abschreibung", "A = \\frac{AW - RW}{n}", "Gleichmäßiger jährlicher Wertverlust eines Anlageguts (lineare Abschreibung).", AB, "(AW - RW) / n", [AW, RW, ND]),
    F("W", "Kalkulatorische Zinsen", "Z = \\frac{AW + RW}{2} \\cdot i", "Entgangene Zinsen auf das durchschnittlich gebundene Kapital (Opportunitätskosten).", V("Z", "Kalkulatorische Zinsen", "Kalkulatorische Zinsen,Kalk. Zinsen,Zinskosten", "€"), "(AW + RW) / 2 * i", [AW, RW, ZS]),
    F("W", "Durchschnittlich gebundenes Kapital;Durchschnittlicher Kapitaleinsatz", "\\varnothing K = \\frac{AW + RW}{2}", "Kapital, das während der Nutzungsdauer im Durchschnitt im Anlagegut gebunden ist.", V("DK", "Durchschnittlich gebundenes Kapital", "Durchschnittlich gebundenes Kapital,Durchschnittlicher Kapitaleinsatz,Durchschnittskapital,gebundenes Kapital", "€"), "(AW + RW) / 2", [AW, RW]),
    F("W", "Gesamtkosten (Kostenvergleich);Kostenvergleichsrechnung", "K = A + Z + \\text{sonstige Kosten}", "Summe der jährlichen Kosten einer Alternative: Abschreibung, kalkulatorische Zinsen und laufende Kosten wie Wartung, Miete, Energie oder Personal. Die günstigste Alternative hat die niedrigsten Gesamtkosten.", V("K", "Gesamtkosten", "Gesamtkosten,Kosten gesamt,Gesamte Kosten,Jährliche Gesamtkosten,Summe der Kosten", "€"), "", [], { sum: /(kosten|miete|abschreibung|afa|zinsen|gebuhr|lizenz|energie|strom|personal|wartung|versicherung|instandhaltung|betrieb|leasing|pacht)/, sumNot: /(anschaffung|gesamt|restwert|zinssatz|stuck|erlos|umsatz|summe)/ }),
    F("W", "Stückkosten", "k = \\frac{K}{x}", "Kosten je produzierter Einheit.", V("k", "Stückkosten", "Stückkosten,Kosten pro Stück,Kosten je Stück", "€"), "K / x", [V("K", "Gesamtkosten", "Gesamtkosten,Kosten gesamt", "€"), V("x", "Menge", "Menge,Stückzahl,Ausbringungsmenge,Produktionsmenge,Absatzmenge", "Stück")]),
    F("W", "Gewinn", "G = E - K", "Erlöse abzüglich Kosten.", GW, "E - K", [V("E", "Erlöse", "Erlöse,Erlös,Umsatz,Umsatzerlöse", "€"), V("K", "Kosten", "Gesamtkosten,Kosten gesamt,Kosten", "€")]),
    F("W", "Rentabilität;Rentabilitätsrechnung", "R = \\frac{G}{\\frac{AW + RW}{2}} \\cdot 100", "Verzinsung des durchschnittlich gebundenen Kapitals in Prozent.", V("R", "Rentabilität", "Rentabilität,Rendite", "%"), "G / ((AW + RW) / 2) * 100", [GW, AW, RW]),
    F("W", "Amortisationszeit;Amortisationsdauer", "t_A = \\frac{AW - RW}{G + A}", "Zeit, bis das eingesetzte Kapital über die jährlichen Rückflüsse (Gewinn + Abschreibung) zurückgeflossen ist.", V("tA", "Amortisationszeit", "Amortisationszeit,Amortisationsdauer,Pay-off-Periode", "Jahre"), "(AW - RW) / (G + A)", [AW, RW, GW, AB]),
    F("W", "Kritische Menge;Break-even-Menge;Gewinnschwelle", "x_{krit} = \\frac{K_f}{p - k_v}", "Menge, ab der die Erlöse die Kosten decken (Gewinnschwelle).", V("xk", "Kritische Menge", "Kritische Menge,Break-even-Menge,Gewinnschwelle,Break-even-Point", "Stück"), "Kf / (p - kv)", [V("Kf", "Fixkosten", "Fixkosten,fixe Kosten", "€"), V("p", "Preis", "Verkaufspreis,Stückpreis,Preis pro Stück,Preis", "€"), V("kv", "variable Stückkosten", "Variable Stückkosten,variable Kosten pro Stück,variable Kosten je Stück", "€")]),
    F("W", "Deckungsbeitrag;Stückdeckungsbeitrag", "db = p - k_v", "Betrag je Stück, der nach Abzug der variablen Kosten zur Deckung der Fixkosten bleibt.", V("db", "Deckungsbeitrag", "Deckungsbeitrag,Stückdeckungsbeitrag,DB pro Stück", "€"), "p - kv", [V("p", "Preis", "Verkaufspreis,Stückpreis,Preis pro Stück,Preis", "€"), V("kv", "variable Stückkosten", "Variable Stückkosten,variable Kosten pro Stück,variable Kosten je Stück", "€")]),
    F("W", "Jahreszinsen;Zinsrechnung", "Z = \\frac{K \\cdot p \\cdot n}{100}", "Einfache Zinsen ohne Zinseszins für n Jahre.", V("Z", "Zinsen", "Zinsen,Zinsertrag,Jahreszinsen", "€"), "K * p * n / 100", [V("K", "Kapital", "Kapital,Anfangskapital,Darlehen,Kreditbetrag,Guthaben", "€"), V("p", "Zinssatz", "Zinssatz,Zinsfuß", "%", "num"), V("n", "Jahre", "Laufzeit,Anlagedauer,Jahre", "Jahre")]),
    F("W", "Tageszinsen", "Z = \\frac{K \\cdot p \\cdot t}{100 \\cdot 360}", "Zinsen für t Tage (kaufmännisch, 360 Zinstage).", V("Z", "Zinsen", "Zinsen,Tageszinsen", "€"), "K * p * t / (100 * 360)", [V("K", "Kapital", "Kapital,Anfangskapital,Darlehen,Kreditbetrag,Guthaben", "€"), V("p", "Zinssatz", "Zinssatz,Zinsfuß", "%", "num"), V("t", "Tage", "Zinstage,Tage,Anlagedauer in Tagen", "Tage")]),
    F("W", "Zinseszins;Endkapital", "K_n = K_0 \\cdot \\left(1 + \\frac{p}{100}\\right)^n", "Kapital nach n Jahren mit Zinseszins.", V("Kn", "Endkapital", "Endkapital,Endwert,Kapital nach n Jahren", "€"), "K0 * (1 + p / 100) ^ n", [V("K0", "Anfangskapital", "Anfangskapital,Startkapital,Barwert,Anlagebetrag", "€"), V("p", "Zinssatz", "Zinssatz,Zinsfuß", "%", "num"), V("n", "Jahre", "Laufzeit,Anlagedauer,Jahre", "Jahre")]),
    F("W", "Barwert;Abzinsung", "K_0 = \\frac{K_n}{\\left(1 + \\frac{p}{100}\\right)^n}", "Heutiger Wert eines künftigen Betrags (Abzinsung).", V("K0", "Barwert", "Barwert,Gegenwartswert", "€"), "Kn / (1 + p / 100) ^ n", [V("Kn", "Endkapital", "Endkapital,Endwert,künftiger Betrag", "€"), V("p", "Zinssatz", "Zinssatz,Zinsfuß,Kalkulationszinssatz", "%", "num"), V("n", "Jahre", "Laufzeit,Jahre", "Jahre")]),
    F("W", "Prozentwert;Prozentrechnung", "W = \\frac{G \\cdot p}{100}", "Anteil am Grundwert bei einem Prozentsatz p.", V("W", "Prozentwert", "Prozentwert,Anteil", ""), "G * p / 100", [V("G", "Grundwert", "Grundwert,Gesamtwert", ""), V("p", "Prozentsatz", "Prozentsatz", "%", "num")]),
    F("M", "Satz des Pythagoras", "c = \\sqrt{a^2 + b^2}", "Im rechtwinkligen Dreieck: Die Hypotenuse c ergibt sich aus den Katheten a und b (a² + b² = c²).", V("c", "Hypotenuse", "Hypotenuse", ""), "sqrt(a^2 + b^2)", [V("a", "Kathete a", "Kathete a", ""), V("b", "Kathete b", "Kathete b", "")]),
    F("M", "Kreisfläche;Flächeninhalt Kreis", "A = \\pi \\cdot r^2", "Flächeninhalt eines Kreises mit Radius r.", V("A", "Kreisfläche", "Kreisfläche,Flächeninhalt des Kreises", ""), "PI * r^2", [V("r", "Radius", "Radius", "")]),
    F("M", "Kreisumfang", "U = 2 \\pi r", "Umfang eines Kreises mit Radius r.", V("U", "Umfang", "Kreisumfang,Umfang", ""), "2 * PI * r", [V("r", "Radius", "Radius", "")]),
    F("M", "Dreiecksfläche;Flächeninhalt Dreieck", "A = \\frac{g \\cdot h}{2}", "Flächeninhalt eines Dreiecks aus Grundseite g und zugehöriger Höhe h.", V("A", "Dreiecksfläche", "Dreiecksfläche,Flächeninhalt des Dreiecks", ""), "g * h / 2", [V("g", "Grundseite", "Grundseite", ""), V("h", "Höhe", "Höhe", "")]),
    F("M", "Zylindervolumen;Volumen Zylinder", "V = \\pi r^2 h", "Volumen eines Zylinders mit Radius r und Höhe h.", V("V", "Volumen", "Zylindervolumen,Volumen", ""), "PI * r^2 * h", [V("r", "Radius", "Radius", ""), V("h", "Höhe", "Höhe", "")]),
    F("M", "Steigung;Steigung einer Geraden", "m = \\frac{y_2 - y_1}{x_2 - x_1}", "Steigung der Geraden durch die Punkte (x₁ | y₁) und (x₂ | y₂).", V("m", "Steigung", "Steigung", ""), "(y_2 - y_1) / (x_2 - x_1)", [V("x_1", "x₁", "", ""), V("y_1", "y₁", "", ""), V("x_2", "x₂", "", ""), V("y_2", "y₂", "", "")]),
    F("M", "Abstand zweier Punkte", "d = \\sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2}", "Länge der Strecke zwischen (x₁ | y₁) und (x₂ | y₂).", V("d", "Abstand", "Abstand,Entfernung", ""), "sqrt((x_2 - x_1)^2 + (y_2 - y_1)^2)", [V("x_1", "x₁", "", ""), V("y_1", "y₁", "", ""), V("x_2", "x₂", "", ""), V("y_2", "y₂", "", "")]),
    F("M", "Mitternachtsformel;abc-Formel", "x_{1,2} = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}", "Lösungen der quadratischen Gleichung ax² + bx + c = 0. Ist die Diskriminante b² − 4ac negativ, gibt es keine reelle Lösung.", null, "", [], { lookup: true }),
    F("M", "p-q-Formel", "x_{1,2} = -\\frac{p}{2} \\pm \\sqrt{\\left(\\frac{p}{2}\\right)^2 - q}", "Lösungen der quadratischen Gleichung in Normalform x² + px + q = 0.", null, "", [], { lookup: true }),
    F("M", "Erwartungswert (Binomialverteilung)", "\\mu = n \\cdot p", "Erwartungswert einer binomialverteilten Zufallsgröße mit n Versuchen und Trefferwahrscheinlichkeit p.", V("mu", "Erwartungswert", "Erwartungswert", ""), "n * p", [V("n", "Anzahl der Versuche", "Anzahl der Versuche,Versuche,Stichprobengröße", ""), V("p", "Trefferwahrscheinlichkeit", "Trefferwahrscheinlichkeit,Erfolgswahrscheinlichkeit", "", "frac")]),
    F("M", "Standardabweichung (Binomialverteilung)", "\\sigma = \\sqrt{n \\cdot p \\cdot (1 - p)}", "Streuung einer binomialverteilten Zufallsgröße.", V("sigma", "Standardabweichung", "Standardabweichung", ""), "sqrt(n * p * (1 - p))", [V("n", "Anzahl der Versuche", "Anzahl der Versuche,Versuche,Stichprobengröße", ""), V("p", "Trefferwahrscheinlichkeit", "Trefferwahrscheinlichkeit,Erfolgswahrscheinlichkeit", "", "frac")]),
    F("M", "Laplace-Wahrscheinlichkeit", "P(E) = \\frac{\\text{günstige}}{\\text{mögliche}}", "Wahrscheinlichkeit bei gleich wahrscheinlichen Ergebnissen.", V("P", "Wahrscheinlichkeit", "Wahrscheinlichkeit", ""), "g / m", [V("g", "günstige Ergebnisse", "günstige Ergebnisse,Anzahl günstiger Ergebnisse", ""), V("m", "mögliche Ergebnisse", "mögliche Ergebnisse,Anzahl möglicher Ergebnisse", "")]),
    F("I", "Speicherbedarf Rastergrafik;Speicherbedarf Bild", "S = \\frac{B \\cdot H \\cdot F}{8}", "Speicherbedarf eines unkomprimierten Bildes in Byte: Breite × Höhe (Pixel) × Farbtiefe (Bit) / 8.", V("S", "Speicherbedarf", "Speicherbedarf,Dateigröße,Speichergröße", "Byte"), "B * H * F / 8", [V("B", "Breite", "Breite", "Pixel"), V("H", "Höhe", "Höhe", "Pixel"), V("F", "Farbtiefe", "Farbtiefe", "Bit")]),
    F("I", "Speicherbedarf Audio", "S = \\frac{f \\cdot b \\cdot k \\cdot t}{8}", "Speicherbedarf unkomprimierter Audiodaten in Byte: Abtastrate (Hz) × Abtasttiefe (Bit) × Kanäle × Dauer (s) / 8.", V("S", "Speicherbedarf", "Speicherbedarf,Dateigröße,Speichergröße", "Byte"), "f * b * k * t / 8", [V("f", "Abtastrate", "Abtastrate,Samplingrate,Abtastfrequenz", "Hz"), V("b", "Abtasttiefe", "Abtasttiefe,Bittiefe,Auflösung", "Bit"), V("k", "Kanäle", "Kanäle,Kanalanzahl,Anzahl der Kanäle", ""), V("t", "Dauer", "Dauer,Spieldauer,Länge in Sekunden", "s")]),
    F("I", "Übertragungszeit", "t = \\frac{D}{r}", "Dauer einer Übertragung: Datenmenge geteilt durch Datenrate (beide in derselben Einheit, z. B. Bit und Bit/s).", V("t", "Übertragungszeit", "Übertragungszeit,Übertragungsdauer,Downloadzeit", "s"), "D / r", [V("D", "Datenmenge", "Datenmenge", ""), V("r", "Datenrate", "Datenrate,Übertragungsrate,Bandbreite", "")]),
    F("I", "Anzahl Hosts im Subnetz;Hostanzahl", "H = 2^{32 - s} - 2", "Nutzbare IPv4-Adressen in einem Subnetz mit Präfixlänge s (ohne Netz- und Broadcastadresse).", V("H", "Anzahl Hosts", "Anzahl Hosts,Hostanzahl,nutzbare Adressen", ""), "2 ^ (32 - s) - 2", [V("s", "Präfixlänge", "Präfixlänge,Präfix,Subnetzpräfix", "")]),
    F("D", "Anzahl darstellbarer Werte;Zustände mit n Bit", "N = 2^n", "Mit n Bit lassen sich 2ⁿ verschiedene Werte darstellen (0 bis 2ⁿ − 1).", V("N", "Anzahl Werte", "Anzahl darstellbarer Werte,Anzahl der Zustände,Anzahl Werte", ""), "2 ^ n", [V("n", "Anzahl Bits", "Anzahl Bits,Bitanzahl,Wortbreite", "Bit")]),
    F("D", "Ohmsches Gesetz", "U = R \\cdot I", "Spannung, Widerstand und Stromstärke hängen über U = R · I zusammen.", V("U", "Spannung", "Spannung", "V"), "R * I", [V("R", "Widerstand", "Widerstand", "Ω"), V("I", "Stromstärke", "Stromstärke,Strom", "A")]),
    F("D", "Elektrische Leistung", "P = U \\cdot I", "Leistung aus Spannung und Stromstärke.", V("P", "Leistung", "Leistung,elektrische Leistung", "W"), "U * I", [V("U", "Spannung", "Spannung", "V"), V("I", "Stromstärke", "Stromstärke,Strom", "A")]),
    F("D", "Frequenz;Periodendauer", "f = \\frac{1}{T}", "Frequenz als Kehrwert der Periodendauer.", V("f", "Frequenz", "Frequenz,Taktfrequenz", "Hz"), "1 / T", [V("T", "Periodendauer", "Periodendauer,Periode,Taktperiode", "s")]),
    F("D", "Reihenschaltung von Widerständen", "R_{ges} = R_1 + R_2", "Gesamtwiderstand zweier in Reihe geschalteter Widerstände.", V("Rges", "Gesamtwiderstand", "Gesamtwiderstand,Ersatzwiderstand", "Ω"), "R_1 + R_2", [V("R_1", "R₁", "", "Ω"), V("R_2", "R₂", "", "Ω")]),
    F("D", "Parallelschaltung von Widerständen", "R_{ges} = \\frac{R_1 \\cdot R_2}{R_1 + R_2}", "Gesamtwiderstand zweier parallel geschalteter Widerstände.", V("Rges", "Gesamtwiderstand", "Gesamtwiderstand,Ersatzwiderstand", "Ω"), "R_1 * R_2 / (R_1 + R_2)", [V("R_1", "R₁", "", "Ω"), V("R_2", "R₂", "", "Ω")]),
    F("D", "Ausführungszeit;Rechenzeit aus Takten", "t = \\frac{n}{f}", "Zeit für n Taktzyklen bei der Taktfrequenz f.", V("t", "Ausführungszeit", "Ausführungszeit,Rechenzeit,Laufzeit", "s"), "n / f", [V("n", "Taktzyklen", "Taktzyklen,Anzahl Takte,Takte", ""), V("f", "Taktfrequenz", "Taktfrequenz", "Hz")]),
  ];
  BASE.forEach((f, i) => { f.id = "f" + i; f.base = true; if (f.expr) f.ast = parse(f.expr); });
  // bekannte Bedeutungen von Symbolen (für eigene Formeln ohne Erklärung)
  const SYM = new Map();
  BASE.forEach(f => f.vars.concat(f.res ? [f.res] : []).forEach(v => { if (v.keys.length && !SYM.has(v.sym)) SYM.set(v.sym, v); }));
  [["A0", AW], ["AK", AW], ["L", RW], ["ND", ND], ["N", ND], ["p", V("p", "Zinssatz", "Zinssatz,Zinsfuß", "%", "num")]].forEach(([s, v]) => { if (!SYM.has(s)) SYM.set(s, Object.assign({}, v, { sym: s })); });

  /* ---------- Formel aus einem Lexikon-Eintrag ---------- */
  const looksEq = t => /(^|[\s(])[A-Za-zÄÖÜäöüαβγδεημπσφωΔ][\wÄÖÜäöü']*\s*=\s*[^=\n]*[+\-−*/·^²√()]/.test(t);
  function isFormulaDef(d) { return !!(d.formula || (d.html && /data-tex=/.test(d.html)) || looksEq(d.def || "")); }
  function fromDef(d, term, alt) {
    if (d.formula) return d.formula;
    if (d._fx !== undefined) return d._fx;
    let tex = "", exprSrc = "", resSym = "";
    const texs = [...String(d.html || "").matchAll(/data-tex="([^"]*)"/g)].map(m => m[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"'));
    try {
      if (texs.length) {
        tex = texs.sort((a, b) => b.length - a.length)[0];
        const parts = tex.split("=");
        exprSrc = texToExpr(parts[parts.length - 1]);
        if (parts.length > 1) resSym = texToExpr(parts[parts.length - 2]).trim();
      } else {
        const m = String(d.def || "").match(/(^|[\s(])([A-Za-zÄÖÜäöüαβγδεημπσφωΔ][\wÄÖÜäöü']*)\s*=\s*([^=\n]+)/);
        if (m) { resSym = m[2]; exprSrc = plainExpr(m[3]); tex = m[2] + " = " + m[3].trim(); }
      }
    } catch (e) {}
    let f = { id: "o:" + (d.id || d.bid || fold(term)), own: true, names: [term].concat(alt || []), tex, text: lexPlain(String(d.html || "").replace(/<span[^>]*data-tex="[^"]*"[^>]*>(<\/span>)?/g, "")) || d.def || "", vars: [], res: null, ast: null, err: "" };
    try {
      f.ast = parse(exprSrc);
      const txt = d.def || "";
      f.vars = [...varsOf(f.ast)].map(sym => {
        // Bedeutung aus dem Text („AW = Anschaffungswert“, „RW: Restwert“, „Anschaffungswert (AW)“)
        const e = sym.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const m = txt.match(new RegExp("(?:^|[\\s,;(])" + e + "\\s*(?:=|:|…|\\.\\.\\.|–|-)\\s*([A-ZÄÖÜa-zäöü][\\wäöüÄÖÜß\\- ]{2,40}?)(?=[,;.)\\n]|$)")) || txt.match(new RegExp("([A-ZÄÖÜ][\\wäöüÄÖÜß\\-]{2,40})\\s*\\(" + e + "\\)"));
        const known = SYM.get(sym);
        if (m && !/^\d/.test(m[1])) { const name = m[1].trim(); return Object.assign({}, known || V(sym, name, "", ""), { sym, name, keys: [name].concat(known ? known.keys : []) }); }
        if (known) return Object.assign({}, known, { sym });
        return V(sym, sym, "", "");
      });
      const rs = resSym && /^[A-Za-zÄÖÜäöüαβγδεημπσφωΔ][\wÄÖÜäöü']*$/.test(resSym) ? resSym : "Erg";
      f.res = V(rs, term, [term].concat(alt || []).join(","), (SYM.get(rs) || {}).unit || "");
    } catch (e) { f.ast = null; f.err = exprSrc ? "Die Formel konnte nicht gelesen werden." : ""; }
    d._fx = f.ast || f.tex ? f : null;
    return d._fx;
  }
  const canApply = f => !!(f && !f.lookup && f.res && (f.ast || f.sum));

  /* ---------- Werte im Dokument finden ---------- */
  const NUM = "(-?\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?|-?\\d+(?:[.,]\\d+)?)";
  const inflect = "(?:e|en|er|es|s|n|ns)?";
  const reEsc = t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  const isSym = k => k.length <= 3 && !/\s/.test(k) || /_/.test(k);
  function keyRes(q) { return q.keys.filter(k => k && !isSym(k)).map(k => new RegExp("(?<![\\p{L}\\p{N}])" + reEsc(fold(k)) + inflect + "(?![\\p{L}\\p{N}])", "gu")); }
  function symRe(q) { return new RegExp("(?<![\\p{L}\\p{N}_])" + reEsc(q.sym) + "\\s*(?:=|:)\\s*" + NUM + "\\s*(%|prozent)?", "gu"); }
  // Füllwörter zwischen Stichwort und Zahl
  const FILL = /^[\s:=(),\-–]*(?:\(?[A-Za-zÄÖÜ_0-9]{1,4}\)?)?[\s:=,]*(?:(?:der|des|f[uü]r (?:die|den|das))\s+[A-ZÄÖÜ][\wäöüß-]*(?:\s+[A-Z0-9]{1,2})?\s*)?(?:betr[aä]gt|betragen|von|in h[oö]he von|liegt bei|lag bei|i\.\s?h\.\s?v\.|mit|ist|sind|je|pro jahr|j[aä]hrlich|ca\.|rund|insgesamt)?[\s:=,]*(?:€|eur|euro|\$)?\s*$/i;
  function valuesIn(text, q, otherRes) {
    const ft = fold(text), found = [];
    keyRes(q).forEach(re => {
      re.lastIndex = 0; let m;
      while ((m = re.exec(ft))) {
        const end = m.index + m[0].length;
        let tail = text.slice(end, end + 48);
        const cut = tail.search(/\n|;|\.\s|\.$/); if (cut >= 0) tail = tail.slice(0, cut);
        const nm = tail.match(new RegExp(NUM + "\\s*(%|prozent)?", "i")); if (!nm) continue;
        const pre = tail.slice(0, nm.index);
        if (!FILL.test(pre)) continue;
        if (otherRes.some(r => { r.lastIndex = 0; return r.test(fold(pre)); })) continue;
        found.push({ v: Sheet.parseNum(nm[1]), pct: !!nm[2], at: end + nm.index, len: nm[0].length, raw: nm[0].trim() });
      }
    });
    if (q.sym && (isSym(q.sym) || q.keys.length === 0)) { const re = symRe(q); let m; while ((m = re.exec(text))) found.push({ v: Sheet.parseNum(m[1]), pct: !!m[2], at: m.index + m[0].length - m[1].length, len: m[1].length, raw: m[0].split(/=|:/).pop().trim() }); }
    return found.filter(x => x.v !== null);
  }
  const normPct = (q, x) => q.pct === "frac" ? (x.pct || x.v > 1 ? x.v / 100 : x.v) : x.v;
  // eindeutiger Wert einer Größe im Abschnitt (mehrere verschiedene Werte → mehrdeutig)
  function uniqueVal(list) { const vals = [...new Set(list.map(x => x.v))]; return vals.length === 1 ? list[0] : vals.length ? "ambig" : null; }

  /* Tabellen: Beschriftungen in der ersten Spalte (Fälle = Spalten) oder in der ersten Zeile (Fälle = Zeilen) */
  function labelScore(label, q) {
    const L = fold(String(label || "")).replace(/\s+/g, " ").trim(); if (!L) return 0;
    let best = 0;
    q.keys.forEach(k => {
      const kf = fold(k).replace(/\s+/g, " ").trim();
      if (L === kf) best = Math.max(best, 1000 + kf.length);
      else if (!isSym(k) && new RegExp("(?<![\\p{L}\\p{N}])" + reEsc(kf) + inflect + "(?![\\p{L}\\p{N}])", "u").test(L)) best = Math.max(best, 100 + kf.length);
    });
    const raw = String(label).trim();
    if (q.sym && (raw === q.sym || new RegExp("\\(" + reEsc(q.sym) + "\\)\\s*$").test(raw) || new RegExp("^" + reEsc(q.sym) + "\\s*(\\(|in\\b|$)").test(raw))) best = Math.max(best, 500);
    return best;
  }
  const plainCell = h => { const d = document.createElement("div"); d.innerHTML = h || ""; return d.textContent.replace(/ /g, " ").trim(); };
  const EMPTY = t => t === "" || t === "?";
  const NA = t => /^[-–—]$|^n\.\s?a\.?$|^entf/i.test(t);
  function tableCases(rowsHtml, f) {
    const grid = rowsHtml.map(r => r.map(plainCell)), raw = rowsHtml.map(r => r.map(c => { const t = plainCell(c); return t; }));
    const R = grid.length, C = R ? grid[0].length : 0; if (R < 2 || C < 2) return null;
    const qs = f.sum ? [f.res] : f.vars.concat([f.res]);
    const tryOri = (byRow) => {
      const n = byRow ? R : C, labelAt = i => byRow ? grid[i][0] : grid[0][i];
      const pos = new Map();
      for (const q of qs) {
        let best = 0, at = -1, tie = false;
        for (let i = 1; i < n; i++) { const s = labelScore(labelAt(i), q); if (s > best) { best = s; at = i; tie = false; } else if (s && s === best) tie = true; }
        if (best && tie) return { amb: q.name };
        if (best) pos.set(q, at);
      }
      // eine Zeile darf nur einer Größe gehören (die mit dem besten Treffer)
      const used = new Map();
      for (const [q, i] of pos) { const s = labelScore(labelAt(i), q); const o = used.get(i); if (!o || s > o.s) used.set(i, { q, s }); }
      for (const [q, i] of [...pos]) if (used.get(i).q !== q) pos.delete(q);
      return { byRow, pos, labelAt, n };
    };
    const a = tryOri(true), b = tryOri(false);
    const cnt = o => o.pos ? [...o.pos.keys()].filter(q => q !== f.res).length + (o.pos.has(f.res) ? .5 : 0) : -1;
    const o = cnt(a) >= cnt(b) ? a : b;
    if (!o.pos) return { amb: o.amb };
    return Object.assign(o, { grid, raw, R, C });
  }

  /* ---------- Anwenden ---------- */
  const hist = new Map();   // Formel-ID → Liste von Anwendungen { path, ops }
  const lastMsg = new Map();
  function cellRef(r, c) { return Sheet.colName(c) + (r + 1); }
  function solveFor(fn, target) {
    const g = x => { try { return fn(x) - target; } catch (e) { return NaN; } };
    for (const x0 of [1, 10, 100, 0.5, 1000, 0.01, 5, 50]) {
      let a = x0, b = x0 * 1.1 + 0.1, fa = g(a), fb = g(b);
      for (let k = 0; k < 80 && isFinite(fa) && isFinite(fb); k++) {
        if (Math.abs(fb) < 1e-10 * Math.max(1, Math.abs(target))) return b;
        if (fb === fa) break;
        const c = b - fb * (b - a) / (fb - fa); a = b; fa = fb; b = c; fb = g(b);
      }
      if (isFinite(fb) && Math.abs(fb) < 1e-8 * Math.max(1, Math.abs(target))) return b;
    }
    return null;
  }
  function stepsHtml(f, given, solvedSym, value) {
    const u = q => q.unit && q.unit !== "%" ? " " + q.unit : q.unit === "%" ? " %" : "";
    const show = (q, v) => q.pct === "frac" ? fmtNum(v * 100) + " %" : q.pct === "num" ? fmtNum(v) + " %" : fmtNum(v, q.unit) + u(q);
    const vals = {}; f.vars.forEach(q => { vals[q.sym] = given[q.sym]; });
    const RS = f.res.sym === "Erg" ? f.res.name : f.res.sym;
    const lines = [];
    if (f.tex) lines.push('<div><span class="fx" data-tex="' + esc(f.tex) + '"></span></div>');
    lines.push("<div>Gegeben: " + f.vars.filter(q => q.sym !== solvedSym).map(q => esc(q.name + " (" + q.sym + ") = " + show(q, given[q.sym]))).join(", ") + (solvedSym ? ", " + esc(f.res.name + " = " + show(f.res, given.__res)) : "") + "</div>");
    if (!solvedSym) {
      const sym = out(f.ast, n => n, "text"), num = out(f.ast, n => { const q = f.vars.find(x => x.sym === n); return q.pct === "frac" ? fmtNum(vals[n]) : fmtNum(vals[n]); }, "text");
      lines.push("<div>" + esc(RS + " = " + sym) + "</div>");
      lines.push("<div>" + esc(RS + " = " + num) + "</div>");
      lines.push("<div><b>" + esc((RS === f.res.name ? "" : f.res.name + ": ") + RS + " = " + fmtNum(value, f.res.unit) + u(f.res)) + "</b></div>");
    } else {
      const q = f.vars.find(x => x.sym === solvedSym);
      lines.push("<div>" + esc("Gesucht: " + q.name + " (" + q.sym + "). Die Formel " + RS + " = " + out(f.ast, n => n, "text") + " wird nach " + q.sym + " aufgelöst.") + "</div>");
      lines.push("<div><b>" + esc(q.name + ": " + q.sym + " = " + show(q, value)) + "</b></div>");
    }
    return lines.join("");
  }
  // Tabelle: Formeln in die freien Ergebniszellen schreiben
  function applyTable(el, f, rep) {
    const data = el._getData();
    const T = tableCases(data.rows, f); if (!T) return null;
    if (T.amb) { rep.notes.push("Tabelle übersprungen: „" + T.amb + "“ ist mehrdeutig beschriftet."); return null; }
    const { byRow, pos, grid, R, C } = T;
    const resAt = pos.get(f.res);
    const missingVars = f.sum ? [] : f.vars.filter(q => !pos.has(q));
    if (!f.sum && missingVars.length) return null;
    const val = Sheet.sheet(data.rows.map(r => r.map(c => { const t = plainCell(c); return t; })));
    const cases = []; for (let k = 1; k < (byRow ? C : R); k++) cases.push(k);
    const cell = (li, k) => byRow ? [li, k] : [k, li];
    const isNum = (r, c) => typeof val(r, c) === "number";
    const rows = data.rows.map(r => r.slice());
    let newLine = -1, changed = 0;
    const ensureLine = () => {
      if (resAt !== undefined) return resAt;
      if (newLine >= 0) return newLine;
      if (byRow) { rows.push(Array.from({ length: C }, (_, c) => c === 0 ? esc(f.res.name) : "")); newLine = rows.length - 1; if (data.sty) data.sty.push(Array.from({ length: C }, () => 0)); if (data.rowH) data.rowH.push(null); }
      else { rows.forEach((r, i) => r.push(i === 0 ? esc(f.res.name) : "")); newLine = C; if (data.sty) data.sty.forEach(r => r.push(0)); if (data.colW) data.colW.push(null); }
      return newLine;
    };
    for (const k of cases) {
      const caseName = byRow ? grid[0][k] : grid[k][0];
      if (resAt !== undefined) { const [r, c] = cell(resAt, k); const t = grid[r][c]; if (!EMPTY(t)) { if (!NA(t)) rep.done++; continue; } }
      let formula;
      if (f.sum) {
        const parts = [];
        const n = byRow ? R : C;
        for (let li = 1; li < n; li++) {
          if (li === resAt) continue;
          const lab = fold(byRow ? grid[li][0] : grid[0][li]);
          if (!f.sum.test(lab) || f.sumNot.test(lab)) continue;
          const [r, c] = cell(li, k); if (isNum(r, c)) parts.push(cellRef(r, c));
        }
        if (parts.length < 2) continue;
        formula = "=" + parts.join("+");
      } else {
        const refs = {}; let ok = true;
        for (const q of f.vars) {
          const [r, c] = cell(pos.get(q), k);
          if (!isNum(r, c)) { ok = false; break; }
          const t = grid[r][c], v = val(r, c), pc = /%\s*$/.test(t);
          let ref = cellRef(r, c);
          if (q.pct === "frac" && !pc && v > 1) ref = ref + "/100";
          if (q.pct === "num" && pc) ref = ref + "*100";
          refs[q.sym] = ref;
        }
        if (!ok) continue;
        formula = "=" + out(f.ast, n => refs[n], "sheet");
      }
      const li = ensureLine(); const [r, c] = cell(li, k);
      rows[r][c] = esc(formula); changed++;
      rep.items.push("Tabelle, " + (caseName || "Spalte " + Sheet.colName(c)));
    }
    if (!changed) return null;
    const nd = Object.assign({}, data, { rows });
    const ne = makeBlock(nd); el.replaceWith(ne); scheduleSave();
    return { type: "replace", el: ne, data };
  }
  // Text: Abschnitt (Block), in dem alle Größen eindeutig vorkommen
  function applyText(el, f, rep) {
    if (f.sum || !f.ast) return null;
    const d = el._getData();
    if (d.type === "define" && (d.kind === "gesetz" || /^Rechenweg\b/.test(d.term || ""))) return null;
    const text = (d.type === "define" ? (d.term || "") + "\n" : "") + lexPlain(d.html || "");
    if (!text.trim()) return null;
    const otherOf = q => [f.res].concat(f.vars).filter(x => x !== q).flatMap(keyRes);
    const resVals = valuesIn(text, f.res, otherOf(f.res));
    const got = {}, missing = [];
    for (const q of f.vars) {
      const u = uniqueVal(valuesIn(text, q, otherOf(q)));
      if (u === "ambig") { rep.notes.push("Ein Abschnitt enthält mehrere Werte für „" + q.name + "“ und wurde übersprungen."); return null; }
      if (u) got[q.sym] = normPct(q, u); else missing.push(q);
    }
    // schon ausgerechnet? (Ergebnis steht schon im Abschnitt oder direkt darunter)
    const steps = []; for (let nx = el.nextElementSibling; nx && nx._getData; nx = nx.nextElementSibling) { const nd = nx._getData(); if (nd.type !== "define" || !/^Rechenweg: /.test(nd.term || "")) break; steps.push(nd.term.slice(11)); }
    const hasStep = steps.includes(f.res.name) || f.vars.some(q => steps.includes(q.name));
    if (!missing.length) {
      if (resVals.length || hasStep) { rep.done++; return null; }
      if (Object.keys(got).length < Math.min(2, f.vars.length)) return null;
      let value; try { value = ev(f.ast, got); } catch (e) { return null; }
      if (!isFinite(value)) { rep.notes.push("Division durch null in einem Abschnitt."); return null; }
      const ne = insertBlockAfter(el, { type: "define", kind: "bsp", term: "Rechenweg: " + f.res.name, html: stepsHtml(f, got, null, value) });
      rep.items.push("Text: " + f.res.name + " = " + fmtNum(value, f.res.unit));
      return { type: "insert", el: ne };
    }
    // genau eine Größe fehlt, das Ergebnis ist gegeben: nach ihr auflösen
    if (missing.length === 1 && f.vars.length >= 2 && !hasStep) {
      const r = uniqueVal(resVals); if (!r || r === "ambig") return null;
      if (Object.keys(got).length < 1) return null;
      const q = missing[0], target = normPct(f.res, r);
      const x = solveFor(v => ev(f.ast, Object.assign({}, got, { [q.sym]: v })), target);
      if (x === null) return null;
      const ne = insertBlockAfter(el, { type: "define", kind: "bsp", term: "Rechenweg: " + q.name, html: stepsHtml(f, Object.assign({}, got, { __res: target }), q.sym, x) });
      rep.items.push("Text: " + q.name + " = " + fmtNum(x, q.unit));
      return { type: "insert", el: ne };
    }
    return null;
  }
  function apply(f) {
    const rep = { items: [], notes: [], done: 0 };
    if (!canApply(f)) return { msg: "Diese Formel ist nur zum Nachschlagen gedacht." };
    if (document.body.dataset.mode !== "doc" || !current) return { msg: "Öffne zuerst die Mitschrift, in der die Formel angewendet werden soll." };
    const unknown = f.vars.filter(q => !q.keys.length && !q.sym);
    if (unknown.length) return { msg: "Unbekannte Größen: " + unknown.map(q => q.sym).join(", ") };
    const ops = [];
    [...blocksEl.children].forEach(el => {
      if (!el._getData) return;
      const t = el._getData().type;
      let op = null;
      if (t === "table") op = applyTable(el, f, rep);
      else if (t === "text" || t === "define") op = applyText(el, f, rep);
      if (op) ops.push(op);
    });
    if (ops.length) {
      if (!hist.has(f.id)) hist.set(f.id, []);
      hist.get(f.id).push({ path: current.path, ops });
      const first = ops[0].el; first.scrollIntoView({ behavior: "smooth", block: "center" });
      ops.forEach(o => { o.el.classList.remove("ai-flash"); void o.el.offsetWidth; o.el.classList.add("ai-flash"); });
    }
    let msg = ops.length ? (rep.items.length === 1 ? "1 Stelle berechnet: " : rep.items.length + " Stellen berechnet: ") + rep.items.join("; ") + "."
      : "Kein offener Fall gefunden." + (rep.done ? " " + (rep.done === 1 ? "1 Stelle ist" : rep.done + " Stellen sind") + " schon berechnet." : " In dieser Mitschrift kommen die nötigen Größen nicht zusammen vor.");
    if (rep.notes.length) msg += " " + [...new Set(rep.notes)].join(" ");
    lastMsg.set(f.id, msg);
    return { msg, n: ops.length };
  }
  function undo(f) {
    const h = hist.get(f.id);
    if (!h || !h.length) return { msg: "Nichts zum Rückgängigmachen." };
    const last = h[h.length - 1];
    if (!current || pkey(current.path) !== pkey(last.path)) return { msg: "Die letzte Anwendung gehört zu einer anderen Mitschrift. Öffne sie zuerst." };
    h.pop();
    last.ops.slice().reverse().forEach(o => {
      if (o.type === "insert") { if (o.el.isConnected) o.el.remove(); }
      else if (o.type === "replace") { if (o.el.isConnected) o.el.replaceWith(makeBlock(o.data)); }
    });
    scheduleSave();
    const msg = "Rückgängig gemacht (" + last.ops.length + (last.ops.length === 1 ? " Stelle)." : " Stellen).");
    lastMsg.set(f.id, msg);
    return { msg };
  }
  const undoCount = f => (hist.get(f.id) || []).length;
  return { BASE, parse, ev, out, texToExpr, isFormulaDef, fromDef, canApply, apply, undo, undoCount, lastMsg: f => lastMsg.get(f.id) || "", fmtNum, tableCases, valuesIn };
})();

const Lexikon = (() => {
  const $ = id => document.getElementById(id);
  const FILE = [".mitschriften-lexikon.json"];
  let data = null, loading = null, saveT = 0, sel = 0, openId = null, editId = null, shown = [];
  const panel = $("lex"), list = $("lexList"), q = $("lexQ");

  async function load() {
    if (data) return data;
    if (!loading) loading = (async () => {
      try { const d = JSON.parse(await readText(FILE)); data = Array.isArray(d.entries) ? d : { entries: [] }; }
      catch (e) { data = { entries: [] }; }
      data.entries = data.entries.filter(x => x && x.term);
      return data;
    })();
    return loading;
  }
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(async () => {
      try { await writeFile(FILE, JSON.stringify({ app: "mitschriften-lexikon", version: 1, entries: data.entries }, null, 1)); $("lexState").textContent = ""; }
      catch (e) { $("lexState").textContent = "Speichern fehlgeschlagen: " + e.message; }
    }, 300);
  }
  const plain = lexPlain;

  // Definitionen aus Erklärungsboxen der Mitschriften
  function noteDefs() {
    const out = [];
    const cur = current && document.body.dataset.mode === "doc" ? current : null;
    (function walk(n) {
      if (!n) return;
      n.files.forEach(f => { if (f.defs && !(cur && pkey(cur.path) === pkey(f.path))) f.defs.forEach(d => out.push(Object.assign({ path: f.path, titel: f.meta ? f.meta.titel || noteName(f.name) : noteName(f.name) }, d))); });
      n.dirs.forEach(walk);
    })(tree);
    if (cur) defBlocksOf([...blocksEl.children].map(el => el._getData ? el._getData() : null)).forEach(d => out.push(Object.assign({ path: cur.path, titel: cur.titel || noteName(baseOf(cur.path)) }, d)));
    return out;
  }

  /* ---------- Grundwortschatz und Artikel ---------- */
  const FACH = { R: "Öffentliches Recht", W: "Wirtschaft", I: "Informatik", M: "Mathematik", D: "Digitaltechnik" };
  const FACH_RE = { R: /recht|jura|jurist|verwaltung|staat|europa|beamt|gesetz/, I: /informatik|program|software|^it$|\bit\b|daten|netzwerk/, M: /mathe|analysis|stochastik|algebra|geometrie/, W: /wirtschaft|bwl|kosten|invest|rechnungswesen|finanz|controlling/, D: /digital|technik|elektr|schaltung|rechnerarch/ };
  const codesOf = t => { const f = fold(t || ""); return Object.keys(FACH_RE).filter(k => FACH_RE[k].test(f)); };
  let base = null;
  function baseEntries() {
    if (base) return base;
    const t = ($("lexbase") || {}).textContent || "";
    base = t.split("\n").map(l => l.match(/^([RIMD])\|([^|]+)\|(.*?)(\|g)?$/)).filter(Boolean).map((m, i) => {
      const names = m[2].split(";").map(x => x.trim()).filter(Boolean);
      return { id: "b" + i, base: true, code: m[1], fach: FACH[m[1]], term: names[0], alt: names.slice(1), def: m[3], html: "", generic: !!m[4] };
    });
    return base;
  }
  const ownKind = e => e.base ? 2 : e.own ? 0 : 1;
  let arts = null, artsAt = 0, artsTree = null, artsVer = -1, ver = 0;
  function articles() {
    const tr = typeof tree !== "undefined" ? tree : null;
    if (arts && artsVer === ver && artsTree === tr && Date.now() - artsAt < 15000) return arts;
    const map = new Map(), alias = new Map();
    const put = (e, names) => {
      let key = names.map(n => alias.get(fold(n))).find(Boolean);
      if (!key) { key = fold(names[0]); map.set(key, { key, term: names[0], alt: [], defs: [] }); }
      const a = map.get(key);
      names.forEach(n => { const f = fold(n); if (!alias.has(f)) alias.set(f, key); if (f !== fold(a.term) && !a.alt.some(x => fold(x) === f)) a.alt.push(n); });
      a.defs.push(e);
    };
    baseEntries().forEach(e => put(e, [e.term, ...e.alt]));
    Formel.BASE.forEach(f => put({ id: f.id, base: true, code: f.code, fach: FACH[f.code], term: f.names[0], alt: f.names.slice(1), def: f.text, formula: f,
      html: '<div class="lex-fx"><span class="fx" data-tex="' + esc(f.tex) + '"></span></div><div>' + esc(f.text) + "</div>", generic: true }, f.names));
    (data ? data.entries : []).forEach(e => put(Object.assign({ own: true }, e), [e.term]));
    noteDefs().forEach(e => put(e, [e.term]));
    map.forEach(a => {
      a.defs.sort((x, y) => ownKind(x) - ownKind(y));
      a.codes = [...new Set(a.defs.flatMap(d => d.base ? [d.code] : codesOf(d.fach)))];
      a.personal = a.defs.some(d => !d.base);
      a.generic = !a.personal && a.defs.every(d => d.generic);
      a.formula = a.defs.some(d => d.formula || (!d.base && Formel.isFormulaDef(d)));
    });
    arts = { map, alias, list: [...map.values()].sort((x, y) => x.term.localeCompare(y.term, "de", { sensitivity: "base" })) };
    artsAt = Date.now(); artsTree = tr; artsVer = ver; matchers.clear();
    return arts;
  }
  const getArt = key => articles().map.get(key);
  // Begriffserkennung im Text: ein regulärer Ausdruck für alle passenden Begriffe
  const matchers = new Map();
  const reEsc = t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  const nameOk = n => n.length >= 3 || (n.length === 2 && n === n.toUpperCase());
  // ctx: { codes: ["M"] } (Fach der Mitschrift), { law: "gg" } (Gesetz) oder { all: true }
  function matcher(ctx) {
    const A = articles();
    const k = JSON.stringify(ctx || {});
    if (matchers.has(k)) return matchers.get(k);
    const names = new Map();
    A.list.forEach(a => {
      let ok;
      if (ctx.all) ok = true;
      else if (ctx.law) ok = a.personal || (ctx.law !== "bgb" && a.defs.some(d => d.base && d.code === "R" && !d.generic));
      else ok = a.personal || a.defs.some(d => d.base && (!d.generic || (ctx.codes || []).includes(d.code)));
      if (!ok) return;
      [a.term, ...a.alt].forEach(n => { n = n.trim(); if (nameOk(n)) names.set(n.toLowerCase().replace(/\s+/g, " "), a.key); });
    });
    const list = [...names.keys()].sort((x, y) => y.length - x.length);
    const m = list.length ? { re: new RegExp("(?<![\\p{L}\\p{N}_])(" + list.map(reEsc).join("|") + ")(?:e|en|er|ern|es|s|n|ns)?(?![\\p{L}\\p{N}_])", "giu"), names } : null;
    matchers.set(k, m);
    return m;
  }
  function findTerms(text, m) {
    const out = []; if (!m) return out;
    m.re.lastIndex = 0; let r;
    while ((r = m.re.exec(text))) { const key = m.names.get(r[1].toLowerCase().replace(/\s+/g, " ")); if (key) out.push({ s: r.index, e: r.index + r[0].length, key }); }
    return out;
  }
  const artRe = a => new RegExp("(?<![\\p{L}\\p{N}_])(" + [a.term, ...a.alt].filter(nameOk).sort((x, y) => y.length - x.length).map(reEsc).join("|") + ")(?:e|en|er|ern|es|s|n|ns)?(?![\\p{L}\\p{N}_])", "giu");
  // Querverweise innerhalb von Definitionen: erster Treffer je Begriff wird zum Link
  const SKIP_LINK = "a, button, input, textarea, [data-tex], .katex, code, pre";
  function linkTermsIn(root, selfKey, ctx) {
    const m = matcher(ctx), seen = new Set([selfKey]), found = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const nodes = [];
    while (w.nextNode()) if (!w.currentNode.parentElement.closest(SKIP_LINK)) nodes.push(w.currentNode);
    nodes.forEach(node => {
      const hits = findTerms(node.nodeValue, m).filter(h => !seen.has(h.key) && (seen.add(h.key), true));
      if (!hits.length) return;
      const frag = document.createDocumentFragment(); let p0 = 0;
      hits.forEach(h => { frag.append(node.nodeValue.slice(p0, h.s)); const a = document.createElement("a"); a.href = "#"; a.className = "lx-x"; a.dataset.art = h.key; a.textContent = node.nodeValue.slice(h.s, h.e); frag.appendChild(a); p0 = h.e; found.push(h.key); });
      frag.append(node.nodeValue.slice(p0)); node.replaceWith(frag);
    });
    return found;
  }
  // Rückverweise: andere Artikel, deren Definitionen diesen Begriff verwenden
  let backT = null;
  function backlinks(key) {
    if (!backT || backT.v !== articles()) {
      const m = matcher({ all: true }), map = new Map();
      articles().list.forEach(a => a.defs.forEach(d => findTerms(d.def || "", m).forEach(h => { if (h.key === a.key) return; if (!map.has(h.key)) map.set(h.key, new Set()); map.get(h.key).add(a.key); })));
      backT = { v: articles(), map };
    }
    return [...(backT.map.get(key) || [])];
  }

  /* ---------- Suche ---------- */
  let ffilter = "all", tab = "terms";
  function scoreArt(a, f, anyTab) {
    if (!anyTab && (tab === "formulas") !== !!a.formula) return 0;
    if (ffilter === "own" && !a.personal) return 0;
    if (FACH[ffilter] && !a.codes.includes(ffilter)) return 0;
    if (!f) return 1;
    const names = [a.term, ...a.alt].map(fold);
    if (names.includes(f)) return 100;
    if (names.some(t => t.startsWith(f))) return 80;
    if (names.some(t => t.split(/[\s\-–\/(),]+/).some(w => w.startsWith(f)))) return 60;
    if (names.some(t => t.includes(f))) return 50;
    if (a.defs.some(d => fold(d.fach || "").includes(f))) return 30;
    if (a.defs.some(d => fold(d.def || "").includes(f))) return 20;
    return 0;
  }
  function mark(text, f) {
    if (!f) return esc(text);
    const t = fold(text);
    let out = "", i = 0, k;
    while ((k = t.indexOf(f, i)) >= 0) { out += esc(text.slice(i, k)) + "<mark>" + esc(text.slice(k, k + f.length)) + "</mark>"; i = k + f.length; }
    return out + esc(text.slice(i));
  }
  function renderFilter() {
    const box = $("lexFilter"); box.innerHTML = "";
    [["terms", "📖 Begriffe"], ["formulas", "∑ Formelsammlung"]].forEach(([k, t]) => {
      const b = document.createElement("button"); b.className = "lex-tab" + (tab === k ? " on" : ""); b.textContent = t;
      b.addEventListener("mousedown", e => e.preventDefault());
      b.onclick = () => { if (tab === k) return; tab = k; sel = 0; openId = null; render(); };
      box.appendChild(b);
    });
    const br = document.createElement("span"); br.className = "lex-tabbr"; box.appendChild(br);
    [["all", "Alle"], ["own", "Eigene"], ["R", "Öff. Recht"], ["W", "Wirtschaft"], ["I", "Informatik"], ["M", "Mathematik"], ["D", "Digitaltechnik"]].filter(([k]) => k !== (tab === "formulas" ? "R" : "W")).forEach(([k, t]) => {
      const b = document.createElement("button"); b.className = "gl-chip" + (ffilter === k ? " on" : ""); b.textContent = t;
      b.addEventListener("mousedown", e => e.preventDefault());
      b.onclick = () => { ffilter = ffilter === k ? "all" : k; sel = 0; openId = null; render(); };
      box.appendChild(b);
    });
  }
  const srcLabel = d => d.base ? "Grundwortschatz · " + d.fach : d.own ? "Eigene Definition" + (d.fach ? " · " + d.fach : "") : "Erklärungsbox in „" + (d.titel || "Mitschrift") + "“";
  function defNode(d, a, f) {
    const box = document.createElement("div"); box.className = "lex-def";
    if (d.html && /<img|data-tex/.test(d.html)) { box.innerHTML = richClean(d.html); fxRenderAll(box); box.classList.add("rich"); }
    else box.innerHTML = mark(d.def || "", f).replace(/\n/g, "<br>") || '<i class="small">(keine Definition)</i>';
    return box;
  }
  async function render() {
    await load();
    renderFilter();
    const f = fold(q.value.trim());
    const A = articles();
    shown = A.list.map(a => ({ a, s: scoreArt(a, f) })).filter(x => x.s > 0)
      .sort((x, y) => y.s - x.s || (y.a.personal - x.a.personal) || x.a.term.localeCompare(y.a.term, "de", { sensitivity: "base" })).map(x => x.a);
    if (!f) shown.sort((x, y) => x.term.localeCompare(y.term, "de", { sensitivity: "base" }));
    sel = Math.min(sel, Math.max(0, shown.length - 1));
    list.innerHTML = "";
    const nf = A.list.filter(a => a.formula).length;
    $("lexCount").textContent = (A.list.length - nf) + " Begriffe · " + nf + " Formeln";
    q.placeholder = tab === "formulas" ? "Formel suchen, z. B. Zinsen, Pythagoras, Spannung …" : "Begriff oder Definition suchen …";
    if (f) {
      const other = A.list.filter(a => (tab === "formulas") === !a.formula && scoreArt(a, f, true) >= 50);
      if (other.length) {
        const h = document.createElement("button"); h.className = "lex-other small";
        h.textContent = (tab === "formulas" ? "In den Begriffen: " : "In der Formelsammlung: ") + other.slice(0, 4).map(a => a.term).join(", ") + (other.length > 4 ? " …" : "") + " →";
        h.onclick = () => { tab = tab === "formulas" ? "terms" : "formulas"; sel = 0; openId = null; render(); };
        list.appendChild(h);
      }
    }
    if (editId === "new") list.appendChild(form(null));
    if (!shown.length && editId !== "new") {
      const d = document.createElement("div"); d.className = "lex-none";
      d.textContent = f ? (tab === "formulas" ? "Keine Formel gefunden. " : "Kein Begriff gefunden. ") : "Nichts in dieser Auswahl. ";
      const b = document.createElement("button"); b.className = "primary";
      b.textContent = f ? "„" + q.value.trim() + "“ anlegen" : "Begriff anlegen";
      b.onclick = () => startNew(f ? q.value.trim() : "");
      d.appendChild(b); list.appendChild(d);
      return;
    }
    let letter = "";
    const MAX = 400;
    shown.slice(0, MAX).forEach((a, k) => {
      if (!f) { const L = fold(a.term[0] || "#").toUpperCase(); if (L !== letter) { letter = L; const h = document.createElement("div"); h.className = "lex-letter"; h.textContent = L; list.appendChild(h); } }
      const isOpen = openId === a.key || (f && k === 0 && openId === null) || shown.length === 1;
      const it = document.createElement("div");
      it.className = "lex-item" + (k === sel ? " sel" : "") + (isOpen ? " open" : "");
      it.dataset.art = a.key;
      const head = document.createElement("div"); head.className = "lex-term";
      head.innerHTML = mark(a.term, f) + (a.alt.length ? ' <span class="lex-alt">(' + a.alt.map(x => mark(x, f)).join(", ") + ")</span>" : "") +
        a.codes.map(c => ' <span class="lex-tag">' + esc(FACH[c]) + "</span>").join("") +
        (a.defs.some(d => d.own) ? ' <span class="lex-tag own">eigene</span>' : "") + (a.defs.some(d => d.note) ? ' <span class="lex-tag note">📝</span>' : "") +
        (a.defs.length > 1 ? ' <span class="lex-tag n">' + a.defs.length + " Definitionen</span>" : "");
      it.appendChild(head);
      if (!isOpen) { const pv = defNode(a.defs[0], a, f); pv.classList.add("pv"); it.appendChild(pv); }
      else it.appendChild(articleBody(a, f));
      it.onclick = ev => { if (ev.target.closest("a, button, .lex-form, .lex-uses, .lex-entry .lex-def")) return; openId = isOpen ? "" : a.key; sel = k; render(); };
      list.appendChild(it);
    });
    if (shown.length > MAX) { const d = document.createElement("div"); d.className = "lex-none small"; d.textContent = "… und " + (shown.length - MAX) + " weitere. Suche genauer."; list.appendChild(d); }
    const s = list.querySelector(".lex-item.sel");
    if (s) s.scrollIntoView({ block: "nearest" });
  }
  function articleBody(a, f) {
    const wrap = document.createElement("div"); wrap.className = "lex-art";
    const seeAlso = new Set();
    a.defs.forEach((d, i) => {
      if (d.own && editId === d.id) { wrap.appendChild(form(d)); return; }
      const en = document.createElement("div"); en.className = "lex-entry";
      const h = document.createElement("div"); h.className = "lex-ehead";
      h.innerHTML = (a.defs.length > 1 ? "<b>" + (i + 1) + ".</b> " : "") + esc(srcLabel(d)) + (d.own || d.note ? "" : "");
      en.appendChild(h);
      const body = defNode(d, a, f); en.appendChild(body);
      linkTermsIn(body, a.key, d.base ? { codes: [d.code] } : { codes: codesOf(d.fach), all: true }).forEach(k => seeAlso.add(k));
      if (typeof Gesetze !== "undefined") Gesetze.linkCites(body);
      const fx = d.formula || (!d.base && Formel.isFormulaDef(d) ? Formel.fromDef(d, a.term, a.alt) : null);
      if (fx) {
        en.classList.add("lex-formula");
        if (fx.vars && fx.vars.length) { const g = document.createElement("div"); g.className = "lex-vars small"; g.innerHTML = "<b>Größen:</b> " + fx.vars.map(v => esc(v.sym.replace(/_(\w+)/, "$1")) + " = " + esc(v.name) + (v.unit ? " (" + esc(v.unit) + ")" : "")).join(" · ") + (fx.res ? " → <b>" + esc(fx.res.name) + "</b>" : ""); en.appendChild(g); }
        if (fx.err) { const g = document.createElement("div"); g.className = "lex-vars small"; g.textContent = fx.err; en.appendChild(g); }
      }
      const acts = document.createElement("div"); acts.className = "lex-acts";
      const btn = (t, title, fn, cls) => { const b = document.createElement("button"); b.textContent = t; b.title = title; if (cls) b.className = cls; b.addEventListener("mousedown", ev => ev.preventDefault()); b.onclick = ev => { ev.stopPropagation(); fn(); }; acts.appendChild(b); };
      if (fx && Formel.canApply(fx)) {
        btn("▶ Anwenden", "Die offene Mitschrift nach Stellen durchsuchen, an denen alle Größen gegeben sind und das Ergebnis noch fehlt, und dort rechnen", () => { const r = Formel.apply(fx); flash(r.msg, 9000); render(); }, "primary");
        const n = Formel.undoCount(fx);
        btn("↶ Rückgängig" + (n > 1 ? " (" + n + ")" : ""), n ? "Die letzte Anwendung dieser Formel zurücknehmen" : "Noch nichts angewendet", () => { const r = Formel.undo(fx); flash(r.msg, 6000); render(); }, n ? "" : "lex-off");
      } else if (fx && fx.lookup) { const g = document.createElement("span"); g.className = "small lex-look"; g.textContent = "Nur zum Nachschlagen"; acts.appendChild(g); }
      btn("↳ In Mitschrift", "Diese Definition als Erklärungsbox in die Mitschrift einfügen", () => toNote(Object.assign({}, d, { term: a.term })));
      btn("⧉", "Definition kopieren", () => { navigator.clipboard && navigator.clipboard.writeText(a.term + ": " + d.def).then(() => flash("Kopiert")).catch(() => {}); });
      if (d.own) {
        btn("✎", "Bearbeiten", () => { editId = d.id; render(); });
        btn("🗑", "Löschen", () => { if (!confirm("Diese Definition von „" + a.term + "“ löschen?")) return; data.entries = data.entries.filter(x => x.id !== d.id); changed(); save(); render(); }, "danger");
      } else if (d.note) {
        btn("📝 Öffnen", "Mitschrift mit dieser Erklärungsbox öffnen", () => openNoteDef(d));
        btn("＋ Eigene", "Als eigene Definition übernehmen", () => { add({ term: a.term, def: d.def, html: d.html ? richClean(d.html) : "", fach: "" }); flash("Übernommen"); });
      }
      en.appendChild(acts);
      if (fx && Formel.lastMsg(fx)) { const m = document.createElement("div"); m.className = "lex-applymsg small"; m.textContent = Formel.lastMsg(fx); en.appendChild(m); }
      wrap.appendChild(en);
    });
    // Aktionen für den ganzen Artikel
    const aa = document.createElement("div"); aa.className = "lex-acts lex-artacts";
    const ab = (t, title, fn) => { const b = document.createElement("button"); b.textContent = t; b.title = title; b.addEventListener("mousedown", ev => ev.preventDefault()); b.onclick = ev => { ev.stopPropagation(); fn(); }; aa.appendChild(b); };
    ab("＋ Weitere Definition", "Eine eigene Definition zu diesem Begriff hinzufügen; sie erscheint als weiterer Eintrag in diesem Artikel", () => startNew(a.term));
    ab("⚖ In Gesetzen", "Den Begriff im Gesetzeslexikon suchen", () => { if (typeof Gesetze !== "undefined") Gesetze.open(a.term); });
    wrap.appendChild(aa);
    // Querverweise
    const chips = (title, keys) => {
      keys = keys.filter(k => k !== a.key && getArt(k)); if (!keys.length) return;
      const d = document.createElement("div"); d.className = "lex-refs"; d.innerHTML = '<span class="small">' + title + "</span> ";
      keys.slice(0, 24).forEach(k => { const x = document.createElement("a"); x.href = "#"; x.className = "lx-x"; x.dataset.art = k; x.textContent = getArt(k).term; d.append(x, " "); });
      wrap.appendChild(d);
    };
    chips("Siehe auch:", [...seeAlso]);
    chips("Erwähnt in:", backlinks(a.key));
    return wrap;
  }
  function openArticle(key) {
    const a = getArt(key); if (!a) return;
    panel.hidden = false; $("btnLex").classList.add("on");
    q.value = a.term; ffilter = "all"; openId = key; sel = 0; editId = null; tab = a.formula ? "formulas" : "terms";
    render().then(() => { const el = list.querySelector('.lex-item[data-art="' + CSS.escape(key) + '"]'); if (el) el.scrollIntoView({ block: "start" }); });
  }
  function changed() { ver++; arts = null; backT = null; matchers.clear(); if (typeof TermMarks !== "undefined") TermMarks.refresh(); }
  list.addEventListener("click", e => {
    const x = e.target.closest("a.lx-x"); if (x) { e.preventDefault(); e.stopPropagation(); lawTipHide(); openArticle(x.dataset.art); return; }
    const l = e.target.closest("a.lnk-law"); if (l) { e.preventDefault(); e.stopPropagation(); lawTipHide(); const sp = {}; ["abs", "satz", "nr"].forEach(k => { if (l.dataset[k]) sp[k] = l.dataset[k]; }); if (feat("Gesetze")) Gesetze.show(l.dataset.law, l.dataset.n, Object.keys(sp).length ? sp : ""); }
  });
  list.addEventListener("mouseover", e => {
    const x = e.target.closest("a.lx-x"); if (x) { lexTip(x.dataset.art, x.getBoundingClientRect()); return; }
    const l = e.target.closest("a.lnk-law"); if (l) lawTip(l);
  });
  list.addEventListener("mouseout", e => { if (e.target.closest("a.lx-x, a.lnk-law")) tipHideSoon(); });
  list.addEventListener("scroll", lawTipHide);
  function form(e) {
    const f = document.createElement("div");
    f.className = "lex-form";
    f.innerHTML = '<input class="lex-fterm" placeholder="Begriff, z. B. Mitochondrium" autocomplete="off">' +
      '<input class="lex-ffach" placeholder="Fach (optional)" autocomplete="off">' +
      '<div class="lex-fdefwrap"><div class="lex-fdef" contenteditable="true" data-ph="Definition … (∑ Formel, 🖼 Bild, Bilder auch per Einfügen)"></div><div class="lex-ftools"></div></div>' +
      '<div class="lex-fbtns"><button class="primary lex-fok">Speichern</button><button class="lex-fno">Abbrechen</button><span class="small">Strg+Enter speichert</span></div>';
    const [t, fa] = f.querySelectorAll("input"), d = f.querySelector(".lex-fdef");
    t.value = e ? e.term : ""; fa.value = e ? e.fach || "" : "";
    d.innerHTML = e ? (e.html ? richClean(e.html) : esc(e.def || "").replace(/\n/g, "<br>")) : "";
    fxRenderAll(d);
    f.querySelector(".lex-ftools").append(...richTools(d, () => {}));
    const defOut = () => { const html = richClean(richSerialize(d)); return { html, def: lexPlain(html) }; };
    if (!e && pendingTerm) { t.value = pendingTerm; pendingTerm = ""; }
    const ok = () => {
      const term = t.value.trim();
      if (!term) { t.focus(); return; }
      if (e) Object.assign(data.entries.find(x => x.id === e.id), { term, fach: fa.value.trim() }, defOut(), { updated: Date.now() });
      else {
        const known = articles().alias.get(fold(term));
        add(Object.assign({ term, fach: fa.value.trim() }, defOut()), true);
        if (known) setTimeout(() => flash("Als weiterer Eintrag zu „" + getArt(known).term + "“ gespeichert"), 50);
      }
      editId = null; changed(); save();
      q.value = term; openId = null; render(); q.focus();
    };
    f.querySelector(".lex-fok").onclick = ok;
    f.querySelector(".lex-fno").onclick = () => { editId = null; render(); q.focus(); };
    f.addEventListener("keydown", ev => {
      ev.stopPropagation();
      if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey || ev.target !== d)) { ev.preventDefault(); if (ev.target === t && !ev.ctrlKey) fa.focus(); else if (ev.target === fa && !ev.ctrlKey) d.focus(); else ok(); }
      if (ev.key === "Escape") { ev.preventDefault(); editId = null; render(); q.focus(); }
    });
    setTimeout(() => (t.value ? d : t).focus(), 0);
    return f;
  }
  let pendingTerm = "";
  function startNew(term) { editId = "new"; pendingTerm = term || ""; render(); }
  function add(x, quiet) {
    data.entries.push({ id: "lx-" + uid(), term: x.term, fach: x.fach || "", def: x.def || "", html: x.html || "", created: Date.now(), updated: Date.now() });
    changed(); save();
    if (!quiet) render();
  }

  /* ---------- In die Mitschrift ---------- */
  function toNote(e) {
    const block = { type: "define", kind: "def", term: e.term, html: e.html ? richClean(e.html) : esc(e.def || "").replace(/\n/g, "<br>") };
    const mode = document.body.dataset.mode;
    const ref = lastTextEl && document.body.contains(lastTextEl) && lastTextEl.closest(".block");
    if (ref && (mode === "doc" || mode === "app")) { const el = insertBlockAfter(ref, block); el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("ai-flash"); flash("Eingefügt"); return; }
    if (mode === "doc" && current) { const el = makeBlock(block); blocksEl.appendChild(el); scheduleSave(); el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("ai-flash"); flash("Eingefügt"); return; }
    flash("Öffne zuerst eine Mitschrift oder Karteikarte.");
  }
  async function openNoteDef(e) {
    if (!current || pkey(current.path) !== pkey(e.path)) await openPath(e.path);
    const el = e.bid && document.getElementById(e.bid);
    if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.remove("ai-flash"); void el.offsetWidth; el.classList.add("ai-flash"); }
  }
  let flashT;
  function flash(t, ms) { $("lexState").textContent = t; clearTimeout(flashT); flashT = setTimeout(() => { $("lexState").textContent = ""; }, ms || 2500); }

  /* ---------- Öffnen / Schließen ---------- */
  function open(term) {
    panel.hidden = false;
    $("btnLex").classList.add("on");
    if (term) { q.value = term; openId = null; sel = 0; }
    render();
    q.focus(); q.select();
  }
  function close() { panel.hidden = true; editId = null; $("btnLex").classList.remove("on"); }
  function toggle() {
    const s = getSelection(), t = s && !s.isCollapsed && !panel.contains(s.anchorNode) ? s.toString().trim() : "";
    if (!panel.hidden && !t) close(); else open(t.length < 80 ? t : "");
  }
  $("btnLex").onclick = toggle;
  $("btnLex").addEventListener("mousedown", e => e.preventDefault());
  $("lexClose").onclick = close;
  $("lexNew").onclick = () => startNew(q.value.trim());
  q.addEventListener("input", () => { sel = 0; openId = null; render(); });
  $("lexMarks").onclick = () => { TermMarks.toggle(); $("lexMarks").classList.toggle("on", TermMarks.on()); flash(TermMarks.on() ? "Begriffe werden im Text markiert" : "Markierung im Text aus"); };
  q.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(shown.length - 1, sel + 1); openId = null; render(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, sel - 1); openId = null; render(); }
    else if (e.key === "Enter") {
      e.preventDefault();
      const it = shown[sel];
      if (!it) { if (q.value.trim()) startNew(q.value.trim()); return; }
      openId = openId === it.key ? "" : it.key; render();
    }
    else if (e.key === "Escape") { e.preventDefault(); if (q.value) { q.value = ""; render(); } else close(); }
  });
  document.addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "l") { e.preventDefault(); toggle(); }
  });
  function reset() { data = null; loading = null; editId = null; changed(); if (!panel.hidden) render(); }
  function openFormulas() { tab = "formulas"; q.value = ""; openId = null; sel = 0; open(""); }
  return { open, close, toggle, reset, openArticle, openFormulas, getArt, matcher, findTerms, codesOf, load, ready: async () => { await load(); return articles(); }, _data: () => data };
})();
