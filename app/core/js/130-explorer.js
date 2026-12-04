"use strict";

/* ================= Explorer ================= */
const ICONS = { pdf: "📕", png: "🖼", jpg: "🖼", jpeg: "🖼", gif: "🖼", webp: "🖼", svg: "🖼", txt: "📄", doc: "📘", docx: "📘", xls: "📗", xlsx: "📗", ppt: "📙", pptx: "📙" };
const isPdf = name => name.toLowerCase().endsWith(".pdf");
const fileIcon = name => name.toLowerCase().endsWith(EXT) ? "📝" : name.toLowerCase().endsWith(APP_EXT) ? "🎯" : ICONS[name.split(".").pop().toLowerCase()] || "📄";
const DRAG_TYPE = "application/x-mitschrift-pfad";

function setDnD(el, path, isDir) {
  if (path.length) {
    el.draggable = true;
    el.addEventListener("dragstart", e => { e.dataTransfer.setData(DRAG_TYPE, JSON.stringify(path)); e.dataTransfer.effectAllowed = "move"; });
  }
  if (!isDir) return;
  el.addEventListener("dragover", e => {
    const t = [...e.dataTransfer.types];
    if (t.includes(DRAG_TYPE) || t.includes("Files")) { e.preventDefault(); e.stopPropagation(); el.classList.add("drop"); }
  });
  el.addEventListener("dragleave", () => el.classList.remove("drop"));
  el.addEventListener("drop", e => {
    e.preventDefault(); e.stopPropagation();
    el.classList.remove("drop");
    const raw = e.dataTransfer.getData(DRAG_TYPE);
    if (raw) moveInto(JSON.parse(raw), path);
    else if (e.dataTransfer.files.length) importFiles([...e.dataTransfer.files], path);
  });
}

