"use strict";

/* ================= Python-Fehler genau verstehen =================
   Aus einem Traceback (oder den Angaben eines SyntaxError) wird: Zeile, genaue Stelle in der Zeile (Zeichen von–bis),
   eine Erklärung und – wo es eindeutig ist – ein Vorschlag, was dort stattdessen stehen sollte (mit „Übernehmen“).
   Python ab 3.11 zeigt die Stelle mit ~~~^^^ im Traceback; ältere Versionen nicht, dann sucht die Analyse sie im Code.
   Diese Datei ist in Codia und Skriva gleich (Codia: core/js/105, Skriva: features/python/js/335). */
const PyErr = (() => {
  const BUILTINS = ("print input len range int float str list dict set tuple bool abs min max sum sorted reversed enumerate zip map filter open round type " +
    "isinstance help ord chr any all iter next format repr divmod pow hex bin oct id hash super object True False None Exception").split(" ");
  const METHODS = {
    list: "append extend insert remove pop clear index count sort reverse copy",
    str: "upper lower strip lstrip rstrip split join replace find index startswith endswith format count isdigit isalpha isnumeric title capitalize splitlines zfill center ljust rjust encode",
    dict: "keys values items get pop update setdefault clear copy popitem",
    set: "add remove discard pop union intersection difference update clear copy",
    tuple: "count index", int: "bit_length to_bytes", float: "is_integer"
  };
  const ALIAS = { push: "append", add: "append", length: null, size: null, lenght: null, toUpperCase: "upper", toLowerCase: "lower", trim: "strip", contains: null, indexOf: "index" };
  const MODULES = "math random time os sys json csv datetime re string collections itertools functools statistics turtle tkinter pathlib copy decimal fractions numpy pandas matplotlib requests pygame serial".split(" ");
  const CLOSE = { "(": ")", "[": "]", "{": "}" };

  function lev(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length; if (!m || !n) return m || n;
    let p = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const c = [i];
      for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      // Vertauschte Nachbarn (pritn → print) zählen als ein Fehler
      if (i > 1) for (let j = 2; j <= n; j++) if (a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p[j - 2] + 1);
      p = c;
    }
    return p[n];
  }
  function closest(name, cands) {
    let best = null, bd = 99;
    const lo = name.toLowerCase();
    for (const c of new Set(cands)) {
      if (!c || c === name) continue;
      const d = c.toLowerCase() === lo ? 0.5 : lev(lo, c.toLowerCase());
      if (d < bd) { bd = d; best = c; }
    }
    return best && bd <= Math.max(1, Math.floor(name.length / 3)) ? best : null;
  }
  const idents = src => (String(src).replace(/#.*$/gm, "").match(/[A-Za-z_]\w*/g) || []);
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Wort im Code finden (nicht in Kommentaren); Rückgabe Spalte oder -1
  function findWord(text, w, before) {
    const re = new RegExp((before ? reEsc(before) : "(?<![\\w.])") + reEsc(w) + "(?!\\w)", "g");
    const code = text.replace(/#.*$/, m => " ".repeat(m.length));
    const m = re.exec(code);
    return m ? m.index + (before ? before.length : 0) : -1;
  }
  function findText(text, t) { const i = text.indexOf(t); return i; }
  // Ende des Codes in der Zeile (ohne Kommentar am Ende, grob: # außerhalb von Anführungszeichen)
  function codeEnd(text) {
    let q = null;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === "\\") i++; else if (c === q) q = null; }
      else if (c === "'" || c === '"') q = c;
      else if (c === "#") return text.slice(0, i).trimEnd().length;
    }
    return text.trimEnd().length;
  }
  const indentOf = t => t.length - t.trimStart().length;

  /* ---------- Traceback lesen ---------- */
  const EXC = /^([A-Za-z_][\w.]*?(?:Error|Exception|Warning|Interrupt|Exit|Iteration|Group))(?::\s?(.*))?$/;
  function parse(text) {
    const lines = String(text || "").replace(/\r/g, "").split("\n");
    const frames = [];
    let exc = null;
    for (let i = 0; i < lines.length; i++) {
      const m = /^\s*File "([^"]+)", line (\d+)/.exec(lines[i]);
      if (m) {
        const f = { file: m[1], line: +m[2], code: null };
        const nx = lines[i + 1];
        if (nx != null && /^\s+\S/.test(nx) && !/^\s*File "/.test(nx) && !EXC.test(nx.trim()) && !/^\s*[~^]+\s*$/.test(nx)) {
          f.code = nx; i++;
          const cr = lines[i + 1];
          if (cr != null && /^\s*[~^]+[\s~^]*$/.test(cr)) {
            f.c0 = cr.search(/[~^]/); f.c1 = cr.replace(/\s+$/, "").length;
            const p0 = cr.indexOf("^"); if (p0 >= 0) { f.p0 = p0; f.p1 = cr.lastIndexOf("^") + 1; }
            f.indent = indentOf(nx); i++;
          }
        }
        frames.push(f);
        continue;
      }
      const e = EXC.exec(lines[i].trim());
      if (e && !/^\s/.test(lines[i])) exc = { type: e[1].split(".").pop(), msg: (e[2] || "").trim() };
    }
    return { frames, exc };
  }
  // Traceback + eigener Code → Ergebnis; isMine(datei) sagt, welche Datei der Code ist
  function fromTraceback(text, src, isMine) {
    const { frames, exc } = parse(text);
    if (!exc) return null;
    if (exc.type === "KeyboardInterrupt" || exc.type === "SystemExit") return null;
    const mine = frames.filter(f => isMine(f.file));
    const f = mine[mine.length - 1];
    const info = { type: exc.type, msg: exc.msg, line: f ? f.line : null, col: null, end: null, inner: f && frames[frames.length - 1] !== f ? frames[frames.length - 1] : null };
    if (f && f.c0 != null) {
      const srcLine = lineText(src, f.line);
      const printed = f.code.trim();
      if (srcLine != null && srcLine.trim() === printed) {
        const shift = indentOf(srcLine) - f.indent;
        info.col = f.c0 + shift; info.end = f.c1 + shift;
        if (f.p0 != null && f.p1 - f.p0 < f.c1 - f.c0) { info.pcol = f.p0 + shift; info.pend = f.p1 + shift; }
      }
    }
    // SyntaxError ohne eigene Datei-Zeile (z. B. aus compile())
    if (!info.line && /SyntaxError|IndentationError|TabError/.test(exc.type)) { const m = /line (\d+)/.exec(text); if (m) info.line = +m[1]; }
    return build(info, src);
  }
  const lineText = (src, n) => { const ls = String(src).split("\n"); return n >= 1 && n <= ls.length ? ls[n - 1].replace(/\r$/, "") : null; };

  /* ---------- Stelle, Erklärung, Vorschlag ---------- */
  // info: { type, msg, line, col?, end? } (col/end: Spalten ab 0 in der Zeile, end exklusiv)
  function build(info, src) {
    const r = Object.assign({ col: null, end: null, hint: "", fix: null, expect: "" }, info);
    const text = r.line ? lineText(src, r.line) : null;
    if (text == null) { r.hint = generic(r); return r; }
    const whole = r.col == null || (r.col <= indentOf(text) && r.end >= codeEnd(text));
    const at = (c, len) => { if (c >= 0) { r.col = c; r.end = c + len; } };
    const fix = (label, from, to, insert) => { r.fix = { label, line: r.line, from, to, insert, text }; };
    const T = r.type, M = r.msg;
    let m;

    if (T === "SyntaxError" || T === "IndentationError" || T === "TabError") syntax(r, text, src, at, fix);
    else if ((m = /name '(\w+)' is not defined(?:\. Did you mean: '(\w+)'\?)?/.exec(M))) {
      const name = m[1], c = findWord(text, name);
      if (c >= 0) at(c, name.length);
      const sug = m[2] || closest(name, idents(src).concat(BUILTINS));
      r.hint = "„" + name + "“ kennt Python an dieser Stelle nicht.";
      if (sug) { r.expect = sug; r.hint += " Gemeint ist wahrscheinlich „" + sug + "“."; if (c >= 0) fix("„" + name + "“ → „" + sug + "“", c, c + name.length, sug); }
      else if (/^[A-ZÄÖÜa-zäöüß]+$/.test(name) && !/\b(def|class|import)\b/.test(src)) r.hint += " Soll es ein Text sein? Dann gehört er in Anführungszeichen: \"" + name + "\". Sonst bekommt die Variable vielleicht erst später einen Wert.";
      else r.hint += " Tippfehler, oder bekommt die Variable erst später (weiter unten) einen Wert?";
    }
    else if ((m = /cannot access local variable '(\w+)'|local variable '(\w+)' referenced before assignment/.exec(M))) {
      const name = m[1] || m[2];
      let c = findWord(text, name);
      const eq = new RegExp("^\\s*" + reEsc(name) + "\\s*[+\\-*/%]?=(?!=)").exec(text);   // x = x + 1 / x += 1: die Stelle rechts ist gemeint
      if (eq) { const c2 = text.slice(eq[0].length).search(new RegExp("(?<![\\w.])" + reEsc(name) + "(?!\\w)")); c = c2 >= 0 ? eq[0].length + c2 : c; }
      if (c >= 0 && whole) at(c, name.length);
      r.hint = "„" + name + "“ bekommt in dieser Funktion erst später einen Wert. Soll die Variable von außen benutzt werden, schreib am Anfang der Funktion: global " + name;
    }
    else if ((m = /'(\w+)' object has no attribute '(\w+)'(?:\. Did you mean: '(\w+)'\?)?/.exec(M)) || (m = /module '([\w.]+)' has no attribute '(\w+)'(?:\. Did you mean: '(\w+)'\?)?/.exec(M))) {
      const typ = m[1], attr = m[2], c = findWord(text, attr, ".");
      if (c >= 0) at(c, attr.length);
      let sug = m[3] || (attr in ALIAS ? ALIAS[attr] : closest(attr, (METHODS[typ] || "").split(" ")));
      if (typ === "NoneType") r.hint = "Hier ist der Wert None – meist, weil eine Funktion nichts zurückgibt (z. B. liste.sort() ändert die Liste und gibt None zurück) oder return fehlt.";
      else if (/^(length|size|lenght)$/.test(attr)) r.hint = "Die Länge bekommst du mit len(…), nicht mit ." + attr + ".";
      else r.hint = (M.startsWith("module") ? "Das Modul „" + typ + "“" : "Ein Wert vom Typ " + typ) + " hat kein „" + attr + "“.";
      if (sug) { r.expect = sug; r.hint += " Gemeint ist wahrscheinlich „." + sug + "“."; if (c >= 0) fix("." + attr + " → ." + sug, c, c + attr.length, sug); }
    }
    else if ((m = /No module named '([\w.]+)'/.exec(M))) {
      const name = m[1].split(".")[0], c = findWord(text, name);
      if (c >= 0) at(c, name.length);
      const sug = closest(name, MODULES);
      r.hint = "Die Bibliothek „" + name + "“ ist nicht installiert" + (sug ? " – oder gemeint ist „" + sug + "“" : "") + ".";
      if (sug) { r.expect = sug; if (c >= 0) fix("„" + name + "“ → „" + sug + "“", c, c + name.length, sug); }
    }
    else if ((m = /cannot import name '(\w+)'/.exec(M))) { const c = findWord(text, m[1]); if (c >= 0) at(c, m[1].length); r.hint = "„" + m[1] + "“ gibt es in dieser Bibliothek nicht. Schreibweise prüfen."; }
    else if (T === "ZeroDivisionError") {
      if (whole) { const c = text.search(/\/\/?|%/); if (c >= 0) at(c, text[c + 1] === "/" ? 2 : 1); }
      r.hint = "Hier wird durch 0 geteilt. Prüfe vorher mit if, ob der Teiler 0 ist.";
    }
    else if ((m = /can only concatenate str \(not "(\w+)"\) to str/.exec(M))) {
      if (whole) { const c = text.indexOf("+"); if (c >= 0) at(c, 1); }
      r.hint = "Text und " + typeDe(m[1]) + " lassen sich nicht mit + verbinden. Wandle die Zahl um: str(zahl) – oder nutze print(\"…\", zahl) bzw. einen f-String: f\"… {zahl}\".";
    }
    else if ((m = /unsupported operand type\(s\) for ([^:]+): '(\w+)' and '(\w+)'/.exec(M))) {
      const op = m[1].trim();
      if (whole) { const c = text.indexOf(op); if (c >= 0) at(c, op.length); }
      r.hint = cap(typeDe(m[2])) + " und " + typeDe(m[3]) + " passen bei „" + op + "“ nicht zusammen." + (m[2] === "str" || m[3] === "str" ? " Kommt die Zahl aus input()? Dann mit int(…) oder float(…) umwandeln." : "");
    }
    else if ((m = /'(\w+)' object is not callable/.exec(M))) {
      r.hint = cap(typeDe(m[1])) + " ist keine Funktion, wird hier aber mit (…) aufgerufen." + (/^(int|float)$/.test(m[1]) ? " Fehlt ein * vor der Klammer? Python braucht 2 * (3 + 4) statt 2(3 + 4)." : " Hat eine Variable denselben Namen wie eine Funktion (z. B. sum = … und danach sum(…))?");
    }
    else if ((m = /'(\w+)' object is not subscriptable/.exec(M))) r.hint = cap(typeDe(m[1])) + " hat keine Elemente, die man mit [ ] abrufen kann.";
    else if ((m = /'str' object cannot be interpreted as an integer/.exec(M))) r.hint = "Hier wird eine ganze Zahl gebraucht, es kommt aber Text. Kommt der Wert aus input()? Dann int(…) drumherum.";
    else if ((m = /(\w+)\(\) missing (\d+) required positional arguments?: (.*)/.exec(M))) {
      const c = findWord(text, m[1]); if (c >= 0) at(c, m[1].length);
      r.hint = m[1] + "(…) braucht noch " + m[2] + " Wert" + (m[2] === "1" ? "" : "e") + ": " + m[3].replace(/'/g, "") + ".";
    }
    else if ((m = /(\w+)\(\) takes (\d+) positional arguments? but (\d+) (?:was|were) given/.exec(M))) {
      const c = findWord(text, m[1]); if (c >= 0) at(c, m[1].length);
      r.hint = m[1] + "(…) erwartet " + m[2] + " Wert" + (m[2] === "1" ? "" : "e") + ", bekommt aber " + m[3] + "." + (+m[3] === +m[2] + 1 ? " Bei Methoden in einer Klasse: fehlt self in der Definition?" : "");
    }
    else if (T === "IndexError") {
      if (whole) { const c = text.indexOf("["); if (c >= 0) at(c, Math.max(1, text.indexOf("]", c) - c + 1)); }
      r.hint = "Diesen Index gibt es nicht. Gezählt wird ab 0, der letzte Index ist len(liste) - 1.";
    }
    else if (T === "KeyError") {
      const key = M.replace(/^['"]|['"]$/g, "");
      const alt = /^'.*'$/.test(M) ? '"' + key + '"' : M;
      const hit = ["[" + M + "]", "[" + alt + "]", M, alt].map(t => [t, findText(text, t)]).find(x => x[1] >= 0);
      if (hit && whole) at(hit[1], hit[0].length);
      r.hint = "Den Schlüssel " + M + " gibt es im Dictionary nicht. Prüfe mit if " + (/^['"]/.test(M) ? M : "\"" + key + "\"") + " in …, oder nimm .get(…), das statt eines Fehlers None liefert.";
    }
    else if ((m = /invalid literal for int\(\) with base 10: (.*)/.exec(M))) {
      const c = findWord(text, "int"); if (c >= 0) at(c, 3);
      r.hint = "int(…) bekommt " + m[1] + ", das ist keine ganze Zahl." + (/[.,]/.test(m[1]) ? " Für Kommazahlen float(…) nehmen" + (/,/.test(m[1]) ? " und Punkt statt Komma eingeben (3.5)." : ".") : "");
    }
    else if ((m = /could not convert string to float: (.*)/.exec(M))) {
      const c = findWord(text, "float"); if (c >= 0) at(c, 5);
      r.hint = "float(…) bekommt " + m[1] + ", das ist keine Zahl." + (/,/.test(m[1]) ? " Python schreibt Kommazahlen mit Punkt: 3.5 statt 3,5." : "");
    }
    else if ((m = /No such file or directory: '([^']+)'/.exec(M))) {
      const c = findText(text, m[1]); if (c >= 0) at(c - 1, m[1].length + 2);
      r.hint = "Die Datei „" + m[1] + "“ gibt es nicht. Prüfe den Namen und ob sie im selben Ordner wie das Programm liegt.";
    }
    else r.hint = generic(r);
    if (!r.hint) r.hint = generic(r);
    // Stelle innerhalb der Zeile halten
    if (r.col != null) { r.col = Math.max(0, Math.min(r.col, text.length)); r.end = Math.max(r.col + 1, Math.min(r.end == null ? r.col + 1 : r.end, Math.max(text.length, r.col + 1))); }
    return r;
  }

  function syntax(r, text, src, at, fix) {
    const M = r.msg, end = codeEnd(text);
    let m;
    if (/^expected ':'/.test(M)) {
      at(end, 1); r.expect = ":";
      r.hint = "Am Ende der Zeile fehlt ein Doppelpunkt. Nach if, elif, else, for, while, def, class, try und with kommt immer ein :";
      fix("Doppelpunkt ergänzen", end, end, ":");
    }
    else if ((m = /^'([(\[{])' was never closed/.exec(M))) {
      const c = r.col != null ? r.col : text.lastIndexOf(m[1]);
      at(c, 1); r.expect = CLOSE[m[1]];
      r.hint = "Die Klammer „" + m[1] + "“ wird nicht geschlossen. Es fehlt ein „" + CLOSE[m[1]] + "“.";
      fix("„" + CLOSE[m[1]] + "“ am Zeilenende ergänzen", end, end, CLOSE[m[1]]);
    }
    else if ((m = /^unmatched '([)\]}])'/.exec(M)) || (m = /^closing parenthesis '([)\]}])' does not match/.exec(M))) {
      const c = r.col != null ? r.col : text.lastIndexOf(m[1]); at(c, 1);
      r.hint = "Zu „" + m[1] + "“ gibt es keine passende öffnende Klammer. Eine Klammer zu viel – oder eine andere Klammerart?";
      if (/^unmatched/.test(M) && c >= 0) fix("„" + m[1] + "“ entfernen", c, c + 1, "");
    }
    else if (/^unterminated (triple-quoted )?string literal/.test(M)) {
      const c = r.col != null ? r.col : text.search(/['"]/); const q = text[c] === "'" ? "'" : '"';
      at(c, Math.max(1, end - c)); r.expect = q;
      r.hint = "Der Text wird nicht geschlossen. Am Ende fehlt das Anführungszeichen " + q + ".";
      // vor schließende Klammern setzen, die schon vor dem Text offen waren: print("hallo) → print("hallo")
      let pos = end;
      const before = text.slice(0, c), open = (before.match(/[(\[{]/g) || []).length - (before.match(/[)\]}]/g) || []).length;
      const tail = /[)\]}]+$/.exec(text.slice(c + 1, end));
      if (open > 0 && tail) pos = end - Math.min(tail[0].length, open);
      if (!/triple/.test(M)) fix("Anführungszeichen " + q + " ergänzen", pos, pos, q);
    }
    else if ((m = /^invalid character '(.)' \(U\+([0-9A-F]+)\)/.exec(M))) {
      const ch = m[1], c = text.indexOf(ch); at(c, 1);
      const rep = { "“": '"', "”": '"', "„": '"', "‟": '"', "«": '"', "»": '"', "‘": "'", "’": "'", "‚": "'", "–": "-", "—": "-", "×": "*", "÷": "/", "·": "*" }[ch];
      r.hint = "Das Zeichen „" + ch + "“ kennt Python nicht" + (rep ? " (oft aus Word oder einer Webseite kopiert). Richtig ist " + rep + "." : ".");
      if (rep) {
        r.expect = rep;
        // alle typografischen Zeichen der Zeile auf einmal ersetzen („…“ → "…")
        const fixed = text.replace(/[“”„‟«»]/g, '"').replace(/[‘’‚]/g, "'").replace(/[–—]/g, "-").replace(/[×·]/g, "*").replace(/÷/g, "/");
        fix(fixed.length === text.length && [...text].filter((x, i) => x !== fixed[i]).length > 1 ? "Zeichen ersetzen: " + fixed.trim().slice(0, 30) : "„" + ch + "“ → " + rep, 0, text.length, fixed);
      }
    }
    else if (/^Missing parentheses in call to 'print'/.test(M)) {
      const c = findWord(text, "print"); at(c, Math.max(5, end - c));
      r.expect = "print(…)";
      r.hint = "print ist eine Funktion und braucht Klammern: print(…).";
      if (c >= 0) { const arg = text.slice(c + 5, end).trim(); fix("print(" + (arg.length > 20 ? arg.slice(0, 18) + "…" : arg) + ")", c, end, "print(" + arg + ")"); }
    }
    else if (/Maybe you meant '==' (or ':=' )?instead of '='/.test(M) || /^cannot assign to .* here\. Maybe you meant '==' instead of '='/.test(M)) {
      const lo = r.col != null ? r.col : 0, hi = r.end != null ? r.end : text.length;
      let c = -1; for (let i = lo; i < Math.min(hi + 2, text.length); i++) if (text[i] === "=" && !/[=<>!:+\-*/%]/.test(text[i - 1] || "") && text[i + 1] !== "=") { c = i; break; }
      if (c < 0) c = text.search(/(?<![=<>!:+\-*/%])=(?!=)/);
      at(c, 1); r.expect = "==";
      r.hint = "Ein einzelnes = speichert einen Wert. Zum Vergleichen braucht Python ==.";
      if (c >= 0) fix("= → ==", c, c + 1, "==");
    }
    else if (/Perhaps you forgot a comma\?/.test(M)) { r.expect = ","; r.hint = "Zwischen den markierten Werten fehlt wahrscheinlich ein Komma."; }
    else if (/^invalid decimal literal/.test(M)) r.hint = "Eine Zahl wird direkt von Buchstaben gefolgt (z. B. 2x oder 1te). Variablennamen dürfen nicht mit einer Ziffer beginnen, und für Malnehmen braucht Python ein *: 2 * x.";
    else if ((m = /^'(return|break|continue|yield)' outside (function|loop)/.exec(M))) { const c = findWord(text, m[1]); at(c, m[1].length); r.hint = m[1] + " darf nur innerhalb " + (m[2] === "function" ? "einer Funktion (def)" : "einer Schleife") + " stehen. Stimmt die Einrückung?"; }
    else if ((m = /^expected an indented block(?: after '?(.+?)'? (?:statement )?on line (\d+))?/.exec(M))) {
      at(indentOf(text), Math.max(1, end - indentOf(text)));
      const prev = m[2] ? lineText(src, +m[2]) : null, want = (prev != null ? indentOf(prev) : 0) + 4;
      r.hint = "Nach " + (m[1] ? "„" + m[1] + "“ in Zeile " + m[2] : "einem Doppelpunkt") + " muss die nächste Zeile eingerückt sein (4 Leerzeichen mehr).";
      if (indentOf(text) < want) fix("Zeile einrücken", 0, indentOf(text), " ".repeat(want));
    }
    else if (/^unexpected indent/.test(M)) {
      const ls = String(src).split("\n"); let prev = 0;
      for (let i = r.line - 2; i >= 0; i--) if (ls[i].trim() && !ls[i].trim().startsWith("#")) { prev = /:\s*(#.*)?$/.test(ls[i]) ? indentOf(ls[i]) + 4 : indentOf(ls[i]); break; }
      at(0, Math.max(1, indentOf(text)));
      r.hint = "Diese Zeile ist weiter eingerückt als erwartet. In Python gehört nur nach einem Doppelpunkt (if, for, def …) eine Einrückung.";
      if (prev < indentOf(text)) fix("Einrückung angleichen", 0, indentOf(text), " ".repeat(prev));
    }
    else if (/^unindent does not match any outer indentation level/.test(M)) { at(0, Math.max(1, indentOf(text))); r.hint = "Die Einrückung passt zu keiner Ebene darüber. Rücke die Zeile genau so weit ein wie den Block, zu dem sie gehört (in 4er-Schritten)."; }
    else if (r.type === "TabError") { at(0, Math.max(1, indentOf(text))); r.hint = "Tabs und Leerzeichen sind gemischt. Am besten nur Leerzeichen benutzen."; fix("Tabs durch Leerzeichen ersetzen", 0, indentOf(text), text.slice(0, indentOf(text)).replace(/\t/g, "    ")); }
    else if (/^invalid syntax/.test(M)) {
      // häufige Ursachen selbst suchen
      const kw = /^\s*(if|elif|else|for|while|def|class|try|except|finally|with)\b/.exec(text);
      if (kw && !/:\s*(#.*)?$/.test(text)) { at(end, 1); r.expect = ":"; r.hint = "Nach „" + kw[1] + "“ fehlt am Zeilenende der Doppelpunkt."; fix("Doppelpunkt ergänzen", end, end, ":"); }
      else r.hint = "Python versteht die markierte Stelle nicht. Häufig fehlt davor ein Operator, ein Komma oder eine Klammer.";
    }
    else r.hint = "Python versteht die Zeile nicht. Häufig fehlt ein Doppelpunkt, eine Klammer oder ein Anführungszeichen.";
  }
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const typeDe = t => ({ str: "Text (str)", int: "eine ganze Zahl (int)", float: "eine Kommazahl (float)", list: "eine Liste", dict: "ein Dictionary", tuple: "ein Tupel", NoneType: "None", bool: "ein Wahrheitswert (bool)", set: "eine Menge (set)", function: "eine Funktion" })[t] || t;
  function generic(r) {
    const H = { ValueError: "Der Wert passt hier nicht, obwohl der Typ stimmt.", RecursionError: "Eine Funktion ruft sich immer wieder selbst auf. Fehlt eine Abbruchbedingung?",
      AssertionError: "Eine assert-Bedingung war falsch.", PermissionError: "Kein Zugriff auf die Datei. Ist sie in einem anderen Programm geöffnet?", TypeError: "Ein Wert hat hier den falschen Typ.",
      AttributeError: "Diesen Namen gibt es an diesem Wert nicht.", OverflowError: "Die Zahl ist zu groß für diese Rechnung." };
    return H[r.type] || "";
  }
  // Vorschlag auf einen Text anwenden (Zeilen ab 1, Spalten ab 0); Rückgabe neuer Text
  function apply(src, fix) {
    const ls = String(src).split("\n"), t = ls[fix.line - 1];
    if (t == null) return src;
    ls[fix.line - 1] = t.slice(0, fix.from) + fix.insert + t.slice(fix.to);
    return ls.join("\n");
  }
  // Stelle als Text: zweite Zeile mit ^ unter dem Code
  function caret(src, r) {
    const t = r.line ? lineText(src, r.line) : null;
    if (t == null || r.col == null) return "";
    const ind = indentOf(t);
    return "  " + t.slice(ind) + "\n  " + " ".repeat(Math.max(0, r.col - ind)) + "^".repeat(Math.max(1, r.end - r.col));
  }
  const DE = { ZeroDivisionError: "Division durch null", NameError: "Unbekannter Name", TypeError: "Falscher Typ", ValueError: "Ungültiger Wert", IndexError: "Index außerhalb der Liste",
    KeyError: "Schlüssel fehlt", AttributeError: "Eigenschaft fehlt", IndentationError: "Einrückungsfehler", SyntaxError: "Syntaxfehler", ModuleNotFoundError: "Bibliothek fehlt",
    ImportError: "Import fehlgeschlagen", FileNotFoundError: "Datei nicht gefunden", RecursionError: "Endlose Rekursion", UnboundLocalError: "Variable noch ohne Wert", TabError: "Tabs und Leerzeichen gemischt" };
  const de = t => DE[t] || t;
  return { parse, fromTraceback, build, apply, caret, closest, lev, de };
})();
if (typeof module !== "undefined") module.exports = PyErr;
