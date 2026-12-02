"use strict";

if (feat("Learn")) document.getElementById("btnNewApp").onclick = () => Learn.newIn(document.body.dataset.mode === "doc" && current ? parentOf(current.path)
  : document.body.dataset.mode === "app" && currentApp ? parentOf(currentApp.path) : viewDir);
if (feat("Learn")) document.getElementById("btnDue").onclick = () => Learn.showDue(true);
if (feat("Learn")) setInterval(() => { if (Drive.kind && document.body.dataset.mode !== "welcome") Learn.showDue(false); }, 10 * 60000);
document.getElementById("btnNew").onclick = () => newNoteIn(document.body.dataset.mode === "doc" && current ? parentOf(current.path) : viewDir);
document.getElementById("btnNewFolder").onclick = () => newFolderIn(document.body.dataset.mode === "doc" && current ? parentOf(current.path) : viewDir);
document.getElementById("btnRescan").onclick = () => refreshAll();
document.getElementById("titel").addEventListener("change", renameCurrentToTitle);

function preparePrint() {
  if (!current) return;
  saveNow();
  document.getElementById("pFachText").textContent = current.fach;
  document.getElementById("pDatum").textContent = deDate(current.datum);
  document.getElementById("pTitel").textContent = current.titel;
  [...blocksEl.children].forEach(el => { el.classList.remove("editing"); if (el._prepPrint) el._prepPrint(); });
}
window.addEventListener("beforeprint", preparePrint);
async function exportPdf(path) {
  if (path && (!current || pkey(current.path) !== pkey(path) || document.body.dataset.mode !== "doc")) await openPath(path);
  if (!current) return;
  preparePrint();
  const old = document.title;
  document.title = [current.fach, current.titel, deDate(current.datum)].filter(Boolean).join(" – ") || "Mitschrift";
  setTimeout(() => { window.print(); document.title = old; }, 50);
};
