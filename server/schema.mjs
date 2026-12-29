import { z } from "zod";
import { cover, slots } from "./dossier.mjs";
const text = (length = 4096) => z.string().trim().min(1).max(length);
const doc = z.object({ title: text(100), text: text(16000) });
const path = text(16000).regex(/^[Mm][MmLlHhVvAaQqCcZzSsTt0-9 .,+\n-]+$/);
const list = (item) => z.array(item).min(1).max(60);
export const identifier = text(24).regex(/^[0-9A-Za-z][0-9A-Za-z-]*$/);
const money = z.number().int().min(0).max(2000000);
// Cada expediente elige sus secciones. Sin esta lista usa las cinco clásicas.
export const kinds = [
  "Tablero",
  "Evidencias",
  "Audios",
  "Sospechosos",
  "Terminal",
  "Documentos",
];
// Hueco para un archivo que se sube aparte: el texto del caso no lo contiene.
const media = z.object({
  slot: identifier,
  kind: z.enum(["audio", "image", "video"]),
  label: text(80),
});
const answers = z
  .array(z.union([text(120), z.array(text(60)).min(1).max(6)]))
  .min(1)
  .max(12);
const ending = z.object({
  tone: z.enum(["trap", "truth"]),
  status: text(160),
  title: text(160).optional(),
  lines: list(text(1200)),
  note: text(400).optional(),
  label: text(60),
  // Documento que conviene volver a leer después de este final.
  doc: identifier.optional(),
});
// Mientras no se suba el video, la cámara muestra una de estas escenas dibujadas.
const scene = z.discriminatedUnion("type", [
  z.object({ type: z.literal("knocks"), value: text(8).regex(/^\d+$/) }),
  z.object({ type: z.literal("sign"), text: text(24), small: text(40) }),
]);
// Avance de una persona en un caso, tal como lo guarda su cuenta.
export const progress = z.object({
  doc: identifier.optional(),
  solved: z.boolean(),
  notes: z.string().max(20000),
  status: z.record(z.string().max(80), z.string().max(40)),
  found: z.array(z.string().max(80)).max(300),
  hints: z
    .array(
      z.object({
        label: z.string().max(100),
        text: z.string().max(600),
        direct: z.string().max(800).optional(),
      }),
    )
    .max(60),
});
const box = z.number().min(0).max(2000);
const block = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: text(8000) }),
  z.object({
    type: z.literal("facts"),
    grid: z.boolean().optional(),
    items: list(
      z.object({
        name: text(120),
        text: text(),
        // Dirección que se puede enviar al despacho con un botón.
        send: text(200).optional(),
      }),
    ),
  }),
  z.object({
    type: z.literal("receipt"),
    title: text(80),
    lines: list(text(120)),
  }),
  z.object({ type: z.literal("morse"), title: text(80) }),
  z.object({
    type: z.literal("table"),
    search: text(100).optional(),
    columns: z.array(text(60)).min(2).max(8),
    rows: z
      .array(z.array(text(300)).min(2).max(8))
      .min(1)
      .max(400),
    // Posición de las filas que se destacan.
    marked: z.array(z.number().int().min(0).max(399)).max(400).optional(),
  }),
  z.object({
    type: z.literal("mail"),
    from: text(160),
    date: text(60),
    subject: text(120),
    text: text(),
  }),
  z.object({
    type: z.literal("chat"),
    messages: list(
      z.object({
        from: text(40),
        text: text(1000),
        alert: z.boolean().optional(),
      }),
    ),
  }),
  z.object({
    type: z.literal("verse"),
    text: text(2000),
    note: text(600).optional(),
    initials: z.boolean().optional(),
  }),
  z.object({
    type: z.literal("media"),
    media,
    transcript: text(8000).optional(),
  }),
  z.object({
    type: z.literal("plan"),
    width: box,
    height: box,
    walls: path,
    details: path.optional(),
    accents: path.optional(),
    zones: list(
      z.object({
        name: text(60),
        x: box,
        y: box,
        w: box,
        h: box,
        text: text(),
      }),
    ),
  }),
]);
const blocks = list(block);
// Encuadre de una viñeta: centro en porcentaje de la imagen y acercamiento.
const point = z.tuple([
  z.number().min(0).max(100),
  z.number().min(0).max(100),
  z.number().min(1).max(3),
]);
// Expediente continuo: cómic, documentos, informe final y sistemas externos encadenados.
const dossier = z
  .object({
    intro: list(
      z.object({
        when: text(120),
        title: text(100).optional(),
        text: text(600),
        media,
        voice: media.optional(),
        shot: z.object({ from: point, to: point }).optional(),
        layers: z
          .array(
            z.object({
              media,
              to: z.tuple([
                z.number().min(-60).max(60),
                z.number().min(-60).max(60),
                z.number().min(1).max(1.5),
              ]),
            }),
          )
          .max(4)
          .optional(),
        mood: z
          .array(z.enum(["lluvia", "ventana", "relampago", "balizas"]))
          .max(4)
          .optional(),
      }),
    ).optional(),
    items: list(
      z.object({
        id: identifier,
        title: text(100),
        about: text(120),
        kind: text(60).optional(),
        ref: text(20).optional(),
        note: text(300).optional(),
        print: z.boolean().optional(),
        blocks,
      }),
    ),
    report: z.object({
      text: text(600),
      label: text(100),
      hint: text(100).optional(),
      person: text(80),
      answers,
      error: text(300),
      // Por qué cada una de las otras personas queda descartada.
      others: list(
        z.object({ person: text(80), answers, error: text(400) }),
      ).optional(),
      point: z
        .object({
          label: text(100),
          hint: text(100).optional(),
          answers,
          error: text(300),
        })
        .optional(),
      ending,
    }),
    // Equipo ajeno que se abre a pantalla completa con los sistemas marcados `station`.
    station: z
      .object({
        name: text(40),
        address: text(60),
        clock: text(8).regex(/^\d\d:\d\d:\d\d$/),
      })
      .optional(),
    systems: list(
      z.object({
        id: identifier.refine((x) => !["informe", "despacho"].includes(x)),
        title: text(60),
        text: text(400),
        label: text(60),
        button: text(40),
        digits: z.number().int().min(3).max(8).optional(),
        after: identifier.optional(),
        waiting: text(300).optional(),
        station: z.boolean().optional(),
        tries: z.number().int().min(3).max(20).default(10),
        wait: z.number().int().min(10).max(600).default(60),
        answers,
        error: text(300),
        content: z.object({
          audio: z
            .object({ media, normal: text(400), reverse: text(4000) })
            .optional(),
          cameras: list(
            z.object({
              name: text(60),
              media,
              scene: scene.optional(),
              morse: z.boolean().optional(),
            }),
          ).optional(),
          apps: list(z.object({ name: text(40), blocks })).optional(),
          dispatch: z
            .object({
              name: text(40),
              text: text(400),
              label: text(60),
              button: text(40),
              answers,
              error: text(300),
              ending,
            })
            .optional(),
        }),
      }),
    ).optional(),
    // Orientación por etapas: cada grupo de `when` pide al menos uno de sus pasos.
    hints: list(
      z.object({
        when: z.array(z.array(text(60)).min(1).max(20)).max(6),
        label: text(100),
        text: text(600),
        direct: text(800).optional(),
      }),
    )
      .refine((x) => !x[0].when.length, "La primera orientación es para todos.")
      .optional(),
  })
  .superRefine((d, ctx) => {
    const issue = (message) => ctx.addIssue({ code: "custom", message });
    const unique = (list) => new Set(list).size === list.length;
    if (!unique(d.items.map((x) => x.id)))
      issue("Cada documento necesita un identificador distinto.");
    if (
      d.report.ending.doc &&
      !d.items.some((x) => x.id === d.report.ending.doc)
    )
      issue("El primer final apunta a un documento que no existe.");
    if (!d.station && d.systems?.some((s) => s.station))
      issue("Falta describir el equipo remoto.");
    // Cámaras, programas y PIN solo existen dentro del equipo remoto.
    for (const { station, digits, content: x } of d.systems ?? [])
      if (!station && (digits || x.cameras || x.apps || x.dispatch))
        issue("Las cámaras, los programas y el PIN van en el equipo remoto.");
    const known = ["informe"];
    for (const s of d.systems ?? []) {
      if (s.after && !known.includes(s.after))
        issue("El sistema " + s.title + " depende de un paso que no existe.");
      if (known.includes(s.id))
        issue("Hay dos sistemas con el mismo identificador.");
      known.push(s.id);
    }
    if ((d.systems ?? []).filter((s) => s.content.dispatch).length > 1)
      issue("Solo un sistema puede tener el despacho final.");
  });
