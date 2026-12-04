"use strict";

/* ================= Zahlensystem-Datei (.zahlen) =================
   Gleiche Datei in Assemblix (features/zahlen) und Skriva (features/zahlensysteme): Skriva zeigt die ganze Datei als
   Block in der Mitschrift, Assemblix bearbeitet sie. Inhalt: { app: "zahlen", version: 1, titel, items: [...] }
     conv  { value, base, extra, steps, stepTo }      Zahl umrechnen (mit Rechenweg)
     calc  { expr, base, zk }                         Rechnen im Zahlensystem (zk = Bitbreite fürs Zweierkomplement, 0 = aus)
     table { from, to, dec, bin, oct, hex, zk, bits, pad, other, preset }   Zahlentabelle (preset: oct, hex, zk, pow)
     text  { text }                                   Notiz
   Braucht: parseInBase, toBase, binGroup, stepsFor, BaseCalc, Rechenblatt, esc. */
const ZahlenDoc = (() => {
  const EXT = ".zahlen";
  const NAME = { 2: "Binär", 8: "Oktal", 10: "Dezimal", 16: "Hexadezimal" };
  const DEF = {
    work: { task: "", text: "", base: 10, show: false },
    conv: { value: "", base: 10, extra: 0, steps: true, stepTo: 0 },
    calc: { expr: "", base: 2, zk: 0 },
    table: { from: 0, to: 15, dec: true, bin: true, oct: false, hex: true, zk: false, bits: 8, pad: 4, other: 0, preset: "" },
    text: { text: "" }
  };
  const LABEL = { work: "Rechenblatt", conv: "Umrechnen", calc: "Rechnen", table: "Zahlentabelle", text: "Notiz" };
  const B = b => Math.max(2, Math.min(36, Math.round(+b) || 10));
  const sub = b => "<sub>" + b + "</sub>";
  const fresh = type => Object.assign({ type }, JSON.parse(JSON.stringify(DEF[type])));
  function blank(titel) { return { app: "zahlen", version: 1, titel: titel || "", items: [] }; }
  function normalize(d) {
    d = d && typeof d === "object" ? d : {};
    const items = (Array.isArray(d.items) ? d.items : []).filter(i => i && DEF[i.type]).map(i => Object.assign(fresh(i.type), i));
    return { app: "zahlen", version: 1, titel: String(d.titel || ""), items };
  }
  function parse(text) { if (!String(text || "").trim()) return blank(); return normalize(JSON.parse(text)); }
  const stringify = doc => JSON.stringify(normalize(doc), null, 1);

  /* ---------- Umrechnen ---------- */
  function convData(it) {
    const from = B(it.base);
    const n = parseInBase(String(it.value), from);
    const targets = [...new Set([2, 8, 10, 16, ...(+it.extra ? [B(it.extra)] : [])])];
    const rows = targets.map(b => ({ b, v: b === from ? toBase(n, b) : toBase(n, b) }));
    const stepTo = +it.stepTo && B(it.stepTo) !== from ? B(it.stepTo) : (from === 10 ? 2 : 10);
    return { n, from, rows, stepTo, steps: stepsFor(n, from, stepTo) };
  }
  function convHtml(it) {
    if (!String(it.value).trim()) return empty("Gib eine Zahl ein.");
    let c;
    try { c = convData(it); } catch (e) { return err(e.message || "Ungültige Zahl"); }
    const head = "<b>" + esc(String(it.value).trim()) + sub(c.from) + "</b> = " + c.rows.filter(r => r.b !== c.from).map(r => esc(r.v) + sub(r.b)).join(" = ");
    const grid = '<table class="zd-grid">' + c.rows.map(r => "<tr" + (r.b === c.from ? ' class="zd-from"' : "") + "><th>Basis " + r.b + (NAME[r.b] ? " <small>" + NAME[r.b] + "</small>" : "") + "</th><td><code>" + esc(r.v) + "</code></td></tr>").join("") + "</table>";
    const steps = it.steps ? '<div class="zd-steps-h">Rechenweg nach Basis ' + c.stepTo + '</div><pre class="zd-steps">' + esc(c.steps) + "</pre>" : "";
    return '<div class="zd-eq">' + head + "</div>" + grid + steps;
  }

  /* ---------- Rechnen ---------- */
  function calcHtml(it) {
    if (!String(it.expr).trim()) return empty("Gib eine Rechnung ein, z. B. 1001.1010 + 0011.0110.");
    try { const r = BaseCalc.compute(String(it.expr), B(it.base), +it.zk || 0); return '<div class="zd-sum">= ' + r.summary + "</div>" + r.html; }
    catch (e) { return err(e.message); }
  }

  /* ---------- Tabelle (wie früher Skrivas Zahlentabelle) ---------- */
  const cv = (v, b, pad) => { const s = (v < 0 ? -v : v).toString(b).toUpperCase().padStart(pad || 0, "0"); return (v < 0 ? "−" : "") + s; };
  const zkOf = (v, n) => v < -(2 ** (n - 1)) || v >= 2 ** (n - 1) ? "—" : ((v + 2 ** n) % 2 ** n).toString(2).padStart(n, "0");
  function tableRows(o) {
    const bits = Math.max(2, Math.min(16, Math.round(+o.bits) || 8)), pad = Math.max(0, Math.min(64, Math.round(+o.pad) || 0));
    const from = Math.trunc(+o.from) || 0, to = Math.trunc(+o.to);
    if (o.preset === "zk") {
      const rows = [["Binärwert", "Interpretation als Zweierkomplement", "Interpretation als vorzeichenlose Zahl"]];
      for (let u = 0; u < 2 ** bits && u < 1024; u++) rows.push([binGroup(u.toString(2).padStart(bits, "0")), String(u >= 2 ** (bits - 1) ? u - 2 ** bits : u).replace("-", "−"), String(u)]);
      return rows;
    }
    if (!(to >= from)) throw new Error("„bis“ muss mindestens so groß wie „von“ sein.");
    if (to - from > 511) throw new Error("Höchstens 512 Zeilen.");
    if (o.preset === "pow") {
      const rows = [["Potenz", "Dezimal", "Binär", "Hexadezimal"]];
      for (let k = Math.max(0, from); k <= Math.min(to, 52); k++) rows.push(["2^" + k, (2 ** k).toLocaleString("de-DE"), binGroup((2 ** k).toString(2)), (2 ** k).toString(16).toUpperCase()]);
      return rows;
    }
    if (o.preset === "oct") { const rows = [["Binärzahl", "Oktalziffer"]]; for (let v = 0; v <= 7; v++) rows.push([cv(v, 2, 3), String(v)]); return rows; }
    if (o.preset === "hex") { const rows = [["Binärzahl", "Hexadezimalziffer", "Dezimal"]]; for (let v = 0; v <= 15; v++) rows.push([cv(v, 2, 4), cv(v, 16), String(v)]); return rows; }
    const cols = [];
    if (o.dec) cols.push(["Dezimal", v => String(v).replace("-", "−")]);
    if (o.bin) cols.push(["Binär", v => {
      if (v < 0) { const z = zkOf(v, Math.max(bits, pad, 4)); return z === "—" ? "—" : binGroup(z) + " (ZK)"; }
      const b = cv(v, 2, pad);
      return pad % 4 ? b : binGroup(b);
    }]);
    if (o.oct) cols.push(["Oktal", v => cv(v, 8, pad ? Math.ceil(pad / 3) : 0)]);
    if (o.hex) cols.push(["Hexadezimal", v => cv(v, 16, pad ? Math.ceil(pad / 4) : 0)]);
    if (o.zk) cols.push(["Zweierkomplement (" + bits + " Bit)", v => { const z = zkOf(v, bits); return z === "—" ? z : binGroup(z); }]);
    if (+o.other) cols.push(["Basis " + B(o.other), v => cv(v, B(o.other), 0)]);
    if (!cols.length) throw new Error("Wähle mindestens eine Spalte.");
    const rows = [cols.map(c => c[0])];
    for (let v = from; v <= to; v++) rows.push(cols.map(c => c[1](v)));
    return rows;
  }
  function tableHtml(it) {
    let rows;
    try { rows = tableRows(it); } catch (e) { return err(e.message); }
    return '<table class="zd-table"><thead><tr>' + rows[0].map(c => "<th>" + esc(c) + "</th>").join("") + "</tr></thead><tbody>" +
      rows.slice(1).map(r => "<tr>" + r.map(c => "<td>" + esc(c) + "</td>").join("") + "</tr>").join("") + "</tbody></table>";
  }

  /* ---------- Rechenblatt (zum Lesen: Zeilen mit ✓/✗, Lösungen nur bei „show“) ---------- */
  function workHtml(it) {
    const text = String(it.text || ""), task = String(it.task || "").trim();
    const res = Rechenblatt.check(text, B(it.base), task), p = res.plan;
    const head = task ? '<div class="zd-task"><b>Aufgabe:</b> <code>' + esc(task) + "</code>" + (p && p.title ? ' <span class="zd-ptitle">' + esc(p.title) + "</span>" : "") +
      (p && p.steps ? ' <span class="zd-prog' + (p.finished ? " fin" : "") + '">' + (p.finished ? "✓ gelöst" : p.done.size + "/" + p.steps.length + " Schritte") + "</span>" : "") + "</div>" : "";
    if (!text.trim()) return head + empty("Noch nichts gerechnet");
    return head + '<div class="zd-work">' + text.split("\n").map((l, i) => {
      const r = res[i] || {};
      const mark = r.st === "ok" ? '<span class="zd-wm ok" title="' + esc(r.msg || "Richtig") + '">✓</span>' : r.st === "bad" || r.st === "err" ? '<span class="zd-wm bad">✗ ' + esc(r.msg || "") + "</span>" :
        r.st === "info" && it.show && r.sol ? '<span class="zd-wm info">= ' + esc(r.sol) + "</span>" : "";
      return '<div class="zd-wl"><code>' + (Rechenblatt.pretty(l) || "&nbsp;") + "</code>" + mark + "</div>";
    }).join("") + "</div>";
  }

  /* ---------- Notiz ---------- */
  const textHtml = it => String(it.text || "").trim() ? '<div class="zd-text">' + esc(it.text).replace(/\n/g, "<br>") + "</div>" : empty("Leere Notiz");

  const empty = t => '<div class="zd-empty">' + esc(t) + "</div>";
  const err = t => '<div class="zd-err">' + esc(t) + "</div>";
  function itemHtml(it) {
    try { return ({ work: workHtml, conv: convHtml, calc: calcHtml, table: tableHtml, text: textHtml })[it.type](it); }
    catch (e) { return err(e.message || String(e)); }
  }
  function title(it) {
    if (it.type === "work") return (String(it.task || "").trim() ? "Rechnung" : "Rechenblatt") + (B(it.base) !== 10 ? " · Zahlen ohne Angabe im " + Rechenblatt.sysName(B(it.base)) : "");
    if (it.type === "conv") return "Umrechnen" + (String(it.value).trim() ? ": " + String(it.value).trim() + " (Basis " + B(it.base) + ")" : "");
    if (it.type === "calc") return "Rechnen im " + (B(it.base) === 2 ? "Binärsystem" : B(it.base) === 8 ? "Oktalsystem" : B(it.base) === 16 ? "Hexadezimalsystem" : B(it.base) === 10 ? "Dezimalsystem" : B(it.base) + "er-System") + (+it.zk ? " · Zweierkomplement " + it.zk + " Bit" : "");
    if (it.type === "table") return it.preset === "zk" ? "Zweierkomplement " + (it.bits || 8) + " Bit" : it.preset === "pow" ? "Zweierpotenzen" : it.preset === "oct" ? "Binär ↔ Oktalziffer" : it.preset === "hex" ? "Binär ↔ Hexziffer" : "Zahlentabelle " + it.from + " bis " + it.to;
    return "";
  }
  // ganze Datei als HTML (Skriva-Block, Druck, Vorschau)
  function render(doc) {
    doc = normalize(doc);
    const items = doc.items.map(it => '<section class="zd-item zd-' + it.type + '">' + (it.type !== "text" ? '<div class="zd-h">' + esc(title(it)) + "</div>" : "") + itemHtml(it) + "</section>").join("");
    return '<div class="zd">' + (doc.titel ? '<div class="zd-titel">' + esc(doc.titel) + "</div>" : "") + (items || empty("Noch leer.")) + "</div>";
  }
  return { EXT, DEF, LABEL, blank, fresh, normalize, parse, stringify, render, itemHtml, title, tableRows, convData };
})();
