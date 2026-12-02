"use strict";

/* Ein gemeinsames Vorschlagsfenster für alle Code-Blöcke */
const AcPop = (() => {
  const pop = document.createElement("div");
  pop.id = "acPop";
  pop.addEventListener("mousedown", e => e.preventDefault());
  let state = null;
  function show(ta, sug, x, y) {
    state = { ta, sug, i: 0 };
    pop.innerHTML = "";
    sug.items.forEach((it, k) => {
      const d = document.createElement("div");
      d.className = "ac-item" + (k ? "" : " sel");
      d.innerHTML = '<span class="ac-k ac-' + it.k + '">' + { kw: "kw", bi: "fn", mod: "◆", meth: "·", local: "ab", snip: "{ }" }[it.k] + "</span>" +
        (it.k === "snip" ? '<span class="ac-lbl">' + esc(it.label) + "</span>" : "<b>" + esc(it.w.slice(0, sug.prefix.length)) + "</b>" + esc(it.w.slice(sug.prefix.length)));
      if (it.k === "snip") d.title = it.body.replace(/\$\{([^}]*)\}/g, "$1");
      d.onclick = () => { state.i = k; accept(); };
      pop.appendChild(d);
    });
    if (!pop.isConnected) document.body.appendChild(pop);
    pop.style.display = "block";
    const W = window.innerWidth, H = window.innerHeight, r = pop.getBoundingClientRect();
    pop.style.left = Math.min(x, W - r.width - 8) + "px";
    pop.style.top = (y + r.height > H - 8 ? y - r.height - 22 : y) + "px";
  }
  function hide() { state = null; pop.style.display = "none"; }
  function move(d) {
    if (!state) return;
    const n = state.sug.items.length;
    state.i = (state.i + d + n) % n;
    [...pop.children].forEach((c, k) => c.classList.toggle("sel", k === state.i));
  }
  function accept() {
    if (!state) return false;
    const { ta, sug, i } = state;
    const it = sug.items[i];
    hide();
    ta._skipAc = true;
    const pos = ta.selectionStart;
    ta.setSelectionRange(pos - sug.prefix.length, pos);
    if (it.k === "snip") { snippet(ta, it.body, pos - sug.prefix.length); ta._skipAc = false; return true; }
    const isDef = it.k === "local" && new RegExp("\\b(def|class)\\s+" + it.w + "\\b").test(ta.value);
    const call = (isDef || (typeof Py !== "undefined" && Py.FUNCLIKE.has(it.w) && it.k !== "local" && it.k !== "kw")) && ta.value[pos] !== "(";
    const kwSpace = it.k === "kw" && !["True", "False", "None", "pass", "break", "continue", "else", "finally", "try"].includes(it.w) && ta.value[pos] !== " ";
    const colon = ["else", "finally", "try"].includes(it.w) ? ":" : "";
    document.execCommand("insertText", false, it.w + (call ? "()" : "") + (kwSpace ? " " : "") + colon);
    if (call) ta.setSelectionRange(ta.selectionStart - 1, ta.selectionStart - 1);
    ta._skipAc = false;
    return true;
  }
  // Vorlage einfügen: Einrückung übernehmen, erstes Feld markieren
  function snippet(ta, body, start) {
    const v = ta.value, ls = v.lastIndexOf("\n", start - 1) + 1;
    const ind = v.slice(ls, start).match(/^ */)[0];
    body = body.replace(/\n/g, "\n" + ind);
    let out = "", last = 0, x;
    const fields = [], re = /\$\{([^}]*)\}/g;
    while ((x = re.exec(body))) { out += body.slice(last, x.index); fields.push({ s: start + out.length, e: start + out.length + x[1].length }); out += x[1]; last = x.index + x[0].length; }
    out += body.slice(last);
    document.execCommand("insertText", false, out);
    const end = start + out.length;
    if (!fields.length) { ta._snip = null; ta.setSelectionRange(end, end); return; }
    ta._snip = { fields, i: 0, len: ta.value.length, end };
    ta.setSelectionRange(fields[0].s, fields[0].e);
  }
  // Tab springt zum nächsten Feld der Vorlage
  function snipNext(ta) {
    const sn = ta._snip;
    if (!sn) return false;
    const d = ta.value.length - sn.len, cur = sn.fields[sn.i], p = ta.selectionStart;
    if (p < cur.s || p > cur.e + d) { ta._snip = null; return false; }
    for (let k = sn.i + 1; k < sn.fields.length; k++) { sn.fields[k].s += d; sn.fields[k].e += d; }
    sn.end += d; sn.len = ta.value.length; sn.i++;
    if (sn.i >= sn.fields.length) { ta._snip = null; ta.setSelectionRange(sn.end, sn.end); return true; }
    ta.setSelectionRange(sn.fields[sn.i].s, sn.fields[sn.i].e);
    return true;
  }
  document.addEventListener("mousedown", e => { if (state && !pop.contains(e.target) && e.target !== state.ta) hide(); });
  return { show, hide, move, accept, snipNext, get open() { return !!state; }, owner: () => state && state.ta };
})();


