// Expediente continuo: secretos, cadena de claves, archivos del panel, impresión e interfaz.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
const port = 39158,
  url = "http://127.0.0.1:" + port,
  data = temporary(),
  password = "clave-de-prueba";
const step = (text) => console.log("  ✓ " + text);
const stop = await serve(port, data.dir);
let b;
// Medio segundo de tono que sube de volumen: al invertirlo, baja.
const tone = Buffer.alloc(44 + 8000);
tone.write("RIFF", 0);
tone.writeUInt32LE(8036, 4);
tone.write("WAVEfmt ", 8);
tone.writeUInt32LE(16, 16);
tone.writeUInt16LE(1, 20);
tone.writeUInt16LE(1, 22);
tone.writeUInt32LE(8000, 24);
tone.writeUInt32LE(16000, 28);
tone.writeUInt16LE(2, 32);
tone.writeUInt16LE(16, 34);
tone.write("data", 36);
tone.writeUInt32LE(8000, 40);
for (let i = 0; i < 4000; i++)
  tone.writeInt16LE(Math.sin(i / 3) * i * 7, 44 + i * 2);
// Tres segundos de narración en silencio.
const speech = Buffer.alloc(44 + 48000);
tone.copy(speech, 0, 0, 44);
speech.writeUInt32LE(48036, 4);
speech.writeUInt32LE(48000, 40);
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==",
  "base64",
);
try {
  const boss = client(port),
    player = client(port),
    other = client(port);
  const join = (c, name) =>
    c("register", {
      name,
      email: name + "@example.org",
      password,
      terms: true,
    });
  const { id } = (await join(boss, "ana")).body;
  await join(player, "leo");
  await join(other, "eva");
  await owner(data.dir, id);
  await boss("login", { email: "ana@example.org", password });
  const file = (session, slot, options = {}) =>
    fetch(url + "/medios/03/" + slot, {
      ...options,
      headers: { Origin: url, Cookie: session.cookie(), ...options.headers },
    });
  const put = (session, slot, type, body, headers) =>
    file(session, slot, {
      method: "PUT",
      body,
      headers: { "Content-Type": type, ...headers },
    });

  let saved = await boss("admin", { op: "save", data: dossier });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  assert.equal(saved.body[0].files.length, 10, "nueve del caso y la foto");
  assert.ok(saved.body[0].files.every((f) => !f.url));

  // Archivos: solo el propietario sube, con el formato correcto y desde la misma página
  assert.equal((await put(player, "residual", "audio/wav", tone)).status, 404);
  assert.equal(
    (
      await put(boss, "residual", "audio/wav", tone, {
        Origin: "http://otro.example",
      })
    ).status,
    403,
  );
  assert.equal((await put(boss, "residual", "text/html", tone)).status, 415);
  assert.equal((await put(boss, "residual", "image/png", png)).status, 415);
  assert.equal((await put(boss, "nada", "audio/wav", tone)).status, 404);
  assert.equal((await put(boss, "residual", "audio/wav", tone)).status, 200);
  assert.equal((await put(boss, "llamada", "audio/wav", tone)).status, 200);
  assert.equal((await put(boss, "escena-1", "image/png", png)).status, 200);
  assert.equal((await put(boss, "voz-1", "audio/wav", speech)).status, 200);
  assert.equal((await put(boss, "cam-1", "image/png", png)).status, 200);
  assert.equal(
    (await file(player, "llamada")).status,
    404,
    "sin publicar no se sirve",
  );
  const { revision } = (await boss("admin")).body[0];
  assert.equal(
    (await boss("admin", { op: "publish", id: "03", revision })).status,
    200,
  );
  step("Los archivos se suben solo desde el panel");

  const card = async (c) =>
    (await c("catalog")).body.find((x) => x.id === "03");
  const secrets =
    /TRAMPA-SECRETA|VERDAD-SECRETA|PISTA-SECRETA|CLAVE-SECRETA|Marta salió|PATIO4|NODO-7|482|alameda|Está en el patio|"person"|"answers"|HM-22","error/;
  let seen = JSON.stringify(await card(player));
  assert.doesNotMatch(seen, secrets);
  assert.doesNotMatch(
    seen,
    /residual|cam-1|Cámaras IP/,
    "solo se anuncia lo que tiene un aviso",
  );
  assert.equal((await file(player, "residual")).status, 404);
  assert.equal(
    (await fetch(url + "/medios/03/llamada")).status,
    404,
    "sin sesión",
  );
  assert.equal((await file(player, "llamada")).status, 200);
  const part = await file(player, "llamada", {
    headers: { Range: "bytes=0-3" },
  });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get("content-range"), "bytes 0-3/8044");
  assert.equal(await part.text(), "RIFF");
  assert.equal(
    (
      await (
        await file(player, "llamada", { headers: { Range: "bytes=-4" } })
      ).arrayBuffer()
    ).byteLength,
    4,
  );
  assert.equal(
    (await file(player, "llamada", { headers: { Range: "bytes=9000-" } }))
      .status,
    416,
  );
  step("Nada de la solución sale del servidor antes de tiempo");

  const key = (c, gate, value, person, point) =>
    c("unlock", { id: "03", gate, value, person, point });
  for (const gate of ["camaras", "remoto", "despacho", "nada"])
    assert.equal((await key(player, gate, "NODO-7")).status, 404, gate);
  const refused = async (...x) => {
    const { status, body } = await key(player, ...x);
    assert.equal(status, 400);
    return body.error;
  };
  assert.equal(await refused("audio", "PATIO4"), "Todavía no se habilita.");
  assert.equal(
    await refused("informe", "MS-10", "Marta Soto", "gancho 4"),
    "Marta salió a las 19:58.",
  );
  const wrong = "El registro no sostiene esa acusación.";
  assert.equal(await refused("informe", "HM-22", "Marta Soto"), wrong);
  assert.equal(await refused("informe", "MS-10", "Hugo Mena"), wrong);
  assert.equal(
    await refused("informe", "HM-22", "Hugo Mena", "mesón"),
    "Falta precisar el lugar.",
  );
  let now = (await key(player, "informe", "hm 22", "Hugo Mena", "el Gancho 4"))
    .body.dossier;
  assert.equal(now.endings[0].label, "Final 1 / 2");
  assert.deepEqual(
    now.systems.map((s) => s.id),
    ["audio"],
  );
  assert.doesNotMatch(JSON.stringify(now), /VERDAD-SECRETA|PATIO4|NODO-7/);
  assert.equal(
    (await key(player, "camaras", "NODO-7")).status,
    404,
    "no se saltan pasos",
  );
  assert.equal((await key(player, "audio", "patio4")).status, 200);
  assert.equal((await file(player, "residual")).status, 200);
  assert.equal(
    (await file(other, "residual")).status,
    404,
    "cada jugador abre lo suyo",
  );
  assert.equal((await key(player, "camaras", "nodo 7")).status, 200);
  assert.match(await refused("remoto", "111"), /\(1\/3\)$/);
  assert.match(await refused("remoto", "222"), /\(2\/3\)$/);
  const third = (await key(player, "remoto", "333")).body;
  assert.match(third.error, /\(3\/3\)$/);
  assert.equal(third.wait, 10);
  assert.equal(
    (await key(player, "remoto", "482")).status,
    429,
    "tres intentos y espera",
  );

  // Orientación: la directa llega solo al pedirla y sigue lo que ya se abrió
  const hint = async (c, found, direct) =>
    (await c("hint", { id: "03", found, direct })).body;
  assert.equal((await hint(other, [])).label, "Comienzo");
  assert.equal(
    (await hint(other, ["informe"])).label,
    "Comienzo",
    "no se finge un avance",
  );
  const tip = await hint(other, ["doc:plano"]);
  assert.deepEqual(
    [tip.label, tip.direct, tip.more],
    ["El registro", undefined, true],
  );
  assert.match(
    (await hint(other, ["doc:plano"], true)).direct,
    /PISTA-SECRETA/,
  );
  assert.equal((await hint(player, [])).label, "Después del informe");

  // Guardado: un equipo sigue su versión; dos equipos se unen sin perder nada
  const draft = (notes, found, hints = []) => ({
    doc: "plano",
    solved: false,
    status: {},
    notes,
    found,
    hints,
  });
  const save = (base, data) => player("save", { id: "03", base, data });
  const first = (await save(undefined, draft("uno", ["intro"]))).body;
  assert.equal(first.merged, false);
  const second = (await save(first.saved, draft("dos", ["intro"]))).body;
  assert.equal(second.data.notes, "dos", "el mismo equipo reemplaza");
  const joined = (await save(first.saved, draft("tres", ["doc:plano"]))).body;
  assert.equal(joined.merged, true);
  assert.equal(joined.data.notes, "dos\n\ntres");
  assert.deepEqual(joined.data.found, ["intro", "doc:plano"]);
  assert.equal((await save(1, { notes: 5 })).status, 400);
  assert.equal(
    (await save(1, draft("x".repeat(20001), []))).status,
    400,
    "límite de la libreta",
  );
  assert.equal(
    (await other("save", { id: "03", data: draft("ajeno", []) })).body.data
      .notes,
    "ajeno",
    "cada cuenta guarda lo suyo",
  );
  step("El avance se guarda en la cuenta y la orientación no adelanta nada");
  assert.equal(
    (await player("verdict", { id: "03", person: "Hugo Mena" })).status,
    400,
  );
  assert.deepEqual(
    (await player("restart", { id: "03" })).body.dossier.endings,
    [],
  );
  assert.equal(
    (await save(undefined, draft("", []))).body.merged,
    false,
    "reiniciar borra lo guardado",
  );
  assert.equal((await file(player, "residual")).status, 404);
  step("Las claves abren en orden y reiniciar vuelve a cerrar todo");

  b = await browser();
  await Promise.all(
    ["movil", "tablet", "escritorio"].map(async (size) => {
      const page = await open(b, size, url);
      const phone = size === "movil";
      const wide = () =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
      const shot = async (name) => {
        assert.ok(
          await wide(),
          size +
            " se desborda en " +
            name +
            " " +
            (await page.evaluate(() =>
              [...document.querySelectorAll("*")]
                .filter((x) => x.getBoundingClientRect().right > innerWidth + 1)
                .slice(0, 4)
                .map((x) => x.tagName + "." + x.className)
                .join(" "),
            )),
        );
        await page.screenshot({
          path: `test-results/expediente-${name}-${size}.png`,
        });
      };
      await button(page, "Crear cuenta").click();
      await page.getByLabel("Nombre de usuario").fill(size);
      await page.getByLabel("Correo electrónico").fill(size + "@example.org");
      await page.getByLabel("Contraseña", { exact: true }).fill(password);
      await page
        .getByLabel("Repite tu contraseña", { exact: true })
        .fill(password);
      await page.getByLabel(/Tengo 14 años/).check();
      await button(page, "Crear mi cuenta").click();
      await button(page, "Catálogo").first().click();
      await button(page, "Ver expediente").click();

      // Papeles del sobre antes de abrir el caso
      await page
        .getByRole("heading", { name: "Expediente para imprimir" })
        .waitFor();
      await shot("papeles");
      await page.evaluate(
        () =>
          (window.print = () =>
            (window.printed =
              document.querySelectorAll(".printout .sheet").length)),
      );
      await button(page, "Imprimir todos").click();
      await button(page, "Imprimir o guardar en PDF").click();
      assert.equal(await page.evaluate(() => window.printed), 2);
      if (size === "escritorio") {
        const pdf = (await page.pdf({ format: "A4" })).toString("latin1");
        assert.equal(
          pdf.match(/\/Type\s*\/Page\b/g).length,
          2,
          "una hoja por papel",
        );
        // El papel sale blanco y con texto, no solo con la cantidad correcta de hojas.
        await page.emulateMedia({ media: "print" });
        assert.deepEqual(
          await page
            .locator(".printout .sheet")
            .first()
            .evaluate((x) => {
              const table = x.querySelector("td");
              return [
                getComputedStyle(x).backgroundColor,
                getComputedStyle(table).color,
                table.checkVisibility({ visibilityProperty: true }),
                getComputedStyle(document.getElementById("root")).display,
              ];
            }),
          ["rgb(255, 255, 255)", "rgb(23, 23, 23)", true, "none"],
        );
        await page.emulateMedia({ media: null });
      }
      await button(page, "Cerrar").click();
      // La cinemática parte sola con el título, se detiene y sigue donde iba. Con
      // movimiento reducido también avanza, pero sin animación.
      if (phone) await page.emulateMedia({ reducedMotion: "no-preference" });
      await button(page, "Abrir caso").click();
      await page.locator(".opening").waitFor();
      await page.getByText("La biblioteca cierra.").waitFor();
      await button(page, "Pausar").click();
      await shot("comic");
      // Volver atrás no saca del caso: primero pregunta
      const ask = page.getByRole("heading", {
        name: "¿Estás seguro de que quieres cerrar el caso?",
      });
      await page.goBack();
      await ask.waitFor();
      await shot("salir");
      await button(page, "Seguir investigando").click();
      // Al terminar la voz pasa sola a la viñeta siguiente, mucho antes de los 8 s sin voz
      await button(page, "Reanudar").click();
      await page
        .getByText("Llega un sobre con el registro de la noche.")
        .waitFor({ timeout: 6000 });
      await page.getByText("Pronto subiremos esta imagen.").first().waitFor();
      await button(page, "Empezar a investigar").click();

      const file = async (name) => {
        const list = button(page, "Expediente");
        if (phone && (await list.count())) await list.last().click();
        await page
          .locator(".files")
          .getByRole("button", { name: new RegExp("^" + name) })
          .click();
        await page
          .getByRole("heading", { name, exact: true, level: 1 })
          .waitFor();
      };
      await file("Llamada de la mañana");
      await button(page, "Reproducir Llamada").click();
      await page.waitForFunction(
        () => document.querySelector("audio").currentTime > 0,
      );
      // Con avance, la tarjeta ofrece continuar y abre donde quedó
      await page.emulateMedia({ reducedMotion: "reduce" });
      if (phone) await page.goBack();
      await page.goBack();
      await page.getByText("Cerrar el caso", { exact: true }).click();
      await button(page, "Catálogo").first().click();
      await page.getByText(/en curso, 1 de \d+ piezas leídas/).waitFor();
      await button(page, "Continuar caso").click();
      await page
        .getByRole("heading", { name: "Llamada de la mañana", level: 1 })
        .waitFor();
      await file("Registro de puertas");
      await page.getByRole("searchbox").fill("20:31");
      assert.equal(await page.locator("tbody tr").count(), 1);
      await shot("documento");
      await file("Plano de la sala");
      await button(page, "Archivo").click();
      await page.getByText("La ventana estaba abierta.").waitFor();
      if (phone) {
        await page.goBack();
        await page.locator(".files").waitFor();
        // Ninguna foto detrás del escritorio: una vez se coló ahí la de la cámara.
        assert.equal(
          await page
            .locator(".expediente")
            .evaluate((el) =>
              [el, ...el.querySelectorAll(".room, .desk, .desk > *")].some(
                (x) => getComputedStyle(x).backgroundImage.includes("url("),
              ),
            ),
          false,
        );
      }
      await page.goBack();
      await ask.waitFor();
      await page.goBack();
      await ask.waitFor({ state: "detached" });

      // Implicados, libreta y guardado
      if (phone) await button(page, "Implicados").click();
      await page.getByText("Hugo Mena").first().click();
      await page
        .getByRole("button", { name: /^Hugo Mena: En revisión/ })
        .click();
      await page.getByLabel("Libreta de campo").fill("Gancho 4 vacío");
      await button(page, "Guardar").click();
      await page.getByText(/^Guardado a las/).waitFor();
      await shot("implicados");
      await button(page, "Orientación").click();
      await page.getByText("Mira la hora de las 20:31.").waitFor();
      await button(page, "Solicitar pista directa").click();
      await page.getByText(/PISTA-SECRETA/).waitFor();
      await shot("orientacion");
      await page.goBack();
      await page.locator(".drawer").waitFor({ state: "detached" });

      const systems = () =>
        phone
          ? button(page, "Sistemas externos").click()
          : page
              .locator(".top")
              .getByRole("button", { name: "Sistemas externos" })
              .click();
      const enter = async (label, value, send) => {
        await page.getByLabel(label, { exact: true }).fill(value);
        await button(page, send).click();
      };
      await systems();
      await enter("Clave de sesión", "PATIO4", "Montar archivo");
      await page.getByText("Todavía no se habilita.").waitFor();
      await button(page, "Cerrar").click();
      await button(
        page,
        phone ? "Informe final" : "Emitir informe final",
      ).click();
      await page.getByLabel("Implicado principal").selectOption("Hugo Mena");
      await enter("Número de tarjeta", "MS-10", "Transmitir informe");
      await page.getByText("El registro no sostiene esa acusación.").waitFor();
      await shot("informe");
      await page.getByLabel("Número de tarjeta").fill("HM-22");
      await page.getByLabel("Lugar", { exact: true }).fill("gancho 4");
      await page.getByLabel("Lugar", { exact: true }).press("Enter");
      await page.getByText("TRAMPA-SECRETA").waitFor();
      await shot("trampa");
      await button(page, "Leer «Plano de la sala»").click();
      await page.getByRole("heading", { name: "Plano de la sala" }).waitFor();
      await systems();
      await enter("Clave de sesión", "PATIO4", "Montar archivo");
      // Al derecho suena la grabación; «Reversa» la da vuelta de verdad.
      const bars = (rising) =>
        page.waitForFunction((rising) => {
          const x = [...document.querySelectorAll(".wave i")].map((x) =>
            parseFloat(x.style.height),
          );
          const [a, b] = [x[5], x.at(-6)];
          return Math.max(...x) > 50 && (rising ? a < b : a > b);
        }, rising);
      await button(page, "Reproducir normal").click();
      await page.getByText("No se entiende.").waitFor();
      await bars(false);
      await button(page, "Reversa −1×").click();
      await page.getByText("Busca el nodo NODO-7").waitFor();
      await bars(true);
      await shot("audio");
      await button(page, "Ir a Cámaras IP").click();
      await enter("Nodo remoto", "NODO-7", "Conectar");
      const camera = page.locator(".camera").first();
      await button(camera, "Rotar 180°").click();
      await button(camera, "Zoom 2,5×").click();
      assert.match(
        await camera.locator(".lens img").getAttribute("style"),
        /rotate\(180deg\) scale\(2\.5\)/,
      );
      await shot("camaras");
      await button(page, "Cerrar ventana NVR").click();
      const pin = async (x) => {
        await page.getByLabel("Dígito 1").click();
        await page.keyboard.type(x);
      };
      await pin("111");
      await page.getByText("PIN incorrecto. (1/3)").waitFor();
      await shot("pin");
      await pin("482");
      await button(page, "Mensajes").click();
      await page.getByText("Está en el patio.").waitFor();
      await shot("remoto");
      await button(page, "Enviar dirección al despacho").click();
      await button(page, "Enviar").click();
      await page.getByText("VERDAD-SECRETA").waitFor();
      await shot("verdad");
      await button(page, "Revisar expediente").click();
      await page.getByText(/^Guardado a las/).waitFor();

      // Otro equipo con la misma cuenta recupera libreta, estados y finales
      const away = await b.newContext({
        viewport: page.viewportSize(),
        storageState: { cookies: await page.context().cookies(), origins: [] },
      });
      const second = await away.newPage();
      await second.goto(url);
      await button(second, "Catálogo").first().click();
      await button(second, "Revisar caso").click();
      await button(
        second,
        phone ? "Implicados" : "Final verdadero 2 / 2",
      ).waitFor();
      if (phone) await button(second, "Implicados").click();
      assert.equal(
        await second.getByLabel("Libreta de campo").inputValue(),
        "Gancho 4 vacío",
      );
      await away.close();

      // Al recargar sigue todo abierto; al reiniciar vuelve al comienzo
      await page.reload();
      await button(page, "Catálogo").first().click();
      await button(page, "Revisar caso").click();
      if (phone) await button(page, "Expediente").click();
      await button(page, "Final verdadero 2 / 2").waitFor();
      await button(page, "Reiniciar").click();
      await button(page, "Reiniciar ahora").click();
      await page.getByText("La biblioteca cierra.").waitFor();
      await page.goBack();
      await ask.waitFor();
      await button(page, "Cerrar el caso").click();
      await button(page, "Catálogo").first().click();
      await button(page, "Abrir caso").waitFor();
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }),
  );
  step("Del sobre al final verdadero en móvil, tablet y escritorio");

  // Panel: importar con archivos incluidos, subir, cambiar y quitar
  const page = await open(b, "escritorio", url);
  await page.context().addCookies([
    {
      name: boss.cookie().split("=")[0],
      value: boss.cookie().split("=")[1],
      url,
    },
  ]);
  await page.goto(url + "/panel");
  await button(page, "Casos").click();
  await page.getByText("faltan 4").click();
  await page
    .getByLabel("Subir Viñeta 2: el sobre")
    .setInputFiles({ name: "b.png", mimeType: "image/png", buffer: png });
  await page.getByText("faltan 3").waitFor();
  await button(page, "Quitar Viñeta 2: el sobre").click();
  await page.getByText("faltan 4").waitFor();
  // La foto del catálogo la ve cualquier cuenta, también en la ficha sin acceso
  const reader = client(port);
  await reader("register", {
    name: "Lectora",
    email: "lectora@example.org",
    password,
    terms: true,
  });
  const photo = async () =>
    (await reader("catalog")).body.find((c) => c.id === dossier.id).photo;
  assert.equal(await photo(), undefined);
  await page
    .getByLabel("Subir Foto del catálogo")
    .setInputFiles({ name: "foto.PNG", mimeType: "", buffer: png });
  await page.getByRole("img", { name: /^Portada de/ }).waitFor();
  const shown = await fetch(url + (await photo()), {
    headers: { Cookie: reader.cookie() },
  });
  assert.equal(shown.headers.get("content-type"), "image/png");
  assert.equal((await fetch(url + (await photo()))).status, 404, "sin cuenta");
  // Exportar entrega el caso con sus archivos, listo para importarlo en otro servidor
  const [exported] = await Promise.all([
    page.waitForEvent("download"),
    button(page, "Exportar completo").click(),
  ]);
  const whole = JSON.parse(readFileSync(await exported.path(), "utf8"));
  assert.equal(
    whole.media.portada,
    "data:image/png;base64," + png.toString("base64"),
  );
  await page.screenshot({
    path: "test-results/expediente-panel.png",
    fullPage: true,
  });
  const copy = structuredClone(dossier);
  copy.id = "04";
  await page.locator('input[type="file"][accept*="json"]').setInputFiles({
    name: "caso.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        ...copy,
        media: {
          "escena-1": "data:image/png;base64," + png.toString("base64"),
        },
      }),
    ),
  });
  await button(page, "Guardar borrador").click();
  await page.getByText("faltan 8").waitFor();
  const rows = (await boss("admin")).body;
  assert.ok(rows[1].files.find((f) => f.slot === "escena-1").url);
  assert.equal(rows[1].published, false);
  assert.ok(!("media" in rows[1].data));
  assert.deepEqual(page.errors, []);
  step("El panel importa el caso con sus imágenes y administra cada archivo");
  console.log("Expediente continuo · correcto");
} finally {
  await b?.close();
  await stop();
  data.clean();
}
