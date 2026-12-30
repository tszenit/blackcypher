import assert from "node:assert/strict";
// Genera test-results/Black-Cypher-recorrido.html para revisar todas las pantallas sin servidor.
// El expediente es efímero: vive solo en este archivo y nunca entra en la aplicación.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { alias, schema } from "../server/schema.mjs";
import { inline } from "../scripts/portable.mjs";
import { inForce, priceOf } from "../server/commerce.mjs";
import { dossier } from "./muestra.mjs";

const evidence =
  "La cerradura del archivo se abrió a las 21:40 con la tarjeta del guardia, Iván Rojas. A esa hora él declaró estar en la entrada.";
const sample = schema.parse({
  id: "01",
  level: "Alto",
  hours: "2–3 hrs",
  title: "Recorrido de prueba",
  category: "Cooperativo",
  cover: "letter",
  summary:
    "Falta un acta en el archivo municipal. Este expediente es de prueba y sirve para recorrer la aplicación.",
  keyword: "FARO",
  pin: "427",
  culprit: "Iván Rojas",
  solution: "7314",
  trap: "1190",
  truth:
    "Iván retiró el acta y dejó una copia. El registro de su tarjeta lo contradice.",
  falseEnding:
    "El código venía de una copia sin firma. Busca el folio original.",
  plan: "M4 4H616V404H4ZM4 202H120M160 202H460M500 202H616M300 4V202M300 260V404M190 202V330H240M365 202V330H470V202",
  rooms: [
    { name: "Archivo", x: 23, y: 24, text: evidence },
    {
      name: "Oficina",
      x: 74,
      y: 24,
      text: "Hay una nota en la mesa. «Acceso remoto · FARO».",
    },
    {
      name: "Recepción",
      x: 16,
      y: 74,
      text: "El número 1190 aparece en una copia sin firma.",
    },
  ],
  base: [
    {
      title: "Informe inicial",
      text: "Falta un acta. Identifica al responsable y recupera el folio original.",
      plan: true,
    },
  ],
  docs: [
    { title: "Acta de inspección", text: evidence },
    {
      title: "Turnos de la noche",
      text: "Marta Soto · 20:00 a 21:00\nIván Rojas · 20:00 a 02:00\nPaula Díaz · 21:00 a 23:00",
    },
    {
      title: "Grabación recuperada",
      secret: true,
      text: "La cinta está invertida. Reprodúcela en reversa para obtener el PIN.",
    },
  ],
  suspects: [
    {
      name: "Marta Soto",
      role: "Archivera",
      story: "Me fui a las nueve. El acta estaba en su lugar.",
    },
    {
      name: "Iván Rojas",
      role: "Guardia",
      story: "Estuve toda la noche en la entrada.",
    },
    {
      name: "Paula Díaz",
      role: "Secretaria",
      story: "Escuché una puerta, pero no vi a nadie.",
    },
    {
      name: "Tomás Vera",
      role: "Técnico",
      story: "Revisé las cámaras y me fui temprano.",
    },
  ],
  tracks: [
    { name: "Llamada de recepción.wav" },
    { name: "Registro dañado.wav", reverse: "Clave de escritorio · 427" },
  ],
  cameras: [
    { name: "CAM-01 · Oficina", photo: "office" },
    { name: "CAM-02 · Archivo", photo: "room" },
  ],
  desktop: {
    Correo: "Comprueba el acta de inspección antes de emitir el veredicto.",
    Papelera: "Copia sin validar · 1190",
    Documentos: evidence,
    "Informe original": "Folio validado · 7314",
  },
});

