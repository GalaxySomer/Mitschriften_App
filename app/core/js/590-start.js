"use strict";

// Die KI-Funktion wurde entfernt: alte Einstellungen (auch einen gespeicherten API-Schlüssel) löschen
try { localStorage.removeItem("mitschriften-ai"); localStorage.removeItem("mitschriften-ai-open"); } catch (e) {}
// Im HUB: Ordner kommt vom HUB und bleibt gespeichert. Ohne Ordner fragt ein Fenster einmal nach einem.
async function hubOpen(info) {
  // frühere Ablage im Browser: beim ersten Ordner anbieten, sie dorthin zu kopieren
  if (lsGet(MODE_KEY) === "local" && !Drive.kind) { localLoad(); Drive.kind = "local"; }
  document.getElementById("folderDlg").hidden = true;
  await openRoot(hubRoot(info));
}
async function hubPick() {
  let info = null;
  try { info = await HubFs.pick(); } catch (e) { alert("Der Ordner konnte nicht geöffnet werden: " + e.message); }
  if (info) await hubOpen(info);
  return info;
}
function hubAsk() {
  const d = document.getElementById("folderDlg");
  d.hidden = false;
  document.getElementById("fdPick").onclick = () => hubPick();
  setTimeout(() => document.getElementById("fdPick").focus(), 50);
}
(async function start() {
  if (Viewer.on) return Viewer.start();   // Nur-Lese-Ansicht im iframe (Mitschrift daneben)
  if (HubFs) {
    document.body.classList.add("hub-fs");
    setMode("welcome");
    let info = null;
    try { info = await HubFs.root(); } catch (e) {}
    if (info) {
      try { return await hubOpen(info); }
      catch (e) { alert("Der Ordner „" + info.name + "“ konnte nicht geöffnet werden: " + e.message); }
    }
    return hubAsk();
  }
  setMode("welcome");
  const canFs = typeof window.showDirectoryPicker === "function";
  if (!canFs) {
    document.getElementById("wPick").disabled = true;
    document.getElementById("wNote").textContent = "Dieser Browser kann keine Ordner auf dem Computer öffnen. Mit Google Chrome oder Microsoft Edge geht das. Hier kannst du stattdessen im Browser-Speicher arbeiten.";
  }
  if (lsGet(MODE_KEY) === "local") return openLocal();
  if (!canFs) return;
  const h = await idbGet("root");
  if (!h) return;
  let perm = "prompt";
  try { perm = await h.queryPermission({ mode: "readwrite" }); } catch (e) {}
  if (perm === "granted") return openRoot(h);
  const b = document.getElementById("wReopen");
  b.hidden = false;
  b.textContent = "Ordner „" + h.name + "“ öffnen";
  b.onclick = async () => {
    try { if ((await h.requestPermission({ mode: "readwrite" })) === "granted") return openRoot(h); } catch (e) {}
    alert("Der Ordner konnte nicht geöffnet werden. Bitte wähle ihn neu aus.");
  };
})();
// für automatische Tests
window.__mitschriften = { openRoot, Term: feat("Term") ? (0, eval)("Term") : null, refreshAll, state: () => ({ notes, current, tree, viewDir }) };