export const schema = z
  .object({
    id: identifier,
    title: text(90),
    summary: text(1500),
    level: z.enum(["Inicial", "Medio", "Alto", "Experto"]).optional(),
    hours: text(20).optional(),
    category: z
      .enum(["Investigación", "Desaparición", "Robo", "Cooperativo"])
      .default("Investigación"),
    cover: z.enum(["letter", "tower"]).default("letter"),
    price: money.default(0),
    kitPrice: money.default(0),
    sections: z
      .array(
        z.object({
          kind: z.enum(kinds),
          title: text(40),
          docs: list(doc).optional(),
        }),
      )
      .min(1)
      .max(12)
      .optional(),
    keyword: text(48)
      .transform((x) => x.toUpperCase())
      .optional(),
    pin: text(6)
      .regex(/^\d{3,6}$/)
      .optional(),
    dossier: dossier.optional(),
    culprit: text(80).optional(),
    solution: text(4)
      .regex(/^\d{4}$/)
      .optional(),
    trap: text(4)
      .regex(/^\d{4}$/)
      .optional(),
    truth: text().optional(),
    falseEnding: text().optional(),
    plan: path.optional(),
    details: path.optional(),
    rooms: list(
      z.object({
        name: text(40),
        x: z.number().min(5).max(95),
        y: z.number().min(5).max(95),
        text: text(),
      }),
    ).optional(),
    base: z
      .array(doc.extend({ plan: z.boolean().optional() }))
      .max(60)
      .default([]),
    docs: list(doc.extend({ secret: z.boolean().optional() })).optional(),
    suspects: list(
      z.object({
        name: text(80),
        role: text(80),
        code: text(60).optional(),
        story: text(),
        media: media.optional(),
      }),
    ),
    tracks: list(
      z.object({
        name: text(100),
        reverse: text().optional(),
        src: z
          .string()
          .max(1800000)
          .regex(/^data:audio\/(?:wav|mpeg|ogg);base64,[A-Za-z0-9+/]+=*$/)
          .optional(),
      }),
    ).optional(),
    cameras: list(
      z.object({ name: text(48), photo: z.enum(["office", "room"]) }),
    ).optional(),
    desktop: z
      .record(text(65), text())
      .refine((d) => Object.keys(d).length > 0 && Object.keys(d).length <= 24)
      .optional(),
  })
  .superRefine((c, ctx) => {
    const issue = (message) => ctx.addIssue({ code: "custom", message });
    const files = slots(c).map((x) => x.slot);
    if (files.includes(cover.slot))
      issue("«portada» está reservado para la foto del catálogo.");
    if (new Set(files).size !== files.length)
      issue("Cada archivo necesita un nombre distinto.");
    const culprit = c.dossier ? c.dossier.report.person : c.culprit;
    if (!c.suspects.some((a) => a.name === culprit))
      issue("La persona responsable debe figurar en la lista de sospechosos.");
    if (c.trap && c.trap === c.solution)
      issue("Los dos códigos finales deben ser diferentes.");
    if ([c.price, c.kitPrice].some((x) => x && x < 50))
      issue("El mínimo de Webpay es $50. Usa 0 para gratis o sin venta.");
    if (c.trap && !c.falseEnding)
      issue("Escribe el final trampa o quita el código trampa.");
    if (c.trap && !c.solution)
      issue("El código trampa necesita un código verdadero.");
    if (c.docs?.some((d) => d.secret) && !c.keyword)
      issue("Los documentos secretos necesitan una palabra de acceso.");
    if (c.dossier) return;
    if (!c.truth) issue("Escribe el final verdadero.");
    if (!c.base.length) issue("Agrega al menos un documento inicial.");
    const sections = c.sections ?? kinds.slice(0, 5).map((kind) => ({ kind }));
    if (c.sections) {
      const unique = (list) => new Set(list).size === list.length;
      if (!unique(c.sections.map((x) => x.title)))
        issue("Cada sección necesita un nombre distinto.");
      if (
        !unique(c.sections.map((x) => x.kind).filter((x) => x !== "Documentos"))
      )
        issue("Solo la sección Documentos se puede repetir.");
    }
    for (const x of sections) {
      const ready = {
        Tablero: c.plan && c.rooms,
        Evidencias: c.docs,
        Audios: c.tracks,
        Sospechosos: true,
        Terminal: c.cameras && c.desktop,
        Documentos: x.docs,
      }[x.kind];
      if (!ready) issue("Falta el contenido de la sección " + x.kind + ".");
    }
    for (const list of [
      c.rooms,
      c.suspects,
      c.tracks,
      c.cameras,
      c.docs,
      c.base,
      ...sections.map((x) => x.docs),
    ]) {
      if (!list) continue;
      const names = list.map((x) => x.name ?? x.title);
      if (new Set(names).size !== names.length)
        issue("Revisa los nombres duplicados en las listas.");
    }
  });
