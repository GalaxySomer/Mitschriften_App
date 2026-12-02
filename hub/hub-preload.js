// Brücke zwischen der HUB-Oberfläche und dem Hauptprozess
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("hub", {
  apps: () => ipcRenderer.invoke("hub:apps"),
  local: id => ipcRenderer.invoke("hub:local", id),
  remote: id => ipcRenderer.invoke("hub:remote", id),
  apply: (id, mode, features) => ipcRenderer.invoke("hub:apply", { id, mode, features }),
  uninstall: id => ipcRenderer.invoke("hub:uninstall", id),
  chooseDir: id => ipcRenderer.invoke("hub:chooseDir", id),
  openDir: id => ipcRenderer.invoke("hub:openDir", id),
  openUrl: url => ipcRenderer.invoke("hub:openUrl", url),
  launch: id => ipcRenderer.invoke("hub:launch", id),
  onProgress: fn => ipcRenderer.on("hub:progress", (e, p) => fn(p))
});
