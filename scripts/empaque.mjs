// Artes de imprenta de la caja, el sobre, el sello y la tarjeta, en milímetros reales.
// Uso: node scripts/empaque.mjs  →  release/Black-Cypher-empaque.pdf
import { mkdirSync, readFileSync } from "node:fs";
import { browser } from "../tests/util.mjs";
const [, list] = readFileSync("src/ui/base.tsx", "utf8").match(
  /const strokes = \[([\s\S]*?)\];/,
);
const [web, core, heart, key] = list.match(/M[^"]+/g);
const logo = (w) => `<svg width="${w}mm" viewBox="2 0 106 120" fill="none"
  stroke="#c9a25f" stroke-width="1.6" stroke-linejoin="round"><path d="${web}"/>
  <path d="${core}" stroke-width="2.4"/><path d="${heart}" fill="#b01c27" stroke="none"/>
  <path d="${key}" fill="#17171a"/></svg>`;
const font = (name, file) =>
  `@font-face{font-family:${name};font-weight:200 900;src:url(data:font/woff2;base64,${readFileSync(
    "node_modules/@fontsource-variable/" + file,
    "base64",
  )})}`;
const page = (name, w, h, body) =>
  `<style>@page ${name}{size:${w}mm ${h}mm;margin:0}</style>
  <section class="${name}" style="page:${name};width:${w}mm;height:${h}mm">${body}</section>`;
const html = `<!doctype html><meta charset="utf-8"><style>
${font("Sans", "plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2")}
${font("Playfair", "playfair-display/files/playfair-display-latin-wght-normal.woff2")}
*{margin:0;box-sizing:border-box}
body{font-family:Sans;print-color-adjust:exact;-webkit-print-color-adjust:exact}
section{position:relative;overflow:hidden;break-after:page;background:#17171a;color:#c9a25f;
  display:flex;flex-direction:column;align-items:center}
section:last-child{break-after:auto}
.guia{background:#fff;color:#171717;align-items:stretch;padding:18mm 20mm;font-size:10.5pt;line-height:1.5}
.guia h1{font-size:19pt;margin-bottom:5mm}.guia p{margin-bottom:5mm}
.guia table{border-collapse:collapse;margin-bottom:6mm}
.guia :is(td,th){border:1px solid #999;padding:2mm 3mm;text-align:left;vertical-align:top}
.guia th{background:#e8e8e8}
.tapa{justify-content:center;gap:12mm}.tapa b{font-size:33pt;font-weight:500;letter-spacing:.14em;margin-right:-.14em}
.solapa svg.pliegue{position:absolute;inset:0}
.solapa .marca{margin-top:30mm}
.solapa b{font:700 25pt/1.12 Playfair;color:#c9cbd1;text-align:center;text-transform:uppercase;margin-top:5mm}
.sello{background:#fff;justify-content:center}
.frente{justify-content:center}
.frente b{font-size:17pt;font-weight:760;text-transform:uppercase;margin:2mm 0 1mm}
.frente span{border:.3mm solid #000;background:#1f1f23;padding:.4mm 5mm;font-size:21pt;font-weight:700;letter-spacing:.03em}
.dorso{background:#f6f2e9;color:#171717;justify-content:center;font-size:9.5pt;line-height:1.55;gap:3mm}
</style>${[
  page(
    "guia",
    210,
    297,
    `<h1>Black Cypher · Empaque</h1>
    <p>Cada página siguiente está en su medida real. Los dorados, el plateado y el rojo son vectores: la imprenta puede usarlos como matriz de estampado.</p>
    <table><tr><th>Pieza</th><th>Medida</th><th>Material y terminación</th></tr>
    <tr><td>Caja, tapa</td><td>245 × 340 mm, 35 mm de alto</td><td>Caja rígida tipo libro con cierre de imán, forrada en papel negro mate. Logo y nombre en foil dorado, centro en foil o tinta roja.</td></tr>
    <tr><td>Interior</td><td>A medida</td><td>Papel de seda negro.</td></tr>
    <tr><td>Sobre</td><td>C4, 229 × 324 mm</td><td>Cartulina negra mate de 200 g o más, solapa en punta. Logo en foil dorado y rojo, texto en foil plateado.</td></tr>
    <tr><td>Lacre</td><td>30 mm</td><td>Cera carmesí. La página 4 es el dibujo para el timbre. La línea fina es el borde.</td></tr>
    <tr><td>Hojas del caso</td><td>A4</td><td>Papel crema de 120 g. Se imprimen desde la app, con «Ver expediente».</td></tr>
    <tr><td>Tarjeta del código</td><td>105 × 70 mm</td><td>Cartulina negra de 300 g o más. Cada código es distinto y se imprime desde el panel, en Ventas.</td></tr></table>
    <p>Son medidas propuestas para que las hojas A4 entren sin doblarse. Confírmalas con la imprenta antes de pagar la matriz, junto con el sangrado que pida.</p>`,
  ),
  page("tapa", 245, 340, logo(98) + "<b>BLACK CYPHER</b>"),
  page(
    "solapa",
    229,
    324,
    `<svg class="pliegue" viewBox="0 0 229 324" fill="none" stroke="#3a3a3f" stroke-width=".35">
      <path d="M0 0 109 160Q114.500 167 120 160L229 0M0 324 107 158M229 324 122 158"/>
      <circle cx="114.500" cy="164" r="15" stroke="#b01c27" stroke-dasharray="1.500 1.500"/></svg>
    <div class="marca">${logo(34)}</div><b>Expediente<br>confidencial</b>`,
  ),
  page(
    "sello",
    60,
    60,
    `<svg width="30mm" viewBox="-15 -15 30 30" fill="none" stroke="#000"><circle r="14.800" stroke-width=".2"/>
     <circle r="11.500" stroke-width=".8"/><path d="M-3.400 7.500-1.700-.2A4.400 4.400 0 1 1 1.700-.2L3.400 7.500Z" stroke-width="1.100" stroke-linejoin="round"/></svg>`,
  ),
  page(
    "frente",
    105,
    70,
    logo(28) + "<b>Código de acceso</b><span>XXXXX-XXXXX</span>",
  ),
  page(
    "dorso",
    105,
    70,
    `<strong>Título del caso</strong><div>1. Abre la app Black Cypher.<br>2. Crea tu cuenta o inicia sesión.<br>3. En Mi Cuenta escribe este código.</div><small>Sirve una sola vez y en una sola cuenta.</small>`,
  ),
].join("")}`;
mkdirSync("release", { recursive: true });
const b = await browser();
const p = await b.newPage();
await p.setContent(html);
await p.evaluate(() => document.fonts.ready);
await p.pdf({
  path: "release/Black-Cypher-empaque.pdf",
  preferCSSPageSize: true,
  printBackground: true,
});
await b.close();
