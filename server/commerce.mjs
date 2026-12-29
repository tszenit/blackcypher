// Precios, promociones, Webpay Plus, Google y correo. Las claves llegan solo por variables de entorno.
import { createHash, createHmac, randomBytes } from "node:crypto";

export const TERMS = 2;
const env = process.env;

// Una sola promoción general a la vez: la que termina antes y, si empatan, la más nueva. Los cupones siguen aparte.
export function inForce(promos, now) {
  const live = promos.filter(
    (p) => p.active && p.starts <= now && now < p.ends,
  );
  const [top] = live
    .filter((p) => !p.coupon)
    .sort((a, b) => a.ends - b.ends || b.id - a.id);
  return live.filter((p) => p.coupon || p === top);
}

// Solo es gratis para todos si no se vende de ninguna forma.
export const free = (c) => !c.price && !c.kitPrice;
// Precio final de un caso. También la usa tests/recorrido.mjs: debe seguir siendo autónoma.
export function priceOf(c, kind, promos, now, coupon = "") {
  const base = (kind === "kit" ? c.kitPrice : c.price) ?? 0;
  let total = base,
    promo = "";
  for (const p of promos) {
    if (!p.active || now < p.starts || now >= p.ends) continue;
    if (p.kind !== "all" && p.kind !== kind) continue;
    if (p.cases.length && !p.cases.includes(c.id)) continue;
    if (p.coupon && p.coupon !== coupon.trim().toUpperCase()) continue;
    const value =
      p.type === "percent"
        ? Math.round(base * (1 - p.value / 100))
        : p.type === "amount"
          ? base - p.value
          : p.type === "price"
            ? p.value
            : base;
    if (value < total) {
      // Webpay no acepta montos entre $1 y $49.
      total = value <= 0 ? 0 : Math.max(50, value);
      promo = p.name;
    }
  }
  return { base, total: Math.min(base, total), promo };
}

const abort = (message, status = 502) => {
  throw Object.assign(Error(message), { status });
};
async function call(url, options) {
  let res;
  try {
    res = await fetch(url, { ...options, signal: AbortSignal.timeout(20000) });
  } catch {
    abort("No pudimos comunicarnos con el proveedor. Inténtalo de nuevo.");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error("Proveedor", new URL(url).host, res.status);
    abort("El proveedor rechazó la operación. Inténtalo de nuevo.");
  }
  return body;
}
const json = { "Content-Type": "application/json" };

// Webpay Plus REST 1.2. El ambiente de integración usa las credenciales públicas de Transbank
// y nunca se activa solo en un servidor público, porque sus tarjetas de prueba no cobran.
export function webpay(local) {
  const mode = env.WEBPAY_ENV || (local ? "integration" : "");
  const live = mode === "production";
  if (live && !(env.WEBPAY_CODE && env.WEBPAY_KEY))
    throw Error("Configura WEBPAY_CODE y WEBPAY_KEY.");
  const base =
    (env.WEBPAY_URL ||
      (live
        ? "https://webpay3g.transbank.cl"
        : "https://webpay3gint.transbank.cl")) +
    "/rswebpaytransaction/api/webpay/v1.2/transactions";
  const headers = {
    ...json,
    "Tbk-Api-Key-Id": live ? env.WEBPAY_CODE : "597055555532",
    "Tbk-Api-Key-Secret": live
      ? env.WEBPAY_KEY
      : "579B532A7440BB0C9079DED94D31EA1615BACEB56610332264630D42D0A36B1C",
  };
  return {
    mode: live || mode === "integration" ? mode : "",
    create: (order, amount, back) =>
      call(base, {
        method: "POST",
        headers,
        body: JSON.stringify({
          buy_order: order,
          session_id: randomBytes(12).toString("hex"),
          amount,
          return_url: back,
        }),
      }),
    commit: (token) =>
      call(base + "/" + encodeURIComponent(token), { method: "PUT", headers }),
    status: (token) =>
      call(base + "/" + encodeURIComponent(token), { headers }),
  };
}

