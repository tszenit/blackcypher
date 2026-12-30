// Temporal: ¿cuándo se abre la app con altura cero?
import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { _android } from "playwright";
const id = "cl.blackcypher.app",
  start = Date.now();
const adb = (...a) =>
  execFileSync("adb", a, { timeout: 20000, maxBuffer: 1e8 }).toString().trim();
const say = (...a) =>
  console.log("·", Math.round((Date.now() - start) / 1000) + "s", ...a);
setTimeout(() => {
  say("FIN por tiempo");
  process.exit(0);
}, 420000).unref();
adb("install", "-r", "apps/muestra.apk");
let zero = 0;
for (let i = 1; i <= 25; i++) {
  try {
    adb("shell", "am", "start", "-W", "-n", id + "/.MainActivity");
    const [device] = await _android.devices();
    device.setDefaultTimeout(20000);
    const page = await (await device.webView({ pkg: id })).page();
    const tall = () => page.evaluate(() => innerHeight);
    await sleep(1500);
    const first = await tall();
    if (first) say(i, "alto", first);
    else {
      zero++;
      const views = adb("shell", `dumpsys activity ${id}`)
        .split("\n")
        .filter((l) =>
          /DecorView|LinearLayout|FrameLayout|Coordinator|WebView|mPadding|mStopped|mFrame|mVisible/.test(
            l,
          ),
        );
      say(
        i,
        "CERO",
        views
          .slice(0, 26)
          .map((l) => l.trim().slice(0, 150))
          .join(" ⏎ "),
      );
      for (const wait of [3000, 5000, 10000]) {
        await sleep(wait);
        say(i, "después", wait, await tall());
      }
      adb("shell", "input keyevent 3");
      await sleep(1500);
      adb("shell", "am", "start", "-n", id + "/.MainActivity");
      await sleep(2500);
      say(i, "al salir y volver", await tall());
    }
    await device.close();
  } catch (e) {
    say(i, "error", e.message.split("\n")[0]);
  }
  try {
    adb("shell", "am", "force-stop", id);
  } catch {}
  await sleep(1000);
}
say("TOTAL cero:", zero);
process.exit(0);
