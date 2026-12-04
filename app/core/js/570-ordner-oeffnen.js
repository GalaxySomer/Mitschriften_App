"use strict";

/* ================= Ordner öffnen ================= */
const oldNotes = () => { try { return JSON.parse(lsGet(OLD_KEY)) || []; } catch (e) { return []; } };
const importedKey = () => "mitschriften-v1-uebernommen-" + Drive.kind + "-" + Drive.name;
// Mitschriften der früheren Version (nur im Browser) als Dateien ablegen, je Fach ein Ordner
async function importOld() {
  const failed = [];
  for (const n of oldNotes()) {
    if (!n || !Array.isArray(n.blocks)) continue;
    try {
      const dir = cleanName(n.fach) ? [cleanName(n.fach)] : [];
      await ensureDir(dir);
      const name = await uniqueName(dir, (cleanName(n.titel) || "Unbenannt") + EXT);
      await writeFile([...dir, name], JSON.stringify({ app: "mitschriften", version: 2, ...n }));
      if (dir.length) expanded.add(pkey(dir));
    } catch (e) { failed.push((n.titel || "ohne Überschrift") + " (" + e.message + ")"); }
  }
  lsSet(importedKey(), "1");
  if (failed.length) alert("Diese Mitschriften konnten nicht übernommen werden:\n" + failed.join("\n"));
}
// Browser-Ablage in den gewählten Ordner kopieren
async function copyLocalInto(node, parts) {
  for (const [name, n] of Object.entries(node.c)) {
    if (n.t === "d") { await ensureDir([...parts, name]); await copyLocalInto(n, [...parts, name]); }
    else await writeFile([...parts, await uniqueName(parts, name)], n.s);
  }
}

async function openRoot(handle) {
  await flushSave();
  const hadLocal = Drive.kind === "local" && Drive.local && Object.keys(Drive.local.c).length;
  const local = Drive.local;
  expanded.clear(); expanded.add("");
  Drive.kind = "fs"; Drive.root = handle; Drive.name = handle.name || "Ordner";
  if (!handle.native) idbSet("root", handle);
  lsSet(MODE_KEY, "fs");
  if (hadLocal && confirm("Sollen die Mitschriften aus dem Browser-Speicher in den Ordner „" + handle.name + "“ kopiert werden?")) {
    await copyLocalInto(local, []);
  }
  await afterOpen();
}
async function openLocal() {
  await flushSave();
  expanded.clear(); expanded.add("");
  Drive.kind = "local"; Drive.root = null; Drive.name = "Im Browser";
  localLoad();
  lsSet(MODE_KEY, "local");
  if (oldNotes().length && !lsGet(importedKey())) await importOld();
  await afterOpen();
}
async function afterOpen() {
  current = null;
  blocksEl.innerHTML = "";
  viewDir = [];
  await scan();
  document.getElementById("driveInfo").textContent = Drive.kind === "fs" ? "Ordner: " + Drive.name : "Nur im Browser gespeichert";
  document.getElementById("abFolder").textContent = Drive.kind === "fs" ? Drive.name : "Im Browser";
  let last = null;
  try { last = JSON.parse(lsGet(lastKey())); } catch (e) {}
  if (Array.isArray(last) && notes.some(n => pkey(n.path) === pkey(last))) await openPath(last);
  else showFolder([]);
  if (feat("Term")) Term.afterOpen();
  if (feat("PdfSplit")) PdfSplit.afterOpen();
  if (feat("Lexikon")) Lexikon.reset();
  if (feat("Gesetze")) Gesetze.reset();
  if (feat("Kalender")) await Kalender.afterOpen();
  if (feat("Learn")) await Learn.daily();
  if (feat("CatchUp")) await CatchUp.ensure();
  if (feat("Learn")) Learn.showDue(false);
  OpenWith.drive();   // Dateien abholen, die andere Apps schon weitergereicht haben
}
async function pickFolder() {
  let h;
  try { h = await window.showDirectoryPicker({ id: "mitschriften", mode: "readwrite" }); }
  catch (e) { return; }   // abgebrochen
  await openRoot(h);
}
document.getElementById("wPick").onclick = pickFolder;
document.getElementById("wLocal").onclick = openLocal;
document.getElementById("wBack").onclick = () => current ? setMode("doc") : showFolder(viewDir);
document.getElementById("btnSwitch").onclick = async () => {
  await flushSave();
  if (HubFs) { await hubPick(); return; }   // im HUB: gleich die Ordnerauswahl von Windows
  document.getElementById("wBack").hidden = !Drive.kind;
  setMode("welcome");
};
// Änderungen von außen (z. B. im Datei-Explorer) beim Zurückkehren übernehmen
window.addEventListener("focus", async () => {
  if (!Drive.kind || document.body.dataset.mode === "welcome") return;
  if (Drive.kind === "fs") await refreshAll();
  if (!feat("Learn")) return;
  await Learn.daily();
  Learn.showDue(false);
});

window.addEventListener("load", () => {
  if (window.katex) [...blocksEl.children].forEach(el => el._rerender && el._rerender());
});
window.addEventListener("beforeunload", e => {
  if (dirty && current) { saveNow(); e.preventDefault(); e.returnValue = ""; }
  if (feat("PdfEdit") && PdfEdit.dirty) { e.preventDefault(); e.returnValue = ""; }
});