// Correo por la API de Resend. Hasta 100 mensajes por llamada.
export const mailer = {
  ready: !!(env.MAIL_KEY && env.MAIL_FROM),
  async send(messages) {
    if (!this.ready) abort("El correo todavía no está configurado.", 503);
    let sent = 0;
    for (let i = 0; i < messages.length; i += 100) {
      const group = messages.slice(i, i + 100);
      try {
        await call(env.MAIL_URL || "https://api.resend.com/emails/batch", {
          method: "POST",
          headers: { ...json, Authorization: "Bearer " + env.MAIL_KEY },
          body: JSON.stringify(
            group.map((m) => ({
              from: env.MAIL_FROM,
              to: [m.to],
              subject: m.subject,
              text: m.text,
              html: letter(m.text),
              headers: m.leave
                ? { "List-Unsubscribe": "<" + m.leave + ">" }
                : undefined,
            })),
          ),
        });
      } catch (error) {
        if (!sent) throw error;
        break;
      }
      sent += group.length;
    }
    return sent;
  },
};
const escape = (s) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const letter = (text) =>
  '<div style="background:#0a0a0b;padding:28px"><div style="max-width:560px;margin:auto;background:#181715;border:1px solid #6b5836;border-radius:14px;padding:28px;color:#f4efe6;font:16px/1.6 Arial,sans-serif"><p style="color:#e0bb78;font-weight:bold;letter-spacing:.12em">BLACK CYPHER</p>' +
  escape(text)
    .replace(
      /https?:\/\/[^\s<]+/g,
      (u) => '<a style="color:#e0bb78" href="' + u + '">' + u + "</a>",
    )
    .replaceAll("\n", "<br>") +
  "</div></div>";

export const sign = (secret, text) =>
  createHmac("sha256", secret).update(text).digest("base64url");

// Google OpenID Connect con código, PKCE y nonce.
export const google = {
  ready: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
  start(back) {
    const secret = randomBytes(32).toString("base64url");
    const hash = createHash("sha256").update(secret).digest("base64url");
    return {
      secret,
      url:
        "https://accounts.google.com/o/oauth2/v2/auth?" +
        new URLSearchParams({
          client_id: env.GOOGLE_CLIENT_ID,
          redirect_uri: back,
          response_type: "code",
          scope: "openid email profile",
          state: hash,
          nonce: hash,
          code_challenge: hash,
          code_challenge_method: "S256",
          prompt: "select_account",
        }),
    };
  },
  async finish(back, secret, code, state) {
    const hash = createHash("sha256").update(secret).digest("base64url");
    if (!secret || !code || state !== hash)
      abort("El ingreso con Google venció. Inténtalo de nuevo.", 400);
    const { id_token: token } = await call(
      env.GOOGLE_TOKEN_URL || "https://oauth2.googleapis.com/token",
      {
        method: "POST",
        body: new URLSearchParams({
          client_id: env.GOOGLE_CLIENT_ID,
          client_secret: env.GOOGLE_CLIENT_SECRET,
          redirect_uri: back,
          grant_type: "authorization_code",
          code,
          code_verifier: secret,
        }),
      },
    );
    // El token llega directo de Google por TLS: basta validar sus datos.
    const p = JSON.parse(
      Buffer.from(String(token).split(".")[1] ?? "", "base64url").toString() ||
        "{}",
    );
    if (
      p.aud !== env.GOOGLE_CLIENT_ID ||
      !["https://accounts.google.com", "accounts.google.com"].includes(p.iss) ||
      p.nonce !== hash ||
      !(p.exp * 1000 > Date.now()) ||
      p.email_verified !== true
    )
      abort("Google no confirmó esta cuenta.", 401);
    return { id: p.sub, email: p.email.toLowerCase(), name: p.name || "" };
  },
};
