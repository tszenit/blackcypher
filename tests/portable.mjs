import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { browser, button, open, register, sizes } from "./util.mjs";
const file = resolve("dist/Black-Cypher.html");
const html = readFileSync(file, "utf8");
for (const word of [
  "Administraci",
  "administrador",
  "ropietari",
  "/panel",
  '"panel"',
  "Nueva promoción",
  "Confirmar devolución",
])
  assert.ok(!html.includes(word), word + " no aparece en la app del cliente");
// Visor restringido: ejecuta scripts, pero bloquea formularios y almacenamiento.
const viewer = createServer((_, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Content-Security-Policy", "sandbox allow-scripts");
  res.end(readFileSync(file));
}).listen(39154, "127.0.0.1");
const b = await browser();
const password = "clave-de-prueba";
async function local(size) {
  const page = await open(b, size, pathToFileURL(file).href);
  await register(page, "Elisa", "elisa@example.org", password);
  await page.getByText("Hola, Elisa.").waitFor();
  await page.reload();
  await page.getByText("Hola, Elisa.").waitFor();
  await button(page, size !== "escritorio" ? "Perfil" : "Mi Cuenta")
    .first()
    .click();
  await button(page, "Cerrar sesión").click();
  await button(page, "Inicia sesión").click();
  await page.getByLabel("Correo electrónico").fill("elisa@example.org");
  await page.getByLabel("Contraseña", { exact: true }).fill("incorrecta-123");
  await page.keyboard.press("Enter");
  await page.getByText("La contraseña es incorrecta.").waitFor();
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.keyboard.press("Enter");
  await page.getByText("Hola, Elisa.").waitFor();
  await page.screenshot({ path: `test-results/portable-${size}.png` });
  assert.deepEqual(page.errors, []);
}
async function restricted(size) {
  const page = await open(b, size, "http://127.0.0.1:39154");
  await page.getByText("Modo temporal.").waitFor();
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page
    .getByLabel("Repite tu contraseña", { exact: true })
    .fill("otra-clave-12");
  await page.getByText("Las contraseñas no coinciden.").waitFor();
  await register(page, "Luz", "luz@example.org", password);
  await page.getByText("Hola, Luz.").waitFor();
  assert.deepEqual(page.errors, []);
}
try {
  await Promise.all(
    Object.keys(sizes).flatMap((s) => [local(s), restricted(s)]),
  );
  console.log("HTML portátil · correcto");
} finally {
  await b.close();
  viewer.close();
}
