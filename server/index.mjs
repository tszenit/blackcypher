import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  randomInt,
  scrypt,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { createServer } from "node:http";
import {
  createReadStream,
  createWriteStream,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { pipeline } from "node:stream/promises";
import { resolve, extname } from "node:path";
import {
  schema,
  email,
  password,
  display,
  alias,
  note,
  settings,
  promo,
  shipping,
  campaign,
  amount,
  progress,
} from "./schema.mjs";
import {
  TERMS,
  free,
  inForce,
  priceOf,
  webpay,
  mailer,
  google,
  sign,
} from "./commerce.mjs";
import {
  cover,
  visible,
  lock,
  check,
  hint,
  merge,
  places,
  slots,
} from "./dossier.mjs";

const root = resolve(process.env.DATA_DIR || "private");
mkdirSync(resolve(root, "media"), { recursive: true, mode: 0o700 });
const db = new DatabaseSync(resolve(root, "blackcypher.sqlite"));
db.exec(`
 PRAGMA foreign_keys=ON;
 PRAGMA busy_timeout=5000;
 PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,hash TEXT NOT NULL,owner INTEGER NOT NULL DEFAULT 0);
 CREATE UNIQUE INDEX IF NOT EXISTS only_owner ON users(owner) WHERE owner=1;
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid TEXT REFERENCES users ON DELETE CASCADE,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS links(a TEXT REFERENCES users ON DELETE CASCADE,b TEXT REFERENCES users ON DELETE CASCADE,sender TEXT NOT NULL,accepted INTEGER DEFAULT 0,PRIMARY KEY(a,b));
 CREATE TABLE IF NOT EXISTS cases(id TEXT PRIMARY KEY,content TEXT NOT NULL,published INTEGER DEFAULT 0,revision INTEGER DEFAULT 1);
 CREATE TABLE IF NOT EXISTS notes(id INTEGER PRIMARY KEY,a TEXT,b TEXT,author TEXT,caseid TEXT REFERENCES cases ON DELETE CASCADE,body TEXT,FOREIGN KEY(a,b) REFERENCES links ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS opened(uid TEXT REFERENCES users ON DELETE CASCADE,caseid TEXT REFERENCES cases ON DELETE CASCADE,gate TEXT NOT NULL,PRIMARY KEY(uid,caseid,gate));
 CREATE TABLE IF NOT EXISTS progress(uid TEXT REFERENCES users ON DELETE CASCADE,caseid TEXT REFERENCES cases ON DELETE CASCADE,data TEXT NOT NULL,saved INTEGER NOT NULL,PRIMARY KEY(uid,caseid));
 CREATE TABLE IF NOT EXISTS files(caseid TEXT REFERENCES cases ON DELETE CASCADE,slot TEXT NOT NULL,type TEXT NOT NULL,size INTEGER NOT NULL,stamp INTEGER NOT NULL,PRIMARY KEY(caseid,slot));
 CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS resets(token TEXT PRIMARY KEY,uid TEXT REFERENCES users ON DELETE CASCADE,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,uid TEXT REFERENCES users ON DELETE SET NULL,email TEXT NOT NULL,caseid TEXT NOT NULL,title TEXT NOT NULL,kind TEXT NOT NULL,amount INTEGER NOT NULL,promo TEXT NOT NULL DEFAULT '',method TEXT NOT NULL,status TEXT NOT NULL,token TEXT UNIQUE,auth TEXT,shipping TEXT,delivery TEXT NOT NULL DEFAULT '',tracking TEXT NOT NULL DEFAULT '',note TEXT NOT NULL DEFAULT '',created INTEGER NOT NULL,paid INTEGER);
 CREATE TABLE IF NOT EXISTS access(uid TEXT REFERENCES users ON DELETE CASCADE,caseid TEXT NOT NULL,orderid TEXT,PRIMARY KEY(uid,caseid));
 CREATE TABLE IF NOT EXISTS codes(code TEXT PRIMARY KEY,caseid TEXT NOT NULL,orderid TEXT,uid TEXT REFERENCES users ON DELETE SET NULL,used INTEGER,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS promos(id INTEGER PRIMARY KEY,data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS mails(id INTEGER PRIMARY KEY,subject TEXT,audience TEXT,sent INTEGER,total INTEGER,created INTEGER);
`);
{
  // Las bases anteriores reciben las columnas nuevas sin perder datos.
  if (
    !db
      .prepare("PRAGMA table_info(orders)")
      .all()
      .some((c) => c.name === "receipt")
  )
    db.exec("ALTER TABLE orders ADD COLUMN receipt TEXT");
  if (
    !db
      .prepare("PRAGMA table_info(codes)")
      .all()
      .some((c) => c.name === "owner")
  )
    db.exec(
      "ALTER TABLE codes ADD COLUMN owner TEXT; ALTER TABLE codes ADD COLUMN active INTEGER NOT NULL DEFAULT 1",
    );
  db.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS one_code ON codes(owner,caseid) WHERE active=0; CREATE INDEX IF NOT EXISTS by_owner ON codes(owner,caseid); CREATE INDEX IF NOT EXISTS by_order ON codes(orderid)",
  );
  const known = db.prepare("PRAGMA table_info(users)").all();
  for (const [name, type] of [
    ["google", "TEXT"],
    ["alias", "TEXT"],
    ["verified", "INTEGER NOT NULL DEFAULT 0"],
    ["marketing", "INTEGER NOT NULL DEFAULT 0"],
    ["terms", "INTEGER NOT NULL DEFAULT 0"],
    ["accepted", "INTEGER"],
    ["created", "INTEGER"],
  ])
    if (!known.some((c) => c.name === name))
      db.exec("ALTER TABLE users ADD COLUMN " + name + " " + type);
  db.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS google_id ON users(google) WHERE google IS NOT NULL",
  );
}
const one = (sql, ...args) => db.prepare(sql).get(...args);
const all = (sql, ...args) => db.prepare(sql).all(...args);
const run = (sql, ...args) => db.prepare(sql).run(...args);
if (process.argv[2] === "owner") {
  const { createInterface } = await import("node:readline/promises");
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const id = String(
    process.argv[3] ||
      (await rl.question(
        "Pega tu código de Mi Cuenta (BC-...) y pulsa Enter: ",
      )),
  )
    .trim()
    .toUpperCase();
  const user = one("SELECT name,email FROM users WHERE id=?", id);
  if (!user || one("SELECT id FROM users WHERE owner=1")) {
    console.error(
      "ID inexistente o ya hay un administrador. No se cambió nada.",
    );
    process.exit(1);
  }
  console.log("Cuenta elegida:", user.name, user.email);
  const answer = await rl.question(
    "Si es tu cuenta, escribe CONFIRMAR para asignar el panel: ",
  );
  rl.close();
  if (answer !== "CONFIRMAR") process.exit(1);
  db.exec("BEGIN IMMEDIATE");
  if (
    !run(
      "UPDATE users SET owner=1 WHERE id=? AND NOT EXISTS (SELECT 1 FROM users WHERE owner=1)",
      id,
    ).changes
  ) {
    db.exec("ROLLBACK");
    console.error("La cuenta cambió o ya hay un administrador.");
    process.exit(1);
  }
  run("DELETE FROM sessions WHERE uid=?", id);
  db.exec("COMMIT");
  console.log("Panel habilitado. Vuelve a iniciar sesión.");
  process.exit(0);
}
const port = Number(process.env.PORT || 3180);
const host = process.env.HOST || "127.0.0.1";
// Render entrega su propia dirección mientras no haya un dominio configurado.
const origin =
  process.env.APP_ORIGIN ||
  process.env.RENDER_EXTERNAL_URL ||
  "http://127.0.0.1:" + port;
if (
  !origin.startsWith("https://") &&
  !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)
)
  throw Error("Configura APP_ORIGIN con HTTPS.");
