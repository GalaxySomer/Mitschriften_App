// Brücke zwischen der HUB-Oberfläche und dem Hauptprozess
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("hub", {
  local: () => ipcRenderer.invoke("hub:local"),
  remote: () => ipcRenderer.invoke("hub:remote"),
  apply: (mode, features) => ipcRenderer.invoke("hub:apply", { mode, features }),
  deps: (id, features) => ipcRenderer.invoke("hub:deps", { id, features }),
  uninstallAll: () => ipcRenderer.invoke("hub:uninstallAll"),
  chooseDir: () => ipcRenderer.invoke("hub:chooseDir"),
  openDir: () => ipcRenderer.invoke("hub:openDir"),
  openRepo: () => ipcRenderer.invoke("hub:openRepo"),
  launch: () => ipcRenderer.invoke("hub:launch"),
  onProgress: fn => ipcRenderer.on("hub:progress", (e, p) => fn(p))
});