/* ---------- Suche im Explorer (Namen und Inhalte) ---------- */
const SKIP_KEYS = new Set(["id", "type", "typ", "kind", "lang", "path", "schedule", "history", "shapes", "vals", "app", "version", "updated", "width", "h", "grid", "header", "ok", "mode", "notation", "datum", "next", "every", "fach"]);
function deepText(o) {
  const out = [];
  (function walk(v, k) {
    if (SKIP_KEYS.has(k)) return;
    if (typeof v === "string") {
      if (v.startsWith("data:") || v.length > 300000) return;
      out.push(/[<&]/.test(v) ? v.replace(/<(br|\/div|\/p|\/li|\/h3|\/tr)[^>]*>/gi, " ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&") : v);
    } else if (Array.isArray(v)) v.forEach(x => walk(x, ""));
    else if (v && typeof v === "object") Object.entries(v).forEach(([kk, x]) => walk(x, kk));
  })(o, "");
  return out.join("\n").replace(/[ \t]+/g, " ");
}
// gleich lange Kleinschreibung ohne Akzente, damit Fundstellen im Original markiert werden können
const FOLD = { "ä": "a", "à": "a", "á": "a", "â": "a", "ö": "o", "ò": "o", "ó": "o", "ô": "o", "ü": "u", "ù": "u", "ú": "u", "û": "u", "é": "e", "è": "e", "ê": "e", "ß": "s", "ç": "c", "ñ": "n" };
const fold = s => s.toLowerCase().replace(/[äàáâöòóôüùúûéèêßçñ]/g, c => FOLD[c]);
const TEXT_EXT = /\.(txt|md|py|csv|json|js|html?|css|tex|xml|ya?ml|ini|log)$/i;
const textCache = new Map();
const Search = (() => {
  const inp = document.getElementById("sideSearch"), res = document.getElementById("searchRes"), treeBox = document.getElementById("tree");
  let timer = null, seq = 0, sel = -1;
  function hl(text, q) {
    const f = fold(text), i = f.indexOf(q);
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + "<mark>" + esc(text.slice(i, i + q.length)) + "</mark>" + esc(text.slice(i + q.length));
  }
  function snippet(text, q) {
    const f = fold(text), i = f.indexOf(q);
    if (i < 0) return "";
    const a = Math.max(0, i - 40), b = Math.min(text.length, i + q.length + 80);
    const part = (a ? "… " : "") + text.slice(a, b).replace(/\s+/g, " ") + (b < text.length ? " …" : "");
    let n = 0, k = -1;
    while ((k = f.indexOf(q, k + 1)) >= 0 && n < 99) n++;
    return { html: hl(part, q), count: n };
  }
  function all() {
    const dirs = [], files = [];
    (function walk(node) { node.dirs.forEach(d => { dirs.push(d); walk(d); }); node.files.forEach(f => files.push(f)); })(tree);
    return { dirs, files };
  }
  async function fileText(f) {
    if (f.text != null) return f.text;
    if (!TEXT_EXT.test(f.name)) return "";
    const k = pkey(f.path);
    if (textCache.has(k)) return textCache.get(k);
    let t = "";
    try { const b = await readBlob(f.path); if (b.size < 1.5e6) t = await b.text(); } catch (e) {}
    textCache.set(k, t);
    return t;
  }
  const label = f => f.note || f.app ? noteName(f.name) : f.name;
  const icon = f => f.ameta ? (APP_TYPES[f.ameta.typ] || APP_TYPES.cards).icon : fileIcon(f.name);
  const where = p => (Drive.name || "") + (parentOf(p).length ? " / " + parentOf(p).join(" / ") : "");
  function item(icn, name, path, q, extra, onclick) {
    const b = document.createElement("button");
    b.className = "sr-item";
    b.innerHTML = '<span class="sr-name"><span>' + icn + "</span><span>" + hl(name, q) + "</span></span>" + '<span class="sr-path">' + esc(where(path)) + "</span>" + (extra || "");
    b.title = path.join(" / ");
    b.onclick = onclick;
    return b;
  }
  function openFile(f, q) {
    if (f.note) return openPath(f.path).then(() => q && jumpTo(q));
    if (f.app) return openApp(f.path);
    if (isPdf(f.name)) return openPdf(f.path);
    return openOther(f.path);
  }
  function jumpTo(q) {
    const b = [...blocksEl.children].find(x => fold(x.textContent).includes(q) || [...x.querySelectorAll("textarea, input")].some(i => fold(i.value).includes(q)));
    if (!b) return;
    b.scrollIntoView({ behavior: "smooth", block: "center" });
    b.classList.remove("ai-flash"); void b.offsetWidth; b.classList.add("ai-flash");
  }
  async function run() {
    const raw = inp.value.trim(), q = fold(raw);
    const my = ++seq;
    if (!q) { res.hidden = true; treeBox.hidden = false; res.innerHTML = ""; return; }
    if (!tree) return;
    const { dirs, files } = all();
    const frag = document.createDocumentFragment();
    const grp = t => { const g = document.createElement("div"); g.className = "sr-grp"; g.textContent = t; frag.appendChild(g); };
    const nameDirs = dirs.filter(d => fold(d.name).includes(q)).slice(0, 50);
    const nameFiles = files.filter(f => fold(label(f)).includes(q) || fold(f.name).includes(q)).slice(0, 80);
    if (nameDirs.length || nameFiles.length) grp("Namen");
    nameDirs.forEach(d => frag.appendChild(item("📁", d.name, d.path, q, "", () => showFolder(d.path))));
    nameFiles.forEach(f => frag.appendChild(item(icon(f), label(f), f.path, q, "", () => openFile(f))));
    const hits = [];
    const named = new Set(nameFiles);
    for (const f of files) {
      if (named.has(f)) continue;
      const t = await fileText(f);
      if (my !== seq) return;      // neuere Eingabe
      if (!t) continue;
      const s = snippet(t, q);
      if (s) hits.push({ f, s });
      if (hits.length >= 100) break;
    }
    if (hits.length) grp("Inhalt");
    hits.forEach(({ f, s }) => frag.appendChild(item(icon(f), label(f), f.path, q,
      '<span class="sr-snip">' + s.html + (s.count > 1 ? " <b>(" + s.count + "×)</b>" : "") + "</span>", () => openFile(f, q))));
    if (!frag.childNodes.length) { const n = document.createElement("div"); n.className = "sr-none"; n.textContent = "Nichts gefunden für „" + raw + "“. Gesucht wird in Namen, Mitschriften, Lern-Apps und Textdateien (nicht in PDFs und Bildern)."; frag.appendChild(n); }
    res.innerHTML = ""; res.appendChild(frag);
    res.hidden = false; treeBox.hidden = true; sel = -1;
  }
  inp.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 150); });
  inp.addEventListener("keydown", e => {
    const items = [...res.querySelectorAll(".sr-item")];
    if (e.key === "Escape") { inp.value = ""; run(); inp.blur(); }
    else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && items.length) {
      e.preventDefault();
      sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items.forEach((x, i) => x.classList.toggle("sel", i === sel));
      items[sel].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && items.length) { e.preventDefault(); items[Math.max(0, sel)].click(); }
  });
  return { run, focus: () => { setSideOpen(true); inp.focus(); inp.select(); }, refresh: () => { textCache.clear(); if (inp.value.trim()) run(); } };
})();
function setSideOpen(open) {
  document.body.classList.toggle("side-closed", !open);
  lsSet("mitschriften-side-closed", open ? "" : "1");
  window.dispatchEvent(new Event("resize"));
}
document.getElementById("sideClose").onclick = () => setSideOpen(false);
document.getElementById("sideOpen").onclick = () => setSideOpen(true);
if (lsGet("mitschriften-side-closed")) setSideOpen(false);
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "f") { e.preventDefault(); Search.focus(); }
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "e") { e.preventDefault(); setSideOpen(document.body.classList.contains("side-closed")); }
});

