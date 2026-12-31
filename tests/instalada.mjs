// Recorre la app ya instalada en un Windows o un Android de verdad (.github/workflows/apps.yml).
// Uso: node tests/instalada.mjs programa.exe | node tests/instalada.mjs app.apk
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { _android, chromium } from "playwright";
import { button, register } from "./util.mjs";

const file = process.argv[2],
  windows = file.endsWith(".exe"),
  id = "cl.blackcypher.app",
  out = "test-results/instalada";
mkdirSync(out, { recursive: true });
const adb = (...args) => execFileSync("adb", args, { maxBuffer: 1e8 });
let page, close;
async function launch() {
  if (windows) {
    const child = spawn(file, ["--remote-debugging-port=9333"], {
      stdio: "ignore",
    });
    let browser;
    for (let i = 0; !browser; i++) {
      await sleep(1000);
      browser = await chromium
        .connectOverCDP("http://127.0.0.1:9333")
        .catch((e) => {
          if (i > 60) throw e;
        });
    }
    page =
      browser.contexts()[0].pages()[0] ??
      (await browser.contexts()[0].waitForEvent("page"));
    close = async () => {
      // Como la X de la ventana: el programa termina solo y guarda.
      await page.close();
      await new Promise((ok) =>
        child.exitCode === null ? child.once("exit", ok) : ok(),
      );
    };
  } else {
    const [device] = await _android.devices();
    device.setDefaultTimeout(60000);
    adb("shell", "am", "start", "-W", "-n", id + "/.MainActivity");
    page = await (await device.webView({ pkg: id })).page();
    close = async () => {
      // Cierre brusco, sin aviso: el avance guardado tiene que seguir ahí.
      await sleep(6000);
      adb("shell", `kill -9 $(pidof ${id})`);
      await device.close();
      await sleep(1500);
    };
  }
  page.setDefaultTimeout(30000);
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
}
// La pantalla del equipo completa, no solo la página.
let n = 0;
async function photo(name) {
  await sleep(900);
  const path = `${out}/${windows ? "windows" : "android"}-${++n}-${name}.png`;
  if (windows)
    execFileSync("powershell", [
      "-NoProfile",
      "-Command",
      `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $s=[System.Windows.Forms.SystemInformation]::VirtualScreen; $b=New-Object System.Drawing.Bitmap $s.Width,$s.Height; [System.Drawing.Graphics]::FromImage($b).CopyFromScreen($s.Location,[System.Drawing.Point]::Empty,$s.Size); $b.Save("${path}")`,
    ]);
  else {
    adb("shell", "screencap", "-p", "/sdcard/s.png");
    adb("pull", "/sdcard/s.png", path);
  }
  console.log("ok ·", name);
}
const password = "clave-de-prueba";
// Al salir, Android dice si cerró la app y por qué.
if (!windows)
  process.on("exit", () => {
    const say = (title, command) => {
      try {
        console.log(title + "\n" + adb("shell", command));
      } catch (e) {
        console.log(title + "\nel teléfono no responde: " + e.message);
      }
    };
    say("CAÍDAS", "logcat -d -b crash | tail -40");
    say("CIERRES", "dumpsys activity exit-info " + id + " | head -60");
    say("AL FRENTE", "dumpsys activity activities | grep -m3 Resumed");
    say("MEMORIA", "head -3 /proc/meminfo; uptime");
    say(
      "SISTEMA",
      "logcat -d | grep -E 'Killing|ANR in|lowmemory|Force stopping|has died|" +
        id +
        "' | tail -50",
    );
  });
// Un teléfono virtual colgado no debe esperar al límite de GitHub.
setTimeout(() => {
  console.log("SIN TERMINAR en 10 minutos");
  process.exit(1);
}, 600000).unref();
if (!windows) {
  adb("root");
  adb("wait-for-device");
  // Recién encendido, el teléfono virtual aún reinicia servicios y puede cerrar cualquier app.
  for (let i = 0; i < 24; i++) {
    const load = Number(
      adb("shell", "cat /proc/loadavg").toString().split(" ")[0],
    );
    if (i > 5 && load < 3) break;
    await sleep(5000);
  }
  adb("install", "-r", file);
  // Al abrir, la vista web de Android consulta fuentes a Google Play Services y, si ese servicio
  // muere en ese momento, el sistema cierra la app. No depende de nosotros. Cuando la
  // vista web suelta el enganche, la app tiene que resistir el reinicio.
  const shell = (command) => adb("shell", command).toString().trim();
  shell(`am start -W -n ${id}/.MainActivity`);
  const before = shell("pidof " + id);
  let free = 0;
  for (let i = 0; free < 8 && i < 60; i++) {
    await sleep(500);
    const held = shell(
      `dumpsys activity providers | grep -A12 FontsProvider | grep ${id} || true`,
    );
    free = held ? 0 : free + 1;
  }
  // La vista web de Android 14 (Chrome 113) no suelta el enganche; la de Android 15, sí.
  if (free < 8) {
    assert.equal(shell(`pidof ${id} || true`), before, "la app sigue abierta");
    console.log("aviso · la vista web sigue enganchada a Google Play Services");
  } else {
    shell(
      "kill -9 $(pidof com.google.android.gms.persistent com.google.android.gms)",
    );
    await sleep(4000);
    assert.equal(
      shell(`pidof ${id} || true`),
      before,
      "la app se cerró con los servicios de Google",
    );
    console.log("ok · abierta, resiste el reinicio de Google Play Services");
  }
}
await launch();
await button(page, "Crear mi cuenta").waitFor();
await photo("inicio");
await register(page, "Vip", " Vip@Example.org", password);
await button(page, "Abrir caso").waitFor();
await photo("mis-casos");
await button(page, "Catálogo").first().click();
await button(page, "Ver expediente").waitFor();
// Nada se sale del ancho de la pantalla.
assert.equal(
  await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  0,
);
await photo("catalogo");
await button(page, "Ver expediente").click();
await button(page, "Imprimir todos").waitFor();
await photo("expediente");
await button(page, "Abrir caso").click();
await page.locator(".opening").waitFor();
await photo("comic");
await button(page, "Empezar a investigar").click();
await page
  .locator(".files")
  .getByRole("button", { name: /^Registro de puertas/ })
  .click();
