import assert from "node:assert/strict";
import { client, owner, serve, temporary } from "./util.mjs";
const port = 39155,
  data = temporary();
const stop = await serve(port, data.dir);
try {
  const a = client(port),
    b = client(port),
    password = "clave-de-prueba";
  const first = (
    await a("register", {
      name: "Ana",
      email: "ana@example.org",
      password,
      terms: true,
    })
  ).body;
  const second = (
    await b("register", {
      name: "Leo",
      email: "leo@example.org",
      password,
      terms: true,
    })
  ).body;
  assert.ok(!("owner" in first));
  const visit = async (path, session) => {
    const res = await fetch("http://127.0.0.1:" + port + path, {
      headers: { Cookie: session.cookie() },
    });
    return { status: res.status, text: await res.text() };
  };
  // Para quien no es propietario, el panel responde igual que algo que no existe
  assert.deepEqual(await visit("/panel", a), await visit("/nada", a));
  assert.deepEqual((await a("panel")).body, (await a("nada")).body);
  assert.equal((await a("admin")).status, 404);
  assert.equal((await a("panel")).status, 404);
  assert.equal((await owner(data.dir, "BC-NOEXISTE")).code, 1);
  assert.equal((await owner(data.dir, first.id, "no")).code, 1);
  assert.equal((await a("admin")).status, 404, "sin CONFIRMAR no cambia nada");
  const done = await owner(data.dir, first.id);
  assert.equal(done.code, 0);
  assert.match(done.output, /Ana ana@example\.org/);
  assert.equal((await a("session")).body, null, "se revocan las sesiones");
  await a("login", { email: "ana@example.org", password });
  assert.equal((await a("admin")).status, 200);
  const page = await visit("/panel", a);
  assert.equal(page.status, 200);
  const script = page.text.match(/src="([^"]+)"/)[1];
  assert.equal((await visit(script, a)).status, 200);
  assert.equal((await visit(script, b)).status, 404);
  assert.equal((await visit("/panel", b)).status, 404);
  assert.equal((await visit("/panel/panel.html", b)).status, 404);
  assert.equal(
    (await owner(data.dir, second.id)).code,
    1,
    "solo hay un propietario",
  );
  assert.equal((await b("admin")).status, 404);
  assert.equal(
    (await a("delete", { old: password, confirm: "ELIMINAR" })).status,
    403,
  );
  console.log("Propietario · correcto");
} finally {
  await stop();
  data.clean();
}
