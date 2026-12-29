import assert from "node:assert/strict";
// Genera test-results/Black-Cypher-recorrido.html para revisar todas las pantallas sin servidor.
// El expediente es efímero: vive solo en este archivo y nunca entra en la aplicación.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { schema } from "../server/schema.mjs";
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
function simulate(samples, files, priceOf, inForce, rules, extend) {
  const user = {
    id: "BC-RECORRIDO",
    name: "Visita",
    email: "visita@example.org",
    terms: true,
    marketing: true,
    password: true,
  };
  let session = user;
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
    promos: samples.every((c) => !c.price)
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
  let kept = {};
  try {
    kept = JSON.parse(localStorage.getItem("bc-prueba")) ?? {};
  } catch {}
  const owned = new Set(kept.owned),
    opened = Object.fromEntries(
      Object.entries(kept.opened ?? {}).map(([id, x]) => [id, new Set(x)]),
    ),
    progress = kept.progress ?? {},
    tries = {};
  const keep = () => {
    try {
      localStorage.setItem(
        "bc-prueba",
        JSON.stringify({
          owned: [...owned],
          opened: Object.fromEntries(
            Object.entries(opened).map(([id, x]) => [id, [...x]]),
          ),
          progress,
        }),
      );
    } catch {}
  };
  const forPlayer = (c) =>
    c.dossier
      ? {
          ...c,
          dossier: rules.visible(c.dossier, (opened[c.id] ??= new Set())),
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
    session: () => session,
    logout: () => (session = null),
    login: () => (session = user),
    register: (b) => (session = { ...user, name: b.name, email: b.email }),
    password: () => session,
    delete: () => (session = null),
    catalog: () =>
      rows
        .filter((r) => r.published)
        .map(({ data: c }) => ({
          ...forPlayer(c),
          progress: progress[c.id],
          hasCode: !!c.solution,
          available: !c.price || owned.has(c.id),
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
      banner: top()?.banner || store.settings.banner,
      google: false,
      mail: false,
      webpay: "integration",
    }),
    preferences: (b) => (session = Object.assign(user, b)),
    purchases: () => [],
    redeem(b) {
      if (b.code.trim().toUpperCase() !== "PRUEB-A2345")
        fail("El código no existe o ya se usó.");
      owned.add("02");
      return true;
    },
    quote,
    buy: () =>
      fail(
        "En el recorrido no se paga. Usa el código PRUEB-A2345 en Mi Cuenta para abrir este caso.",
      ),
    unlock(b) {
      const { dossier } = rows.find((r) => r.data.id === b.id).data,
        gate = rules.lock(dossier, opened[b.id], b.gate);
      if (!gate) fail("Ese sistema no está disponible.");
      const error = rules.check(gate, b);
      if (error && gate.digits) {
        const used = (tries[b.gate] = ((tries[b.gate] ?? 0) % gate.tries) + 1);
        throw Object.assign(Error(`${error} (${used}/${gate.tries})`), {
          wait: used === gate.tries ? gate.wait : undefined,
        });
      }
      if (error) fail(error);
      opened[b.id].add(b.gate);
      return { dossier: rules.visible(dossier, opened[b.id]) };
    },
    restart(b) {
      const { dossier } = rows.find((r) => r.data.id === b.id).data;
      opened[b.id] = new Set();
      delete progress[b.id];
      return { dossier: rules.visible(dossier, opened[b.id]) };
    },
    save(b) {
      const saved = Date.now();
      progress[b.id] = { ...b.data, saved };
      return { saved, merged: false, data: b.data };
    },
    hint: (b) =>
      rules.hint(
        rows.find((r) => r.data.id === b.id).data.dossier,
        opened[b.id],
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
        notes.push({ id: notes.length + 1, author: user.id, body: b.text });
      return [...notes];
    },
  };
  extend?.(actions, { rows, store, top, fail, now, files, rules });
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
    window.print = () => {
      const note = document.createElement("p");
      note.role = "status";
      note.textContent =
        "Este recorrido no puede imprimir. En la app se abre la impresora de tu equipo, que también guarda en PDF.";
      note.style.cssText =
        "position:sticky;bottom:0;padding:14px;border-radius:8px;background:#132238;color:#fff";
      (document.querySelector("dialog[open]") ?? document.body).append(note);
      setTimeout(() => note.remove(), 7000);
    };
  const real = window.fetch.bind(window);
  // El visor tampoco deja leer un archivo recién subido por su dirección.
  const blobs = new Map();
  window.fetch = async (url, options) => {
    if (blobs.has(url)) return new Response(blobs.get(url));
    if (String(url).startsWith("/medios/") && actions.media) {
      const [, , id, slot] = url.split("/");
      actions.media(id, slot, options.body);
      if (options.body) blobs.set(files[id][slot].url, options.body);
      return new Response("true");
    }
    if (!String(url).startsWith("/api/")) return real(url, options);
    try {
      const run = actions[String(url).slice(5)];
      const answer = JSON.stringify(run(JSON.parse(options.body)));
      keep();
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
function manage(actions, { rows, store, top, fail, now, files, rules }) {
  Object.assign(store, {
    orders: [
      {
        id: "BC0001PRUEBA",
        email: "max@example.org",
        name: "Max",
        title: "Cartas de prueba",
        kind: "kit",
        amount: 19492,
        promo: "Año Nuevo",
        method: "Webpay",
        status: "paid",
        auth: "1213",
        code: "PRUEB-A2345",
        delivery: "Por preparar",
        tracking: "",
        note: "",
        created: now - 3600000,
        shipping: {
          name: "Max",
          phone: "+56 9 0000 0000",
          address: "Calle de prueba 1",
          comuna: "Ñuñoa",
          region: "Metropolitana",
        },
      },
    ],
    codes: [],
    mails: [],
    users: ["Visita", "Luz", "Max"].map((name, i) => ({
      id: ["BC-RECORRIDO", "BC-LUZ", "BC-MAX"][i],
      name,
      email: name.toLowerCase() + "@example.org",
      owner: Number(!i),
      marketing: Number(i < 2),
      google: Number(i === 1),
      created: now - i * 86400000,
      orders: Number(i === 2),
      spent: i === 2 ? 19492 : 0,
    })),
  });
  Object.assign(actions, {
    media(id, slot, body) {
      const list = (files[id] ??= {});
      if (body)
        list[slot] = { url: URL.createObjectURL(body), type: body.type };
      else delete list[slot];
    },
    panel(b) {
      const row = rows.find((r) => r.data.id === b.id),
        order = store.orders.find((o) => o.id === b.id);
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
      if (b.op === "ship")
        Object.assign(order, { delivery: b.delivery, tracking: b.tracking });
      if (b.op === "refund") order.status = "refunded";
      if (["codes", "order", "mail", "check"].includes(b.op))
        fail("Esta acción funciona en la app conectada, no en el recorrido.");
      const paid = store.orders.filter((o) => o.status === "paid");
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
          sales: paid.reduce((n, o) => n + o.amount, 0),
          orders: paid.length,
          pending: paid.filter((o) => o.delivery === "Por preparar").length,
          users: store.users.length,
          readers: 2,
        },
        ready: { google: false, mail: false, webpay: "integration" },
      };
    },
    admin(b) {
      const row = rows.find((r) => r.data.id === (b.id ?? b.data?.id));
      if (b.op === "save" && !row)
        rows.push({ data: b.data, published: false, revision: 1 });
      else if (b.op === "save") row.data = b.data;
      else if (b.op) row.published = b.op === "publish";
      return rows.map((r) => ({
        ...r,
        files: rules
          .slots(r.data)
          .map((f) => ({ ...f, ...files[r.data.id]?.[f.slot] })),
      }));
    },
  });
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
const mine = own.id
  ? [own, paid, { ...sample, id: "04" }]
  : [sample, paid, dossier];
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
const rules = `(()=>{${readFileSync("server/dossier.mjs", "utf8").replaceAll("export ", "")};return{visible,lock,check,hint,slots}})()`;
mkdirSync("test-results", { recursive: true });
const start = (html, cases, files, extend = "") =>
  html.replace(
    "<head>",
    () =>
      `<head><meta name="bc-service" content="online"><script>(${simulate})(${text(cases)},${text(files)},${priceOf},${inForce},${rules}${extend})</script>`,
  );
const module = /<script type="module">([\s\S]*?)<\/script>/;
const app = readFileSync("dist/Black-Cypher.html", "utf8"),
  code = inline("dist/panel/panel.html").match(module)[1];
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
          start(app, [own], files).replace(
            "</body>",
            () => `<script>(${enter})()</script></body>`,
          ),
        ],
        // Para instalar: BC_HTML=test-results/Black-Cypher-app.html al empaquetar en native/.
        [
          "app",
          start(app, [own], files).replace(
            "<head>",
            '<head><meta name="bc-app" content="prueba">',
          ),
        ],
      ]
    : []),
  ["recorrido", start(app, [sample, paid, dossier], {})],
  ["panel", start(both, mine, files, "," + manage)],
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