/* ---------- Rechtsklick-Menü für Explorer und Ordneransicht ---------- */
function showCtxMenu(x, y, items) {
  let m = document.getElementById("ctxMenu");
  if (!m) {
    m = document.createElement("div"); m.id = "ctxMenu"; m.setAttribute("role", "menu");
    document.body.appendChild(m);
    const hide = () => { m.style.display = "none"; };
    document.addEventListener("mousedown", e => { if (!m.contains(e.target)) hide(); }, true);
    document.addEventListener("keydown", e => { if (e.key === "Escape") hide(); }, true);
    addEventListener("blur", hide); addEventListener("resize", hide);
    document.addEventListener("scroll", hide, true);
    m._hide = hide;
  }
  m.innerHTML = "";
  items.forEach(it => {
    if (it === "-") { m.appendChild(Object.assign(document.createElement("div"), { className: "cm-sep" })); return; }
    const b = document.createElement("button");
    b.className = "cm-item" + (it.danger ? " danger" : "");
    b.setAttribute("role", "menuitem");
    b.innerHTML = '<span class="cm-ic"></span><span></span>';
    b.firstChild.textContent = it.icon || ""; b.lastChild.textContent = it.label;
    b.onclick = () => { m._hide(); it.fn(); };
    m.appendChild(b);
  });
  m.style.display = "block";
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 6)) + "px";
  m.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 6)) + "px";
  const f = m.querySelector("button"); if (f) f.focus();
}
// „Neu“-Einträge für einen Ordner (Rechtsklick im Explorer)
function newItems(dir) {
  return [{ icon: "📝", label: "Neue Mitschrift", fn: () => newNoteIn(dir) },
    ...(feat("Learn") ? [{ icon: "🃏", label: "Neue Lern-App", fn: () => Learn.newIn(dir) }] : []),
    { icon: "📁", label: "Neuer Ordner", fn: () => newFolderIn(dir) }];
}
// Rechtsklick auf den obersten Ordner oder auf eine freie Stelle: nur „Neu“
function newMenu(e, dir) {
  if (!Drive.kind) return;
  e.preventDefault(); e.stopPropagation();
  showCtxMenu(e.clientX, e.clientY, newItems(dir));
}
function entryMenu(e, path, isDir, open) {
  e.preventDefault(); e.stopPropagation();
  const name = baseOf(path), low = name.toLowerCase();
  const items = [{ icon: isDir ? "📂" : "↗", label: "Öffnen", fn: open }];
  if (!isDir && isPdf(name)) {
    if (feat("PdfSplit")) items.push({ icon: "◫", label: "PDF daneben öffnen", fn: () => PdfSplit.open(path, 1) });
    if (feat("PdfEdit")) items.push({ icon: "✎", label: "Im PDF-Editor bearbeiten", fn: () => PdfEdit.open(path) });
    if (feat("Kalender")) items.push({ icon: "📅", label: "Als Stundenplan in den Kalender", fn: () => Kalender.importPaths([path]) });
  }
  if (isDir) items.push("-", ...newItems(path));
  if (!isDir && low.endsWith(EXT) && feat("PdfSplit")) items.push({ icon: "◫", label: "Daneben öffnen (nur lesen)", fn: () => PdfSplit.open(path, 1, 0) });
  if (!isDir && low.endsWith(EXT)) items.push({ icon: "⤓", label: "Als PDF exportieren", fn: () => exportPdf(path) });
  if (!isDir && (low.endsWith(EXT) || low.endsWith(APP_EXT))) items.push({ icon: "⚙", label: "Dateieinstellungen", fn: () => FileSettings.open(path) });
  items.push("-", { icon: "✎", label: "Umbenennen", fn: () => renameEntry(path, isDir) }, { icon: "🗑", label: "Löschen", danger: true, fn: () => deleteEntry(path, isDir) });
  showCtxMenu(e.clientX, e.clientY, items);
}