// Segundo expediente: pagado, con secciones propias y sin terminal ni audios.
const paid = schema.parse({
  id: "02",
  level: "Medio",
  hours: "1–2 hrs",
  title: "Cartas de prueba",
  category: "Desaparición",
  cover: "tower",
  summary:
    "Otro expediente de prueba, con una estructura distinta. Pide su precio para recorrer la compra.",
  price: 9990,
  kitPrice: 19990,
  culprit: "Elena Ríos",
  truth: "Elena escribió las tres cartas. La tinta es la misma.",
  base: [{ title: "Informe", text: "Llegaron tres cartas sin firma." }],
  suspects: [
    { name: "Elena Ríos", role: "Vecina", story: "Nunca escribí una carta." },
    { name: "Hugo Mena", role: "Cartero", story: "Solo las entregué." },
  ],
  sections: [
    {
      kind: "Documentos",
      title: "Cartas",
      docs: [
        { title: "Primera carta", text: "Tinta azul. Sin fecha." },
        { title: "Segunda carta", text: "Tinta azul. Matasellos del lunes." },
      ],
    },
    {
      kind: "Documentos",
      title: "Peritajes",
      docs: [
        {
          title: "Análisis de tinta",
          text: "La tinta coincide con un lápiz hallado en casa de Elena Ríos.",
        },
      ],
    },
    { kind: "Sospechosos", title: "Testigos" },
  ],
});

