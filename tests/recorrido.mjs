// Genera test-results/Black-Cypher-recorrido.html para revisar todas las pantallas sin servidor.
// El expediente es efímero: vive solo en este archivo y nunca entra en la aplicación.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { schema } from "../server/schema.mjs";

const evidence =
  "La cerradura del archivo se abrió a las 21:40 con la tarjeta del guardia, Iván Rojas. A esa hora él declaró estar en la entrada.";
const sample = schema.parse({
  id: "PRUEBA",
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

// Se ejecuta en el navegador y responde en memoria lo que respondería el servidor.
function simulate(sample) {
  const user = {
    id: "BC-RECORRIDO",
    name: "Visita",
    email: "visita@example.org",
    owner: true,
  };
  let session = user;
  const rows = [{ data: sample, published: true, revision: 1 }];
  let friends = [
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
        .map((r) => ({ ...r.data, available: true })),
    verdict(b) {
      const c = rows.find((r) => r.data.id === b.id).data;
      if (b.code === c.trap) return { outcome: "trap", text: c.falseEnding };
      if (b.code === c.solution && b.person === c.culprit)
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
    admin(b) {
      const row = rows.find((r) => r.data.id === (b.id ?? b.data?.id));
      if (b.op === "save" && !row)
        rows.push({ data: b.data, published: false, revision: 1 });
      else if (b.op === "save") row.data = b.data;
      else if (b.op) row.published = b.op === "publish";
      return rows.map((r) => ({ ...r }));
    },
  };
  const real = window.fetch.bind(window);
  window.fetch = async (url, options) =>
    String(url).startsWith("/api/")
      ? new Response(
          JSON.stringify(
            actions[String(url).slice(5)](JSON.parse(options.body)),
          ),
        )
      : real(url, options);
}

const data = JSON.stringify(sample).replaceAll("<", "\\u003c");
mkdirSync("test-results", { recursive: true });
writeFileSync(
  "test-results/Black-Cypher-recorrido.html",
  readFileSync("dist/Black-Cypher.html", "utf8").replace(
    "<head>",
    () =>
      `<head><meta name="bc-service" content="online"><meta name="claude:search" content="Recorrido interactivo de Black Cypher, una aplicación oscura de investigación criminal ficticia. Permite abrir un expediente de prueba, revisar plano, evidencias, audios, sospechosos y terminal, y enviar un veredicto."><script>(${simulate})(${data})</script>`,
  ),
);
console.log("test-results/Black-Cypher-recorrido.html");