const secure = origin.startsWith("https:");
if (
  new URL(origin).origin !== origin ||
  (!secure && !["localhost", "127.0.0.1", "::1"].includes(host))
)
  throw Error("Usa APP_ORIGIN con HTTPS y sin ruta para un servidor público.");
const bank = webpay(!secure);
const cookie = secure ? "__Host-bc" : "bc_local";
const encode = (v) => createHash("sha256").update(v).digest("hex");
const random = (n = 32) => randomBytes(n).toString("hex");
const derive = promisify(scrypt);
async function hash(p, salt = random(16)) {
  const bytes = await derive(p, salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  });
  return salt + ":" + bytes.toString("hex");
}
async function valid(p, stored) {
  if (!stored || typeof p !== "string" || p.length > 128) return false;
  return timingSafeEqual(
    Buffer.from(stored),
    Buffer.from(await hash(p, stored.split(":")[0])),
  );
}
function requireThat(ok, message, status = 400, wait) {
  if (!ok) throw Object.assign(Error(message), { status, wait });
}
function parse(validator, input, message) {
  const r = validator.safeParse(input);
  requireThat(r.success, message);
  return r.data;
}
const limits = new Map(),
  tickets = new Map();
function limit(key, max, ms = 60000) {
  const now = Date.now();
  let entry = limits.get(key);
  if (!entry || entry.until < now) {
    entry = { count: 0, until: now + ms };
    limits.set(key, entry);
  }
  requireThat(
    ++entry.count <= max,
    "Demasiados intentos. Espera un momento antes de volver a probar.",
    429,
    Math.ceil((entry.until - now) / 1000),
  );
  return entry;
}
setInterval(() => {
  for (const list of [limits, tickets])
    for (const [k, v] of list) if (v.until < Date.now()) list.delete(k);
  run("DELETE FROM sessions WHERE expires<=?", Date.now());
  run("DELETE FROM resets WHERE expires<=?", Date.now());
}, 60000).unref();
const profile = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  marketing: !!u.marketing,
  terms: u.terms === TERMS,
  password: !!u.hash,
});
const readMeta = (key, empty) => {
  const row = one("SELECT value FROM meta WHERE key=?", key);
  return row ? JSON.parse(row.value) : empty;
};
const writeMeta = (key, value) =>
  run(
    "INSERT INTO meta VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
    key,
    JSON.stringify(value),
  );
if (!readMeta("secret")) writeMeta("secret", random());
const secret = readMeta("secret");
const configuration = () => readMeta("settings", settings.parse({}));
const promos = () =>
  all("SELECT * FROM promos ORDER BY id DESC").map((p) => ({
    ...JSON.parse(p.data),
    id: p.id,
  }));
const session = (req) =>
  encode(
    (req.headers.cookie || "")
      .split(";")
      .map((x) => x.trim())
      .find((x) => x.startsWith(cookie + "="))
      ?.slice(cookie.length + 1) || "",
  );
function signIn(u, old, res) {
  const key = u ? random() : "";
  run("DELETE FROM sessions WHERE token=?", old);
  if (u)
    run(
      "INSERT INTO sessions VALUES(?,?,?)",
      encode(key),
      u.id,
      Date.now() + 604800000,
    );
  res.appendHeader(
    "Set-Cookie",
    cookie +
      "=" +
      key +
      "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
      (u ? 604800 : 0) +
      (secure ? "; Secure" : ""),
  );
  return u ? profile(u) : null;
}
function transaction(work) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
const pesos = (n) => "$" + n.toLocaleString("es-CL");
// Cuentas del dueño que juegan todo sin pagar, también los borradores. Solo variables de entorno.
const testers = new Set(
  (process.env.FREE_EMAILS || "")
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean),
);
const tester = (uid) =>
  testers.has(one("SELECT email FROM users WHERE id=?", uid)?.email);
const owns = (uid, caseid) =>
  !!one("SELECT 1 FROM access WHERE uid=? AND caseid=?", uid, caseid) ||
  tester(uid);
// Sobre pagado cuyo código nadie ha usado: su comprador puede jugar sin esperarlo.
const unopened = (uid, caseid) =>
  one(
    "SELECT c.code,c.orderid FROM codes c JOIN orders o ON o.id=c.orderid WHERE o.uid=? AND c.caseid=? AND o.status='paid' AND c.used IS NULL",
    uid,
    caseid,
  );
// Un fallo del correo no debe deshacer una compra ni bloquear la respuesta.
function notify(to, subject, text) {
  if (mailer.ready)
    mailer
      .send([{ to, subject, text }])
      .catch(() => console.error("No se pudo enviar un correo de servicio."));
}
// Sin 0, O, 1, I ni L, que se confunden en papel. Quedan unos 800 billones de combinaciones.
const letters = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
// El código es la clave de la tabla: la base no admite dos iguales, sean de quien sean.
function newCode(caseid, orderid = null, owner = null) {
  for (;;) {
    const x = Array.from({ length: 10 }, () => letters[randomInt(31)]).join("");
    if (
      run(
        "INSERT INTO codes(code,caseid,orderid,created,owner,active) VALUES(?,?,?,?,?,?) ON CONFLICT(code) DO NOTHING",
        x.slice(0, 5) + "-" + x.slice(5),
        caseid,
        orderid,
        Date.now(),
        owner,
        Number(!owner || !!orderid),
      ).changes
    )
      return;
  }
}
// Cada cuenta tiene un código propio por caso. Queda apagado hasta que compra el sobre.
function reserve() {
  transaction(() => {
    for (const x of all(
      "SELECT u.id AS uid,c.id AS caseid FROM users u,cases c WHERE NOT EXISTS(SELECT 1 FROM codes WHERE owner=u.id AND caseid=c.id)",
    ))
      newCode(x.caseid, null, x.uid);
  });
}
const grant = (uid, caseid, orderid = null) =>
  run("INSERT OR IGNORE INTO access VALUES(?,?,?)", uid, caseid, orderid);
// Datos que Transbank pide mostrar en el comprobante.
const receiptOf = (r) => ({
  type: r.payment_type_code,
  shares: r.installments_number || 0,
  each: r.installments_amount || 0,
  card: r.card_detail?.card_number,
});
// Entrega una sola vez lo comprado, aunque Webpay o el usuario repitan el retorno.
function deliver(id, paid) {
  const auth = paid ? String(paid.authorization_code) : "";
  const done = transaction(() => {
    if (
      !run(
        "UPDATE orders SET status='paid',paid=?,auth=?,receipt=? WHERE id=? AND status='pending'",
        Date.now(),
        auth,
        paid ? JSON.stringify(receiptOf(paid)) : null,
        id,
      ).changes
    )
      return false;
    const o = one("SELECT * FROM orders WHERE id=?", id);
    if (o.kind === "kit") {
      // El primer sobre usa el código de la cuenta; los siguientes, uno nuevo.
      if (
        !run(
          "UPDATE codes SET active=1,orderid=? WHERE owner=? AND caseid=? AND active=0",
          o.id,
          o.uid,
          o.caseid,
        ).changes
      )
        newCode(o.caseid, o.id, o.uid);
      run("UPDATE orders SET delivery='Por preparar' WHERE id=?", id);
    } else if (o.uid) grant(o.uid, o.caseid, o.id);
    return o;
  });
  if (done)
    notify(
      done.email,
      "Recibimos tu compra · " + done.title,
      "Gracias por tu compra.\n\nOrden: " +
        done.id +
        "\nProducto: " +
        done.title +
        (done.kind === "kit" ? " · Sobre físico" : " · Acceso digital") +
        "\nTotal: " +
        pesos(done.amount) +
        (auth ? "\nAutorización: " + auth : "") +
        (done.kind === "kit"
          ? "\n\nTe avisaremos cuando despachemos el sobre. Trae un código para abrir el caso en la app. Si no quieres esperar, entra al catálogo y toca «Jugar ahora»."
          : "\n\nEl caso ya está en tu cuenta: " + origin),
    );
}
const approved = (o, r) =>
  r.status === "AUTHORIZED" &&
  r.response_code === 0 &&
  r.buy_order === o.id &&
  r.amount === o.amount;