function renderTree() {
  const box = document.getElementById("tree");
  box.innerHTML = "";
  if (!tree) return;
  const row = (depth, path, opts) => {
    const r = document.createElement("div");
    r.className = "tree-row " + opts.cls;
    r.style.paddingLeft = (6 + depth * 14) + "px";
    const tw = document.createElement("span");
    tw.className = "tw";
    tw.textContent = opts.twisty || "";
    const ic = document.createElement("span");
    ic.className = "ic";
    ic.textContent = opts.icon;
    const nm = document.createElement("span");
    nm.className = "nm";
    nm.textContent = opts.label;
    nm.title = opts.title || opts.label;
    r.append(tw, ic, nm);
    if (path.length) {
      const acts = document.createElement("span");
      acts.className = "acts";
      const mk = (t, title, fn) => {
        const b = document.createElement("button");
        b.textContent = t; b.title = title;
        b.onclick = e => { e.stopPropagation(); fn(); };
        acts.appendChild(b);
      };
      if (opts.isDir) mk("+", "Neue Mitschrift in diesem Ordner", () => newNoteIn(path));
      if (!opts.isDir && (isPdf(baseOf(path)) || baseOf(path).toLowerCase().endsWith(EXT)) && feat("PdfSplit")) mk("◫", "Daneben öffnen (Split-Screen)", () => PdfSplit.open(path, 1, 0));
      mk("✎", "Umbenennen", () => renameEntry(path, opts.isDir));
      mk("🗑", "Löschen", () => deleteEntry(path, opts.isDir));
      r.appendChild(acts);
    }
    if (opts.twisty) tw.onclick = e => { e.stopPropagation(); toggle(path); };
    r.onclick = opts.onclick;
    r.addEventListener("contextmenu", e => path.length ? entryMenu(e, path, !!opts.isDir, opts.onclick) : newMenu(e, []));
    setDnD(r, path, opts.isDir);
    box.appendChild(r);
  };
  const toggle = path => { const k = pkey(path); expanded.has(k) ? expanded.delete(k) : expanded.add(k); renderTree(); };
  const mode = document.body.dataset.mode;
  (function addDir(node, depth) {
    const k = pkey(node.path), open = expanded.has(k) || !node.path.length;
    const sel = mode === "folder" && k === pkey(viewDir);
    row(depth, node.path, {
      cls: "dir" + (sel ? " sel" : "") + (node.path.length ? "" : " root"), isDir: true,
      twisty: node.path.length && (node.dirs.length || node.files.length) ? (open ? "▾" : "▸") : "",
      icon: node.path.length ? (open ? "📂" : "📁") : (Drive.kind === "fs" ? "🗂" : "🌐"),
      label: node.name,
      onclick: () => { if (node.path.length) expanded.add(k); showFolder(node.path); }
    });
    if (!open) return;
    node.dirs.forEach(d => addDir(d, depth + 1));
    node.files.forEach(f => row(depth + 1, f.path, {
      cls: (f.note || f.app ? "note" : "file") + (f.broken ? " broken" : "") + (f.ameta && Learn.isDue(f.ameta) ? " due" : "") +
        ((current && mode === "doc" && pkey(current.path) === pkey(f.path)) || (mode === "pdf" && feat("PdfEdit") && PdfEdit.path && pkey(PdfEdit.path) === pkey(f.path)) || (currentApp && mode === "app" && pkey(currentApp.path) === pkey(f.path)) ? " active" : ""),
      icon: f.ameta ? (APP_TYPES[f.ameta.typ] || APP_TYPES.cards).icon : fileIcon(f.name),
      label: f.note || f.app ? noteName(f.name) : f.name,
      title: f.note && f.meta ? [f.meta.fach, deDate(f.meta.datum)].filter(Boolean).join(" · ") || noteName(f.name)
        : f.ameta ? [(APP_TYPES[f.ameta.typ] || APP_TYPES.cards).name, Learn.repeatText(f.ameta)].join(" · ") : f.name,
      onclick: () => f.note ? openPath(f.path) : f.app ? openApp(f.path) : isPdf(f.name) ? openPdf(f.path) : openOther(f.path)
    }));
  })(tree, 0);
}

