const { app, BrowserWindow, dialog, shell } = require("electron");
const { join } = require("node:path");

const page = join(__dirname, "..", "www", "index.html");

function start() {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 390,
    minHeight: 640,
    show: false,
    backgroundColor: "#0a0a0b",
    autoHideMenuBar: true,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      spellcheck: false,
    },
  });
  window.once("ready-to-show", () => window.show());
  // La aplicación es local. Los enlaces HTTPS se abren en el navegador.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) void shell.openExternal(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  // Un fallo al abrir debe verse en pantalla, nunca cerrarse en silencio.
  window.loadFile(page).catch((error) => {
    dialog.showErrorBox("Black Cypher no pudo abrir", String(error.message));
    app.quit();
  });
  return window;
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  let window;
  app.on("second-instance", () => {
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  app.on("window-all-closed", () => app.quit());
  app.whenReady().then(() => {
    window = start();
  });
}
