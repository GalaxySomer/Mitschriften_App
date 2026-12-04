"use strict";

/* ================= Dateien mit der passenden App öffnen =================
   Im HUB (ab 2.6.1): Eine Datei, die eine andere App öffnet (.py → Codia, .asm → Assemblix, .diaplot → Diaplot),
   geht beim Anklicken im Explorer direkt dorthin. Umgekehrt öffnet Skriva Mitschriften, Lern-Apps und PDFs,
   die eine andere App aus ihrem Explorer weiterreicht. Ohne HUB bleibt alles wie bisher. */
const OpenWith = (() => {
  const H = window.hubFile && typeof window.hubFile.file === "function" ? window.hubFile : null;
  const L = window.hubLink && typeof window.hubLink.ready === "function" ? window.hubLink : null;
  let ready = false;
  const queue = [];
  // Datei weitergeben; true, wenn eine andere App sie öffnet
  async function send(path) {
    if (!H || Drive.kind !== "fs" || typeof HubFs === "undefined" || !HubFs) return false;
    const t = H.target(baseOf(path));
    if (!t) return false;
    const r = await H.file(path);
    if (r && r.ok) return true;
    if (r && r.error) alert("„" + baseOf(path) + "“ konnte nicht in " + t.name + " geöffnet werden: " + r.error);
    return false;
  }
  async function open(f) {
    const low = f.name.toLowerCase();
    if (!f.parts) { alert("„" + f.name + "“ aus " + f.source + " liegt nicht in deinem Skriva-Ordner. Wähle in Skriva denselben Ordner, dann geht es."); return; }
    if (low.endsWith(EXT)) await openPath(f.parts);
    else if (low.endsWith(APP_EXT)) await openApp(f.parts);
    else if (isPdf(low)) await openPdf(f.parts);
  }
  if (H) H.onFile(f => { if (ready) open(f); else queue.push(f); });
  if (H && L) L.ready();   // Der HUB schickt Dateien, die beim Start schon warteten
  return {
    send,
    // Ordner ist offen: wartende Dateien öffnen
    async drive() { ready = true; for (const f of queue.splice(0)) await open(f); }
  };
})();