// Se ejecuta en el navegador y responde en memoria lo que respondería el servidor.
function simulate(
  samples,
  files,
  priceOf,
  inForce,
  rules,
  alias,
  only,
  preview,
  extend,
) {
  const key = "bc-prueba.2";
  // La app de prueba se instala de verdad: imprime, no trae amigos ficticios y recuerda.
  const native = !!document.querySelector('meta[name="bc-app"]');
  const rows = samples.map((data) => ({ data, published: true, revision: 1 }));
  const now = Date.now(),
    fail = (text) => {
      throw Error(text);
    };
  const store = {
    settings: {
      business: "Empresa de prueba",
      rut: "11.111.111-1",
      address: "Dirección de prueba",
      contact: "contacto@example.org",
      shipping: 3500,
      banner: "",
    },
    promos:
      native || preview
        ? []
        : [
            {
              id: 1,
              name: "Año Nuevo",
              type: "percent",
              value: 20,
              kind: "all",
              cases: [],
              coupon: "",
              theme: "anio-nuevo",
              banner:
                "Parte el año con un caso pendiente. Elige el tuyo, junta a tu gente y descubran quién miente.",
              starts: now - 86400000,
              ends: now + 864000000,
              active: true,
            },
            {
              id: 2,
              name: "San Valentín",
              type: "percent",
              value: 15,
              kind: "kit",
              cases: [],
              coupon: "",
              theme: "san-valentin",
              banner: "Un caso para resolver de a dos",
              starts: now - 3600000,
              ends: now + 45 * 86400000,
              active: true,
            },
          ],
  };
  // Donde el visor permite guardar, el avance sobrevive al cierre.
  let kept = { accounts: {}, current: "" };
  try {
    localStorage.removeItem("bc-prueba");
    kept = JSON.parse(localStorage.getItem(key)) ?? kept;
  } catch {}
  const tries = {};
  const keep = () => {
    // Sin cifrado disponible la cuenta no se escribe en el equipo.
    if (!crypto.subtle) return;
    try {
      localStorage.setItem(key, JSON.stringify(kept));
    } catch {}
  };
  const account = (name, email, extra) => ({
    id:
      "BC-" +
      [...crypto.getRandomValues(new Uint8Array(6))]
        .map((n) => n.toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase(),
    name,
    email,
    terms: true,
    password: true,
    owned: [],
    opened: {},
    progress: {},
    ...extra,
  });
  // Los archivos de revisión entran directo; la app instalada pide crear una cuenta.
  if (preview && !kept.current) {
    kept.current = "vista previa";
    kept.accounts[kept.current] ??= account("Vista previa", kept.current);
  }
  const me = () => kept.accounts[kept.current];
  const profile = () => {
    const { hash, salt, owned, opened, progress, ...user } = me() ?? {};
    return user.id ? user : null;
  };
  const derive = async (password, salt) => {
    if (!crypto.subtle) return password;
    const raw = new TextEncoder().encode(password),
      base = await crypto.subtle.importKey("raw", raw, "PBKDF2", false, [
        "deriveBits",
      ]);
    const bits = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        iterations: 600000,
        salt: new TextEncoder().encode(salt),
      },
      base,
      256,
    );
    return btoa(String.fromCharCode(...new Uint8Array(bits)));
  };
  const seal = async (user, password) => {
    user.salt = crypto.getRandomValues(new Uint32Array(4)).join("-");
    user.hash = await derive(password, user.salt);
  };
  const prove = async (user, password) => {
    if (user.hash !== (await derive(password, user.salt)))
      fail("La contraseña es incorrecta. Inténtalo de nuevo.");
  };
  const opened = (id) => new Set(me().opened[id]);
  const forPlayer = (c) =>
    c.dossier
      ? {
          ...c,
          dossier: rules.visible(c.dossier, opened(c.id)),
          files: files[c.id] ?? {},
        }
      : c;
  const top = () => inForce(store.promos, Date.now()).find((p) => !p.coupon);
  const quote = (b) => {
    const c = rows.find((r) => r.data.id === b.id).data,
      kit = b.kind === "kit",
      q = priceOf(
        c,
        kit ? "kit" : "digital",
        inForce(store.promos, Date.now()),
        Date.now(),
        b.coupon,
      ),
      delivery = kit ? store.settings.shipping : 0;
    return { ...q, delivery, total: q.total + delivery };
  };
  // La app instalada de prueba no vende: dice con qué cuenta se entró y cuál hace falta.
  const closed = () =>
    `Entraste con ${me().email}. Esta app de prueba todavía no vende: el caso se abre solo con la cuenta autorizada.`;
  let friends = native
    ? []
    : [
        { id: "BC-LUZ", name: "Luz", state: "friend" },
        { id: "BC-MAX", name: "Max", state: "received" },
      ];
  const notes = [
    { id: 1, author: "BC-LUZ", body: "Revisa la hora de la cerradura." },
  ];
  const actions = {
    session: profile,
    logout() {
      kept.current = "";
      return null;
    },
    async login(b) {
      const user = kept.accounts[b.email];
      if (!user) fail("No hay una cuenta con ese correo. Puedes crear una.");
      await prove(user, b.password);
      kept.current = b.email;
      return profile();
    },
    async register(b) {
      const name = b.name.trim();
      if (!/^[\p{L}\p{N}][\p{L}\p{N} ._-]{2,19}$/u.test(name))
        fail("Usa entre 3 y 20 letras o números en tu nombre de usuario.");
      if (kept.accounts[b.email])
        fail("Este correo ya está registrado. Inicia sesión.");
      if (
        Object.values(kept.accounts).some((a) => alias(a.name) === alias(name))
      )
        fail("Ese nombre de usuario ya existe. Elige otro.");
      const user = account(name, b.email, { marketing: b.marketing });
      await seal(user, b.password);
      kept.accounts[b.email] = user;
      kept.current = b.email;
      return profile();
    },
    async password(b) {
      await prove(me(), b.old);
      await seal(me(), b.password);
      return profile();
    },
    async delete(b) {
      await prove(me(), b.old);
      delete kept.accounts[kept.current];
      kept.current = "";
      return null;
    },
    catalog: () =>
      rows
        .filter((r) => r.published)
        .map(({ data: c }) => ({
          ...forPlayer(c),
          photo: files[c.id]?.portada?.url,
          progress: me().progress[c.id],
          hasCode: !!c.solution,
          available:
            preview ||
            me().email === only ||
            !(c.price || c.kitPrice) ||
            me().owned.includes(c.id),
          waiting: !!me().boxes?.includes(c.id),
          offers: {
            digital: priceOf(
              c,
              "digital",
              inForce(store.promos, Date.now()),
              Date.now(),
            ),
            kit: priceOf(
              c,
              "kit",
              inForce(store.promos, Date.now()),
              Date.now(),
            ),
          },
        })),
    config: () => ({
      ...store.settings,
      version: JSON.stringify([
        top(),
        rows.map((r) => [r.published, r.data]),
        files,
      ]),
      promo: top() ? { ...top(), some: top().cases.length > 0 } : null,
      theme: top()?.theme ?? "",
      banner:
        (native && me() && !preview && me().email !== only && closed()) ||
        top()?.banner ||
        store.settings.banner,
      google: false,
      mail: false,
      webpay: "integration",
    }),
    preferences(b) {
      Object.assign(me(), b);
      return profile();
    },
    purchases: () => [],
    redeem(b) {
      if (b.code !== "FAR27-K9XMW" || native)
        fail("El código no existe o ya se usó.");
      me().owned.push("02");
      return true;
    },
    play(b) {
      me().boxes = me().boxes.filter((id) => id !== b.id);
      me().owned.push(b.id);
      return true;
    },
    quote(b) {
      if (native && !preview) fail(closed());
      return quote(b);
    },
    // El recorrido no cobra: entrega de inmediato para poder ver el antes y el después.
    buy(b) {
      (b.kind === "kit" ? (me().boxes ??= []) : me().owned).push(b.id);
      return { done: true };
    },
    unlock(b) {
      const { dossier } = rows.find((r) => r.data.id === b.id).data,
        gate = rules.lock(dossier, opened(b.id), b.gate);
      if (!gate) fail("Ese sistema no está disponible.");
      const error = rules.check(gate, b);
      if (error && gate.digits) {
        const used = (tries[b.gate] = ((tries[b.gate] ?? 0) % gate.tries) + 1);
        throw Object.assign(Error(`${error} (${used}/${gate.tries})`), {
          wait: used === gate.tries ? gate.wait : undefined,
        });
      }
      if (error) fail(error);
      me().opened[b.id] = [...opened(b.id).add(b.gate)];
      return { dossier: rules.visible(dossier, opened(b.id)) };
    },
    restart(b) {
      const { dossier } = rows.find((r) => r.data.id === b.id).data;
      delete me().opened[b.id];
      delete me().progress[b.id];
      return { dossier: rules.visible(dossier, opened(b.id)) };
    },
    save(b) {
      const saved = Date.now();
      me().progress[b.id] = { ...b.data, saved };
      return { saved, merged: false, data: b.data };
    },
    hint: (b) =>
      rules.hint(
        rows.find((r) => r.data.id === b.id).data.dossier,
        opened(b.id),
        b.found,
        b.direct,
      ),
    verdict(b) {
      const c = rows.find((r) => r.data.id === b.id).data;
      if (c.trap && b.code === c.trap)
        return { outcome: "trap", text: c.falseEnding };
      if ((!c.solution || b.code === c.solution) && b.person === c.culprit)
        return { outcome: "won", text: c.truth };
      return {
        outcome: "retry",
        text: "Revisa las pruebas y la identidad de la persona responsable.",
      };
    },
    friends(b) {
      if (b.op === "accept")
        friends.find((f) => f.id === b.id).state = "friend";
      if (b.op === "remove") friends = friends.filter((f) => f.id !== b.id);
      if (b.op === "invite")
        friends.push({ id: b.id, name: "Invitación", state: "sent" });
      return friends.map((f) => ({ ...f }));
    },
    notes(b) {
      if (b.text)
        notes.push({ id: notes.length + 1, author: me().id, body: b.text });
      return [...notes];
    },
  };
  // Lo que se avisa sobre la página cuando el visor no puede hacer algo.
  const notice = (text) => {
    const note = document.createElement("p");
    note.role = "status";
    note.textContent = text;
    note.style.cssText =
      "position:sticky;bottom:0;padding:14px;border-radius:8px;background:#132238;color:#fff";
    (document.querySelector("dialog[open]") ?? document.body).append(note);
    setTimeout(() => note.remove(), 9000);
  };
  const ready = extend?.(actions, {
    rows,
    store,
    top,
    fail,
    files,
    rules,
    notice,
  });
  // Los visores restringidos bloquean el envío de formularios: el clic lo reemplaza.
  document.addEventListener("click", (e) => {
    const send = e.target.closest?.('button[type="submit"]');
    if (e.defaultPrevented || !send?.form) return;
    e.preventDefault();
    if (send.form.noValidate || send.form.reportValidity())
      send.form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
  });
  // El visor ignora la impresión en silencio: aquí se avisa.
  if (!native)
    window.print = () =>
      notice(
        "Este recorrido no puede imprimir. En la app se abre la impresora de tu equipo, que también guarda en PDF.",
      );
  const real = window.fetch.bind(window);
  // El visor tampoco deja leer un archivo recién subido por su dirección.
  const blobs = new Map();
  window.fetch = async (url, options) => {
    await ready;
    if (blobs.has(url)) return new Response(blobs.get(url));
    if (String(url).startsWith("/medios/") && actions.media) {
      const [, , id, slot] = url.split("/");
      await actions.media(id, slot, options.body);
      if (options.body) blobs.set(files[id][slot].url, options.body);
      return new Response("true");
    }
    if (!String(url).startsWith("/api/")) return real(url, options);
    try {
      const run = actions[String(url).slice(5)];
      const answer = JSON.stringify(await run(JSON.parse(options.body)));
      keep();
      await actions.keep?.();
      return new Response(answer);
    } catch (error) {
      return new Response(
        JSON.stringify({ error: error.message, wait: error.wait }),
        {
          status: 400,
        },
      );
    }
  };
}

