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
  assert.equal(first.owner, false, "el primer registro no es propietario");
  assert.equal((await a("admin")).status, 403);
  assert.equal((await a("panel")).status, 403);
  assert.equal((await owner(data.dir, "BC-NOEXISTE")).code, 1);
  assert.equal((await owner(data.dir, first.id, "no")).code, 1);
  assert.equal((await a("admin")).status, 403, "sin CONFIRMAR no cambia nada");
  const done = await owner(data.dir, first.id);
  assert.equal(done.code, 0);
  assert.match(done.output, /Ana ana@example\.org/);
  assert.equal((await a("session")).body, null, "se revocan las sesiones");
  assert.equal(
    (await a("login", { email: "ana@example.org", password, terms: true })).body
      .owner,
    true,
  );
  assert.equal((await a("admin")).status, 200);
  assert.equal(
    (await owner(data.dir, second.id)).code,
    1,
    "solo hay un propietario",
  );
  assert.equal((await b("admin")).status, 403);
  assert.equal(
    (await a("delete", { old: password, confirm: "ELIMINAR" })).status,
    403,
  );
  console.log("Propietario · correcto");
} finally {
  await stop();
  data.clean();
}
