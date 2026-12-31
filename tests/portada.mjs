// El dueño cambia la foto en el panel y la app ya abierta de un cliente la muestra sola.
import assert from "node:assert/strict";
import { dossier } from "./muestra.mjs";
import {
  browser,
  button,
  client,
  open,
  owner,
  serve,
  temporary,
} from "./util.mjs";

const port = 39159,
  url = "http://127.0.0.1:" + port,
  password = "clave-de-prueba",
  { dir, clean } = temporary(),
  stop = await serve(port, dir, { WEBPAY_ENV: "off" }),
  b = await browser();
try {
  const ana = client(port),
    account = (name) => ({
      name,
      email: name.toLowerCase() + "@example.org",
      password,
      terms: true,
    });
  const me = (await ana("register", account("Ana"))).body;
  await client(port)("register", account("Eli"));
  await owner(dir, me.id);
  await ana("login", { email: "ana@example.org", password });
  const [row] = (
    await ana("admin", { op: "save", data: { ...dossier, price: 5000 } })
  ).body;
  await ana("admin", {
    op: "publish",
    id: row.data.id,
    revision: row.revision,
  });
  const enter = async (name, size) => {
    const page = await open(b, size, url);
    await button(page, "Iniciar sesión").first().click();
    await page.getByLabel("Correo electrónico").fill(name + "@example.org");
    await page.getByLabel("Contraseña", { exact: true }).fill(password);
    await button(page, "Entrar a Black Cypher").click();
    await button(page, "Catálogo").first().click();
    await page.locator(".product").waitFor();
    return page;
  };
  const eli = await enter("eli", "movil"),
    boss = await enter("ana", "tablet"),
    photo = eli.locator(".portrait img");
  assert.equal(await photo.count(), 0);
  await boss.goto(url + "/panel");
  await button(boss, "Casos").first().click();
  let before = null;
  for (const file of ["public/sobre.jpg", "public/icon-512.png"]) {
    await boss.locator(".cover-pick input[type=file]").setInputFiles(file);
    // La app consulta los cambios al volver a primer plano, sin recargar.
    await eli.waitForFunction(
      (old) => {
        document.dispatchEvent(new Event("visibilitychange"));
        const img = document.querySelector(".portrait img");
        return img?.naturalWidth && img.src !== old;
      },
      before,
      { polling: 500, timeout: 15000 },
    );
    before = await photo.evaluate((img) => img.src);
  }
  assert.equal(await photo.evaluate((img) => img.naturalWidth), 512);
  // Con los pagos sin activar, el cliente lo sabe antes de llenar nada.
  await eli.locator(".product button").last().click();
  await eli.getByText("Las ventas abren pronto").waitFor();
  assert.ok(await button(eli, "Pagar con Webpay").isDisabled());
  assert.deepEqual([...eli.errors, ...boss.errors], []);
  console.log("La foto nueva llega sola a la app abierta.");
} finally {
  await b.close();
  await stop();
  clean();
}