// Solo el archivo privado lleva el panel: el recorrido para clientes no lo contiene.
// Guarda en el equipo (IndexedDB) lo que el dueño sube y cambia.
function manage(actions, { rows, store, top, fail, files, rules, notice }) {
  Object.assign(store, { orders: [], codes: [], mails: [], users: [] });
  const open = new Promise((ok) => {
    try {
      const ask = indexedDB.open("bc-creador", 1);
      ask.onupgradeneeded = () => ask.result.createObjectStore("datos");
      ask.onsuccess = () => ok(ask.result);
      ask.onerror = () => ok(null);
    } catch {
      ok(null);
    }
  });
  const put = async (name, value) => {
    const base = await open;
    if (!base) return false;
    return new Promise((ok, no) => {
      const work = base.transaction("datos", "readwrite");
      work.objectStore("datos").put(value, name);
      work.oncomplete = () => ok(true);
      work.onabort = work.onerror = () =>
        no(Error("No queda espacio en este equipo para guardar el archivo."));
    });
  };
  async function load() {
    const base = await open;
    if (!base) return;
    navigator.storage?.persist?.().catch(() => {});
    const box = base.transaction("datos").objectStore("datos"),
      all = (ask) =>
        new Promise((ok) => (ask.onsuccess = () => ok(ask.result)));
    const [names, values] = await Promise.all([
      all(box.getAllKeys()),
      all(box.getAll()),
    ]);
    names.forEach((name, i) => {
      const value = values[i];
      if (name === "estado") {
        Object.assign(store, value.store);
        for (const [id, change] of Object.entries(value.cases)) {
          const row = rows.find((r) => r.data.id === id);
          if (change.data) {
            if (row) row.data = change.data;
            else rows.push({ data: change.data, revision: 1 });
          }
          const now = rows.find((r) => r.data.id === id);
          if (!now) continue;
          Object.assign(now, { edited: !!change.data }, change.row);
          Object.assign(now.data, change.prices);
        }
        return;
      }
      const [id, slot] = name.split("/"),
        list = (files[id] ??= {});
      if (value)
        list[slot] = {
          url: URL.createObjectURL(new Blob([value.bytes], value)),
          type: value.type,
        };
      else delete list[slot];
    });
  }
  Object.assign(actions, {
    // Los cambios se guardan aparte del caso que trae la app, para poder actualizarlo.
    keep: () =>
      put("estado", {
        store: { settings: store.settings, promos: store.promos },
        cases: Object.fromEntries(
          rows.map((r) => [
            r.data.id,
            {
              data: r.edited ? r.data : null,
              row: { published: r.published },
              prices: { price: r.data.price, kitPrice: r.data.kitPrice },
            },
          ]),
        ),
      }),
    async media(id, slot, body) {
      const list = (files[id] ??= {});
      const saved = await put(
        id + "/" + slot,
        body ? { bytes: await body.arrayBuffer(), type: body.type } : null,
      );
      if (body)
        list[slot] = { url: URL.createObjectURL(body), type: body.type };
      else delete list[slot];
      if (!saved)
        notice(
          "Este enlace es solo una vista previa y no guarda archivos. Súbelos en la app Creador.",
        );
    },
    panel(b) {
      const row = rows.find((r) => r.data.id === b.id);
      if (b.op === "settings") store.settings = b.data;
      if (b.op === "price")
        Object.assign(row.data, { price: b.price, kitPrice: b.kitPrice });
      if (b.op === "promo") {
        const old = store.promos.find((p) => p.id === b.data.id);
        if (old) Object.assign(old, b.data);
        else store.promos.unshift({ ...b.data, id: Date.now() });
      }
      if (b.op === "promo-delete")
        store.promos = store.promos.filter((p) => p.id !== b.id);
      if (["codes", "order", "mail", "check"].includes(b.op))
        fail("Esto necesita el servidor en internet. Aquí preparas los casos.");
      return {
        ...store,
        shown: top()?.id,
        cases: rows.map((r) => ({
          id: r.data.id,
          title: r.data.title,
          price: r.data.price ?? 0,
          kitPrice: r.data.kitPrice ?? 0,
          published: r.published,
        })),
        totals: {
          sales: 0,
          orders: 0,
          pending: 0,
          users: 0,
          readers: 0,
        },
        ready: { google: false, mail: false, webpay: "integration" },
      };
    },
    admin(b) {
      const row = rows.find((r) => r.data.id === (b.id ?? b.data?.id));
      if (b.op === "save" && !row)
        rows.push({
          data: b.data,
          published: false,
          revision: 1,
          edited: true,
        });
      else if (b.op === "save")
        Object.assign(row, { data: b.data, edited: true });
      else if (b.op) row.published = b.op === "publish";
      return rows.map((r) => ({
        ...r,
        files: rules
          .places(r.data)
          .map((f) => ({ ...f, ...files[r.data.id]?.[f.slot] })),
      }));
    },
  });
  return load();
}
// Alterna las dos aplicaciones en un mismo archivo; el servidor simulado conserva los cambios.
function boot() {
  const show = (id) => {
    const root = document.createElement("div"),
      script = document.createElement("script");
    root.id = "root";
    document.getElementById("root").replaceWith(root);
    script.type = "module";
    script.textContent = document.getElementById(id).textContent;
    document.body.append(script);
    back.hidden = id === "panel-code";
  };
  const back = document.createElement("button");
  back.textContent = "Volver al panel";
  back.className = "gold";
  back.style.cssText = "position:fixed;z-index:60;right:16px;bottom:96px";
  back.onclick = () => show("panel-code");
  document.body.append(back);
  document.addEventListener("click", (e) => {
    if (!e.target.closest?.('a[href="/"]')) return;
    e.preventDefault();
    show("app-code");
  });
  show("panel-code");
}
// El caso real, si está en este computador, solo entra al archivo privado.
const real = "release/expediente-01.json",
  { media = {}, ...own } = existsSync(real)
    ? JSON.parse(readFileSync(real, "utf8"))
    : {};
