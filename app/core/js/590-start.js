"use strict";

// Die KI-Funktion wurde entfernt: alte Einstellungen (auch einen gespeicherten API-Schlüssel) löschen
try { localStorage.removeItem("mitschriften-ai"); localStorage.removeItem("mitschriften-ai-open"); } catch (e) {}
(async function start() {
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