async function settle(o) {
  // Si ya tiene el caso por otra compra, no se confirma y Transbank libera el cobro.
  if (
    o.kind === "digital" &&
    one("SELECT 1 FROM access WHERE uid=? AND caseid=?", o.uid, o.caseid)
  ) {
    run(
      "UPDATE orders SET status='failed' WHERE id=? AND status='pending'",
      o.id,
    );
    return "failed";
  }
  let result;
  try {
    result = await bank.commit(o.token);
  } catch {
    // Pudo confirmarse antes de un corte: se consulta el estado real.
    result = await bank.status(o.token);
  }
  if (approved(o, result)) deliver(o.id, result);
  else if (result.status !== "INITIALIZED")
    run(
      "UPDATE orders SET status='failed' WHERE id=? AND status='pending'",
      o.id,
    );
  return one("SELECT status FROM orders WHERE id=?", o.id).status;
}
function catalogFor(uid) {
  const owned = new Set(
    all("SELECT caseid FROM access WHERE uid=?", uid).map((x) => x.caseid),
  );
  const list = inForce(promos(), Date.now()),
    every = tester(uid);
  return all("SELECT * FROM cases ORDER BY id")
    .filter((row) => row.published || every || owned.has(row.id))
    .map((row) => {
      const { solution, trap, truth, falseEnding, culprit, ...c } = JSON.parse(
        row.content,
      );
      const offers = {
        digital: priceOf(c, "digital", list, Date.now()),
        kit: priceOf(c, "kit", list, Date.now()),
      };
      const available = every || owned.has(row.id) || free(c);
      const card = {
        id: c.id,
        title: c.title,
        summary: c.summary,
        category: c.category,
        level: c.level,
        hours: c.hours,
        cover: c.cover,
        photo: filesOf(c.id)[cover.slot]?.url,
        price: c.price ?? 0,
        kitPrice: row.published ? (c.kitPrice ?? 0) : 0,
        offers,
      };
      // Sin acceso solo viaja la ficha. El contenido pagado nunca sale del servidor.
      return available
        ? {
            ...forPlayer(uid, c),
            progress: progressOf(uid, c.id),
            ...card,
            hasCode: !!solution,
            available,
          }
        : { ...card, available, waiting: !!unopened(uid, c.id) };
    });
}
const openedBy = (uid, id) =>
  new Set(
    all("SELECT gate FROM opened WHERE uid=? AND caseid=?", uid, id).map(
      (x) => x.gate,
    ),
  );
const filesOf = (id) =>
  Object.fromEntries(
    all("SELECT * FROM files WHERE caseid=?", id).map((f) => [
      f.slot,
      {
        url: "/medios/" + id + "/" + f.slot + "?v=" + f.stamp,
        type: f.type,
      },
    ]),
  );
// El avance viaja con el catálogo: así otro equipo ofrece continuar y no empezar.
function progressOf(uid, id) {
  const row = one(
    "SELECT data,saved FROM progress WHERE uid=? AND caseid=?",
    uid,
    id,
  );
  return row && { ...JSON.parse(row.data), saved: row.saved };
}
// Deja en el caso solo lo que el jugador ya abrió, con los archivos que puede pedir.
function forPlayer(uid, c) {
  if (!c.dossier) return c;
  const seen = { ...c, dossier: visible(c.dossier, openedBy(uid, c.id)) };
  const ready = filesOf(c.id);
  return {
    ...seen,
    files: Object.fromEntries(
      slots(seen)
        .filter((x) => ready[x.slot])
        .map((x) => [x.slot, ready[x.slot]]),
    ),
  };
}
// Guarda el avance en la cuenta. `base` es la última versión que conoce ese equipo:
// si otro guardó después, se unen los dos avances en vez de pisar uno.
function save(uid, id, b) {
  limit("save:" + uid, 90);
  let data = parse(progress, b.data, "No pudimos leer tu avance.");
  const old = one(
    "SELECT data,saved FROM progress WHERE uid=? AND caseid=?",
    uid,
    id,
  );
  const merged = !!old && old.saved !== b.base;
  if (merged) data = merge(JSON.parse(old.data), data);
  const saved = Math.max(Date.now(), (old?.saved ?? 0) + 1);
  run(
    "INSERT OR REPLACE INTO progress VALUES(?,?,?,?)",
    uid,
    id,
    JSON.stringify(data),
    saved,
  );
  return { saved, merged, data };
}
function openCase(uid, id) {
  const row = one("SELECT * FROM cases WHERE id=?", String(id));
  const c = row && JSON.parse(row.content);
  requireThat(
    c && (owns(uid, c.id) || (row.published && free(c))),
    "El caso ya no está disponible.",
    404,
  );
  return c;
}
const leaveLink = (uid) =>
  origin + "/baja?u=" + uid + "&f=" + sign(secret, "baja:" + uid);