// Con precio, para que se vea qué cambia al comprar.
const demo = [sample, paid, dossier].map((c) => ({
  ...c,
  price: c.price || 7990,
  kitPrice: c.kitPrice || 17990,
}));
const mine = own.id ? [own] : demo;
const files = {
  [own.id]: Object.fromEntries(
    Object.entries(media).map(([slot, url]) => [
      slot,
      { url, type: url.slice(5, url.indexOf(";")) },
    ]),
  ),
};
const text = (x) => JSON.stringify(x).replaceAll("<", "\\u003c");
// Las reglas del servidor se copian tal cual para que el recorrido responda igual.
const rules = `(()=>{${readFileSync("server/dossier.mjs", "utf8").replaceAll("export ", "")};return{visible,lock,check,hint,places}})()`;
mkdirSync("test-results", { recursive: true });
// El charset va primero: el navegador solo lo busca en los primeros 1024 bytes.
const start = (html, cases, files, preview = false, extend = "", only = "") =>
  html.replace(
    "<head>",
    () =>
      `<head><meta charset="utf-8"><meta name="bc-service" content="online"><script>(${simulate})(${text(cases)},${text(files)},${priceOf},${inForce},${rules},${alias},${text(only)},${preview}${extend})</script>`,
  );
const installed = (html) =>
  html.replace("<head>", '<head><meta name="bc-app" content="prueba">');