/* ================= Wortvorschläge beim Schreiben (normale Sprache) ================= */
const TextAc = (() => {
  // Grundwortschatz, damit es auch ohne eigene Mitschriften Vorschläge gibt
  const BASE = ("aber allerdings allgemein also anderen anschließend Anfang Antwort Arbeit Aufgabe Aufgaben aufgrund Ausnahme außerdem Aussage Bedeutung bedeutet Bedingung Beispiel beispielsweise beschreibt Beschreibung besonders bestehen besteht bestimmt bestimmten Betrag Bereich Berechnung berechnen berechnet Bewegung bezeichnet Bezeichnung Beziehung Bildung bisher bleibt Definition dagegen daher damit danach dadurch darauf daraus darstellen Darstellung darüber deshalb deswegen dieselbe dieser dieses Dimension direkt Diskussion dennoch Durchschnitt dürfen eigentlich einfach eingesetzt Einheit einzelnen Element Elemente Energie entsteht entspricht Entwicklung Ereignis Ergebnis Ergebnisse erhalten erkennen Erklärung erläutern erstellen Erweiterung Faktor Fläche Folge folgende folgenden Form Formel Frage Funktion Funktionen ganzen Gegensatz gegeben gegenüber Gesamt Geschichte Gesellschaft Geschwindigkeit Gesetz gewählt Gleichung Gleichungen gleichzeitig Grafik Grenze Grundlage Grundlagen gültig Hälfte Hauptsatz hingegen Hinweis Hypothese immer innerhalb insbesondere Information Informationen Inhalt Interpretation jedoch jeweils Kapitel Klasse Klausur Konzept kritische Kriterien Kurve lassen Lösung Lösungen Lösungsweg Material mehrere Menge Merkmal Merkmale Methode Mitschrift Mittelwert möglich Möglichkeit nachdem nämlich natürlich nehmen Nenner nicht nichts niemals normalerweise Notiz notwendig Nullstelle Nullstellen nützlich obwohl ohnehin Ordnung Parameter Person Phase Position Prinzip Problem Produkt Prozent Prozess Prüfung Punkte Quelle Quellen Rechnung Regel Regeln Richtung Schritt Schritte schließlich schreiben Schüler Schülerin Schule selbst Seite sicher sodass sofort sogar sondern sowie sowohl später Spalte Steigung Stelle Struktur Stunde Summe System Tabelle Teilnehmer Thema Theorie Unterricht Ursache Ursprung Unterschied unterschiedlich Variable Verfahren Vergleich Verhältnis verschiedene Version Verteilung verwendet vielleicht vollständig voneinander Voraussetzung vorher während wahrscheinlich Wahrscheinlichkeit weiterhin weniger wichtig wichtige wichtigsten Wirkung Wirtschaft wodurch zeigen Zeichnung Zeitpunkt zunächst Zusammenfassung Zusammenhang zusammen zusätzlich zwischen Zähler " +
    "Mathematik Deutsch Englisch Französisch Spanisch Latein Biologie Chemie Physik Informatik Geschichte Geographie Erdkunde Politik Sozialkunde Wirtschaftslehre Religion Ethik Philosophie Kunst Musik Sport Betriebswirtschaft Volkswirtschaft Rechnungswesen Buchführung " +
    "Ableitung Achsenabschnitt Addition Algorithmus Analysis Anstieg Asymptote Binomialverteilung Bruch Brüche Dreieck Ebene Exponentialfunktion Extrempunkt Extremstelle Flächeninhalt Funktionsgleichung Geometrie Gerade Graph Hochpunkt Hypotenuse Integral Intervall Kathete Koordinatensystem Kreis Logarithmus Matrix Multiplikation Normalparabel Parabel Pythagoras Quadrat quadratische Radius Rechteck Scheitelpunkt Sinus Kosinus Tangens Stammfunktion Steigungsdreieck Stochastik Subtraktion Symmetrie Tangente Term Tiefpunkt Umfang Ungleichung Vektor Vektoren Volumen Wendepunkt Wurzel Zufallsexperiment " +
    "Atom Atome Elektron Elektronen Element Molekül Moleküle Reaktion Reaktionsgleichung Säure Base Oxidation Reduktion Periodensystem Kraft Masse Beschleunigung Spannung Stromstärke Widerstand Schaltung Frequenz Wellenlänge Temperatur Druck Dichte " +
    "Zelle Zellen Zellkern Organismus Organismen Evolution Genetik Photosynthese Ökosystem Enzym Enzyme Stoffwechsel Mutation Chromosom Nervensystem " +
    "Absatz Argument Argumentation Erörterung Gedicht Interpretation Kurzgeschichte Roman Sachtext Satzglied Subjekt Prädikat Objekt Adjektiv Adverb Konjunktion Präposition Rechtschreibung Zeichensetzung Grammatik Vokabeln Erzähler Metapher Stilmittel Textstelle " +
    "Revolution Weltkrieg Demokratie Republik Monarchie Verfassung Regierung Parlament Bundestag Bundesrat Grundgesetz Wahlen Mittelalter Industrialisierung Aufklärung Reformation " +
    "Angebot Nachfrage Markt Marktgleichgewicht Preis Kosten Fixkosten variable Gewinn Verlust Umsatz Erlös Gewinnschwelle Investition Kapital Zinsen Abschreibung Bilanz Inventur Unternehmen Kunden Lieferant Rechnung Mehrwertsteuer Kostenvergleichsrechnung Deckungsbeitrag " +
    "Datenbank Programm Programmierung Schleife Variable Datentyp Funktion Klasse Objekt Methode Liste Array Rekursion Algorithmus Binärzahl Dezimalzahl Hexadezimal Netzwerk Speicher Prozessor Betriebssystem Logikgatter Wahrheitstabelle " +
    "Montag Dienstag Mittwoch Donnerstag Freitag Samstag Sonntag Januar Februar März April Juni Juli August September Oktober November Dezember Hausaufgabe Hausaufgaben Referat Präsentation Klassenarbeit Test Termin Wiederholung").split(/\s+/);
  const WORD = /[A-Za-zÄÖÜäöüß][A-Za-zÄÖÜäöüß\-]*/g;
  const ON_KEY = "mitschriften-textac";
  let on = lsGet(ON_KEY) !== "0";
  let voc = null, keys = [], bigr = new Map(), phrases = [], builtAt = 0, builtTree = null;

  /* ----- Wortschatz aufbauen ----- */
  function addText(t, freq, big) {
    String(t || "").split(/[.!?;:\n()\[\]"„“»«]+/).forEach(sent => {
      const ws = sent.match(WORD) || [];
      let prev = null;
      ws.forEach(w => {
        w = w.replace(/-+$/, "");
        if (w.length < 2) { prev = null; return; }
        const k = w.toLowerCase();
        let e = freq.get(k);
        if (!e) freq.set(k, e = { w, n: 0, forms: {} });
        e.n++; e.forms[w] = (e.forms[w] || 0) + 1;
        if (prev) { let m = big.get(prev); if (!m) big.set(prev, m = new Map()); m.set(w, (m.get(w) || 0) + 1); }
        prev = k;
      });
    });
  }
  function build() {
    const freq = new Map(), big = new Map();
    const walk = n => { if (!n) return; (n.files || []).forEach(f => { if (f.text) addText(f.text, freq, big); }); (n.dirs || []).forEach(walk); };
    walk(typeof tree !== "undefined" ? tree : null);
    try { if (current && current.blocks) addText(deepText({ blocks: current.blocks }), freq, big); } catch (e) {}
    // häufigste Schreibweise (Groß/Klein) gewinnt
    freq.forEach(e => { e.w = Object.entries(e.forms).sort((a, b) => b[1] - a[1])[0][0]; delete e.forms; e.own = true; });
    BASE.forEach((w, i) => { const k = w.toLowerCase(); if (!freq.has(k)) freq.set(k, { w, n: 0, base: BASE.length - i }); });
    // Begriffe aus Lexikon und Erklärungsboxen (auch mehrteilig)
    const ph = new Map();
    const addTerm = t => { t = String(t || "").trim(); if (t.length < 3 || t.length > 60) return; ph.set(t.toLowerCase(), t); };
    try { (Lexikon._data() && Lexikon._data().entries || []).forEach(e => addTerm(e.term)); } catch (e) {}
    const walkD = n => { if (!n) return; (n.files || []).forEach(f => (f.defs || []).forEach(d => addTerm(d.term))); (n.dirs || []).forEach(walkD); };
    walkD(typeof tree !== "undefined" ? tree : null);
    phrases = [...ph.values()];
    phrases.forEach(t => { if (!/\s/.test(t)) { const k = t.toLowerCase(), e = freq.get(k); if (e) e.term = true; else freq.set(k, { w: t, n: 0, term: true }); } });
    voc = freq; keys = [...freq.keys()].sort(); bigr = big; builtAt = Date.now(); builtTree = typeof tree !== "undefined" ? tree : null;
  }
  function fresh() { if (!voc || Date.now() - builtAt > 20000 || builtTree !== (typeof tree !== "undefined" ? tree : null)) build(); }
  function lower(arr, p) { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; arr[m] < p ? lo = m + 1 : hi = m; } return lo; }
  function caseLike(w, typed) {
    if (typed.length > 1 && typed === typed.toUpperCase() && /[A-ZÄÖÜ]/.test(typed)) return w.toUpperCase();
    if (/^[A-ZÄÖÜ]/.test(typed) && /^[a-zäöüß]/.test(w)) return w[0].toUpperCase() + w.slice(1);
    return w;
  }
  // Vorschläge für ein angefangenes Wort
  function suggest(prefix, prev) {
    fresh();
    const p = prefix.toLowerCase(), out = [];
    const nb = prev ? bigr.get(prev.toLowerCase()) : null;
    for (let i = lower(keys, p); i < keys.length && keys[i].startsWith(p); i++) {
      const e = voc.get(keys[i]);
      if (keys[i] === p || e.w.length < Math.max(4, prefix.length + 2)) continue;
      let s = (e.own ? 100 + Math.min(e.n, 50) * 10 : 0) + (e.base ? 40 + e.base / BASE.length * 20 : 0) + (e.term ? 220 : 0);
      if (nb && nb.get(e.w)) s += 150 + nb.get(e.w) * 40;
      out.push({ w: caseLike(e.w, prefix), s });
    }
    phrases.forEach(t => { if (/\s/.test(t) && t.toLowerCase().startsWith(p) && t.length > prefix.length + 1) out.push({ w: caseLike(t, prefix), s: 260, phrase: true }); });
    out.sort((a, b) => b.s - a.s || a.w.length - b.w.length);
    const seen = new Set();
    return out.filter(x => { const k = x.w.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6);
  }
  // Vorschlag für das nächste Wort (aus den eigenen Mitschriften gelernt)
  function nextWord(prev) {
    fresh();
    const m = bigr.get(prev.toLowerCase());
    if (!m) return null;
    let best = null, n = 0, tot = 0;
    m.forEach((c, w) => { tot += c; if (c > n && w.length >= 3) { best = w; n = c; } });
    return n >= 2 && n / tot >= .34 ? best : null;
  }

  /* ----- Wo wird vorgeschlagen? ----- */
  function eligible(el) {
    if (!on || !el || !el.isConnected) return false;
    if (el.closest("[spellcheck=false], .code-block, .math-block, .fx, #tools, .fwin, #term, [data-noac]")) return false;
    const cell = el.closest("td, th");
    if (cell && /^\s*=/.test(cell.textContent)) return false;   // Formel in einer Tabelle
    if (el.isContentEditable) return true;
    if (el.tagName === "TEXTAREA") return true;
    if (el.tagName === "INPUT") return (!el.type || el.type === "text") && el.autocomplete !== "new-password" && !el.list;
    return false;
  }
  function editRoot(el) { let r = el; while (r.parentElement && r.parentElement.isContentEditable) r = r.parentElement; return r; }

  /* ----- Anzeige: grauer Rest des Wortes am Cursor und Liste darunter ----- */
  const ghost = document.createElement("div"); ghost.id = "txtGhost";
  const pop = document.createElement("div"); pop.id = "txtAcPop"; pop.className = "no-print";
  pop.addEventListener("mousedown", e => e.preventDefault());
  let st = null;   // {el, kind, prefix, items, i, mode, node, off, start, rect, font}
  function hide() { st = null; ghost.style.display = "none"; pop.style.display = "none"; }
  function caretRect(el) {
    if (el.isContentEditable) {
      const sel = getSelection(); if (!sel.rangeCount) return null;
      const r = sel.getRangeAt(0).cloneRange(); r.collapse(true);
      let rc = r.getClientRects()[0];
      if (!rc) { const n = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement; const b = n.getBoundingClientRect(); rc = { left: b.left, right: b.left, top: b.top, bottom: b.top + parseFloat(getComputedStyle(n).lineHeight || 20), height: 20 }; }
      return rc;
    }
    // Eingabefeld: Spiegel-Element zum Ausmessen
    const cs = getComputedStyle(el), m = document.createElement("div");
    ["font", "letterSpacing", "padding", "border", "boxSizing", "lineHeight", "textTransform", "wordSpacing", "textIndent", "whiteSpace", "wordWrap", "tabSize"].forEach(k => m.style[k] = cs[k]);
    const b = el.getBoundingClientRect();
    m.style.position = "fixed"; m.style.visibility = "hidden"; m.style.left = b.left + "px"; m.style.top = b.top + "px"; m.style.width = b.width + "px";
    m.style.whiteSpace = el.tagName === "INPUT" ? "pre" : "pre-wrap"; m.style.overflow = "hidden";
    m.textContent = el.value.slice(0, el.selectionStart);
    const sp = document.createElement("span"); sp.textContent = "​"; m.appendChild(sp);
    document.body.appendChild(m);
    const r = sp.getBoundingClientRect(); m.remove();
    const x = r.left - (el.scrollLeft || 0), y = r.top - (el.scrollTop || 0);
    if (x > b.right - 4 || y > b.bottom) return null;
    return { left: x, right: x, top: y, bottom: y + r.height, height: r.height };
  }
  function context(el) {
    if (el.isContentEditable) {
      const sel = getSelection();
      if (!sel.rangeCount || !sel.isCollapsed) return null;
      const node = sel.anchorNode, off = sel.anchorOffset;
      if (!node || node.nodeType !== 3) return null;
      const before = node.textContent.slice(0, off), after = node.textContent.slice(off);
      return { before, after, node, off, fontEl: node.parentElement };
    }
    if (el.selectionStart !== el.selectionEnd) return null;
    const v = el.value, p = el.selectionStart;
    const ls = Math.max(v.lastIndexOf("\n", p - 1) + 1, p - 200);
    return { before: v.slice(ls, p), after: v.slice(p, v.indexOf("\n", p) < 0 ? v.length : v.indexOf("\n", p)), fontEl: el };
  }
  function update(el) {
    if (!eligible(el)) return hide();
    const c = context(el);
    if (!c || /^[A-Za-zÄÖÜäöüß0-9]/.test(c.after)) return hide();   // mitten im Wort: nichts vorschlagen
    let m = c.before.match(/([A-Za-zÄÖÜäöüß][A-Za-zÄÖÜäöüß\-]*)$/), items = [], mode = "word", prefix = "";
    const prevOf = s => { const x = s.match(/([A-Za-zÄÖÜäöüß][A-Za-zÄÖÜäöüß\-]*)[  ]+$/); return x ? x[1] : null; };
    if (m && m[1].length >= 2) {
      prefix = m[1];
      items = suggest(prefix, prevOf(c.before.slice(0, c.before.length - prefix.length)));
    } else if (!m && /[A-Za-zÄÖÜäöüß][  ]$/.test(c.before) && !/[  ]{2}$/.test(c.before)) {
      const prev = prevOf(c.before), w = prev && nextWord(prev);
      if (w) { items = [{ w }]; mode = "next"; }
    }
    if (!items.length) return hide();
    const rect = caretRect(el);
    if (!rect) return hide();
    st = { el, c, prefix, items, i: 0, mode, rect, font: getComputedStyle(c.fontEl).font, color: getComputedStyle(c.fontEl).color };
    paint();
  }
  function paint() {
    const { rect, items, i, prefix, mode } = st;
    const rest = items[i].w.slice(prefix.length);
    ghost.textContent = rest;
    ghost.style.font = st.font;
    ghost.style.left = rect.right + "px"; ghost.style.top = rect.top + "px"; ghost.style.lineHeight = (rect.bottom - rect.top) + "px";
    if (!ghost.isConnected) document.body.appendChild(ghost);
    ghost.style.display = rest ? "block" : "none";
    if (mode === "next" || items.length < 2) { pop.style.display = "none"; return; }
    pop.innerHTML = "";
    items.forEach((it, k) => {
      const d = document.createElement("div");
      d.className = "ac-item" + (k === i ? " sel" : "");
      d.innerHTML = "<b>" + esc(it.w.slice(0, prefix.length)) + "</b>" + esc(it.w.slice(prefix.length)) + (k === i ? '<span class="tac-key">Tab</span>' : "");
      d.onclick = () => { st.i = k; accept(); };
      pop.appendChild(d);
    });
    if (!pop.isConnected) document.body.appendChild(pop);
    pop.style.display = "block";
    const W = window.innerWidth, H = window.innerHeight, r = pop.getBoundingClientRect();
    pop.style.left = Math.max(4, Math.min(rect.left - 8, W - r.width - 8)) + "px";
    pop.style.top = (rect.bottom + 4 + r.height > H - 8 ? rect.top - r.height - 4 : rect.bottom + 4) + "px";
  }
  function accept() {
    if (!st) return false;
    const { el, c, prefix, items, i } = st, w = items[i].w;
    hide();
    el.focus();
    if (el.isContentEditable) {
      const sel = getSelection(), r = document.createRange();
      r.setStart(c.node, c.off - prefix.length); r.setEnd(c.node, c.off);
      sel.removeAllRanges(); sel.addRange(r);
    } else {
      const p = el.selectionStart; el.setSelectionRange(p - prefix.length, p);
    }
    document.execCommand("insertText", false, w);
    return true;
  }
  /* ----- Ereignisse ----- */
  let skip = false;
  document.addEventListener("input", e => {
    if (skip) return;
    const el = e.target;
    if (!(el.isContentEditable || el.tagName === "TEXTAREA" || el.tagName === "INPUT")) return;
    if (e.inputType && !/^insert(Text|CompositionText)?$/.test(e.inputType) && e.inputType !== "deleteContentBackward") return hide();
    update(el);
  }, true);
  document.addEventListener("keydown", e => {
    if (!st) return;
    if (e.target !== st.el && !(st.el.contains && st.el.contains(e.target))) return hide();
    if (e.key === "Tab" && !e.shiftKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); skip = true; accept(); skip = false; return; }
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && pop.style.display === "block" && st.items.length > 1) {
      e.preventDefault(); e.stopImmediatePropagation();
      st.i = (st.i + (e.key === "ArrowDown" ? 1 : -1) + st.items.length) % st.items.length; paint(); return;
    }
    if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); hide(); return; }
    if (!["Shift", "Control", "Alt", "Meta", "CapsLock"].includes(e.key) && e.key.length !== 1 && e.key !== "Backspace") hide();
  }, true);
  document.addEventListener("mousedown", e => { if (st && !pop.contains(e.target)) hide(); }, true);
  document.addEventListener("focusout", () => setTimeout(() => { if (st && document.activeElement !== st.el && !(st.el.contains && st.el.contains(document.activeElement))) hide(); }, 0));
  window.addEventListener("scroll", () => hide(), true);
  window.addEventListener("resize", () => hide());
  function setOn(v) {
    on = !!v; lsSet(ON_KEY, on ? "1" : "0"); if (!on) hide();
    document.querySelectorAll(".ts-acbtn").forEach(b => { b.classList.toggle("on", on); b.title = tip(); });
  }
  const tip = () => "Wortvorschläge beim Schreiben: " + (on ? "an" : "aus") + ". Tab übernimmt den Vorschlag, ↑ ↓ wählt, Esc schließt.";
  return { suggest, nextWord, build, hide, setOn, toggle: () => setOn(!on), tip, get on() { return on; }, _state: () => st };
})();
window.__textac = TextAc;