function panel(b) {
  if (b.op === "settings")
    writeMeta(
      "settings",
      parse(settings, b.data, "Revisa los datos del negocio."),
    );
  else if (b.op === "price") {
    const row = one("SELECT * FROM cases WHERE id=?", String(b.id));
    requireThat(row, "El caso no existe.", 404);
    const c = JSON.parse(row.content);
    const price = parse(amount, b.price, "Revisa el precio digital.");
    const kitPrice = parse(amount, b.kitPrice, "Revisa el precio del sobre.");
    requireThat(
      [price, kitPrice].every((x) => !x || x >= 50),
      "El mínimo de Webpay es $50. Usa 0 para gratis o sin venta.",
    );
    run(
      "UPDATE cases SET content=?,revision=revision+1 WHERE id=?",
      JSON.stringify({ ...c, price, kitPrice }),
      row.id,
    );
  } else if (b.op === "promo") {
    const p = parse(
      promo,
      b.data,
      "Revisa la promoción: fechas, tipo y valor (hasta 100 si es porcentaje).",
    );
    const { id, ...data } = p;
    if (id)
      run("UPDATE promos SET data=? WHERE id=?", JSON.stringify(data), id);
    else run("INSERT INTO promos(data) VALUES(?)", JSON.stringify(data));
  } else if (b.op === "promo-delete")
    run("DELETE FROM promos WHERE id=?", Number(b.id));
  else if (b.op === "codes") {
    requireThat(
      one("SELECT 1 FROM cases WHERE id=?", String(b.id)),
      "El caso no existe.",
      404,
    );
    const count = Number(b.count);
    requireThat(
      Number.isInteger(count) && count > 0 && count <= 200,
      "Crea entre 1 y 200 códigos por vez.",
    );
    transaction(() => {
      for (let i = 0; i < count; i++) newCode(String(b.id));
    });
  } else if (b.op === "order") {
    const u = one(
      "SELECT * FROM users WHERE email=?",
      parse(email, b.email, "Revisa el correo."),
    );
    requireThat(u, "Esa persona todavía no tiene una cuenta.", 404);
    const row = one("SELECT * FROM cases WHERE id=?", String(b.id));
    requireThat(row, "El caso no existe.", 404);
    requireThat(
      ["Transferencia", "Efectivo", "Regalo"].includes(b.method) &&
        ["digital", "kit"].includes(b.kind),
      "Revisa el medio de pago y el producto.",
    );
    const id = "BC" + random(8).toUpperCase();
    run(
      "INSERT INTO orders(id,uid,email,caseid,title,kind,amount,method,status,note,created) VALUES(?,?,?,?,?,?,?,?,'pending',?,?)",
      id,
      u.id,
      u.email,
      row.id,
      JSON.parse(row.content).title,
      b.kind,
      parse(amount, b.amount, "Revisa el monto."),
      b.method,
      String(b.note ?? "").slice(0, 300),
      Date.now(),
    );
    deliver(id);
  } else if (b.op === "ship") {
    requireThat(
      ["Por preparar", "Despachado", "Entregado"].includes(b.delivery),
      "Estado de despacho desconocido.",
    );
    const o = one(
      "SELECT * FROM orders WHERE id=? AND kind='kit' AND status='paid'",
      String(b.id),
    );
    requireThat(o, "El pedido no está disponible.", 404);
    const tracking = String(b.tracking ?? "")
      .trim()
      .slice(0, 80);
    run(
      "UPDATE orders SET delivery=?,tracking=? WHERE id=?",
      b.delivery,
      tracking,
      o.id,
    );
    if (b.delivery === "Despachado" && o.delivery !== "Despachado")
      notify(
        o.email,
        "Tu sobre va en camino · " + o.title,
        "Despachamos tu pedido " +
          o.id +
          "." +
          (tracking ? "\nSeguimiento: " + tracking : ""),
      );
  } else if (b.op === "refund")
    // shortcut: solo registra la devolución y quita el acceso; el dinero se devuelve en el portal de Transbank.
    transaction(() => {
      requireThat(
        run(
          "UPDATE orders SET status='refunded' WHERE id=? AND status='paid'",
          String(b.id),
        ).changes,
        "El pedido no está pagado.",
      );
      run("DELETE FROM access WHERE orderid=?", String(b.id));
      run("DELETE FROM codes WHERE orderid=?", String(b.id));
    });
}
async function panelMail(b) {
  const m = parse(campaign, b.data, "Escribe el asunto y el mensaje.");
  const people =
    b.audience === "marketing"
      ? all("SELECT id,name,email FROM users WHERE marketing=1")
      : b.audience === "test"
        ? all("SELECT id,name,email FROM users WHERE owner=1")
        : all("SELECT id,name,email FROM users WHERE id=?", String(b.audience));
  requireThat(people.length, "No hay destinatarios para este envío.");
  const sent = await mailer.send(
    people.map((u) => {
      const leave = b.audience === "marketing" ? leaveLink(u.id) : undefined;
      return {
        to: u.email,
        subject: m.subject,
        leave,
        text:
          m.body.replaceAll("{nombre}", u.name) +
          (leave
            ? "\n\n—\nRecibes este correo porque aceptaste novedades de Black Cypher.\nDejar de recibirlas: " +
              leave
            : ""),
      };
    }),
  );
  run(
    "INSERT INTO mails(subject,audience,sent,total,created) VALUES(?,?,?,?,?)",
    m.subject,
    b.audience === "marketing"
      ? "Novedades"
      : b.audience === "test"
        ? "Prueba"
        : people[0].email,
    sent,
    people.length,
    Date.now(),
  );
}
// shortcut: cada tabla muestra las últimas 500 filas; paginar cuando la tienda crezca.
const cardsOf = (uid) =>
  all("SELECT id,content FROM cases ORDER BY id").map((x) => {
    const kit = one(
      "SELECT code,used,active FROM codes WHERE owner=? AND caseid=? ORDER BY active DESC,used IS NOT NULL,created DESC",
      uid,
      x.id,
    );
    return {
      title: JSON.parse(x.content).title,
      code: kit.code,
      state:
        kit.active && !kit.used
          ? "Sobre comprado, sin usar"
          : owns(uid, x.id)
            ? "Ya lo tiene"
            : "Sin comprar",
    };
  });
