// Mitschriften HUB: installiert, aktualisiert und startet die Mitschriften-App.
// Die App selbst läuft nur über den HUB: Er setzt die installierten Features zusammen und öffnet sie in einem eigenen Fenster.
"use strict";
const { app, BrowserWindow, protocol, net, session, shell, dialog, ipcMain, Menu } = require("electron");
const path = require("path"), fs = require("fs"), os = require("os");
const { pathToFileURL } = require("url");
const { spawn, execFile } = require("child_process");
const { Installer, cmpVer } = require("./lib/installer");
const { withDeps, dependents } = require("./lib/assemble");

const HUB_VERSION = require("./package.json").version;
const REPO = "GalaxySomer/Mitschriften_App", BRANCH = "main";

protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
// Gleicher Datenordner wie das bisherige Mitschriften-Programm: Einstellungen und „im Browser“ gespeicherte Mitschriften bleiben erhalten
app.setPath("userData", process.env.MITSCHRIFTEN_HUB_USERDATA || path.join(app.getPath("appData"), "Mitschriften"));
app.setAppUserModelId("de.mitschriften.hub");
if (!app.requestSingleInstanceLock()) app.quit();

/* ---------- Einstellungen des HUB ---------- */
const cfgFile = () => path.join(app.getPath("userData"), "hub.json");
function cfg() { try { return JSON.parse(fs.readFileSync(cfgFile(), "utf8")); } catch (e) { return {}; } }
function setCfg(c) { fs.mkdirSync(path.dirname(cfgFile()), { recursive: true }); fs.writeFileSync(cfgFile(), JSON.stringify(Object.assign(cfg(), c), null, 1)); }
function defaultDir() {
  if (process.env.MITSCHRIFTEN_HUB_DIR) return process.env.MITSCHRIFTEN_HUB_DIR;
  const base = process.env.LOCALAPPDATA || path.join(app.getPath("userData"), "..");
  return path.join(base, "Mitschriften", "app");
}
const installDir = () => cfg().dir || defaultDir();

async function httpGet(url, opts = {}) {
  const r = await net.fetch(url, { headers: Object.assign({ "User-Agent": "Mitschriften-HUB" }, opts.headers || {}), cache: "no-store" });
  const buffer = Buffer.from(await r.arrayBuffer());
  return { ok: r.ok, status: r.status, buffer, get text() { return buffer.toString("utf8"); } };
}
const inst = () => new Installer({ dir: installDir(), repo: REPO, branch: BRANCH, fetch: httpGet, source: process.env.MITSCHRIFTEN_HUB_SOURCE || "" });

/* ---------- Fenster ---------- */
let hubWin = null, appWin = null;
const icon = path.join(__dirname, "icon.png");
function createHub() {
  hubWin = new BrowserWindow({ width: 980, height: 720, minWidth: 720, minHeight: 520, title: "Mitschriften HUB", icon, backgroundColor: "#eef1f5", show: false, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "hub-preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  hubWin.setMenu(null);
  hubWin.once("ready-to-show", () => hubWin.show());
  hubWin.on("closed", () => { hubWin = null; if (!appWin) app.quit(); });
  hubWin.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/i.test(url)) shell.openExternal(url); return { action: "deny" }; });
  hubWin.webContents.on("will-navigate", e => e.preventDefault());
  hubWin.loadFile(path.join(__dirname, "hub.html"));
}

