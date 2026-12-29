import assert from "node:assert/strict";
import {
  browser,
  button,
  client,
  open,
  owner,
  register,
  serve,
  sizes,
  temporary,
} from "./util.mjs";
const port = 39153,
  url = "http://127.0.0.1:" + port,
  data = temporary(),
  password = "clave-de-prueba";
const stop = await serve(port, data.dir);
const b = await browser();
const step = (text) => console.log("  ✓ " + text);
const nav = (page, size, name) =>
  button(page, size !== "escritorio" && name === "Mi Cuenta" ? "Perfil" : name)
    .first()
    .click();

async function play(size, name) {
  const page = await open(b, size, url);
  await register(page, name, size + "@example.org", password);
  await nav(page, size, "Catálogo");
  await button(page, "Abrir caso").click();
  // Plano y palabra de acceso
  await button(page, "Oficina").click();
  await page.getByText("Acceso remoto · FARO").waitFor();
  await button(page, "Anotar pista").click();
  assert.match(await page.getByLabel("Mis notas").inputValue(), /FARO/);
  await page.screenshot({ path: `test-results/tablero-${size}.png` });
  await page.getByLabel("Buscar pista").fill("faro");
  await page
    .getByText("Bien visto. Se abrieron la terminal y las evidencias secretas")
    .waitFor();
  // Cinta en reversa hasta el final
  await button(page, "Audios").first().click();
  await page.getByLabel("Velocidad").selectOption("1.25");
  await button(page, "Reversa -1x").click();
  await button(page, "Reproducir").click();
  await page.getByText("Transcripción completa").waitFor({ timeout: 15000 });
  await page.getByText("Clave de escritorio · 427").waitFor();
  await page.screenshot({ path: `test-results/audio-${size}.png` });
  // PIN incorrecto y correcto
  await button(page, "Terminal").first().click();
  for (const pin of ["111", "427"]) {
    for (let i = 0; i < 3; i++)
      await page.getByLabel("Dígito " + (i + 1)).fill(pin[i]);
    await button(page, "Desbloquear escritorio").click();
    if (pin === "111")
      await page
        .getByText("Código incorrecto · 2 intentos restantes")
        .waitFor();
  }
  await button(page, "Informe original").click();
  await page.getByText("Folio validado · 7314").waitFor();
  await button(page, "Cerrar").click();
  // Final incorrecto, trampa y verdadero
  await button(page, "Tablero").first().click();
  await button(page, "Dar mi veredicto").click();
  const verdict = async (person, code) => {
    await page.locator("select[name=person]").selectOption(person);
    await page.getByLabel("Código final").fill(code);
    await page.getByRole("button", { name: "Confirmar veredicto" }).click();
  };
  await verdict("Marta Soto", "7314");
  await page.getByText("Revisa las pruebas y la identidad").waitFor();
  await verdict("Marta Soto", "1190");
  await page.getByText("La copia era falsa.").waitFor();
  await button(page, "Seguir investigando").click();
  await button(page, "Dar mi veredicto").click();
  await verdict("Iván Rojas", "7314");
  await page.getByText("Iván alteró el acta.").waitFor();
  await button(page, "Volver a mis casos").click();
  await page.getByText("RESUELTO").waitFor();
  // El avance persiste
  await page.reload();
  await page.getByText("RESUELTO").waitFor();
  await page.screenshot({ path: `test-results/resuelto-${size}.png` });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    "sin desborde horizontal",
  );
  assert.deepEqual(page.errors, []);
  return page;
}
try {
  // Acceso y seguridad del servidor
  const api = client(port);
  const account = {
    name: "Ana",
    email: " ANA@example.org ",
    password,
    terms: true,
  };
  const ana = (await api("register", account)).body;
  assert.equal(ana.email, "ana@example.org");
  assert.equal((await client(port)("register", account)).status, 409);
  const other = { ...account, email: "otra@example.org" };
  for (const name of ["ANA", "ána", "A n.a"])
    assert.equal(
      (await client(port)("register", { ...other, name })).status,
      409,
      "«" + name + "» ya es de Ana",
    );
  assert.equal(
    (await client(port)("register", { ...other, name: "<b>x</b>" })).status,
    400,
  );
  assert.equal(
    (await client(port)("login", { ...account, password: "incorrecta-1" }))
      .status,
    401,
  );
  assert.equal(
    (
      await client(port)("register", {
        ...account,
        name: "Eva",
        email: "x@example.org",
        password: "corta",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await client(port)("register", {
        ...account,
        email: "x@example.org",
        terms: false,
      })
    ).status,
    400,
    "sin aceptar los términos no hay cuenta",
  );
  assert.equal((await client(port)("catalog")).status, 401);
  assert.equal(
    (await api("catalog", {}, { Origin: "https://otro.example" })).status,
    403,
  );
  assert.deepEqual((await api("catalog")).body, []);
  step("Cuentas, contraseñas y origen");
  assert.equal((await owner(data.dir, ana.id)).code, 0);

  // El propietario crea un borrador y lo publica
  const admin = await open(b, "escritorio", url);
  await button(admin, "Iniciar sesión").click();
  await admin.getByLabel("Correo electrónico").fill("ana@example.org");
  await admin.getByLabel("Contraseña", { exact: true }).fill(password);
  await button(admin, "Entrar a Black Cypher").click();
  await admin.getByRole("heading", { name: "Mis casos" }).waitFor();
  await admin.goto(url + "/panel");
  await button(admin, "Casos").click();
  await button(admin, "Crear caso").click();
  await admin.locator("[name=category]").selectOption("Cooperativo");
  for (const [key, value] of Object.entries({
    id: "T01",
    title: "Prueba privada",
    summary: "Una carta.",
    evidence: "El acta contradice a Iván.",
    suspects:
      "Marta Soto | Archivera | Estuve en la sala.\nIván Rojas | Guardia | No toqué el acta.",
    culprit: "Iván Rojas",
    keyword: "faro",
    pin: "427",
    solution: "7314",
    trap: "1190",
    truth: "Iván alteró el acta.",
    falseEnding: "La copia era falsa.",
  }))
    await admin.locator(`[name=${key}]`).fill(value);
  await button(admin, "Guardar borrador").click();
  await admin.getByText("Borrador guardado.").waitFor();
  await api("login", account);
  assert.deepEqual((await api("catalog")).body, [], "el borrador es privado");
  await button(admin, "Publicar").click();
  await button(admin, "Confirmar").click();
  await admin.getByText("Caso publicado.").waitFor();
  const [published] = (await api("catalog")).body;
  for (const secret of ["culprit", "solution", "trap", "truth", "falseEnding"])
    assert.ok(!(secret in published), secret + " no sale en el catálogo");
  step("Borrador privado y publicación sin respuestas");

  const [phone, desk, tablet] = await Promise.all([
    play("movil", "Luz"),
    play("escritorio", "Max"),
    play("tablet", "Sol"),
  ]);
  await tablet.close();
  step("Investigación completa en móvil, tablet y escritorio");

  // Amistad con consentimiento y libreta compartida
  await nav(phone, "movil", "Amigos");
  const code = await phone.locator("code").first().innerText();
  await nav(desk, "escritorio", "Amigos");
  await desk.getByLabel("Código de tu amigo").fill(code);
  await button(desk, "Enviar solicitud").click();
  await desk.getByText("Solicitud enviada.").waitFor();
  await nav(phone, "movil", "Catálogo");
  await nav(phone, "movil", "Amigos");
  await button(phone, "Aceptar").click();
  await phone.getByText("Ya son amigos.").waitFor();
  await nav(desk, "escritorio", "Mis Casos");
  await button(desk, "Revisar caso").click();
  await button(desk, "Libreta compartida").click();
  await desk.getByLabel("Compañero de investigación").selectOption(code);
  await desk.getByLabel("Pista para compartir").fill("Revisa el folio.");
  await button(desk, "Compartir pista").click();
  await desk.getByText("Revisa el folio.").last().waitFor();
  await nav(phone, "movil", "Mis Casos");
  await button(phone, "Revisar caso").click();
  await button(phone, "Libreta compartida").click();
  await phone
    .getByLabel("Compañero de investigación")
    .selectOption({ index: 1 });
  await phone.getByText("Revisa el folio.").waitFor();
  assert.equal((await api("notes", { id: "T01", friend: code })).status, 403);
  step("Amigos y libreta compartida");

  await button(admin, "Retirar publicación").click();
  await button(admin, "Confirmar").click();
  await admin.getByText("Caso retirado del catálogo.").waitFor();
  assert.deepEqual((await api("catalog")).body, []);
  await admin.screenshot({ path: "test-results/administracion.png" });
  assert.deepEqual([...admin.errors, ...phone.errors, ...desk.errors], []);
  step("Retirada del catálogo");
  console.log("Aplicación conectada · correcto");
} finally {
  await b.close();
  await stop();
  data.clean();
}
