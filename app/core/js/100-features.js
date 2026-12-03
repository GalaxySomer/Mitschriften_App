"use strict";

/* ================= Features: Kern + installierbare Module ================= */
// Welche Features geladen sind, steht in window.MS_FEATURES (vom HUB bzw. Build eingetragen).
// feat("Name") prüft, ob ein globaler Name eines Features vorhanden ist (fehlt das Feature, gibt es ihn nicht).
const FEATURE_NAMES = { zeichnen: "Zeichnen", diagramme: "Diagramme & Grafik-Werkzeug", rechner: "Rechner & Gleichungen", zahlensysteme: "Zahlensysteme",
  logik: "Logik", python: "Python", avr: "AVR-Assembler & Arduino", pdf: "PDF-Werkzeuge", lexikon: "Lexikon & Formelsammlung", gesetze: "Gesetze",
  kalender: "Kalender", lernapps: "Lern-Apps", catchup: "Catch-up", terminal: "Terminal", modern: "Modernes Design" };
const feat = name => { try { return (0, eval)("typeof " + name) !== "undefined"; } catch (e) { return false; } };
function featureMissing(id) {
  alert("Dafür wird das Feature „" + (FEATURE_NAMES[id] || id) + "“ gebraucht, das nicht installiert ist.\n\nDu kannst es im HUB unter „Features“ installieren.");
}
const openApp = p => feat("Learn") ? Learn.open(p) : featureMissing("lernapps");
const openPdf = p => feat("PdfEdit") ? PdfEdit.open(p) : openOther(p);
// gemeinsam genutzt: Zahlenformat (Lexikon, Zahlensysteme) und Wiederholungs-Rhythmen der Lern-Apps
function fmtNum(x) { return String(parseFloat(x.toPrecision(10))).replace(".", ","); }
const REPEAT = [["none", "keine Wiederholung"], ["day", "täglich"], ["2days", "alle 2 Tage"], ["week", "wöchentlich"],
  ["2weeks", "alle 2 Wochen"], ["month", "monatlich"]];

// Menüs der Kopfzeile ausblenden, wenn alle Einträge zu nicht installierten Features gehören
document.querySelectorAll("#appbar .ab-menu").forEach(m => {
  const items = [...m.querySelectorAll(".ab-drop > .ab-btn")];
  if (items.length && items.every(b => getComputedStyle(b).display === "none")) m.style.display = "none";
});
