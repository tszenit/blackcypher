// Expediente continuo: secretos, cadena de claves, archivos del panel, impresión e interfaz.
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
  assert.equal(saved.body[0].files.length, 6);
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
    /TRAMPA-SECRETA|VERDAD-SECRETA|PATIO4|NODO-7|482|alameda|Está en el patio|"person"|"answers"|HM-22","error/;
  let seen = JSON.stringify(await card(player));
  assert.doesNotMatch(seen, secrets);
  assert.doesNotMatch(
    seen,
    /residual|cam-1|Diagnóstico/,
    "los sistemas no se anuncian",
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

  const key = (c, gate, value, person) =>
    c("unlock", { id: "03", gate, value, person });
  for (const gate of ["audio", "camaras", "remoto", "despacho", "nada"])
    assert.equal((await key(player, gate, "PATIO4")).status, 404, gate);
  assert.equal(
    (await key(player, "informe", "HM-22", "Marta Soto")).status,
    400,
  );
  assert.equal(
    (await key(player, "informe", "MS-10", "Hugo Mena")).status,
    400,
  );
  let now = (await key(player, "informe", "hm 22", "Hugo Mena")).body.dossier;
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
  for (const pin of ["111", "222", "333"])
    assert.equal((await key(player, "remoto", pin)).status, 400);
  assert.equal(
    (await key(player, "remoto", "482")).status,
    429,
    "tres intentos por minuto",
  );
  assert.equal(
    (await player("verdict", { id: "03", person: "Hugo Mena" })).status,
    400,
  );
  assert.deepEqual(
    (await player("restart", { id: "03" })).body.dossier.endings,
    [],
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
      await page.getByLabel("Nombre o alias").fill(size);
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
        .getByRole("heading", { name: "Los papeles del sobre" })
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
      await button(page, "Abrir el caso").click();
      await page.getByText("La biblioteca cierra.").waitFor();
      await shot("comic");
      await button(page, "Continuar").click();
      await page.getByText("Pronto subiremos esta imagen.").first().waitFor();
      await button(page, "Abrir el expediente").click();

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
      await file("Registro de puertas");
      await page.getByRole("searchbox").fill("20:31");
      assert.equal(await page.locator("tbody tr").count(), 1);
      await shot("documento");
      await file("Plano de la sala");
      await button(page, "Archivo").click();
      await page.getByText("La ventana estaba abierta.").waitFor();
      assert.equal(await page.getByText("Sistemas externos").count(), 0);

      await button(
        page,
        phone ? "Informe final" : "Emitir informe final",
      ).click();
      await page.getByLabel("Hugo Mena").check();
      await page.getByLabel("Número de tarjeta").fill("MS-10");
      await button(page, "Transmitir informe").click();
      await page.getByText("El registro no sostiene esa acusación.").waitFor();
      await shot("informe");
      await page.getByLabel("Número de tarjeta").fill("HM-22");
      await page.getByLabel("Número de tarjeta").press("Enter");
      await page.getByText("TRAMPA-SECRETA").waitFor();
      await shot("trampa");
      await button(page, "Volver al expediente").click();

      await button(page, "Sistemas externos").click();
      const enter = async (label, value, send) => {
        await page.getByLabel(label, { exact: true }).fill(value);
        await button(page, send).click();
      };
      await enter("Clave de sesión", "PATIO4", "Montar archivo");
      const loud = () =>
        page.waitForFunction(() => {
          const bars = [...document.querySelectorAll(".wave i")].map((x) =>
            parseFloat(x.style.height),
          );
          return Math.max(...bars) > 50 && [bars[5], bars[66]];
        });
      // Por defecto suena al revés; «Reversa» devuelve la grabación original.
      await loud();
      let bars = await (await loud()).jsonValue();
      assert.ok(bars[0] > bars[1], "invertido");
      await shot("audio");
      await button(page, "Reversa −1×").click();
      await page.getByText("Busca el nodo NODO-7").waitFor();
      await page.waitForFunction(() => {
        const bars = [...document.querySelectorAll(".wave i")].map((x) =>
          parseFloat(x.style.height),
        );
        return bars[66] > bars[5];
      });
      await button(page, "Ir a Cámaras IP").click();
      await enter("Nodo remoto", "NODO-7", "Conectar");
      await button(page, "Girar 180°").click();
      await button(page, "Zoom 2,5×").click();
      assert.match(
        await page.locator(".lens img").getAttribute("style"),
        /rotate\(180deg\) scale\(2\.5\)/,
      );
      await shot("camaras");
      await button(page, "Ir a Escritorio remoto").click();
      await enter("PIN", "482", "Entrar");
      await page.getByText("Está en el patio.").waitFor();
      await shot("remoto");
      await button(page, "Central").click();
      await enter("Dirección", "Alameda 100, Santiago", "Enviar");
      await page.getByText("VERDAD-SECRETA").waitFor();
      await shot("verdad");
      await button(page, "Volver al expediente").click();

      // Al recargar sigue todo abierto; al reiniciar vuelve al comienzo
      await page.reload();
      await button(page, "Catálogo").first().click();
      await button(page, "Abrir caso").click();
      await button(page, "Final verdadero 2 / 2").waitFor();
      await button(page, "Reiniciar caso").click();
      await button(page, "Reiniciar").click();
      await page.getByText("La biblioteca cierra.").waitFor();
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
  await page.getByText("faltan 2").click();
  await page
    .getByLabel("Subir Viñeta 2: el sobre")
    .setInputFiles({ name: "b.png", mimeType: "image/png", buffer: png });
  await page.getByText("falta 1").waitFor();
  await button(page, "Quitar Viñeta 2: el sobre").click();
  await page.getByText("faltan 2").waitFor();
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
  await page.getByText("faltan 5").waitFor();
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