/* --- Ordneransicht wie in Google Drive --- */
function showFolder(dir) {
  flushSave();
  viewDir = dir;
  for (let i = 0; i <= dir.length; i++) expanded.add(pkey(dir.slice(0, i)));
  setMode("folder");
  renderFolder();
  renderTree();
}
function crumbs(parts, clickable) {
  const wrap = document.createElement("span");
  wrap.className = "crumbs";
  [[], ...parts.map((_, i) => parts.slice(0, i + 1))].forEach((p, i) => {
    if (i) wrap.append(" › ");
    const a = document.createElement(clickable ? "button" : "span");
    a.className = "crumb";
    a.textContent = p.length ? baseOf(p) : Drive.name;
    if (clickable) { a.onclick = () => showFolder(p); setDnD(a, p, true); a.draggable = false; }
    wrap.appendChild(a);
  });
  return wrap;
}
function renderFolder() {
  const fv = document.getElementById("folderView");
  fv.innerHTML = "";
  const node = findDir(viewDir) || tree;
  if (!node) return;
  viewDir = node.path;
  const head = document.createElement("div");
  head.className = "fv-head";
  head.appendChild(crumbs(viewDir, true));
  const acts = document.createElement("div");
  acts.className = "fv-acts";
  const mk = (t, cls, fn) => { const b = document.createElement("button"); b.textContent = t; if (cls) b.className = cls; b.onclick = fn; acts.appendChild(b); };
  mk("+ Mitschrift", "primary", () => newNoteIn(viewDir));
  if (feat("Learn")) mk("+ Lern-App", "", () => Learn.newIn(viewDir));
  mk("+ Ordner", "", () => newFolderIn(viewDir));
  mk("🗜 Speicher", "", () => PackTool.open());
  mk(Drive.kind === "fs" ? "Datei hinzufügen" : "PDF hinzufügen", "", () => {
    const inp = document.createElement("input");
    inp.type = "file"; inp.multiple = true;
    if (Drive.kind !== "fs") inp.accept = ".pdf,application/pdf";
    inp.onchange = () => importFiles([...inp.files], viewDir);
    inp.click();
  });
  head.appendChild(acts);
  fv.appendChild(head);

  const old = oldNotes();
  if (old.length && !viewDir.length && !lsGet(importedKey())) {
    const ban = document.createElement("div");
    ban.className = "fv-banner";
    ban.innerHTML = "Im Browser liegen noch <b>" + old.length + " Mitschrift(en)</b> aus der früheren Version. ";
    const b = document.createElement("button");
    b.className = "primary"; b.textContent = "In diesen Ordner übernehmen";
    b.onclick = async () => { await importOld(); await refreshAll(); };
    const no = document.createElement("button");
    no.textContent = "Nicht mehr fragen";
    no.onclick = () => { lsSet(importedKey(), "1"); renderFolder(); };
    ban.append(b, " ", no);
    fv.appendChild(ban);
  }

  const grid = document.createElement("div");
  grid.className = "fv-grid";
  const card = (icon, title, sub, path, isDir, onclick, cls) => {
    const c = document.createElement("div");
    c.className = "fv-card " + (cls || "");
    const i = document.createElement("div"); i.className = "fv-ic"; i.textContent = icon;
    const t = document.createElement("div"); t.className = "fv-title"; t.textContent = title;
    const s = document.createElement("div"); s.className = "fv-sub"; s.textContent = sub;
    c.append(i, t, s);
    c.onclick = onclick;
    c.addEventListener("contextmenu", e => entryMenu(e, path, isDir, onclick));
    c.title = title;
    setDnD(c, path, isDir);
    grid.appendChild(c);
  };
  node.dirs.forEach(d => card("📁", d.name, (d.dirs.length + d.files.length) + " Einträge", d.path, true, () => showFolder(d.path), "dir"));
  const files = node.files.slice().sort((a, b) => (b.note - a.note) || (b.app - a.app) || ((b.meta && b.meta.datum) || "").localeCompare((a.meta && a.meta.datum) || "") || a.name.localeCompare(b.name, "de"));
  files.forEach(f => {
    if (f.app) {
      const m = f.ameta, T = m ? APP_TYPES[m.typ] || APP_TYPES.cards : null;
      card(T ? T.icon : "🎯", (m && m.titel) || noteName(f.name), m ? [T.name, Learn.repeatText(m)].join(" · ") : "nicht lesbar",
        f.path, false, () => openApp(f.path), "app" + (m && Learn.isDue(m) ? " due" : ""));
      return;
    }
    card(fileIcon(f.name), f.note ? (f.meta && f.meta.titel) || noteName(f.name) : f.name,
      f.note ? (f.meta ? [f.meta.fach, deDate(f.meta.datum)].filter(Boolean).join(" · ") : "nicht lesbar") : (f.name.split(".").pop().toUpperCase() + "-Datei"),
      f.path, false, () => f.note ? openPath(f.path) : isPdf(f.name) ? openPdf(f.path) : openOther(f.path), f.note ? "note" : "file");
  });
  if (!node.dirs.length && !node.files.length ){
    const e = document.createElement("div");
    e.className = "fv-empty";
    e.textContent = "Dieser Ordner ist leer. Lege eine Mitschrift oder einen Unterordner an.";
    grid.appendChild(e);
  }
  fv.appendChild(grid);
}