const panelData = () => ({
  settings: configuration(),
  promos: promos(),
  shown: inForce(promos(), Date.now()).find((p) => !p.coupon)?.id,
  orders: all(
    "SELECT o.*,u.name,(SELECT code FROM codes WHERE orderid=o.id) AS code,(SELECT used FROM codes WHERE orderid=o.id) AS used FROM orders o LEFT JOIN users u ON u.id=o.uid ORDER BY o.created DESC LIMIT 500",
  ).map(({ token, ...o }) => ({
    ...o,
    shipping: o.shipping ? JSON.parse(o.shipping) : null,
  })),
  users: all(
    "SELECT u.id,u.name,u.email,u.owner,u.marketing,u.created,u.google IS NOT NULL AS google,(SELECT COUNT(*) FROM orders WHERE uid=u.id AND status='paid') AS orders,(SELECT COALESCE(SUM(amount),0) FROM orders WHERE uid=u.id AND status='paid') AS spent FROM users u ORDER BY u.created DESC LIMIT 500",
  ).map((u) => ({ ...u, cards: cardsOf(u.id) })),
  codes: all(
    "SELECT c.code,c.caseid,c.used,c.created,u.email FROM codes c LEFT JOIN users u ON u.id=c.uid WHERE c.orderid IS NULL AND c.owner IS NULL ORDER BY c.created DESC,c.code LIMIT 500",
  ),
  mails: all("SELECT * FROM mails ORDER BY id DESC LIMIT 50"),
  cases: all("SELECT * FROM cases ORDER BY id").map((x) => {
    const { id, title, price = 0, kitPrice = 0 } = JSON.parse(x.content);
    return { id, title, price, kitPrice, published: !!x.published };
  }),
  totals: {
    ...one(
      "SELECT COALESCE(SUM(amount),0) AS sales,COUNT(*) AS orders,COALESCE(SUM(kind='kit' AND delivery='Por preparar'),0) AS pending FROM orders WHERE status='paid'",
    ),
    ...one(
      "SELECT COUNT(*) AS users,COALESCE(SUM(marketing),0) AS readers FROM users",
    ),
  },
  ready: { google: google.ready, mail: mailer.ready, webpay: bank.mode },
});
const holder = (name) => one("SELECT id FROM users WHERE alias=?", alias(name));
function username(input, uid) {
  const name = parse(
    display,
    input,
    "Usa entre 3 y 20 letras o números en tu nombre de usuario.",
  );
  const used = holder(name);
  requireThat(
    !used || used.id === uid,
    "Ese nombre de usuario ya existe. Elige otro.",
    409,
  );
  return name;
}
// Nombre libre parecido al original, para quien llega con Google o tenía uno repetido.
function suggest(name) {
  const base = name
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .trim()
    .slice(0, 16)
    .trim();
  const first = display.safeParse(base).success ? base : "Investigador";
  let next = first;
  while (holder(next)) next = first + randomInt(1000, 10000);
  return next;
}
// Las cuentas anteriores conservan su nombre, salvo que otra ya lo tenga.
for (const u of all("SELECT id,name FROM users WHERE alias IS NULL")) {
  const name = alias(u.name) && !holder(u.name) ? u.name : suggest(u.name);
  run("UPDATE users SET name=?,alias=? WHERE id=?", name, alias(name), u.id);
}
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS only_alias ON users(alias)");
reserve();
async function api(action, req, res, b, ip) {
  const old = session(req);
  const user = one(
    "SELECT users.* FROM users JOIN sessions ON users.id=sessions.uid WHERE token=? AND expires>?",
    old,
    Date.now(),
  );
  const issue = (u) => signIn(u, old, res);
  if (action === "session") return user ? profile(user) : null;
  if (action === "logout") return issue(null);
  if (action === "config") {
    const now = Date.now(),
      { business, rut, address, contact, shipping, banner } = configuration();
    const top = inForce(promos(), now).find((p) => !p.coupon);
    return {
      // Cambia cuando el panel publica algo: así la app sabe cuándo volver a pedir el catálogo.
      version: encode(
        JSON.stringify([
          top,
          all("SELECT id,published,revision FROM cases ORDER BY id"),
        ]),
      ).slice(0, 12),
      promo: top
        ? {
            name: top.name,
            type: top.type,
            value: top.value,
            ends: top.ends,
            kind: top.kind,
            some: top.cases.length > 0,
          }
        : null,
      business,
      rut,
      address,
      contact,
      shipping,
      theme: top?.theme ?? "",
      banner: top?.banner || banner,
      google: google.ready,
      mail: mailer.ready,
      webpay: bank.mode,
    };
  }
  // Vuelta desde Google a la app instalada: el pase sirve una vez y solo a quien lo pidió.
  if (action === "google") {
    limit("access:" + ip, 40);
    const name = encode(String(b.ticket)),
      pass = tickets.get(name);
    tickets.delete(name);
    requireThat(
      pass && pass.until > Date.now() && pass.app === encode(String(b.key)),
      "El ingreso con Google venció. Inténtalo de nuevo.",
    );
    return issue(one("SELECT * FROM users WHERE id=?", pass.uid));
  }
  if (action === "forgot") {
    limit("access:" + ip, 40);
    const addr = parse(email, b.email, "Revisa el formato del correo.");
    limit("forgot:" + addr, 3, 900000);
    requireThat(mailer.ready, "La recuperación aún no está disponible.", 503);
    const u = one("SELECT * FROM users WHERE email=?", addr);
    if (u) {
      const key = random();
      run("DELETE FROM resets WHERE uid=?", u.id);
      run(
        "INSERT INTO resets VALUES(?,?,?)",
        encode(key),
        u.id,
        Date.now() + 3600000,
      );
      notify(
        u.email,
        "Recupera tu cuenta de Black Cypher",
        "Hola, " +
          u.name +
          ".\n\nCrea una contraseña nueva con este enlace. Vence en una hora:\n" +
          origin +
          "/#clave=" +
          key +
          "\n\nSi no lo pediste, ignora este correo.",
      );
    }
    return true;
  }
  if (action === "reset") {
    limit("access:" + ip, 40);
    const hashed = await hash(
      parse(password, b.password, "Usa entre 10 y 128 caracteres."),
    );
    const row = one(
      "DELETE FROM resets WHERE token=? AND expires>? RETURNING uid",
      encode(String(b.token)),
      Date.now(),
    );
    requireThat(row, "El enlace venció o ya se usó. Pide uno nuevo.");
    run("UPDATE users SET hash=?,verified=1 WHERE id=?", hashed, row.uid);
    run("DELETE FROM sessions WHERE uid=?", row.uid);
    return issue(one("SELECT * FROM users WHERE id=?", row.uid));
  }
  if (action === "register" || action === "login") {
    limit("access:" + ip, 40);
    const addr = parse(email, b.email, "Revisa el formato del correo.");
    limit("email:" + addr, 10, 300000);
    let u = one("SELECT * FROM users WHERE email=?", addr);
    if (action === "register") {
      const used = "Este correo ya está registrado. Inicia sesión.";
      requireThat(!u, used, 409);
      requireThat(
        b.terms === true,
        "Debes aceptar los Términos y la Política de privacidad.",
      );
      const name = username(b.name);
      const secret = await hash(
        parse(password, b.password, "Usa entre 10 y 128 caracteres."),
      );
      // Mientras se calculaba la clave otra persona pudo tomar el nombre o el correo.
      username(name);
      const id = "BC-" + random(6).toUpperCase();
      requireThat(
        run(
          "INSERT INTO users(id,email,name,alias,hash,marketing,terms,accepted,created) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING",
          id,
          addr,
          name,
          alias(name),
          secret,
          Number(b.marketing === true),
          TERMS,
          Date.now(),
          Date.now(),
        ).changes,
        used,
        409,
      );
      reserve();
      u = one("SELECT * FROM users WHERE id=?", id);
    } else {
      requireThat(
        u,
        "No hay una cuenta con ese correo. Puedes crear una.",
        401,
      );
      requireThat(
        u.hash,
        "Esta cuenta usa Google. Entra con Google o crea una contraseña desde «Olvidé mi contraseña».",
        401,
      );
      requireThat(
        await valid(b.password, u.hash),
        "La contraseña es incorrecta. Inténtalo de nuevo.",
        401,
      );
      requireThat(
        one("SELECT id FROM users WHERE id=? AND hash=?", u.id, u.hash),
        "Vuelve a iniciar sesión.",
        401,
      );
    }
    return issue(u);
  }
  requireThat(user, "Tu sesión terminó. Inicia sesión otra vez.", 401);
  const uid = user.id;
  if (action === "password" || action === "delete") {
    limit("change:" + uid, 8);
    // Las cuentas de Google no tienen contraseña: para borrarlas basta la sesión y la confirmación.
    requireThat(
      (action === "delete" && !user.hash) || (await valid(b.old, user.hash)),
      "La contraseña actual es incorrecta.",
    );
    if (action === "delete") {
      requireThat(!user.owner, "La cuenta administradora está protegida.", 403);
      requireThat(b.confirm === "ELIMINAR", "Escribe ELIMINAR.");
      requireThat(
        run("DELETE FROM users WHERE id=? AND hash=?", uid, user.hash).changes,
        "Inicia sesión nuevamente.",
      );
      run("DELETE FROM codes WHERE owner=? AND active=0", uid);
      return issue(null);
    }
    const secret = await hash(
      parse(password, b.password, "Usa entre 10 y 128 caracteres."),
    );
    requireThat(
      run(
        "UPDATE users SET hash=? WHERE id=? AND hash=?",
        secret,
        uid,
        user.hash,
      ).changes,
      "Inicia sesión nuevamente.",
    );
    run("DELETE FROM sessions WHERE uid=?", uid);
    return issue(user);
  }
  if (action === "friends") {
    if (b.op) {
      limit("social:" + uid, 35);
      const other = String(b.id).trim().toUpperCase();
      requireThat(other !== uid, "Ese es tu propio código.");
      requireThat(
        one("SELECT id FROM users WHERE id=?", other),
        "No encontramos ese código. Confírmalo con tu amigo.",
      );
      const [a, c] = [uid, other].sort();
      if (b.op === "invite")
        requireThat(
          run(
            "INSERT OR IGNORE INTO links(a,b,sender) VALUES(?,?,?)",
            a,
            c,
            uid,
          ).changes,
          "Ya existe una amistad o una solicitud entre ustedes.",
          409,
        );
      else if (b.op === "accept")
        requireThat(
          run(
            "UPDATE links SET accepted=1 WHERE a=? AND b=? AND sender=? AND accepted=0",
            a,
            c,
            other,
          ).changes,
          "Solicitud no disponible.",
        );
      else if (b.op === "remove")
        run("DELETE FROM links WHERE a=? AND b=?", a, c);
      else requireThat(false, "Acción desconocida.");
    }
    return all(
      "SELECT u.name,u.id,CASE WHEN l.accepted THEN 'friend' WHEN l.sender=? THEN 'sent' ELSE 'received' END AS state FROM links l JOIN users u ON u.id=CASE WHEN l.a=? THEN l.b ELSE l.a END WHERE l.a=? OR l.b=? ORDER BY u.name",
      uid,
      uid,
      uid,
      uid,
    );
  }
  if (action === "preferences") {
    if (b.name !== undefined) {
      const name = username(b.name, uid);
      run("UPDATE users SET name=?,alias=? WHERE id=?", name, alias(name), uid);
    }
    if (b.terms === true)
      run(
        "UPDATE users SET terms=?,accepted=? WHERE id=?",
        TERMS,
        Date.now(),
        uid,
      );
    if (typeof b.marketing === "boolean")
      run("UPDATE users SET marketing=? WHERE id=?", Number(b.marketing), uid);
    return profile(one("SELECT * FROM users WHERE id=?", uid));
  }
  if (action === "purchases")
    return all(
      "SELECT id,title,kind,amount,status,delivery,tracking,created,paid,auth,receipt FROM orders WHERE uid=? AND status IN ('paid','refunded') ORDER BY created DESC",
      uid,
    ).map((o) => ({ ...o, receipt: o.receipt && JSON.parse(o.receipt) }));
  if (action === "catalog") return catalogFor(uid);
  if (action === "redeem") {
    // Probar códigos al azar tiene que ser inviable.
    const tries = [
      limit("redeem:" + uid, 6, 900000),
      limit("redeem:" + ip, 30, 86400000),
    ];
    const code = String(b.code)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .replace(/^.{5}/, "$&-");
    return transaction(() => {
      const row = one(
        "UPDATE codes SET uid=?,used=? WHERE code=? AND used IS NULL AND active=1 RETURNING *",
        uid,
        Date.now(),
        code,
      );
      requireThat(row, "El código no existe o ya se usó.");
      requireThat(
        !owns(uid, row.caseid),
        "Ya tienes este caso. Puedes regalar el código.",
      );
      grant(uid, row.caseid, row.orderid);
      for (const entry of tries) entry.count--;
      return true;
    });
  }
  if (action === "play") {
    // El sobre vale por un acceso: jugar antes gasta su código en esta cuenta.
    return transaction(() => {
      const row = unopened(uid, String(b.id));
      requireThat(row, "No tienes un sobre pendiente de este caso.", 404);
      run(
        "UPDATE codes SET uid=?,used=? WHERE code=?",
        uid,
        Date.now(),
        row.code,
      );
      grant(uid, String(b.id), row.orderid);
      return true;
    });
  }
  if (action === "quote" || action === "buy") {
    limit("buy:" + uid, 40);
    const row = one(
      "SELECT content FROM cases WHERE id=? AND published=1",
      String(b.id),
    );
    requireThat(row, "El caso ya no está disponible.", 404);
    const c = JSON.parse(row.content),
      kit = b.kind === "kit",
      set = configuration();
    requireThat(
      kit ? c.kitPrice : c.price,
      "Este producto no está a la venta.",
    );
    requireThat(kit || !owns(uid, c.id), "Ya tienes este caso.", 409);
    const quote = priceOf(
      c,
      kit ? "kit" : "digital",
      inForce(promos(), Date.now()),
      Date.now(),
      String(b.coupon ?? ""),
    );
    const delivery = kit ? set.shipping : 0,
      total = quote.total + delivery;
    if (action === "quote") return { ...quote, delivery, total };
    requireThat(
      user.terms === TERMS,
      "Acepta los Términos y la Política de privacidad en Mi Cuenta.",
      403,
    );
    requireThat(
      set.business && set.rut && set.address && set.contact,
      "La tienda abrirá pronto. Faltan los datos del vendedor.",
      503,
    );
    requireThat(
      b.total === total,
      "El precio cambió. Revisa el total antes de pagar.",
      409,
    );
    const address = kit
      ? parse(shipping, b.shipping, "Completa todos los datos de despacho.")
      : null;
    requireThat(
      !total || bank.mode,
      "Los pagos aún no están habilitados.",
      503,
    );
    const id = "BC" + random(8).toUpperCase();
    run(
      "INSERT INTO orders(id,uid,email,caseid,title,kind,amount,promo,method,status,shipping,created) VALUES(?,?,?,?,?,?,?,?,?,'pending',?,?)",
      id,
      uid,
      user.email,
      c.id,
      c.title,
      kit ? "kit" : "digital",
      total,
      quote.promo,
      total ? "Webpay" : "Promoción",
      address && JSON.stringify(address),
      Date.now(),
    );
    if (!total) {
      deliver(id);
      return { done: true };
    }
    const t = await bank
      .create(id, total, origin + "/webpay/retorno")
      .catch((error) => {
        run("UPDATE orders SET status='failed' WHERE id=?", id);
        throw error;
      });
    run("UPDATE orders SET token=? WHERE id=?", t.token, id);
    return { url: t.url, token: t.token };
  }
  if (["unlock", "restart", "save", "hint"].includes(action)) {
    const c = openCase(uid, b.id);
    requireThat(c.dossier, "Este caso no tiene esa sección.", 404);
    if (action === "save") return save(uid, c.id, b);
    if (action === "hint") {
      requireThat(c.dossier.hints, "Este caso no tiene orientación.", 404);
      const { found: seen } = progress.shape,
        found = parse(seen, b.found, "No reconocimos tu avance.");
      return hint(c.dossier, openedBy(uid, c.id), found, b.direct === true);
    }
    if (action === "restart") {
      run("DELETE FROM opened WHERE uid=? AND caseid=?", uid, c.id);
      run("DELETE FROM progress WHERE uid=? AND caseid=?", uid, c.id);
    } else {
      const gate = String(b.gate),
        found = lock(c.dossier, openedBy(uid, c.id), gate);
      requireThat(found, "Ese sistema no está disponible.", 404);
      const { tries = 10, wait = 60 } = found,
        entry = limit("gate:" + [uid, c.id, gate], tries, wait * 1000),
        error = check(found, b);
      // Al gastar el último intento, la espera se cuenta completa desde ahora.
      const last = entry.count === tries;
      if (last) entry.until = Date.now() + wait * 1000;
      requireThat(
        !error,
        error + (found.digits ? ` (${entry.count}/${tries})` : ""),
        400,
        last ? wait : undefined,
      );
      run("INSERT OR IGNORE INTO opened VALUES(?,?,?)", uid, c.id, gate);
    }
    const { dossier, files } = forPlayer(uid, c);
    return { dossier, files };
  }
  if (action === "verdict" || action === "notes") {
    const c = openCase(uid, b.id);
    if (action === "verdict") {
      requireThat(!c.dossier, "Este caso se cierra con su informe final.");
      limit("verdict:" + uid, 10);
      if (c.trap && b.code === c.trap)
        return { outcome: "trap", text: c.falseEnding };
      if ((!c.solution || b.code === c.solution) && b.person === c.culprit)
        return { outcome: "won", text: c.truth };
      return {
        outcome: "retry",
        text: "Revisa las pruebas y la identidad de la persona responsable.",
      };
    }
    const [a, d] = [uid, String(b.friend)].sort();
    requireThat(
      c.category === "Cooperativo" &&
        one("SELECT 1 FROM links WHERE a=? AND b=? AND accepted=1", a, d),
      "Necesitan ser amigos y elegir un caso cooperativo.",
      403,
    );
    if (b.text !== undefined) {
      limit("notes:" + uid, 15);
      run(
        "INSERT INTO notes(a,b,author,caseid,body) VALUES(?,?,?,?,?)",
        a,
        d,
        uid,
        c.id,
        parse(note, b.text, "Escribe entre 1 y 1200 caracteres."),
      );
    }
    return all(
      "SELECT id,author,body FROM notes WHERE a=? AND b=? AND caseid=? ORDER BY id DESC LIMIT 60",
      a,
      d,
      c.id,
    ).reverse();
  }
  if (action === "admin" || action === "panel") {
    // Para el resto de las cuentas responde igual que una ruta inexistente.
    requireThat(user.owner === 1, "Ruta no disponible.", 404);
    if (action === "panel") {
      if (b.op === "mail") await panelMail(b);
      else if (b.op === "check") {
        const o = one(
          "SELECT * FROM orders WHERE id=? AND status='pending' AND token IS NOT NULL",
          String(b.id),
        );
        requireThat(o, "El pago ya no está pendiente.");
        const result = await bank.status(o.token);
        if (approved(o, result)) deliver(o.id, result);
        else
          requireThat(
            false,
            "Webpay no registra un pago aprobado para esta orden.",
          );
      } else panel(b);
      // Una devolución borra el código del sobre: la cuenta recibe otro.
      if (b.op === "refund") reserve();
      return panelData();
    }
    if (b.op === "save") {
      const parsed = schema.safeParse(b.data);
      if (!parsed.success) {
        const e = parsed.error.issues[0];
        requireThat(
          false,
          "Revisa " +
            (e.path.join(".") || "el expediente") +
            ". " +
            (e.code === "custom"
              ? e.message
              : "Falta un dato o el formato no es válido."),
        );
      }
      const c = parsed.data;
      const old = one("SELECT * FROM cases WHERE id=?", c.id);
      if (old) {
        requireThat(!old.published, "Retira la publicación antes de editar.");
        requireThat(
          b.revision === old.revision,
          "El identificador ya existe o hay cambios nuevos. Vuelve a abrir el borrador.",
          409,
        );
        run(
          "UPDATE cases SET content=?,revision=revision+1 WHERE id=?",
          JSON.stringify(c),
          c.id,
        );
      } else
        run(
          "INSERT INTO cases(id,content) VALUES(?,?)",
          c.id,
          JSON.stringify(c),
        );
      reserve();
    } else if (b.op === "publish" || b.op === "withdraw") {
      requireThat(
        run(
          "UPDATE cases SET published=?,revision=revision+1 WHERE id=? AND revision=?",
          Number(b.op === "publish"),
          String(b.id),
          Number(b.revision),
        ).changes,
        "El expediente cambió. Vuelve a cargar la lista.",
        409,
      );
    }
    return all("SELECT * FROM cases ORDER BY id").map((x) => {
      const data = JSON.parse(x.content),
        ready = filesOf(x.id);
      return {
        data,
        published: !!x.published,
        revision: x.revision,
        files: places(data).map((f) => ({ ...f, ...ready[f.slot] })),
      };
    });
  }
  requireThat(false, "Ruta no disponible.", 404);
}

