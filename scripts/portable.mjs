// Une el HTML, los scripts, los estilos, las fuentes y la imagen en dist/Black-Cypher.html.
import { readFileSync, writeFileSync } from "node:fs";
const mime = {
  woff2: "font/woff2",
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};
const embed = (path) =>
  `data:${mime[path.split(".").pop()]};base64,` +
  readFileSync("dist" + path).toString("base64");
export function inline(file) {
  const html = readFileSync(file, "utf8")
    .replace(
      /<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,
      (_, path) =>
        "<style>" +
        readFileSync("dist" + path, "utf8").replace(
          /url\((\/[^)]+)\)/g,
          (_, file) => `url(${embed(file)})`,
        ) +
        "</style>",
    )
    .replace(
      /<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g,
      (_, path) =>
        '<script type="module">' +
        readFileSync("dist" + path, "utf8").replaceAll(
          "</script",
          "<\\/script",
        ) +
        "</script>",
    );
  if (/(?:src|href)="\/|url\(\//.test(html))
    throw Error("Quedaron recursos sin incluir en el HTML portátil.");
  return html;
}
if (import.meta.main) {
  writeFileSync("dist/Black-Cypher.html", inline("dist/index.html"));
  console.log("dist/Black-Cypher.html");
}
