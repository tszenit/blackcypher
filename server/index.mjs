import { DatabaseSync } from "node:sqlite";
import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { createServer } from "node:http";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve, extname } from "node:path";
import { schema, email, password, display, note } from "./schema.mjs";

const root = resolve(process.env.DATA_DIR || "private");
mkdirSync(root, { recursive: true, mode: 0o700 });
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
`);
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
const origin = process.env.APP_ORIGIN || "http://127.0.0.1:" + port;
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
function requireThat(ok, message, status = 400) {
  if (!ok) throw Object.assign(Error(message), { status });
}
function parse(validator, input, message) {
  const r = validator.safeParse(input);
  requireThat(r.success, message);
  return r.data;
}
const limits = new Map();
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
  );
}
setInterval(() => {
  for (const [k, v] of limits) if (v.until < Date.now()) limits.delete(k);
  run("DELETE FROM sessions WHERE expires<=?", Date.now());
}, 60000).unref();
const profile = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  owner: !!u.owner,
});
async function api(action, req, res, b, ip) {
  const session = encode(
    (req.headers.cookie || "")
      .split(";")
      .map((x) => x.trim())
      .find((x) => x.startsWith(cookie + "="))
      ?.slice(cookie.length + 1) || "",
  );
  const user = one(
    "SELECT users.* FROM users JOIN sessions ON users.id=sessions.uid WHERE token=? AND expires>?",
    session,
    Date.now(),
  );
  const issue = (u) => {
    const key = u ? random() : "";
    run("DELETE FROM sessions WHERE token=?", session);
    if (u)
      run(
        "INSERT INTO sessions VALUES(?,?,?)",
        encode(key),
        u.id,
        Date.now() + 604800000,
      );
    res.setHeader(
      "Set-Cookie",
      cookie +
        "=" +
        key +
        "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
        (u ? 604800 : 0) +
        (secure ? "; Secure" : ""),
    );
    return u ? profile(u) : null;
  };
  if (action === "session") return user ? profile(user) : null;
  if (action === "logout") return issue(null);
  if (action === "register" || action === "login") {
    limit("access:" + ip, 40);
    const addr = parse(email, b.email, "Revisa el formato del correo.");
    limit("email:" + addr, 10, 300000);
    let u = one("SELECT * FROM users WHERE email=?", addr);
    if (action === "register") {
      requireThat(!u, "Este correo ya está registrado. Inicia sesión.", 409);
      const name = parse(display, b.name, "Escribe tu nombre.");
      const secret = await hash(
        parse(password, b.password, "Usa entre 10 y 128 caracteres."),
      );
      const id = "BC-" + random(6).toUpperCase();
      requireThat(
        run(
          "INSERT INTO users(id,email,name,hash) VALUES(?,?,?,?) ON CONFLICT(email) DO NOTHING",
          id,
          addr,
          name,
          secret,
        ).changes,
        "Este correo ya está registrado. Inicia sesión.",
        409,
      );
      u = one("SELECT * FROM users WHERE id=?", id);
    } else {
      requireThat(
        u,
        "No hay una cuenta con ese correo. Puedes crear una.",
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
    requireThat(
      await valid(b.old, user.hash),
      "La contraseña actual es incorrecta.",
    );
    if (action === "delete") {
      requireThat(!user.owner, "La cuenta administradora está protegida.", 403);
      requireThat(b.confirm === "ELIMINAR", "Escribe ELIMINAR.");
      requireThat(
        run("DELETE FROM users WHERE id=? AND hash=?", uid, user.hash).changes,
        "Inicia sesión nuevamente.",
      );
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
  if (action === "catalog")
    return all("SELECT content FROM cases WHERE published=1 ORDER BY id").map(
      (row) => {
        const { solution, trap, truth, falseEnding, culprit, ...c } =
          JSON.parse(row.content);
        return { ...c, available: true };
      },
    );
  if (action === "verdict" || action === "notes") {
    const row = one(
      "SELECT content FROM cases WHERE published=1 AND id=?",
      String(b.id),
    );
    requireThat(row, "El caso ya no está disponible.", 404);
    const c = JSON.parse(row.content);
    if (action === "verdict") {
      limit("verdict:" + uid, 10);
      if (b.code === c.trap) return { outcome: "trap", text: c.falseEnding };
      if (b.code === c.solution && b.person === c.culprit)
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
  if (action === "admin") {
    requireThat(
      user.owner === 1,
      "Solo el propietario puede gestionar los casos.",
      403,
    );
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
    return all("SELECT * FROM cases ORDER BY id").map((x) => ({
      data: JSON.parse(x.content),
      published: !!x.published,
      revision: x.revision,
    }));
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
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
};
createServer(async (req, res) => {
  if (secure) res.setHeader("Strict-Transport-Security", "max-age=31536000");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; connect-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  );
  try {
    const path = req.url;
    requireThat(
      req.headers.host === new URL(origin).host,
      "Dominio no autorizado.",
      403,
    );
    if (path.startsWith("/api/")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      requireThat(
        req.method === "POST" &&
          req.headers.origin === origin &&
          req.headers["content-type"]?.startsWith("application/json"),
        "Se requiere el origen autorizado.",
        403,
      );
      const ip =
        secure && process.env.TRUST_PROXY === "1" && req.headers["x-real-ip"]
          ? req.headers["x-real-ip"]
          : req.socket.remoteAddress;
      limit("global:" + ip, 1200);
      const action = path.slice(5);
      let size = 0,
        parts = [];
      for await (const chunk of req) {
        size += chunk.length;
        requireThat(
          size <= (action === "admin" ? 4000000 : 8192),
          "Solicitud demasiado grande.",
          413,
        );
        parts.push(chunk);
      }
      let data;
      try {
        data = JSON.parse(Buffer.concat(parts).toString());
      } catch {
        requireThat(false, "Formato JSON inválido.");
      }
      requireThat(data && typeof data === "object", "Faltan datos.");
      const result = await api(action, req, res, data, ip);
      res.end(JSON.stringify(result));
      return;
    }
    requireThat(
      req.method === "GET" || req.method === "HEAD",
      "Método incorrecto.",
      405,
    );
    if (path === "/" || path === "/index.html") {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(index);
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