/* --- Aktionen --- */
async function newNoteIn(dir) {
  await flushSave();
  const fach = dir.length ? baseOf(dir) : (current ? current.fach : "");
  const name = await uniqueName(dir, "Neue Mitschrift" + EXT);
  const n = newNote(fach);
  await writeFile([...dir, name], JSON.stringify({ app: "mitschriften", version: 2, ...n }));
  expanded.add(pkey(dir));
  await scan();
  await openPath([...dir, name]);
  document.getElementById(fach ? "titel" : "fach").focus();
}
async function newFolderIn(dir) {
  const nm = cleanName(prompt("Name des neuen Ordners:", "Neuer Ordner") || "");
  if (!nm) return;
  const name = await uniqueName(dir, nm);
  try { await makeDir([...dir, name]); } catch (e) { alert("Ordner konnte nicht angelegt werden: " + e.message); return; }
  expanded.add(pkey(dir));
  await scan();
  showFolder([...dir, name]);
}
async function renameEntry(path, isDir) {
  const old = baseOf(path), ext = isDir ? "" : docExt(old), isNote = ext === EXT, isApp = ext === APP_EXT;
  const shown = ext ? noteName(old) : old;
  let nm = cleanName(prompt("Neuer Name:", shown) || "");
  if (!nm || nm === shown) return;
  if (ext) nm += ext;
  else if (!isDir && !nm.includes(".") && old.includes(".")) nm += old.slice(old.lastIndexOf("."));
  const taken = (await listDir(parentOf(path))).some(e => e.name.toLowerCase() === nm.toLowerCase() && e.name !== old);
  if (taken) { alert("Dieser Name ist in dem Ordner schon vergeben."); return; }
  await flushSave();
  const to = [...parentOf(path), nm];
  try { await moveEntry(path, to); } catch (e) { alert("Umbenennen fehlgeschlagen: " + e.message); return; }
  fixPaths(path, to);
  if (isApp) {
    if (currentApp && pkey(currentApp.path) === pkey(to)) { currentApp.data.titel = noteName(nm); Learn.changed(); await Learn.save(); }
    else { try { const d = JSON.parse(await readText(to)); d.titel = noteName(nm); await writeFile(to, JSON.stringify(d)); } catch (e) {} }
  }
  if (isNote) {
    // Überschrift in der Datei an den neuen Namen anpassen
    if (current && pkey(current.path) === pkey(to)) {
      document.getElementById("titel").value = noteName(nm);
      await saveNow();
    } else {
      try { const d = JSON.parse(await readText(to)); d.titel = noteName(nm); await writeFile(to, JSON.stringify(d)); } catch (e) {}
    }
  }
  await refreshAll();
}
async function deleteEntry(path, isDir) {
  const nm = isDir ? baseOf(path) : noteName(baseOf(path));
  const appOpen = currentApp && startsWith(currentApp.path, path);
  if (!confirm(isDir ? "Ordner „" + nm + "“ mit allem Inhalt wirklich löschen?" : "„" + nm + "“ wirklich löschen?")) return;
  const wasOpen = current && startsWith(current.path, path);
  if (wasOpen) { clearTimeout(saveTimer); dirty = false; await saveChain; current = null; blocksEl.innerHTML = ""; }
  try { await removeEntry(path); } catch (e) { alert("Löschen fehlgeschlagen: " + e.message); }
  if (startsWith(viewDir, path)) viewDir = parentOf(path);
  await scan();
  if (appOpen) currentApp = null;
  const pdfOpen = feat("PdfEdit") ? PdfEdit.closeIfIn(path) : false;
  if (feat("PdfSplit")) PdfSplit.closeIfIn(path);
  if (wasOpen || appOpen || pdfOpen || document.body.dataset.mode === "folder") showFolder(viewDir); else { renderTree(); updateCrumb(); }
}
async function moveInto(src, dir) {
  if (startsWith(dir, src)) { if (pkey(dir) !== pkey(src)) alert("Ein Ordner kann nicht in sich selbst verschoben werden."); return; }
  if (pkey(parentOf(src)) === pkey(dir)) return;
  await flushSave();
  const name = await uniqueName(dir, baseOf(src));
  const to = [...dir, name];
  try { await moveEntry(src, to); } catch (e) { alert("Verschieben fehlgeschlagen: " + e.message); return; }
  fixPaths(src, to);
  expanded.add(pkey(dir));
  if (current) lsSet(lastKey(), JSON.stringify(current.path));
  await refreshAll();
}
async function importFiles(files, dir) {
  for (const f of files) {
    const low = f.name.toLowerCase();
    if (Drive.kind === "local" && !low.endsWith(EXT) && !low.endsWith(APP_EXT) && !low.endsWith(".pdf")) { alert("„" + f.name + "“: Im Browser-Speicher können nur Mitschriften, Lern-Apps und PDFs liegen. Wähle einen echten Ordner, um andere Dateien abzulegen."); continue; }
    if (Drive.kind === "local" && low.endsWith(".pdf") && f.size > 2.5e6) { alert("„" + f.name + "“ ist für den Browser-Speicher zu groß (höchstens 2,5 MB). Mit einem echten Ordner geht es."); continue; }
    const name = await uniqueName(dir, cleanName(f.name) || "Datei");
    try { await writeFile([...dir, name], f); } catch (e) { alert("„" + f.name + "“ konnte nicht gespeichert werden: " + e.message); }
  }
  expanded.add(pkey(dir));
  await refreshAll();
}
async function openOther(path) {
  if (await OpenWith.send(path)) return;   // z. B. .py → Codia, .asm → Assemblix (über den HUB)
  try {
    const url = URL.createObjectURL(await readBlob(path));
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) { alert("Datei konnte nicht geöffnet werden: " + e.message); }
}

// Rechtsklick auf eine freie Stelle im Explorer oder in der Ordneransicht: Neue Mitschrift, Lern-App oder Ordner
document.getElementById("sidebar").addEventListener("contextmenu", e => { if (!e.target.closest("input, textarea, #searchRes")) newMenu(e, []); });
document.getElementById("folderView").addEventListener("contextmenu", e => { if (!e.target.closest("input, textarea, [contenteditable=true]")) newMenu(e, viewDir); });
