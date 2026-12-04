"use strict";

/* ================= Speichern ================= */
function noteJson() {
  return JSON.stringify({ app: "mitschriften", version: 2, id: current.id, fach: current.fach, titel: current.titel,
    datum: current.datum, updated: current.updated, blocks: current.blocks, settings: current.settings || Object.assign({}, PAGE_DEFAULT) });
}
function saveNow() {
  if (!current) return saveChain;
  collect();
  dirty = false;
  const path = current.path.slice(), json = noteJson();
  const meta = { id: current.id, titel: current.titel, fach: current.fach, datum: current.datum, path };
  saveChain = saveChain.then(() => writeFile(path, json)).then(() => {
    setSaveState(Drive.kind === "fs" ? "Gespeichert in „" + Drive.name + "“" : "Im Browser gespeichert");
    const i = notes.findIndex(n => pkey(n.path) === pkey(path));
    if (i >= 0) notes[i] = meta; else notes.push(meta);
    const fn = findFileNode(path); if (fn) fn.text = deepText(JSON.parse(json));
    if (typeof PdfSplit !== "undefined" && PdfSplit.noteSaved) PdfSplit.noteSaved(path);
  }).catch(e => { dirty = true; setSaveState("Speichern fehlgeschlagen: " + e.message); });
  return saveChain;
}
function scheduleSave() {
  if (!current) { if (document.body.dataset.mode === "app" && currentApp && feat("Learn")) Learn.blocksChanged(); return; }
  dirty = true;
  setSaveState("Ungespeichert …");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { saveNow(); updatePageMarks(); }, 600);
}
async function flushSave() {
  if (typeof Learn !== "undefined") await Learn.flush();
  clearTimeout(saveTimer);
  if (dirty && current) await saveNow(); else await saveChain;
}
// Dateiname folgt der Überschrift
async function renameCurrentToTitle() {
  if (!current) return;
  const base = cleanName(document.getElementById("titel").value) || "Unbenannt";
  const curName = baseOf(current.path);
  if (curName.toLowerCase() === (base + EXT).toLowerCase()) return;
  await flushSave();
  const name = await uniqueName(parentOf(current.path), base + EXT, curName);
  if (name === curName) return;
  const from = current.path, to = [...parentOf(current.path), name];
  try { await moveEntry(from, to); } catch (e) { setSaveState("Umbenennen fehlgeschlagen: " + e.message); return; }
  fixPaths(from, to);
  lsSet(lastKey(), JSON.stringify(current.path));
  await refreshAll();
}
