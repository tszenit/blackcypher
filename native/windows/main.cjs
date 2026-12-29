const { app, BrowserWindow, dialog, shell } = require("electron");
const { join } = require("node:path");

const www = (name) => join(__dirname, "..", "www", name);
const { url } = require(www("server.json"));
// La edición conectada solo navega por su servidor y por las páginas de pago.
const allowed = [
  url,
  "https://webpay3g.transbank.cl",
  "https://webpay3gint.transbank.cl",
];

// Google termina en el navegador y vuelve con este enlace, que Windows pasa como argumento.
const scheme = "cl.blackcypher.app";
const pass = (args) =>
  args
    .join(" ")
    .match(/cl\.blackcypher\.app:\/\/entrar\/?\?clave=([0-9a-f]+)/)?.[1];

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
  window.webContents.userAgent += " BlackCypherApp";
  // Los enlaces HTTPS se abren en el navegador.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) void shell.openExternal(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, to) => {
    if (!url || !allowed.includes(new URL(to).origin)) event.preventDefault();
  });
  // Un fallo al abrir debe verse en pantalla, nunca cerrarse en silencio.
  const local = () => window.loadFile(www(url ? "error.html" : "index.html"));
  const ticket = pass(process.argv);
  const load = url
    ? window.loadURL(url + (ticket ? "/#google=" + ticket : "")).catch(local)
    : local();
  load.catch((error) => {
    dialog.showErrorBox("Black Cypher no pudo abrir", String(error.message));
    app.quit();
  });
  return window;
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  let window;
  // La versión portátil se descomprime en otra carpeta: se registra el archivo original.
  if (url && app.isPackaged)
    app.setAsDefaultProtocolClient(
      scheme,
      process.env.PORTABLE_EXECUTABLE_FILE || process.execPath,
    );
  app.on("second-instance", (_, args) => {
    const ticket = pass(args);
    if (url && ticket)
      void window.loadURL(url + "/#google=" + ticket).catch(() => {});
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  app.on("window-all-closed", () => app.quit());
  app.whenReady().then(() => {
    window = start();
  });
}
