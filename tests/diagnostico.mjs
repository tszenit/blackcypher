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
const off = {
  foto: ".sky{background-image:none!important}",
  opaco:
    ".sky{opacity:1!important;-webkit-mask-image:none!important;mask-image:none!important}",
  velo: ".sky:before{display:none!important}",
  liso: ".sky{opacity:1!important;-webkit-mask-image:none!important;mask-image:none!important}.sky:before{display:none!important}",
}[mode];
if (off) await page.addStyleTag({ content: off });
const gone = async (e) => {
  await Promise.race([
    sleep(5000),
    page
      .evaluate(() => {
        const r = document
          .querySelector("[name=terms]")
          ?.getBoundingClientRect();
        return JSON.stringify([
          innerHeight,
          visualViewport?.height,
          r?.top,
          scrollY,
          document.hidden,
        ]);
      })
      .then((x) => say("pantalla", x)),
  ]).catch(() => {});
  say("CAYÓ", mode, e.message.split("\n")[0]);
  process.exit(1);
};
const size = () =>
  page.evaluate(() =>
    JSON.stringify({
      alto: innerHeight,
      visible: Math.round(visualViewport.height),
      foco: document.activeElement?.name,
    }),
  );
await page.addStyleTag({ content: ".sky:before{display:none!important}" });
say(
  "versión",
  await page.evaluate(() => navigator.userAgent.match(/Chrome.\d+/)[0]),
);
say("sin teclado", await size());
for (let i = 0; i < 4; i++) {
  for (const name of [
    "Nombre de usuario",
    "Correo electrónico",
    "Contraseña",
  ]) {
    const box = await page.getByLabel(name, { exact: true }).boundingBox();
    if (!box) continue;
    await page.getByLabel(name, { exact: true }).click();
    await sleep(2500);
    say(name, await size());
  }
  const w = adb(
    "shell",
    "dumpsys window | grep -E 'type=ime|mImeShowing|InputMethod.*frame=|ime,' | head -6 || true",
  );
  if (!i) say("sistema", w.replace(/\s+/g, " ").slice(0, 700));
  adb("shell", "input keyevent 4");
  await sleep(2000);
  say("cerrado", await size());
}
process.exit(0);
