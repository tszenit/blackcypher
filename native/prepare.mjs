// Copia el HTML portátil a native/www, que comparten Windows, Android e iOS.
import { copyFileSync, mkdirSync } from "node:fs";
const at = (path) => new URL(path, import.meta.url);
mkdirSync(at("www/"), { recursive: true });
copyFileSync(at("../dist/Black-Cypher.html"), at("www/index.html"));
console.log("native/www/index.html");
