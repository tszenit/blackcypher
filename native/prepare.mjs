// Prepara native/www, que comparten Windows, Android e iOS.
// BC_URL=https://app.blackcypher.cl crea la edición conectada; sin ella, la local.
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
const at = (path) => new URL(path, import.meta.url);
const url = process.env.BC_URL ?? "";
if (url && new URL(url).origin !== url)
  throw Error(
    "BC_URL debe ser un origen sin barra final, por ejemplo https://app.blackcypher.cl",
  );
if (url && !url.startsWith("https://")) throw Error("BC_URL debe usar HTTPS.");
mkdirSync(at("www/"), { recursive: true });
// BC_HTML empaqueta otro HTML, por ejemplo la app de prueba con un caso adentro.
copyFileSync(
  process.env.BC_HTML ?? at("../dist/Black-Cypher.html"),
  at("www/index.html"),
);
writeFileSync(at("www/server.json"), JSON.stringify({ url }));
writeFileSync(
  at("www/error.html"),
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Black Cypher</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:16px;text-align:center;background:#0a0a0b;color:#f4f1ea;font:17px/1.5 sans-serif;padding:24px"><b style="color:#d4af6a;letter-spacing:.2em">BLACK CYPHER</b><p>No hay conexión. Revisa tu internet.</p><a style="color:#ffe4a6;padding:12px" href="${url || "index.html"}">Reintentar</a>`,
);
console.log("native/www · " + (url || "edición local"));