/* ---------- Schnittstelle für die HUB-Oberfläche ---------- */
let remoteCache = null, busy = false;
const send = (ch, v) => { if (hubWin && !hubWin.isDestroyed()) hubWin.webContents.send(ch, v); };
function localInfo() {
  const I = inst(), st = I.state();
  return { hubVersion: HUB_VERSION, dir: installDir(), installed: st ? { version: st.version, ref: st.ref, date: st.date, features: st.features, manifest: st.manifest, check: I.verify(st) } : null };
}
ipcMain.handle("hub:local", () => localInfo());
ipcMain.handle("hub:remote", async () => {
  try {
    const I = inst(), r = await I.remote();
    remoteCache = r;
    const st = I.state();
    return { ok: true, manifest: r.manifest, ref: r.ref, update: I.updateInfo(st, r),
      hubUpdate: r.manifest.hub && cmpVer(r.manifest.hub.latest, HUB_VERSION) > 0 ? r.manifest.hub : null };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
});
// mode: "install" (neu, neueste Version), "update" (installierte Features auf neueste Version), "features" (Features ändern)
ipcMain.handle("hub:apply", async (e, { mode, features }) => {
  if (busy) return { ok: false, error: "Es läuft schon eine Installation." };
  busy = true;
  try {
    const I = inst(), st = I.state();
    let manifest, ref;
    const pinned = st && /^[0-9a-f]{40}$|^lokal$/.test(st.ref);
    if (mode === "features" && st && pinned) { manifest = st.manifest; ref = st.ref; }
    else { const r = remoteCache || await I.remote(); manifest = r.manifest; ref = r.ref; }
    const wanted = mode === "update" ? [...st.features, ...manifest.features.filter(f => f.required).map(f => f.id)].filter(id => manifest.features.some(f => f.id === id)) : features;
    const res = await I.apply({ manifest, ref, wanted, onProgress: p => send("hub:progress", p) });
    remoteCache = null;
    return { ok: true, result: res, local: localInfo() };
  } catch (err) {
    return { ok: false, error: String(err && err.message || err), local: localInfo() };
  } finally { busy = false; }
});
ipcMain.handle("hub:deps", (e, { id, features }) => {
  const st = inst().state(), m = (remoteCache && remoteCache.manifest) || (st && st.manifest);
  return m ? { needs: withDeps(m, [id]), dependents: dependents(m, id, features) } : { needs: [id], dependents: [] };
});
ipcMain.handle("hub:uninstallAll", async () => {
  const r = dialog.showMessageBoxSync(hubWin, { type: "warning", title: "Mitschriften HUB", buttons: ["Deinstallieren", "Abbrechen"], defaultId: 1, cancelId: 1, noLink: true,
    message: "Mitschriften wirklich deinstallieren?", detail: "Entfernt werden nur die Programmdateien. Deine Mitschriften, Ordner und Einstellungen bleiben erhalten." });
  if (r !== 0) return { ok: false, cancelled: true };
  inst().uninstallAll();
  return { ok: true, local: localInfo() };
});
ipcMain.handle("hub:chooseDir", async () => {
  if (inst().state()) return { ok: false, error: "Der Ordner lässt sich nur ändern, solange nichts installiert ist." };
  const r = await dialog.showOpenDialog(hubWin, { title: "Installationsordner wählen", defaultPath: installDir(), properties: ["openDirectory", "createDirectory"] });
  if (r.canceled || !r.filePaths[0]) return { ok: false, cancelled: true };
  setCfg({ dir: path.join(r.filePaths[0], "Mitschriften") });
  return { ok: true, local: localInfo() };
});
ipcMain.handle("hub:openDir", () => { const d = installDir(); fs.mkdirSync(d, { recursive: true }); shell.openPath(d); });
ipcMain.handle("hub:openRepo", () => shell.openExternal("https://github.com/" + REPO));
ipcMain.handle("hub:launch", () => {
  const I = inst(), st = I.state();
  if (!st) return { ok: false, error: "Mitschriften ist noch nicht installiert." };
  const chk = I.verify(st);
  if (!chk.ok) return { ok: false, error: "Die Installation ist unvollständig (" + chk.broken.length + " Dateien fehlen). Bitte „Reparieren“ wählen.", broken: true };
  createAppWindow();
  if (hubWin) hubWin.close();
  return { ok: true };
});

/* ================= Die Mitschriften-App ================= */
const winState = () => path.join(app.getPath("userData"), "fenster.json");
function loadWinState() { try { return JSON.parse(fs.readFileSync(winState(), "utf8")); } catch (e) { return { width: 1400, height: 900, maximized: true }; } }
function saveWinState() {
  if (!appWin) return;
  try { fs.writeFileSync(winState(), JSON.stringify(Object.assign({}, appWin.isMaximized() ? loadWinState() : appWin.getBounds(), { maximized: appWin.isMaximized() }))); } catch (e) {}
}
let protocolReady = false;
function createAppWindow() {
  if (!protocolReady) {
    protocolReady = true;
    protocol.handle("app", req => {
      const root = installDir();
      const u = new URL(req.url);
      const file = path.normalize(path.join(root, decodeURIComponent(u.pathname)));
      if (!file.startsWith(path.normalize(root))) return new Response("", { status: 403 });
      return net.fetch(pathToFileURL(file).toString());
    });
  }
  const st = loadWinState();
  appWin = new BrowserWindow({
    x: st.x, y: st.y, width: st.width || 1400, height: st.height || 900, minWidth: 640, minHeight: 480,
    title: "Mitschriften", icon, backgroundColor: "#eef1f5", show: false, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: false, spellcheck: true }
  });
  if (st.maximized) appWin.maximize();
  appWin.once("ready-to-show", () => appWin.show());
  appWin.on("close", saveWinState);
  appWin.on("closed", () => { appWin = null; if (!hubWin) app.quit(); });
  appWin.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:|^mailto:/i.test(url)) { shell.openExternal(url); return { action: "deny" }; }
    return { action: "allow", overrideBrowserWindowOptions: { autoHideMenuBar: true, icon } };
  });
  appWin.webContents.on("will-navigate", (e, url) => { if (!url.startsWith("app://")) { e.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); } });
  // F10/F11 gehören im AVR-Simulator zum Schrittbetrieb (wie Microchip Studio)
  appWin.webContents.on("before-input-event", (e, input) => {
    if (input.type === "keyDown" && (input.key === "F10" || input.key === "F11") && !input.control && !input.alt && !input.meta) {
      e.preventDefault();
      appWin.webContents.send("fkey", input.key + "|" + (input.shift ? 1 : 0));
    }
  });
  appWin.loadURL("app://mitschriften/index.html");
}

