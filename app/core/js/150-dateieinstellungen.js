"use strict";

/* ================= Dateieinstellungen (Rechtsklick auf eine Datei): Seitenformat und Komprimierung ================= */
const FileSettings = (() => {
  let dlg = null;
  const LABEL = { A4: "A4 · 210 × 297 mm", A5: "A5 · 148 × 210 mm", A3: "A3 · 297 × 420 mm", B5: "B5 · 176 × 250 mm", Letter: "US Letter · 216 × 279 mm", Legal: "US Legal · 216 × 356 mm" };
  function build() {
    dlg = document.createElement("div"); dlg.id = "fsDlg";
    dlg.innerHTML = '<div class="cd-box" role="dialog" aria-label="Dateieinstellungen"></div>';
    dlg.addEventListener("mousedown", e => { if (e.target === dlg) close(); });
    dlg.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
    document.body.appendChild(dlg);
  }
  function close() { if (dlg) dlg.classList.remove("open"); }
  const isOpenNote = path => current && document.body.dataset.mode === "doc" && pkey(current.path) === pkey(path);
  async function open(path) {
    await flushSave();
    if (!dlg) build();
    const box = dlg.firstChild, isNote = baseOf(path).toLowerCase().endsWith(EXT);
    let d;
    try { d = JSON.parse(await readText(path)); } catch (e) { alert("Die Datei konnte nicht gelesen werden."); return; }
    const s = Object.assign({}, PAGE_DEFAULT, isOpenNote(path) ? current.settings : d.settings || {});
    const packed = await PackTool.isPacked(path), bytes = await rawSize(path).catch(() => 0);
    const glob = Pack.enabled() ? "an" : "aus";
    box.innerHTML = `<h3>⚙ Dateieinstellungen</h3><div class="fs-name"></div>
      ${isNote ? `<fieldset class="fs-sec"><legend>Seitenformat</legend>
        <div class="fs-row"><select class="fs-page">${Object.keys(PAGE_FORMATS).map(k => `<option value="${k}">${LABEL[k]}</option>`).join("")}</select>
          <span class="fs-or"><label><input type="radio" name="fsOr" value="portrait"> Hochformat</label><label><input type="radio" name="fsOr" value="landscape"> Querformat</label></span></div>
        <div class="fs-prev"><div class="fs-sheet"><i></i><i></i><i></i></div><span class="small fs-pinfo"></span></div>
      </fieldset>` : ""}
      <fieldset class="fs-sec"><legend>Komprimierung</legend>
        <label class="fs-opt"><input type="radio" name="fsPack" value="auto"> Wie in „🗜 Speicher“ eingestellt <span class="small">(zurzeit ${glob})</span></label>
        <label class="fs-opt"><input type="radio" name="fsPack" value="on"> Immer komprimieren <span class="small">(kleiner)</span></label>
        <label class="fs-opt"><input type="radio" name="fsPack" value="off"> Nicht komprimieren <span class="small">(mit Texteditor lesbar)</span></label>
        ${Pack.can ? "" : "<p class='small' style='color:var(--danger)'>Dieser Browser kann nicht komprimieren.</p>"}
        <div class="small fs-size">Jetzt: ${PackTool.size(bytes)}, ${packed ? "komprimiert" : "nicht komprimiert"}</div>
      </fieldset>
      <div class="cd-acts"><span class="ab-spacer"></span><button class="fs-cancel">Abbrechen</button><button class="primary fs-save">Übernehmen</button></div>`;
    box.querySelector(".fs-name").textContent = isNote ? (d.titel || noteName(baseOf(path))) : (d.titel || noteName(baseOf(path)));
    box.querySelector(`input[name=fsPack][value=${s.pack}]`).checked = true;
    if (!Pack.can) box.querySelectorAll("input[name=fsPack]").forEach(x => x.disabled = true);
    if (isNote) {
      const sel = box.querySelector(".fs-page"); sel.value = PAGE_FORMATS[s.page] ? s.page : "A4";
      box.querySelector(`input[name=fsOr][value=${s.orient === "landscape" ? "landscape" : "portrait"}]`).checked = true;
      const prev = () => {
        const dm = pageDims({ page: sel.value, orient: box.querySelector("input[name=fsOr]:checked").value });
        const k = 64 / Math.max(dm.w, dm.h), sh = box.querySelector(".fs-sheet");
        sh.style.width = Math.round(dm.w * k) + "px"; sh.style.height = Math.round(dm.h * k) + "px";
        box.querySelector(".fs-pinfo").textContent = dm.name + ", Schreibfläche " + Math.round(dm.w - 32) + " × " + Math.round(dm.h - 34) + " mm" + (isOpenNote(path) ? " · zurzeit " + document.getElementById("pageCount").textContent : "");
      };
      sel.onchange = prev; box.querySelectorAll("input[name=fsOr]").forEach(x => x.onchange = prev); prev();
    }
    box.querySelector(".fs-cancel").onclick = close;
    box.querySelector(".fs-save").onclick = async () => {
      const ns = Object.assign({}, s, { pack: box.querySelector("input[name=fsPack]:checked").value });
      if (isNote) { ns.page = box.querySelector(".fs-page").value; ns.orient = box.querySelector("input[name=fsOr]:checked").value; }
      try {
        if (isOpenNote(path)) { current.settings = ns; applyPageFormat(ns); collect(); await saveNow(); }
        else {
          d.settings = Object.assign({}, d.settings || {}, isNote ? ns : { pack: ns.pack });
          if (currentApp && pkey(currentApp.path) === pkey(path) && currentApp.data) currentApp.data.settings = d.settings;
          await writeFile(path, JSON.stringify(d));
        }
      } catch (e) { alert("Einstellungen konnten nicht gespeichert werden: " + e.message); return; }
      close();
    };
    dlg.classList.add("open");
    (box.querySelector(".fs-page") || box.querySelector(".fs-save")).focus();
  }
  return { open, close };
})();
