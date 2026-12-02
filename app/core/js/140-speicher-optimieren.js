"use strict";

/* ================= Speicher optimieren: alle Dateien des Ordners packen (oder wieder entpacken) ================= */
const PackTool = (() => {
  let dlg = null, busy = false;
  const size = b => b < 1024 ? b + " Byte" : b < 1048576 ? (b / 1024).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " KB" : (b / 1048576).toLocaleString("de-DE", { maximumFractionDigits: 2 }) + " MB";
  async function docFiles() {
    const out = [];
    const walk = n => { if (!n) return; n.files.forEach(f => { if (f.note || f.app) out.push(f.path); }); n.dirs.forEach(walk); };
    walk(tree);
    try { (await listDir([])).forEach(e => { if (e.kind === "file" && Pack.isDocName(e.name) && e.name.startsWith(".")) out.push([e.name]); }); } catch (e) {}
    return out;
  }
  async function isPacked(p) {
    try {
      if (Drive.kind === "local") return localNode(p).s.startsWith("data:application/gzip");
      return Pack.isGz(new Uint8Array(await (await readBlob(p)).slice(0, 2).arrayBuffer()));
    } catch (e) { return false; }
  }
  async function stats() {
    const files = await docFiles();
    let total = 0, packed = 0;
    for (const p of files) { try { total += await rawSize(p); if (await isPacked(p)) packed++; } catch (e) {} }
    return { files, total, packed };
  }
  function build() {
    dlg = document.createElement("div"); dlg.id = "packDlg";
    dlg.innerHTML = '<div class="cd-box" role="dialog" aria-label="Speicher optimieren"></div>';
    dlg.addEventListener("mousedown", e => { if (e.target === dlg && !busy) close(); });
    dlg.addEventListener("keydown", e => { if (e.key === "Escape" && !busy) close(); });
    document.body.appendChild(dlg);
  }
  function close() { dlg.classList.remove("open"); }
  async function open() {
    if (!dlg) build();
    const box = dlg.firstChild;
    dlg.classList.add("open");
    box.innerHTML = "<h3>🗜 Speicher optimieren</h3><p class='small'>Zähle Dateien …</p>";
    const s = await stats();
    const on = Pack.enabled();
    box.innerHTML = `<h3>🗜 Speicher optimieren</h3>
      <p>Mitschriften, Lern-Apps, Lexikon und Kalender können komprimiert gespeichert werden. Inhalt und Funktionen bleiben genau gleich, die Dateien werden nur kleiner, meist um 60 bis 90 %. Bilder darin werden nicht verändert.</p>
      <label class="pk-chk"><input type="checkbox" class="pk-on" ${on ? "checked" : ""} ${Pack.can ? "" : "disabled"}> Neue und geänderte Dateien komprimiert speichern (empfohlen)</label>
      ${Pack.can ? "" : "<p class='small' style='color:var(--danger)'>Dieser Browser kann nicht komprimieren. Mit einem aktuellen Chrome, Edge oder Firefox geht es.</p>"}
      <div class="pk-stats"><b>${s.files.length}</b> Dateien, zusammen <b>${size(s.total)}</b>, davon <b>${s.packed}</b> schon komprimiert.</div>
      <div class="pk-prog small"></div>
      <p class="small">Komprimierte Dateien lassen sich nur mit dieser Version von Mitschriften öffnen, nicht mehr mit einem Texteditor. Mit „Alle entpacken“ machst du das jederzeit rückgängig.</p>
      <div class="cd-acts"><button class="primary pk-go">${on ? "Jetzt alle Dateien komprimieren" : "Alle Dateien entpacken"}</button><span class="ab-spacer"></span><button class="pk-close">Schließen</button></div>`;
    const go = box.querySelector(".pk-go");
    box.querySelector(".pk-on").onchange = e => { Pack.set(e.target.checked); go.textContent = e.target.checked ? "Jetzt alle Dateien komprimieren" : "Alle Dateien entpacken"; };
    box.querySelector(".pk-close").onclick = () => { if (!busy) close(); };
    go.onclick = () => run(s.files, box);
    go.focus();
  }
  async function run(files, box) {
    if (busy) return;
    busy = true;
    const prog = box.querySelector(".pk-prog");
    box.querySelectorAll("button, input").forEach(b => b.disabled = true);
    try { await flushSave(); } catch (e) {}
    let before = 0, after = 0, done = 0;
    const failed = [];
    for (const p of files) {
      prog.textContent = "Bearbeite " + (done + 1) + " von " + files.length + ": " + baseOf(p);
      try {
        const b0 = await rawSize(p), text = await readText(p);
        JSON.parse(text);                       // nur gültige Dateien anfassen
        await writeFile(p, text);
        if (await readText(p) !== text) { const was = Pack.enabled(); Pack.set(false); await writeFile(p, text); Pack.set(was); throw new Error("Prüfung fehlgeschlagen, ungepackt gelassen"); }
        before += b0; after += await rawSize(p);
      } catch (e) { failed.push(baseOf(p) + " (" + e.message + ")"); }
      done++;
    }
    busy = false;
    const pct = before ? Math.round((1 - after / before) * 100) : 0;
    prog.innerHTML = `<b>Fertig.</b> ${done - failed.length} Dateien: vorher ${size(before)}, jetzt ${size(after)}` + (before ? ` (${pct >= 0 ? "−" + pct : "+" + -pct} %)` : "") + "." + (failed.length ? "<br>Nicht geändert: " + esc(failed.join(", ")) : "");
    box.querySelectorAll("button, input").forEach(b => b.disabled = false);
    if (!Pack.can) box.querySelector(".pk-on").disabled = true;
    try { await refreshAll(); } catch (e) {}
    try { const n = await stats(); box.querySelector(".pk-stats").innerHTML = `<b>${n.files.length}</b> Dateien, zusammen <b>${size(n.total)}</b>, davon <b>${n.packed}</b> komprimiert.`; } catch (e) {}
  }
  return { open, stats, isPacked, size };
})();
