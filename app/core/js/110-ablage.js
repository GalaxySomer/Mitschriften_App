"use strict";

/* ================= Ablage: echter Ordner auf dem PC oder Browser-Speicher ================= */
const EXT = ".mitschrift";
const OLD_KEY = "mitschriften-v1";          // Speicher der früheren Version
const LOCAL_KEY = "mitschriften-drive";     // Ordnerbaum im Browser, falls kein echter Ordner
const MODE_KEY = "mitschriften-mode";
let notes = [];          // Verzeichnis aller Mitschriften im Ordner: {id, titel, fach, datum, path}
let current = null;      // geöffnete Mitschrift, path = Pfad im Ordner (Liste von Namen)
const APP_EXT = ".lernapp";
let apps = [];           // Verzeichnis aller Lern-Apps (siehe Learn.meta)
let currentApp = null;   // geöffnete Lern-App {data, path}
let saveTimer = null, dirty = false, saveChain = Promise.resolve();
let lastTextEl = null;
const Drive = { kind: null, root: null, name: "", local: null };
let tree = null;         // {name, path, dirs, files}
let viewDir = [];        // Ordner der Ordneransicht und Ziel für Neues
const expanded = new Set([""]);
const pkey = parts => parts.join("/");
const parentOf = parts => parts.slice(0, -1), baseOf = parts => parts[parts.length - 1];
const startsWith = (p, pre) => pre.length <= p.length && pre.every((x, i) => x === p[i]);

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function today() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function deDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return d + "." + m + "." + y;
}
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function setSaveState(t) { const s = document.getElementById("saveState"); s.textContent = t; s.classList.toggle("err", /fehlgeschlagen/.test(t)); }
function newNote(fach) {
  return { id: uid(), fach: fach || "", titel: "", datum: today(), updated: Date.now(),
           blocks: [{ type: "text", html: "" }], settings: Object.assign({}, PAGE_DEFAULT) };
}
const cleanName = s => (s || "").replace(/[\\/:*?"<>|\x00-\x1f]/g, "-").replace(/^\.+/, "").trim().slice(0, 80);
const docExt = name => [EXT, APP_EXT].find(x => name.toLowerCase().endsWith(x)) || "";
const noteName = name => name.slice(0, name.length - docExt(name).length);

/* --- kleine IndexedDB, um den Ordner-Zugriff zu behalten --- */
function idb(mode, fn) {
  return new Promise((res, rej) => {
    const r = indexedDB.open("mitschriften", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      const tx = r.result.transaction("kv", mode);
      const q = fn(tx.objectStore("kv"));
      tx.oncomplete = () => res(q && q.result);
      tx.onerror = () => rej(tx.error);
    };
  });
}
const idbGet = k => idb("readonly", s => s.get(k)).catch(() => null);
const idbSet = (k, v) => idb("readwrite", s => s.put(v, k)).catch(() => {});

/* --- Browser-Speicher als Ersatz-Ordner --- */
function localLoad() {
  try { Drive.local = JSON.parse(lsGet(LOCAL_KEY)) || { t: "d", c: {} }; } catch (e) { Drive.local = { t: "d", c: {} }; }
}
function localSave() {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(Drive.local)); }
  catch (e) { throw new Error("Der Browser-Speicher ist voll. Bitte einen echten Ordner wählen."); }
}
function localNode(parts) {
  let n = Drive.local;
  for (const p of parts) n = n && n.t === "d" ? n.c[p] : null;
  if (!n) throw new Error("Nicht gefunden: " + parts.join("/"));
  return n;
}

/* --- Speicher sparen: Mitschriften, Lern-Apps und Lexikon/Kalender werden gzip-komprimiert gespeichert.
       Beim Lesen wird automatisch entpackt; alte, unkomprimierte Dateien gehen weiterhin. --- */
