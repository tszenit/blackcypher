// Tienda, promociones, Google, correo y panel contra proveedores falsos locales.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import {
  browser,
  button,
  client,
  open,
  owner,
  serve,
  temporary,
} from "./util.mjs";
const port = 39156,
  url = "http://127.0.0.1:" + port,
  fake = "http://127.0.0.1:39157",
  data = temporary(),
  password = "clave-de-prueba";
const step = (text) => console.log("  ✓ " + text);

// Proveedores: Webpay (con su página de pago), Google y Resend.
const payments = new Map(),
  mails = [];
let nonce = "",
  person = {},
  outage = false,
  commits = 0;
const providers = createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString(),
    path = new URL(req.url, fake).pathname,
    json = (x, status = 200) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(x));
    };
  if (path.startsWith("/rswebpaytransaction/")) {
    assert.equal(req.headers["tbk-api-key-id"], "597055555532");
    if (req.method === "POST") {
      if (outage) return json({}, 500);
      const token = "tok" + (payments.size + 1);
      payments.set(token, { ...JSON.parse(raw), status: "INITIALIZED" });
      return json({ token, url: fake + "/pagar" });
    }
    const p = payments.get(path.split("/").pop());
    if (req.method === "PUT") {
      commits++;
      if (p.status !== "INITIALIZED") return json({}, 422);
      Object.assign(
        p,
        p.reject
          ? { status: "FAILED", response_code: -1 }
          : {
              status: "AUTHORIZED",
              response_code: 0,
              authorization_code: "1213",
              payment_type_code: "NC",
              installments_number: 4,
              installments_amount: 2000,
              card_detail: { card_number: "6623" },
            },
        p.tamper && { amount: 50 },
      );
      if (outage) return json({}, 500);
    }
    return json(p);
  }
  if (path === "/pagar") {
    const token = new URLSearchParams(raw).get("token_ws");
    res.setHeader("Content-Type", "text/html");
    return res.end(
      `<a href="${payments.get(token).return_url}?token_ws=${token}">Autorizar</a>`,
    );
  }
  if (path === "/token") {
    const body = new URLSearchParams(raw);
    assert.ok(body.get("code_verifier"));
    const payload = {
      iss: "https://accounts.google.com",
      aud: "cliente",
      exp: Date.now() / 1000 + 60,
      nonce,
      email_verified: true,
      ...person,
    };
    return json({
      id_token:
        "x." +
        Buffer.from(JSON.stringify(payload)).toString("base64url") +
        ".x",
    });
  }
  if (path !== "/correo") return json({}, 404);
  mails.push(...JSON.parse(raw));
  json({ data: [] });
}).listen(39157, "127.0.0.1");

const stop = await serve(port, data.dir, {
  FREE_EMAILS: "otro@example.org, Vip@Example.org",
  WEBPAY_URL: fake,
  GOOGLE_CLIENT_ID: "cliente",
  GOOGLE_CLIENT_SECRET: "secreto",
  GOOGLE_TOKEN_URL: fake + "/token",
  MAIL_KEY: "clave",
  MAIL_FROM: "Black Cypher <casos@example.org>",
  MAIL_URL: fake + "/correo",
});
const visit = (path, cookie = "") =>
  fetch(url + path, { redirect: "manual", headers: { Cookie: cookie } });
const pay = async (token) =>
  (await visit("/webpay/retorno?token_ws=" + token)).headers
    .get("location")
    .replace(/&orden=BC\w+$/, "");