const index = readFileSync("dist/index.html", "utf8").replace(
  "<head>",
  '<head><meta name="bc-service" content="online"><link rel="manifest" href="/app.webmanifest"><link rel="apple-touch-icon" href="/icon-192.png">',
);
const types = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
};
async function body(req, max) {
  let size = 0;
  const parts = [];
  for await (const chunk of req) {
    size += chunk.length;
    requireThat(size <= max, "Solicitud demasiado grande.", 413);
    parts.push(chunk);
  }
  return Buffer.concat(parts).toString();
}
function redirect(res, to) {
  res.writeHead(303, { Location: to });
  res.end();
}
// Rutas que abre el navegador al volver de Webpay, de Google o desde un correo.
async function visit(req, res, url, ip) {
  if (url.pathname === "/webpay/retorno") {
    limit("return:" + ip, 60);
    const data =
      req.method === "POST"
        ? new URLSearchParams(await body(req, 8192))
        : url.searchParams;
    const cancelled = data.get("TBK_TOKEN");
    const o = one(
      "SELECT * FROM orders WHERE token=?",
      cancelled || data.get("token_ws") || "",
    );
    let result = "anulado";
    if (o && cancelled)
      run(
        "UPDATE orders SET status='failed' WHERE id=? AND status='pending'",
        o.id,
      );
    else if (o) {
      const status =
        o.status === "pending"
          ? await settle(o).catch(() => "pending")
          : o.status;
      result =
        { paid: "aprobado", pending: "pendiente" }[status] ?? "rechazado";
      if (status === "paid" && o.kind === "kit") result = "sobre";
    }
    redirect(res, "/?pago=" + result + (o ? "&orden=" + o.id : ""));
    return true;
  }
  if (req.method !== "GET") return false;
  if (url.pathname.startsWith("/google")) {
    const back = origin + "/google/retorno",
      jar = secure ? "__Host-bc-google" : "bc_google",
      attributes =
        "; Path=/; HttpOnly; SameSite=Lax" + (secure ? "; Secure" : "");
    limit("access:" + ip, 40);
    if (url.pathname === "/google") {
      requireThat(google.ready, "Google aún no está configurado.", 503);
      // Google no acepta entrar dentro de una app: ella abre el navegador con este dato.
      const app = url.searchParams.get("app") ?? "";
      requireThat(!app || /^[0-9a-f]{64}$/.test(app), "Enlace inválido.");
      const { secret, url: to } = google.start(back);
      res.setHeader(
        "Set-Cookie",
        jar + "=" + secret + "." + app + attributes + "; Max-Age=600",
      );
      redirect(res, to);
      return true;
    }
    if (url.pathname !== "/google/retorno") return false;
    const [key, app] = (
      (req.headers.cookie || "")
        .split(";")
        .map((x) => x.trim())
        .find((x) => x.startsWith(jar + "=")) ?? ""
    )
      .slice(jar.length + 1)
      .split(".");
    res.setHeader("Set-Cookie", jar + "=" + attributes + "; Max-Age=0");
    try {
      const g = await google.finish(
        back,
        key,
        url.searchParams.get("code"),
        url.searchParams.get("state"),
      );
      const u = googleUser(g);
      if (app) {
        const ticket = random();
        tickets.set(encode(ticket), {
          uid: u.id,
          app,
          until: Date.now() + 120000,
        });
        const link = "cl.blackcypher.app://entrar?clave=" + ticket;
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Refresh", "0; url=" + link);
        res.end(
          `<!doctype html><html lang="es"><meta name="viewport" content="width=device-width"><title>Black Cypher</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:20px;text-align:center;background:#0a0a0b;color:#f4f1ea;font:17px/1.5 sans-serif;padding:24px"><p>Listo. Ya puedes volver a la app.</p><a style="background:#b3202c;color:#fff;padding:14px 22px;border-radius:10px;text-decoration:none" href="${link}">Volver a Black Cypher</a></body></html>`,
        );
        return true;
      }
      signIn(u, session(req), res);
      redirect(res, "/");
    } catch {
      redirect(res, "/?google=error");
    }
    return true;
  }
  if (url.pathname === "/baja") {
    const uid = url.searchParams.get("u") ?? "";
    const ok = url.searchParams.get("f") === sign(secret, "baja:" + uid);
    if (ok) run("UPDATE users SET marketing=0 WHERE id=?", uid);
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end(
      ok
        ? "Listo. No recibirás más novedades de Black Cypher."
        : "El enlace no es válido.",
    );
    return true;
  }
  return false;
}
function googleUser(g) {
  let u = one("SELECT * FROM users WHERE google=?", g.id);
  if (u) return u;
  u = one("SELECT * FROM users WHERE email=?", g.email);
  if (u) {
    // Alguien pudo registrar este correo sin ser su dueño: Google demuestra quién lo es,
    // así que una contraseña sin verificar y sus sesiones dejan de servir.
    if (!u.verified) {
      run("UPDATE users SET hash='' WHERE id=?", u.id);
      run("DELETE FROM sessions WHERE uid=?", u.id);
    }
    run("UPDATE users SET google=?,verified=1 WHERE id=?", g.id, u.id);
  } else {
    const name = suggest(g.name);
    run(
      "INSERT INTO users(id,email,name,alias,hash,google,verified,created) VALUES(?,?,?,?,'',?,1,?)",
      "BC-" + random(6).toUpperCase(),
      g.email,
      name,
      alias(name),
      g.id,
      Date.now(),
    );
    reserve();
  }
  return one("SELECT * FROM users WHERE google=?", g.id);
}
// Cada archivo vive en DATA_DIR/media con un nombre derivado del caso y su lugar.
const uploads = {
  "image/jpeg": "image",
  "image/png": "image",
  "image/webp": "image",
  "audio/mpeg": "audio",
  "audio/wav": "audio",
  "audio/x-wav": "audio",
  "audio/ogg": "audio",
  "audio/mp4": "audio",
  "audio/x-m4a": "audio",
  "video/mp4": "video",
  "video/webm": "video",
};
const largest = 200 * 1024 * 1024;
async function media(req, res, path) {
  const [, id, slot] =
    /^\/medios\/([\w-]{1,24})\/([\w-]{1,24})$/.exec(path) ?? [];
  const user = one(
    "SELECT u.* FROM users u JOIN sessions s ON u.id=s.uid WHERE s.token=? AND s.expires>?",
    session(req),
    Date.now(),
  );
  const missing = "Recurso no disponible.";
  requireThat(id && user, missing, 404);
  const file = resolve(root, "media", encode(id + "/" + slot));
  if (req.method === "PUT" || req.method === "DELETE") {
    requireThat(user.owner === 1, missing, 404);
    requireThat(
      req.headers.origin === origin,
      "Se requiere el origen autorizado.",
      403,
    );
    const row = one("SELECT content FROM cases WHERE id=?", id);
    const place =
      row && places(JSON.parse(row.content)).find((x) => x.slot === slot);
    requireThat(place, "El caso no tiene un lugar para ese archivo.", 404);
    if (req.method === "DELETE") {
      run("DELETE FROM files WHERE caseid=? AND slot=?", id, slot);
      rmSync(file, { force: true });
    } else {
      const type = req.headers["content-type"] ?? "",
        kind = uploads[type];
      // Una cámara de seguridad también puede ser una imagen fija.
      requireThat(
        kind === place.kind || (kind === "image" && place.kind === "video"),
        "Ese formato no sirve aquí. Usa JPG, PNG, WebP, MP3, WAV, OGG, M4A, MP4 o WebM.",
        415,
      );
      let size = 0;
      const partial = file + "." + random(4);
      try {
        await pipeline(
          req,
          async function* (parts) {
            for await (const part of parts) {
              size += part.length;
              requireThat(size <= largest, "El archivo supera 200 MB.", 413);
              yield part;
            }
          },
          createWriteStream(partial, { mode: 0o600 }),
        );
        requireThat(size, "El archivo está vacío.");
        renameSync(partial, file);
      } catch (error) {
        rmSync(partial, { force: true });
        throw error;
      }
      run(
        "INSERT INTO files VALUES(?,?,?,?,?) ON CONFLICT(caseid,slot) DO UPDATE SET type=excluded.type,size=excluded.size,stamp=excluded.stamp",
        id,
        slot,
        type,
        size,
        Date.now(),
      );
    }
    // Así quienes tienen la app abierta reciben el cambio.
    run("UPDATE cases SET revision=revision+1 WHERE id=?", id);
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end("true");
    return;
  }
  requireThat(["GET", "HEAD"].includes(req.method), "Método incorrecto.", 405);
  const f = one("SELECT * FROM files WHERE caseid=? AND slot=?", id, slot);
  requireThat(f, missing, 404);
  // La foto del catálogo la ve cualquiera que pueda ver la ficha del caso.
  const shown =
    slot === cover.slot &&
    one("SELECT 1 FROM cases WHERE id=? AND published=1", id);
  if (!user.owner && !shown)
    requireThat(
      places(forPlayer(user.id, openCase(user.id, id))).some(
        (x) => x.slot === slot,
      ),
      missing,
      404,
    );
  res.setHeader("Content-Type", f.type);
  res.setHeader("Cache-Control", "private, max-age=86400");
  res.setHeader("Accept-Ranges", "bytes");
  // iPhone solo reproduce audio y video si el servidor responde por tramos.
  const [, from, to] =
    /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "") ?? [];
  let start = 0,
    end = f.size - 1;
  if (from || to) {
    start = from ? Number(from) : Math.max(0, f.size - Number(to));
    if (from && to) end = Math.min(end, Number(to));
    if (start > end) {
      res.setHeader("Content-Range", "bytes */" + f.size);
      requireThat(false, missing, 416);
    }
    res.statusCode = 206;
    res.setHeader("Content-Range", `bytes ${start}-${end}/${f.size}`);
  }
  res.setHeader("Content-Length", end - start + 1);
  if (req.method === "HEAD") return void res.end();
  await pipeline(createReadStream(file, { start, end }), res).catch(() =>
    res.destroy(),
  );
}
createServer(async (req, res) => {
  if (secure) res.setHeader("Strict-Transport-Security", "max-age=31536000");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; media-src 'self' blob:; connect-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' " +
      (process.env.WEBPAY_URL ||
        "https://webpay3g.transbank.cl https://webpay3gint.transbank.cl"),
  );
  try {
    const url = new URL(req.url, origin),
      path = url.pathname;
    // Lo consulta el alojamiento, que no siempre usa el dominio público.
    if (path === "/salud") return void res.end("ok");
    requireThat(
      req.headers.host === new URL(origin).host,
      "Dominio no autorizado.",
      403,
    );
    // TRUST_PROXY=1 usa X-Real-IP; también acepta el nombre del encabezado que escribe el proxy.
    const proxy = process.env.TRUST_PROXY;
    const ip =
      (secure &&
        proxy &&
        req.headers[proxy === "1" ? "x-real-ip" : proxy.toLowerCase()]) ||
      req.socket.remoteAddress;
    if (path.startsWith("/api/")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      requireThat(
        req.method === "POST" &&
          req.headers.origin === origin &&
          req.headers["content-type"]?.startsWith("application/json"),
        "Se requiere el origen autorizado.",
        403,
      );
      limit("global:" + ip, 1200);
      const action = path.slice(5);
      const raw = await body(
        req,
        { admin: 4000000, panel: 65536, save: 131072, hint: 32768 }[action] ??
          8192,
      );
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        requireThat(false, "Formato JSON inválido.");
      }
      requireThat(data && typeof data === "object", "Faltan datos.");
      const result = await api(action, req, res, data, ip);
      res.end(JSON.stringify(result));
      return;
    }
    if (path.startsWith("/medios/")) {
      limit("global:" + ip, 1200);
      return await media(req, res, path);
    }
    if (await visit(req, res, url, ip)) return;
    requireThat(
      req.method === "GET" || req.method === "HEAD",
      "Método incorrecto.",
      405,
    );
    if (["/", "/index.html", "/terminos", "/privacidad"].includes(path)) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(index);
      return;
    }
    if (
      /^\/panel(\/assets\/[a-zA-Z0-9._-]+)?$/.test(path) &&
      one(
        "SELECT 1 FROM sessions s JOIN users u ON u.id=s.uid WHERE s.token=? AND s.expires>? AND u.owner=1",
        session(req),
        Date.now(),
      )
    ) {
      const file = path === "/panel" ? "/panel/panel.html" : path;
      res.setHeader(
        "Content-Type",
        types[extname(file)] ?? "text/html; charset=utf-8",
      );
      res.end(readFileSync("dist" + file));
      return;
    }
    const type = types[extname(path)];
    requireThat(
      type && /^\/(assets\/)?[a-zA-Z0-9._-]+$/.test(path),
      "Recurso no disponible.",
      404,
    );
    res.setHeader("Content-Type", type);
    res.end(readFileSync("dist" + path));
  } catch (e) {
    res.statusCode = e.status || (e.code === "ENOENT" ? 404 : 500);
    res.end(
      JSON.stringify({
        error: e.status ? e.message : "No se pudo completar la operación.",
        wait: e.wait,
      }),
    );
  }
}).listen(port, host, async () => {
  console.log("Black Cypher · " + origin);
  if (
    process.platform === "win32" &&
    process.argv[2] === "open" &&
    origin === "http://127.0.0.1:3180"
  ) {
    const { spawn } = await import("node:child_process");
    const browser = spawn("explorer.exe", [origin], {
      detached: true,
      stdio: "ignore",
    });
    browser.on("error", () => console.log("Abre el enlace en tu navegador."));
    browser.unref();
  }
});