const Pack = (() => {
  const KEY = "mitschriften-pack";
  const can = typeof CompressionStream === "function" && typeof DecompressionStream === "function";
  const isDocName = name => { const n = String(name || "").toLowerCase(); return n.endsWith(EXT) || n.endsWith(APP_EXT) || (n.startsWith(".mitschriften-") && n.endsWith(".json")); };
  const isGz = u8 => u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b;
  async function gz(str) { return new Uint8Array(await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()); }
  async function gunzip(u8) { return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"))).text(); }
  // Text einer Datei: gepackt oder ungepackt
  async function text(blob) {
    const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
    if (!isGz(head)) return blob.text();
    if (!can) throw new Error("Dieser Browser kann komprimierte Dateien nicht lesen. Bitte Chrome, Edge oder Firefox aktuell verwenden.");
    return gunzip(new Uint8Array(await blob.arrayBuffer()));
  }
  // Inhalt zum Schreiben vorbereiten: nur kleiner, wenn es sich lohnt
  // Je Datei einstellbar ("settings":{"pack":"on"|"off"}), sonst gilt die allgemeine Einstellung
  const fileMode = data => { const m = typeof data === "string" && /"settings":\{[^{}]*?"pack":"(on|off)"/.exec(data); return m ? m[1] : "auto"; };
  async function prepare(parts, data, forLocal) {
    const mode = fileMode(data);
    if (!can || mode === "off" || (mode === "auto" && !enabled()) || typeof data !== "string" || !isDocName(baseOf(parts)) || data.length < 256) return data;
    try {
      const u8 = await gz(data);
      if (forLocal) { if (Math.ceil(u8.length / 3) * 4 + 30 >= data.length) return data; }
      else if (u8.length >= new Blob([data]).size) return data;
      return new Blob([u8], { type: "application/gzip" });
    } catch (e) { return data; }
  }
  const enabled = () => can && lsGet(KEY) !== "0";
  return { can, isDocName, isGz, gz, gunzip, text, prepare, enabled, fileMode, set: v => lsSet(KEY, v ? "1" : "0") };
})();
async function rawSize(parts) {
  if (Drive.kind === "local") { const n = localNode(parts); return n.s.length * 2; }
  return (await readBlob(parts)).size;
}

/* --- einheitliche Dateifunktionen für beide Arten --- */
async function fsDir(parts, create) {
  let d = Drive.root;
  for (const p of parts) d = await d.getDirectoryHandle(p, { create: !!create });
  return d;
}
async function listDir(parts) {
  if (Drive.kind === "local") return Object.entries(localNode(parts).c).map(([name, n]) => ({ name, kind: n.t === "d" ? "dir" : "file" }));
  const out = [];
  for await (const [name, h] of (await fsDir(parts)).entries()) out.push({ name, kind: h.kind === "directory" ? "dir" : "file" });
  return out;
}
async function readBlob(parts) {
  if (Drive.kind === "local") {
    const s = localNode(parts).s;
    if (s.startsWith("data:")) return await (await fetch(s)).blob();
    return new Blob([s], { type: "application/json" });
  }
  return (await (await fsDir(parentOf(parts))).getFileHandle(baseOf(parts))).getFile();
}
async function readText(parts) {
  const doc = Pack.isDocName(baseOf(parts));
  if (Drive.kind === "local") { const s = localNode(parts).s; return s.startsWith("data:") ? (doc ? Pack.text(await readBlob(parts)) : (await readBlob(parts)).text()) : s; }
  const b = await readBlob(parts);
  return doc ? Pack.text(b) : b.text();
}
async function writeFile(parts, data) {
  data = await Pack.prepare(parts, data, Drive.kind === "local");
  if (Drive.kind === "local") {
    let isDoc = [EXT, APP_EXT].some(x => baseOf(parts).toLowerCase().endsWith(x)) || (typeof data !== "string" && /^(text\/|application\/json)/.test(data.type || ""));
    // gepackte Datei bleibt binär (als data:-Adresse gespeichert)
    if (isDoc && typeof data !== "string" && Pack.isGz(new Uint8Array(await data.slice(0, 2).arrayBuffer()))) isDoc = false;
    if (typeof data !== "string") data = isDoc ? await data.text() : await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(data); });
    localNode(parentOf(parts)).c[baseOf(parts)] = { t: "f", s: data };
    localSave();
    return;
  }
  const fh = await (await fsDir(parentOf(parts))).getFileHandle(baseOf(parts), { create: true });
  const w = await fh.createWritable();
  await w.write(data);
  await w.close();
}
async function makeDir(parts) {
  if (Drive.kind === "local") {
    const dir = localNode(parentOf(parts));
    if (!dir.c[baseOf(parts)]) { dir.c[baseOf(parts)] = { t: "d", c: {} }; localSave(); }
    return;
  }
  await fsDir(parts, true);
}
async function ensureDir(parts) { for (let i = 1; i <= parts.length; i++) await makeDir(parts.slice(0, i)); }
async function removeEntry(parts) {
  if (Drive.kind === "local") { delete localNode(parentOf(parts)).c[baseOf(parts)]; localSave(); return; }
  await (await fsDir(parentOf(parts))).removeEntry(baseOf(parts), { recursive: true });
}
async function isDirAt(parts) {
  if (Drive.kind === "local") return localNode(parts).t === "d";
  try { await (await fsDir(parentOf(parts))).getDirectoryHandle(baseOf(parts)); return true; } catch (e) { return false; }
}
async function moveEntry(from, to) {
  if (pkey(from) === pkey(to)) return;
  if (Drive.kind === "local") {
    const n = localNode(from), dst = localNode(parentOf(to));
    delete localNode(parentOf(from)).c[baseOf(from)];
    dst.c[baseOf(to)] = n;
    localSave();
    return;
  }
  const isDir = await isDirAt(from);
  if (!isDir) {
    const h = await (await fsDir(parentOf(from))).getFileHandle(baseOf(from));
    if (typeof h.move === "function") {
      try { await h.move(await fsDir(parentOf(to)), baseOf(to)); return; } catch (e) { /* sonst kopieren */ }
    }
  }
  await copyEntry(from, to, isDir);
  await removeEntry(from);
}
async function copyEntry(from, to, isDir) {
  if (!isDir) { await writeFile(to, await readBlob(from)); return; }
  await makeDir(to);
  for (const e of await listDir(from)) await copyEntry([...from, e.name], [...to, e.name], e.kind === "dir");
}
// freier Name im Ordner: "Name.ext", "Name (2).ext", …
async function uniqueName(dir, name, except) {
  const names = new Set((await listDir(dir)).map(e => e.name.toLowerCase()));
  if (except) names.delete(except.toLowerCase());
  const lower = name.toLowerCase();
  const dot = lower.endsWith(EXT) ? name.length - EXT.length : name.lastIndexOf(".") > 0 ? name.lastIndexOf(".") : name.length;
  const base = name.slice(0, dot), ext = name.slice(dot);
  let n = name, i = 2;
  while (names.has(n.toLowerCase())) n = base + " (" + i++ + ")" + ext;
  return n;
}

