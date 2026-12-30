const { contextBridge, ipcRenderer } = require("electron");
// El mismo puente que Android: src/print.ts lo usa si existe.
contextBridge.exposeInMainWorld("BlackCypherPrint", {
  print: () => ipcRenderer.send("print"),
});