async function google(who, change = {}) {
  const start = await visit(
    "/google" + (change.app ? "?app=" + change.app : ""),
  );
  const jar = start.headers.get("set-cookie").split(";")[0];
  const to = new URL(start.headers.get("location"));
  nonce = change.nonce ?? to.searchParams.get("nonce");
  person = who;
  const back = await visit(
    "/google/retorno?code=c&state=" +
      (change.state ?? to.searchParams.get("state")),
    change.jar ?? jar,
  );
  const session = back.headers
    .getSetCookie()
    .find((x) => !x.startsWith("bc_google"));
  return {
    to: back.headers.get("location"),
    page: await back.text(),
    call: async (action, body = {}) => {
      const r = await fetch(url + "/api/" + action, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: url,
          Cookie: session?.split(";")[0] ?? "",
        },
        body: JSON.stringify(body),
      });
      return { status: r.status, body: await r.json() };
    },
  };
}
const story = (id, more) => ({
  id,
  title: "Caso " + id,
  category: "Robo",
  cover: "letter",
  summary: "Una carta.",
  culprit: "Iván Rojas",
  truth: "Fue Iván.",
  base: [{ title: "Informe", text: "Falta un acta." }],
  suspects: [
    { name: "Marta Soto", role: "Archivera", story: "Estuve en la sala." },
    { name: "Iván Rojas", role: "Guardia", story: "No toqué el acta." },
  ],
  sections: [
    {
      kind: "Documentos",
      title: "Cartas",
      docs: [{ title: "Carta sin firma", text: "TEXTO-PAGADO" }],
    },
    { kind: "Sospechosos", title: "Testigos" },
  ],
  ...more,
});
const b = await browser();
try {
  const [ana, luz, max] = [client(port), client(port), client(port)];
  const join = async (api, name, marketing = false) =>
    (
      await api("register", {
        name,
        email: name.toLowerCase() + "@example.org",
        password,
        terms: true,
        marketing,
      })
    ).body;
  const boss = await join(ana, "Ana");
  await join(luz, "Luz", true);
  await join(max, "Max");
  await owner(data.dir, boss.id);
  await ana("login", { email: boss.email, password });
  const panel = async (op, more = {}) => {
    const r = await ana("panel", { op, ...more });
    assert.equal(r.status, 200, op + " · " + r.body.error);
    return r.body;
  };
  assert.equal((await luz("panel", { op: "codes" })).status, 404);

  // Casos con estructura propia
  for (const c of [
    story("P1", { price: 10000, kitPrice: 20000 }),
    story("G1", {}),
  ]) {
    const r = await ana("admin", { op: "save", data: c });
    assert.equal(r.status, 200, r.body.error);
    const { revision } = r.body.find((x) => x.data.id === c.id);
    await ana("admin", { op: "publish", id: c.id, revision });
  }
  for (const bad of [
    { sections: [{ kind: "Terminal", title: "Terminal" }] },
    { price: 20 },
    { trap: "1234" },
  ])
    assert.equal(
      (await ana("admin", { op: "save", data: story("X1", bad) })).status,
      400,
    );
  const card = async (api, id) =>
    (await api("catalog")).body.find((x) => x.id === id);
  assert.ok(!JSON.stringify(await card(luz, "P1")).includes("TEXTO-PAGADO"));
  assert.ok(JSON.stringify(await card(luz, "G1")).includes("TEXTO-PAGADO"));
  assert.equal(
    (await luz("verdict", { id: "P1", person: "Iván Rojas" })).status,
    404,
  );
  assert.equal(
    (await luz("verdict", { id: "G1", person: "Iván Rojas" })).body.outcome,
    "won",
    "sin código basta la persona",
  );
  step("Secciones por caso y contenido pagado protegido");

  // Venta cerrada sin datos legales; el total lo decide el servidor
  const digital = { id: "P1", kind: "digital", total: 10000 };
  assert.equal((await luz("buy", digital)).status, 503);
  await panel("settings", {
    data: {
      business: "Prueba SpA",
      rut: "11.111.111-1",
      address: "Calle 1",
      contact: "hola@example.org",
      shipping: 3000,
    },
  });
  assert.equal((await luz("buy", { ...digital, total: 50 })).status, 409);
  const first = (await luz("buy", digital)).body;
  assert.equal(payments.get(first.token).amount, 10000);
  payments.get(first.token).reject = true;
  assert.equal(await pay(first.token), "/?pago=rechazado");
  assert.equal((await card(luz, "P1")).available, false);
  const altered = (await luz("buy", digital)).body;
  payments.get(altered.token).tamper = true;
  assert.equal(await pay(altered.token), "/?pago=rechazado");
  const cancelled = (await luz("buy", digital)).body;
  assert.equal(
    (await visit("/webpay/retorno?TBK_TOKEN=" + cancelled.token)).headers
      .get("location")
      .replace(/&orden=BC\w+$/, ""),
    "/?pago=anulado",
  );
  // Corte justo después de confirmar: se recupera con la consulta de estado
  const good = (await luz("buy", digital)).body,
    twin = (await luz("buy", digital)).body;
  outage = true;
  assert.equal(await pay(good.token), "/?pago=aprobado");
  outage = false;
  assert.equal(await pay(good.token), "/?pago=aprobado");
  assert.equal((await card(luz, "P1")).available, true);
  const before = commits;
  assert.equal(await pay(twin.token), "/?pago=rechazado");
  assert.equal(commits, before, "la compra repetida no se cobra");
  const [bought, ...rest] = (await luz("purchases")).body;
  assert.equal(rest.length, 0);
  assert.equal(bought.auth, "1213");
  assert.deepEqual(bought.receipt, {
    type: "NC",
    shares: 4,
    each: 2000,
    card: "6623",
  });
  // El alojamiento revisa la salud sin usar el dominio público.
  assert.equal(
    await (
      await fetch(url.replace("127.0.0.1", "localhost") + "/salud")
    ).text(),
    "ok",
  );
  assert.equal((await luz("buy", digital)).status, 409);
  step("Webpay aprobado, rechazado, anulado, alterado y repetido");

  // Promociones y cupones
  const promo = {
    name: "Navidad",
    type: "percent",
    value: 20,
    kind: "all",
    cases: [],
    coupon: "",
    theme: "navidad",
    banner: "Feliz Navidad",
    starts: Date.now() - 1000,
    ends: Date.now() + 100000,
    active: true,
  };
  await panel("promo", { data: promo });
  await panel("promo", {
    data: { ...promo, theme: "", type: "price", value: 5000, coupon: "faro" },
  });
  await panel("promo", {
    data: { ...promo, value: 90, starts: Date.now() + 90000 },
  });
  const quote = async (more) =>
    (await max("quote", { ...digital, ...more })).body;
  assert.equal((await quote({})).total, 8000);
  assert.equal((await quote({ coupon: "Faro" })).total, 5000);
  assert.equal((await quote({ kind: "kit" })).total, 19000);
  assert.equal((await max("config")).body.theme, "navidad");
  assert.equal(
    (await ana("panel", { op: "promo", data: { ...promo, value: 101 } }))
      .status,
    400,
  );
  // Con varias activas manda solo la que termina antes, aunque descuente menos
  let shown = await panel("promo", {
    data: { ...promo, name: "Lejana", value: 70, ends: promo.ends + 9e6 },
  });
  assert.equal((await quote({})).total, 8000);
  assert.equal((await max("config")).body.promo.name, "Navidad");
  const near = shown.promos.find(
    (p) => p.name === "Navidad" && p.id === shown.shown,
  );
  assert.ok(near);
  await panel("promo", { data: { ...near, active: false } });
  assert.equal((await quote({})).total, 3000);
  assert.equal((await max("config")).body.promo.name, "Lejana");
  await panel("promo", { data: near });
  assert.equal((await quote({})).total, 8000);
  step("Promociones, cupones y temporada");

  // Sobre físico: despacho, código único y canje
  const shipping = {
    name: "Max",
    phone: "+56 9 1234 5678",
    address: "Calle 2",
    comuna: "Ñuñoa",
    region: "Metropolitana",
  };
  const kit = { id: "P1", kind: "kit", total: 19000 };
  assert.equal((await max("buy", kit)).status, 400, "falta la dirección");
  outage = true;
  assert.equal((await max("buy", { ...kit, shipping })).status, 502);
  outage = false;
  assert.equal((await panel("")).orders[0].status, "failed", "nunca partió");
  const box = (await max("buy", { ...kit, shipping })).body;
  assert.equal(await pay(box.token), "/?pago=sobre");
  let info = await panel("");
  const order = info.orders.find((o) => o.kind === "kit");
  assert.equal(order.shipping.comuna, "Ñuñoa");
  assert.ok(!("token" in order));
  assert.match(order.code, /^[2-9A-HJKMNP-Z]{5}-[2-9A-HJKMNP-Z]{5}$/);
  assert.equal((await card(max, "P1")).available, false);
  await panel("ship", { id: order.id, delivery: "Despachado", tracking: "77" });
  assert.equal((await max("redeem", { code: "9" })).status, 400);
  assert.equal(
    (await luz("redeem", { code: order.code })).status,
    400,
    "quien ya tiene el caso no gasta el código",
  );
  assert.equal(
    (
      await max("redeem", {
        code: " " + order.code.toLowerCase().replace("-", ""),
      })
    ).status,
    200,
  );
  assert.equal((await card(max, "P1")).available, true);
  assert.equal((await max("redeem", { code: order.code })).status, 400);
  await panel("refund", { id: order.id });
  assert.equal((await card(max, "P1")).available, false);
  await panel("order", {
    id: "P1",
    kind: "digital",
    email: "max@example.org",
    amount: 9000,
    method: "Transferencia",
  });
  assert.equal((await card(max, "P1")).available, true);
  // Al ponerle precio, solo lo conserva quien lo compró. Si se vende solo en sobre, no es gratis
  assert.equal((await card(max, "G1")).available, true);
  await panel("price", { id: "G1", price: 4000, kitPrice: 0 });
  assert.equal((await card(max, "G1")).available, false);
  await panel("price", { id: "G1", price: 0, kitPrice: 4000 });
  assert.equal((await card(max, "G1")).available, false);
  assert.equal(
    (await max("verdict", { id: "G1", person: "Iván Rojas" })).status,
    404,
  );
  await panel("price", { id: "G1", price: 4000, kitPrice: 0 });

  // Cada cuenta nace con un código por caso, que solo sirve si compra el sobre
  const eli = client(port);
  await join(eli, "Eli");
  const codes = async (name) =>
    (await panel("")).users.find((u) => u.name === name).cards;
  const [, own] = await codes("Eli");
  assert.equal(own.title, "Caso P1");
  assert.match(own.code, /^[2-9A-HJKMNP-Z]{5}-[2-9A-HJKMNP-Z]{5}$/);
  assert.equal(own.state, "Sin comprar");
  assert.equal((await eli("redeem", { code: own.code })).status, 400);
  assert.equal((await eli("play", { id: "P1" })).status, 404);
  const parcel = (await eli("buy", { ...kit, shipping })).body;
  assert.equal(await pay(parcel.token), "/?pago=sobre");
  assert.equal((await panel("")).orders[0].code, own.code);
  assert.equal((await card(eli, "P1")).waiting, true);
  assert.equal((await card(luz, "P1")).waiting ?? false, false);
  // Jugar antes de que llegue gasta el código del sobre
  assert.equal((await eli("play", { id: "P1" })).status, 200);
  assert.equal((await card(eli, "P1")).available, true);
  assert.equal((await eli("play", { id: "P1" })).status, 404);
  assert.equal((await luz("redeem", { code: own.code })).status, 400);
  assert.equal((await codes("Eli"))[1].state, "Ya lo tiene");
  await panel("refund", { id: (await panel("")).orders[0].id });
  assert.equal((await card(eli, "P1")).available, false);

  // El segundo sobre de la misma cuenta trae otro código; ninguno se repite
  for (let i = 0; i < 2; i++)
    await panel("order", {
      id: "P1",
      kind: "kit",
      email: "eli@example.org",
      amount: 0,
      method: "Regalo",
    });
  const issued = await panel("codes", { id: "P1", count: 200 });
  const every = [
    ...issued.codes.map((x) => x.code),
    ...issued.orders.map((x) => x.code).filter(Boolean),
    ...issued.users.flatMap((u) =>
      u.cards.filter((x) => x.state === "Sin comprar").map((x) => x.code),
    ),
  ];
  assert.ok(every.length > 204);
  assert.equal(new Set(every).size, every.length, "códigos repetidos");
  assert.equal(
    (await luz("redeem", { code: (await codes("Luz"))[0].code })).status,
    400,
    "un código sin comprar no abre nada",
  );

  // La cuenta del dueño juega todo sin pagar, incluso lo que nadie más ve
  const vip = client(port);
  await join(vip, "Vip");
  await ana("admin", { op: "save", data: story("B1", { price: 9000 }) });
  assert.ok(JSON.stringify(await card(vip, "B1")).includes("TEXTO-PAGADO"));
  assert.equal((await card(vip, "P1")).available, true);
  assert.equal(await card(max, "B1"), undefined);
  assert.equal(
    (await vip("verdict", { id: "B1", person: "Iván Rojas" })).body.outcome,
    "won",
  );
  step("Códigos por cuenta, jugar sin esperar y cuenta de prueba del dueño");
  // Adivinar códigos se corta rápido y la cuenta queda en espera
  let last;
  for (let i = 0; i < 7; i++) last = await max("redeem", { code: "9" });
  assert.equal(last.status, 429);
  step("Sobre, despacho, código, devolución y pago manual");

  // Google
  assert.equal(
    (await google({ sub: "1", email: "g@example.org" }, { state: "malo" })).to,
    "/?google=error",
  );
  assert.equal(
    (await google({ sub: "1", email: "g@example.org" }, { nonce: "malo" })).to,
    "/?google=error",
  );
  assert.equal(
    (await google({ sub: "1", email: "g@example.org", aud: "otro" })).to,
    "/?google=error",
  );
  const g = await google({ sub: "1", email: "g@example.org", name: "Gabi" });
  assert.equal(g.to, "/");
  const session = (await g.call("session")).body;
  assert.equal(session.terms, false);
  assert.equal(session.password, false);
  assert.equal(
    (await g.call("buy", { id: "P1", kind: "digital", total: 8000 })).status,
    403,
    "sin términos no compra",
  );
  assert.equal(
    (await g.call("preferences", { terms: true, name: "lúz" })).status,
    409,
    "el nombre de usuario de Luz es suyo",
  );
  const agreed = await g.call("preferences", { terms: true, name: "Gabi P" });
  assert.equal(agreed.body.terms, true);
  assert.equal(agreed.body.name, "Gabi P");
  // Otra persona con el mismo nombre en Google recibe uno libre
  const namesake = await google({
    sub: "9",
    email: "g2@example.org",
    name: "Luz",
  });
  assert.match((await namesake.call("session")).body.name, /^Luz\d{4}$/);
  // Al enlazar un correo no verificado, la contraseña y sesión anteriores caducan
  await google({ sub: "2", email: "max@example.org", name: "Max" });
  assert.equal((await max("session")).body, null);
  assert.equal(
    (await max("login", { email: "max@example.org", password })).status,
    401,
  );
  // En la app instalada, el pase sirve una vez y solo con la clave de quien partió
  const key = "a1".repeat(32),
    app = createHash("sha256").update(key).digest("hex");
  assert.equal((await visit("/google?app=corta")).status, 400);
  const inside = async () =>
    (await google({ sub: "1", email: "g@example.org" }, { app })).page.match(
      /cl\.blackcypher\.app:\/\/entrar\?clave=(\w+)/,
    )[1];
  const device = client(port);
  assert.equal(
    (await device("google", { ticket: await inside(), key: "otra" })).status,
    400,
  );
  const ticket = await inside();
  assert.equal((await device("google", { ticket, key })).status, 200);
  assert.equal((await device("session")).body.email, "g@example.org");
  assert.equal((await device("google", { ticket, key })).status, 400);
  step("Google nuevo, enlazado, desde la app y con respuestas inválidas");

  // Correos y recuperación
  mails.length = 0;
  info = await panel("mail", {
    audience: "marketing",
    data: { subject: "Hola", body: "Hola, {nombre} <b>" },
  });
  assert.deepEqual(
    mails.map((m) => m.to[0]),
    ["luz@example.org"],
  );
  assert.match(mails[0].html, /Hola, Luz &lt;b&gt;/);
  assert.equal(info.mails[0].sent, 1);
  const leave = mails[0].text.match(/\/baja\S+/)[0];
  await visit(leave.slice(0, -1) + "_");
  assert.equal((await luz("session")).body.marketing, true);
  await visit(leave);
  assert.equal((await luz("session")).body.marketing, false);
  mails.length = 0;
  await luz("forgot", { email: "nadie@example.org" });
  await luz("forgot", { email: "luz@example.org" });
  await new Promise((ok) => setTimeout(ok, 300));
  assert.equal(mails.length, 1);
  const token = mails[0].text.match(/#clave=(\w+)/)[1];
  const fresh = { token, password: "otra-clave-nueva" };
  assert.equal((await client(port)("reset", fresh)).status, 200);
  assert.equal((await client(port)("reset", fresh)).status, 400);
  assert.equal((await luz("session")).body, null);
  step("Correos, baja y recuperación de contraseña");

  // Recorrido visual
  await Promise.all(
    ["movil", "tablet", "escritorio"].map(async (size) => {
      const page = await open(b, size, url);
      const name = "Vista " + size;
      const fits = async () =>
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          size + " sin desborde",
        );
      await page.getByLabel("Nombre de usuario").fill(name);
      await page.getByLabel("Correo electrónico").fill(size + "@example.org");
      await page.getByLabel("Contraseña", { exact: true }).fill(password);
      await page
        .getByLabel("Repite tu contraseña", { exact: true })
        .fill(password);
      await button(page, "Crear mi cuenta").click();
      await page.getByText("Acepta los Términos y la Política").waitFor();
      await page.getByLabel(/Tengo 14 años/).check();
      await button(page, "Continuar con Google").waitFor();
      await page.screenshot({ path: `test-results/registro-${size}.png` });
      await button(page, "Crear mi cuenta").click();
      await page.getByText("Feliz Navidad").waitFor();
      await button(page, "Catálogo").first().click();
      await page.screenshot({ path: `test-results/tienda-${size}.png` });
      const item = page.locator(".product", { hasText: "Caso P1" });
      await page.getByRole("button", { name: /Sobre físico \+ app/ }).click();
      await page.screenshot({ path: `test-results/formato-${size}.png` });
      await button(page, "Pedir sobre").click();
      await page.getByText("$19.000").waitFor();
      await page.screenshot({ path: `test-results/sobre-${size}.png` });
      await fits();
      await button(page, "Cerrar").click();
      await page.getByRole("button", { name: /Solo digital/ }).click();
      await item.getByRole("button", { name: /Comprar acceso/ }).click();
      await page.getByText("$8.000").last().waitFor();
      await button(page, "Pagar con Webpay").click();
      await page.getByRole("link", { name: "Autorizar" }).click();
      await page.getByRole("heading", { name: "Mis casos" }).waitFor();
      await page.getByText("4 de $2.000").waitFor();
      await page.getByText("terminada en 6623").waitFor();
      await page.screenshot({ path: `test-results/comprobante-${size}.png` });
      await fits();
      await button(page, "Catálogo").first().click();
      await item.getByRole("button", { name: "Abrir caso" }).click();
      await page.getByText("TEXTO-PAGADO").first().waitFor();
      assert.equal(await button(page, "Terminal").count(), 0);
      await button(page, "Testigos").first().waitFor();
      await page.screenshot({ path: `test-results/secciones-${size}.png` });
      await fits();
      await button(page, "Dar mi veredicto").click();
      await page.locator("select[name=person]").selectOption("Iván Rojas");
      assert.equal(await page.getByLabel("Código final").count(), 0);
      await button(page, "Confirmar veredicto").click();
      await page.getByText("Fue Iván.").waitFor();
      assert.deepEqual(page.errors, []);
      await page.goto(url + "/privacidad");
      await page.getByText(/Prueba SpA/).waitFor();
      await fits();
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }),
  );
  // Un cambio del panel llega a la app abierta sin recargarla ni actualizarla
  const phone = await open(b, "movil", url);
  await phone.getByLabel("Nombre de usuario").fill("Eva");
  await phone.getByLabel("Correo electrónico").fill("eva@example.org");
  await phone.getByLabel("Contraseña", { exact: true }).fill(password);
  await phone
    .getByLabel("Repite tu contraseña", { exact: true })
    .fill(password);
  await phone.getByLabel(/Tengo 14 años/).check();
  await button(phone, "Crear mi cuenta").click();
  await button(phone, "Catálogo").first().click();
  await phone.getByRole("button", { name: /Solo digital/ }).click();
  await phone.locator(".money", { hasText: "$8.000" }).waitFor();
  await panel("promo", {
    data: { ...promo, name: "Cyber", value: 50, theme: "cyber", banner: "Hoy" },
  });
  await phone.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await phone.locator(".money", { hasText: "$5.000" }).waitFor();
  await phone.locator(".countdown", { hasText: "50% OFF · Cyber" }).waitFor();
  assert.equal(await phone.locator(".countdown").count(), 1);
  assert.equal(
    await phone.evaluate(() => document.documentElement.dataset.season),
    "cyber",
  );
  await phone.screenshot({ path: "test-results/temporada-movil.png" });
  await phone.goto(url + "/panel");
  await phone.getByText("Recurso no disponible.").waitFor();
  await phone.context().close();
  step("Cambios del panel en vivo");
  step("Compra y caso con secciones propias en los tres tamaños");
  for (const size of ["movil", "tablet", "escritorio"]) {
    const page = await open(b, size, url);
    await button(page, "Inicia sesión")
      .or(button(page, "Iniciar sesión"))
      .first()
      .click();
    await page.getByLabel("Correo electrónico").fill(boss.email);
    await page.getByLabel("Contraseña", { exact: true }).fill(password);
    await button(page, "Entrar a Black Cypher").click();
    await page.getByRole("heading", { name: "Mis casos" }).waitFor();
    await page.goto(url + "/panel");
    await page.getByText("Para abrir la tienda").waitFor();
    assert.equal(
      await page.locator(".tabs").evaluate((e) => getComputedStyle(e).display),
      "flex",
      "la página aparte carga todos sus estilos",
    );
    for (const tab of [
      "Resumen",
      "Casos",
      "Precios",
      "Promociones",
      "Ventas",
      "Códigos",
      "Personas",
      "Correos",
      "Ajustes",
    ]) {
      await button(page, tab).click();
      await page.waitForTimeout(150);
      await page.screenshot({
        path: `test-results/panel-${tab.toLowerCase()}-${size}.png`,
      });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        tab + " sin desborde en " + size,
      );
    }
    if (size === "movil") {
      await button(page, "Precios").click();
      await page
        .locator("form", { hasText: "P1 ·" })
        .getByLabel(/Acceso digital/)
        .fill("12000");
      await page
        .locator("form", { hasText: "P1 ·" })
        .getByRole("button")
        .click();
      await page.getByText("Precio actualizado.").waitFor();
      await button(page, "Promociones").click();
      await button(page, "Nueva promoción").click();
      await page.getByLabel("Nombre").fill("Halloween");
      await page.getByLabel("Temporada").selectOption("halloween");
      await button(page, "Guardar promoción").click();
      await page.getByText("Promoción guardada.").waitFor();
      // Cyber termina antes: Halloween espera su turno hasta que se retira Cyber
      const season = () =>
        page.evaluate(() => document.documentElement.dataset.season);
      const row = (name) =>
        page.locator("section.card", {
          has: page.getByRole("heading", { name, exact: true }),
        });
      await row("Halloween").getByText("EN ESPERA").waitFor();
      assert.equal(await page.getByText("EN LA APP").count(), 1);
      assert.equal(await season(), "cyber");
      for (const name of ["Cyber", "Navidad"])
        while (await row(name).count()) {
          const left = await row(name).count();
          await row(name)
            .first()
            .getByRole("button", { name: "Eliminar" })
            .click();
          await page.waitForFunction(
            ([n, c]) =>
              [...document.querySelectorAll("section.card h2")].filter(
                (h) => h.textContent === n,
              ).length < c,
            [name, left],
          );
        }
      await row("Lejana").getByRole("button", { name: "Eliminar" }).click();
      await row("Halloween").getByText("EN LA APP").waitFor();
      assert.equal(await season(), "halloween");
    }
    assert.deepEqual(page.errors, []);
    await page.context().close();
  }
  step("Panel en los tres tamaños");
  console.log("Tienda y administración · correcto");
} catch (error) {
  // Se informa antes de cerrar: el navegador puede tardar con pestañas a medias.
  console.error(error);
  process.exitCode = 1;
} finally {
  await b.close();
  await stop();
  providers.close();
  data.clean();
}