/* --- Ordner einlesen --- */
// Definitionen (Erklärungsboxen der Art „Definition“) für das Lexikon
function lexPlain(h) { return String(h || "").replace(/<span[^>]*data-tex="([^"]*)"[^>]*>(<\/span>)?/g, " $1 ").replace(/<img[^>]*>/gi, " [Bild] ").replace(/<(br|\/div|\/p|\/li)[^>]*>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\n{3,}/g, "\n\n").trim(); }
function defBlocksOf(blocks) {
  return (Array.isArray(blocks) ? blocks : []).filter(b => b && b.type === "define" && (b.kind || "def") === "def" && (b.term || "").trim())
    .map(b => ({ term: b.term.trim(), def: lexPlain(b.html), html: b.html || "", bid: b.id, note: true }));
}
async function scan() {
  const idx = [], aidx = [];
  async function walk(parts, depth) {
    const node = { name: parts.length ? baseOf(parts) : Drive.name, path: parts, dirs: [], files: [] };
    let entries = [];
    try { entries = await listDir(parts); } catch (e) { return node; }
    entries.sort((a, b) => a.name.localeCompare(b.name, "de", { numeric: true }));
    for (const e of entries) {
      if (e.name.startsWith(".")) continue;
      const p = [...parts, e.name];
      if (e.kind === "dir") { if (depth < 12) node.dirs.push(await walk(p, depth + 1)); continue; }
      const f = { name: e.name, path: p, note: e.name.toLowerCase().endsWith(EXT), app: e.name.toLowerCase().endsWith(APP_EXT) };
      if (f.app) {
        try { const d = JSON.parse(await readText(p)); f.ameta = Learn.meta(d, p); aidx.push(f.ameta); f.text = deepText(d); }
        catch (err) { f.broken = true; }
      }
      if (f.note) {
        try {
          const d = JSON.parse(await readText(p));
          f.meta = { id: d.id, titel: d.titel || "", fach: d.fach || "", datum: d.datum || "", path: p };
          idx.push(f.meta);
          f.text = deepText(d);
          f.defs = defBlocksOf(d.blocks);
        } catch (err) { f.broken = true; }
      }
      node.files.push(f);
    }
    return node;
  }
  tree = await walk([], 0);
  notes = idx;
  apps = aidx;
}
function findFileNode(parts) {
  const d = findDir(parentOf(parts));
  return d ? d.files.find(f => f.name === baseOf(parts)) : null;
}
function findDir(parts, node = tree) {
  if (!node) return null;
  if (pkey(node.path) === pkey(parts)) return node;
  for (const d of node.dirs) if (startsWith(parts, d.path)) return findDir(parts, d);
  return null;
}
async function refreshAll() {
  await scan();
  if (!findDir(viewDir)) viewDir = [];
  renderTree();
  Search.refresh();
  if (document.body.dataset.mode === "folder") renderFolder();
  if (document.body.dataset.mode === "app") {
    // Editor nicht neu aufbauen (sonst geht Getipptes verloren), nur den Pfad oben aktualisieren
    const c = document.querySelector("#appView .app-bar .crumbs");
    if (c && currentApp) c.replaceWith(crumbs(parentOf(currentApp.path), true));
  }
  updateCrumb();
  if (feat("Learn")) Learn.updateBell();
}
// Pfade anpassen, nachdem etwas verschoben oder umbenannt wurde
function fixPaths(from, to) {
  const fix = p => startsWith(p, from) ? to.concat(p.slice(from.length)) : p;
  if (current) { current.path = fix(current.path); lsSet(lastKey(), JSON.stringify(current.path)); }
  if (currentApp) currentApp.path = fix(currentApp.path);
  if (typeof PdfEdit !== "undefined") PdfEdit.fix(fix);
  if (typeof PdfSplit !== "undefined") PdfSplit.fix(fix);
  viewDir = fix(viewDir);
  [...expanded].forEach(k => { const p = k ? k.split("/") : []; if (startsWith(p, from)) { expanded.delete(k); expanded.add(pkey(fix(p))); } });
}