await page
  .getByRole("heading", { name: "Registro de puertas", level: 1 })
  .waitFor();
await photo("documento");
if (!windows) {
  // El primer Atrás vuelve a la lista y el segundo pregunta antes de salir del caso. Se espera cada
  // pantalla: un toque de más en un equipo lento cerraría la pregunta.
  const ask = page.getByRole("heading", { name: /¿Estás seguro/ });
  const entry = page.locator(".files").getByRole("button", { name: /^Registro de puertas/ });
  let lost = 0;
  const first = async (i) => {
    const list = page.locator(".files").getByRole("button", { name: /^Registro de puertas/ });
    adb("shell", "input", "keyevent", "4");
    try { await list.waitFor({ timeout: 8000 }); } catch {
      lost++;
      const see = async () => JSON.stringify(await page.evaluate(() => [history.length, history.state, innerWidth, innerHeight, document.hasFocus(), document.visibilityState, matchMedia("(max-width: 720px)").matches, document.body.innerText.slice(0, 160)]));
      const phone = () => adb("shell", "dumpsys window | grep -E 'mCurrentFocus|mFocusedApp'; logcat -d | grep ATRAS | tail -4") + "";
      console.log("ok · PERDIDO", i, await see(), phone());
      adb("shell", "input", "keyevent", "4");
      await sleep(4000);
      console.log("ok · SEGUNDO", i, await see(), phone());
    }
  };
  await first(0);
  for (let i = 1; i < 13; i++) {
    await close(); await launch();
    await button(page, "Continuar caso").click();
    await page.getByRole("heading", { name: "Registro de puertas", level: 1 }).waitFor();
    await photo("documento");
    await first(i);
    await page.locator(".files").getByRole("button", { name: /^Registro de puertas/ }).click().catch(() => {});
    await sleep(1500);
  }
  console.log("ok · trece primeros Atrás, perdidos:", lost);
  process.exit(lost ? 1 : 0);
  adb("shell", "input", "keyevent", "4");
  await ask.waitFor();
  await photo("atras");
  // Otro Atrás seguido cierra la pregunta; el siguiente la vuelve a mostrar.
  adb("shell", "input", "keyevent", "4");
  await ask.waitFor({ state: "detached" });
  adb("shell", "input", "keyevent", "4");
  await ask.waitFor();
  await button(page, "Seguir investigando").click();
}
await sleep(1500);
assert.deepEqual(page.errors, []);
await close();

// Al volver a abrirla siguen la cuenta y el avance.
await launch();
await button(page, "Continuar caso").waitFor();
await photo("reabierta");

// Otra cuenta ve el caso a la venta y sabe por qué no lo puede abrir.
await button(page, windows ? "Mi Cuenta" : "Perfil")
  .first()
  .click();
await button(page, "Cerrar sesión").click();
const other = page.getByRole("button", { name: /^(Crear cuenta|Regístrate)/ });
if (!(await button(page, "Crear mi cuenta").count()))
  await other.first().click();
await register(page, "Otra", "otra@example.org", password);
await button(page, "Catálogo").first().click();
await page
  .getByText(/Entraste con otra@example.org.*todavía no vende/)
  .waitFor();
assert.equal(await button(page, "Abrir caso").count(), 0);
await photo("otra-cuenta");
assert.deepEqual(page.errors, []);

// Salir y entrar varias veces: el velo del fondo del ingreso llegó a tumbar el teléfono virtual.
for (let i = 0; i < 10; i++) {
  await button(page, windows ? "Mi Cuenta" : "Perfil")
    .first()
    .click();
  await button(page, "Cerrar sesión").click();
  await sleep(1500);
  if (!(await button(page, "Entrar a Black Cypher").count()))
    await button(page, "Iniciar sesión").first().click();
  await page.getByLabel("Correo electrónico").fill("vip@example.org");
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await button(page, "Entrar a Black Cypher").click();
  await button(page, "Ver expediente").waitFor();
}
console.log("ok · diez salidas y entradas");

// Al final, imprimir: Windows abre el PDF y Android su cuadro del sistema.
await button(page, "Ver expediente").click();
await button(page, "Imprimir todos").click();
void page
  .locator("dialog .print")
  .click()
  .catch(() => {});
await sleep(6000);
await photo("imprimir");
if (windows) {
  const pdf = readdirSync(tmpdir()).filter((x) =>
    /^Black-Cypher-\d+\.pdf$/.test(x),
  );
  assert.equal(pdf.length, 1, "un PDF");
  const pages = readFileSync(join(tmpdir(), pdf[0]), "latin1").match(
    /\/Type\s*\/Page\b/g,
  );
  assert.equal(pages?.length, 2, "una hoja por papel");
} else
  assert.match(
    adb("shell", "dumpsys", "activity", "top").toString(),
    /printspooler/,
  );
console.log("ok · los papeles salen a imprimir");
process.exit(0);