export const email = z.string().trim().max(254).toLowerCase().email();
export const password = z
  .string()
  .min(10)
  .max(128)
  .refine((s) => s.trim().length >= 10);
// El nombre de usuario es único: `alias` ignora mayúsculas, tildes, espacios y signos.
export const display = text(20)
  .min(3)
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u);
export const alias = (name) =>
  name
    .normalize("NFD")
    .replace(/[^\p{L}\p{N}]/gu, "")
    .toLowerCase();
export const note = text(1200);

const line = (n) => z.string().trim().max(n).default("");
export const settings = z.object({
  business: line(120),
  rut: line(20),
  address: line(200),
  contact: z.union([z.literal(""), email]).default(""),
  shipping: money.default(0),
  banner: line(160),
});
export const themes = [
  "",
  "anio-nuevo",
  "san-valentin",
  "fiestas-patrias",
  "halloween",
  "cyber",
  "navidad",
];
export const promo = z
  .object({
    id: z.number().int().optional(),
    name: text(60),
    type: z.enum(["percent", "amount", "price", "none"]),
    value: money,
    kind: z.enum(["all", "digital", "kit"]),
    cases: z.array(identifier).max(60),
    coupon: z
      .string()
      .trim()
      .max(24)
      .transform((x) => x.toUpperCase()),
    theme: z.enum(themes),
    banner: line(160),
    starts: z.number().int(),
    ends: z.number().int(),
    active: z.boolean(),
  })
  .refine((p) => p.ends > p.starts && (p.type !== "percent" || p.value <= 100));
export const shipping = z.object({
  name: text(80),
  phone: text(20).regex(/^\+?[\d ]{8,}$/),
  address: text(160),
  comuna: text(60),
  region: text(60),
});
export const campaign = z.object({ subject: text(120), body: text(8000) });
export const amount = money;
