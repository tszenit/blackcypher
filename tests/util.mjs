import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const sizes = {
  movil: [390, 844],
  tablet: [820, 1180],
  escritorio: [1440, 900],
};
mkdirSync("test-results", { recursive: true });

export async function browser() {
  const local = [
    process.env.CHROME_PATH,
    chromium.executablePath(),
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/opt/pw-browsers/chromium",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].find((p) => p && existsSync(p));
  return chromium.launch({
    executablePath: local,
    args: ["--autoplay-policy=no-user-gesture-required"],
  });
}
export async function open(b, size, url) {
  const [width, height] = sizes[size];
  const context = await b.newContext({
    viewport: { width, height },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  await page.goto(url);
  return page;
}
export const button = (page, name) =>
  page.getByRole("button", { name, exact: true }).filter({ visible: true });
export async function register(page, name, email, password) {
  await page.getByLabel("Nombre de usuario").fill(name);
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByLabel("Repite tu contraseña", { exact: true }).fill(password);
  await page.getByLabel(/Tengo 14 años/).check();
  await button(page, "Crear mi cuenta").click();
  await page.getByRole("heading", { name: "Mis casos" }).waitFor();
}
export function temporary() {
  const dir = mkdtempSync(join(tmpdir(), "blackcypher-"));
  return { dir, clean: () => rmSync(dir, { recursive: true, force: true }) };
}
export async function serve(port, dir, env = {}) {
  const child = spawn(process.execPath, ["release/server.mjs"], {
    env: {
      ...process.env,
      PORT: String(port),
      DATA_DIR: dir,
      APP_ORIGIN: "",
      HOST: "127.0.0.1",
      ...env,
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await new Promise((ok, fail) => {
    child.stdout.once("data", ok);
    child.once("exit", () => fail(Error("El servidor no inició.")));
  });
  return () =>
    new Promise((ok) => {
      child.once("exit", ok);
      child.kill();
    });
}
export function client(port) {
  const origin = "http://127.0.0.1:" + port;
  let cookie = "";
  const call = async (action, data = {}, headers = {}) => {
    const res = await fetch(origin + "/api/" + action, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        Cookie: cookie,
        ...headers,
      },
      body: JSON.stringify(data),
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    return { status: res.status, body: await res.json() };
  };
  call.cookie = () => cookie;
  return call;
}
export function owner(dir, id, answer = "CONFIRMAR") {
  return new Promise((ok) => {
    const child = spawn(process.execPath, ["release/server.mjs", "owner", id], {
      env: { ...process.env, DATA_DIR: dir },
    });
    let output = "";
    child.stdout.on("data", (d) => {
      output += d;
      if (String(d).includes("escribe CONFIRMAR"))
        child.stdin.write(answer + "\n");
    });
    child.stderr.on("data", (d) => (output += d));
    child.on("exit", (code) => ok({ code, output }));
  });
}
