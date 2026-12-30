// Temporal: ¿qué hace caer al teléfono virtual?
import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { _android } from "playwright";
import { button, register } from "./util.mjs";
const mode = process.argv[2],
  id = "cl.blackcypher.app",
  start = Date.now();
const adb = (...a) =>
  execFileSync("adb", a, { timeout: 20000 }).toString().trim();
const say = (...a) =>
  console.log("·", Math.round((Date.now() - start) / 1000) + "s", ...a);
setTimeout(() => {
  say("FIN por tiempo, teléfono vivo:", adb("shell", "uptime"));
  process.exit(0);
}, 330000).unref();
adb("install", "-r", "apps/muestra.apk");
adb("shell", "am", "start", "-W", "-n", id + "/.MainActivity");
const [device] = await _android.devices();
device.setDefaultTimeout(60000);
const page = await (await device.webView({ pkg: id })).page();
page.setDefaultTimeout(30000);
await button(page, "Crear mi cuenta").waitFor();
const gone = (e) => {
  say("CAYÓ", mode, e.message.split("\n")[0]);
  process.exit(1);
};
try {
  if (mode === "quieto") {
    await register(page, "Vip", "vip@example.org", "clave-de-prueba");
    await button(page, "Catálogo").first().click();
    for (;;) {
      await sleep(10000);
      say("quieto", await page.evaluate(() => document.hidden));
    }
  }
  for (let i = 1; ; i++) {
    await register(page, "Vecino" + i, `v${i}@example.org`, "clave-de-prueba");
    say(i, "cuenta");
    await button(page, "Perfil").first().click();
    await button(page, "Cerrar sesión").waitFor();
    say(i, "perfil");
    await sleep(1500);
    await button(page, "Cerrar sesión").click();
    say(i, "salió");
    await sleep(1500);
    if (!(await button(page, "Crear mi cuenta").count()))
      await page
        .getByRole("button", { name: /^(Crear cuenta|Regístrate)/ })
        .first()
        .click();
  }
} catch (e) {
  gone(e);
}