// Eingabedialog für window.prompt (gibt es in Electron sonst nicht)
const pending = new Map();
ipcMain.on("prompt-done", (e, v) => { const f = pending.get(e.sender.id); if (f) { pending.delete(e.sender.id); f(v); } });
ipcMain.on("prompt", (event, message, def) => {
  const parent = BrowserWindow.fromWebContents(event.sender);
  const p = new BrowserWindow({ parent, modal: true, width: 440, height: 190, resizable: false, minimizable: false, maximizable: false, show: false,
    title: "Mitschriften", autoHideMenuBar: true, icon, backgroundColor: "#ffffff",
    webPreferences: { preload: path.join(__dirname, "prompt-preload.js"), contextIsolation: true, nodeIntegration: false } });
  let answered = false;
  const done = v => { if (answered) return; answered = true; event.returnValue = v; if (!p.isDestroyed()) p.destroy(); refocus(parent); };
  pending.set(p.webContents.id, done);
  p.on("closed", () => done(null));
  p.loadFile(path.join(__dirname, "prompt.html"), { query: { m: String(message == null ? "" : message), d: String(def == null ? "" : def) } });
  p.once("ready-to-show", () => p.show());
});
// alert/confirm als eigene Dialoge (die eingebauten lassen unter Windows danach keine Eingabe mehr zu)
function refocus(w) { if (!w || w.isDestroyed()) return; w.blur(); w.focus(); w.webContents.focus(); setTimeout(() => { if (!w.isDestroyed()) w.webContents.focus(); }, 50); }
ipcMain.on("alert", (event, message) => {
  const w = BrowserWindow.fromWebContents(event.sender);
  dialog.showMessageBoxSync(w, { type: "none", title: "Mitschriften", message: String(message == null ? "" : message), buttons: ["OK"], noLink: true });
  event.returnValue = true; refocus(w);
});
ipcMain.on("toggle-fullscreen", event => { const w = BrowserWindow.fromWebContents(event.sender); if (w) w.setFullScreen(!w.isFullScreen()); });
ipcMain.on("confirm", (event, message) => {
  const w = BrowserWindow.fromWebContents(event.sender);
  const r = dialog.showMessageBoxSync(w, { type: "question", title: "Mitschriften", message: String(message == null ? "" : message), buttons: ["OK", "Abbrechen"], defaultId: 0, cancelId: 1, noLink: true });
  event.returnValue = r === 0; refocus(w);
});
// „Drucken“ = als PDF speichern
ipcMain.handle("print-pdf", async (event, title) => {
  const wc = event.sender, w = BrowserWindow.fromWebContents(wc);
  const name = (String(title || "Mitschrift").replace(/[\\/:*?"<>|]+/g, "-").trim() || "Mitschrift") + ".pdf";
  const r = await dialog.showSaveDialog(w, { title: "Als PDF speichern", defaultPath: path.join(app.getPath("documents"), name), filters: [{ name: "PDF", extensions: ["pdf"] }] });
  if (r.canceled || !r.filePath) { refocus(w); return false; }
  const data = await wc.printToPDF({ preferCSSPageSize: true, printBackground: true });
  fs.writeFileSync(r.filePath, data);
  refocus(w);
  shell.openPath(r.filePath);
  return true;
});

// Flashen auf den echten Arduino mit avrdude aus dem Feature „AVR-Assembler & Arduino“
const avrDir = () => path.join(installDir(), "features", "avr", "tools");
ipcMain.handle("avr-ports", () => new Promise(res => {
  if (process.platform !== "win32") return res([]);
  const ps = "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-CimInstance Win32_PnPEntity | Where-Object { $_.Name -match '\\(COM\\d+\\)' } | ForEach-Object { $_.Name }";
  execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], { windowsHide: true, timeout: 10000 }, (err, out) => {
    const list = String(out || "").split(/\r?\n/).map(x => x.trim()).filter(Boolean)
      .map(n => ({ port: ((/\((COM\d+)\)/i.exec(n) || [])[1] || "").toUpperCase(), name: n })).filter(x => x.port);
    if (list.length) return res(list);
    execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "[System.IO.Ports.SerialPort]::GetPortNames()"], { windowsHide: true, timeout: 8000 }, (e2, o2) =>
      res(String(o2 || "").split(/\r?\n/).map(x => x.trim().toUpperCase()).filter(x => /^COM\d+$/.test(x)).map(p => ({ port: p, name: p }))));
  });
}));
ipcMain.handle("avr-flash", (event, o) => new Promise(res => {
  const wc = event.sender;
  o = o || {};
  const port = String(o.port || ""), baud = parseInt(o.baud, 10), prog = String(o.prog || "arduino"), part = String(o.part || "m328p");
  if (!/^COM\d{1,3}$/i.test(port) || !(baud > 0 && baud <= 2000000) || !/^[\w-]{1,30}$/.test(prog) || !/^[\w]{1,20}$/.test(part)) return res({ code: -1, log: "Ungültige Einstellungen.\n" });
  const hex = String(o.hex || "");
  if (!/^:[0-9A-F]/i.test(hex)) return res({ code: -1, log: "Keine gültige HEX-Datei.\n" });
  const exe = path.join(avrDir(), "avrdude.exe"), conf = path.join(avrDir(), "avrdude.conf");
  if (!fs.existsSync(exe)) return res({ code: -1, log: "avrdude.exe fehlt (" + exe + ")\n" });
  const dir = path.join(os.tmpdir(), "mitschriften-avr");
  try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, "programm.hex"), hex); } catch (e) { return res({ code: -1, log: "HEX-Datei konnte nicht geschrieben werden: " + e.message + "\n" }); }
  const args = ["-C", conf, "-p", part, "-c", prog, "-P", port, "-b", String(baud), "-U", "flash:w:programm.hex:i"];
  let log = "", done = false;
  const send = t => { log += t; if (!wc.isDestroyed()) wc.send("avr-log", t); };
  let ch;
  try { ch = spawn(exe, args, { cwd: dir, windowsHide: true }); } catch (e) { return res({ code: -1, log: "avrdude ließ sich nicht starten: " + e.message + "\n" }); }
  const timer = setTimeout(() => { send("\nAbgebrochen: keine Antwort nach 90 Sekunden.\n"); try { ch.kill(); } catch (e) {} }, 90000);
  ch.stdout.on("data", d => send(d.toString("latin1")));
  ch.stderr.on("data", d => send(d.toString("latin1")));
  const fin = code => {
    if (done) return; done = true; clearTimeout(timer);
    try { fs.writeFileSync(path.join(dir, "logfile.txt"), log); } catch (e) {}
    res({ code, log: "" });
  };
  ch.on("error", e => { send("avrdude ließ sich nicht starten: " + e.message + "\n"); fin(-1); });
  ch.on("close", code => fin(code == null ? -1 : code));
}));

app.on("second-instance", () => { const w = appWin || hubWin; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
app.whenReady().then(() => {
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: "Ansicht", submenu: [
    { role: "reload", label: "Neu laden" }, { role: "toggleDevTools", label: "Entwicklertools" }, { type: "separator" },
    { role: "resetZoom", label: "Originalgröße" }, { role: "zoomIn", label: "Vergrößern" }, { role: "zoomOut", label: "Verkleinern" }, { type: "separator" },
    { role: "togglefullscreen", label: "Vollbild" }] }, { label: "Bearbeiten", submenu: [
    { role: "undo", label: "Rückgängig" }, { role: "redo", label: "Wiederholen" }, { type: "separator" },
    { role: "cut", label: "Ausschneiden" }, { role: "copy", label: "Kopieren" }, { role: "paste", label: "Einfügen" }, { role: "selectAll", label: "Alles markieren" }] }]));
  // Ordnerzugriff, Zwischenablage, Benachrichtigungen usw. wie in Chrome erlauben
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(true));
  session.defaultSession.setPermissionCheckHandler(() => true);
  createHub();
});
app.on("window-all-closed", () => app.quit());