const module = /<script type="module">([\s\S]*?)<\/script>/;
const app = readFileSync("dist/Black-Cypher.html", "utf8"),
  live = "Al cambiarla se actualiza sola en las apps conectadas.",
  panel = inline("dist/panel/panel.html").match(module)[1],
  // Sin servidor la foto no sale de este equipo, y el panel lo dice.
  code = panel.replace(
    live,
    "Aquí queda guardada solo en este equipo: llegará sola a la app cuando el servidor esté activo. Mientras tanto, usa «Exportar completo».",
  );
assert.ok(panel.includes(live), "cambió el aviso de la foto en Admin.tsx");
const both = app
  .replace(module, "")
  .replace(
    "</body>",
    () =>
      `<script type="text/plain" id="app-code">${app.match(module)[1]}</script><script type="text/plain" id="panel-code">${code}</script><script>(${boot})()</script></body>`,
  );
// Parte en el catálogo, donde está el botón para abrir o continuar el caso.
function enter() {
  const steps = ["Catálogo"];
  const timer = setInterval(() => {
    const next = [...document.querySelectorAll("button")].find(
      (b) => b.textContent.trim() === steps[0] && b.checkVisibility(),
    );
    if (!next) return;
    next.click();
    steps.shift();
    if (!steps.length) clearInterval(timer);
  }, 60);
}
for (const [name, html] of [
  ...(own.id
    ? [
        [
          "caso",
          start(app, [own], files, true).replace(
            "</body>",
            () => `<script>(${enter})()</script></body>`,
          ),
        ],
      ]
    : []),
  // Con BC_SOLO=correo esa cuenta tiene el caso; las demás lo ven a la venta.
  // Para instalar: BC_HTML=test-results/Black-Cypher-app.html al empaquetar en native/.
  [
    "app",
    installed(
      start(
        app,
        [own.id ? own : demo[2]],
        files,
        false,
        "",
        process.env.BC_SOLO,
      ),
    ),
  ],
  ["recorrido", start(app, demo, {})],
  ["panel", start(both, mine, files, true, "," + manage)],
  // App Creador del dueño: mismo panel, instalado, con los archivos guardados en el equipo.
  ["creador", installed(start(both, mine, files, true, "," + manage))],
]) {
  const file = `test-results/Black-Cypher-${name}.html`;
  writeFileSync(file, html);
  console.log(file);
}
assert.doesNotMatch(
  readFileSync("test-results/Black-Cypher-recorrido.html", "utf8"),
  /Administraci|ropietari|panel\(b\)|admin\(b\)/,
  "el recorrido no menciona el panel",
);
if (own.id)
  assert.ok(
    !readFileSync("test-results/Black-Cypher-recorrido.html", "utf8").includes(
      own.title,
    ),
    "el caso real no sale del archivo privado",
  );
