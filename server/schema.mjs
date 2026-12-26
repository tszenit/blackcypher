import { z } from "zod";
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
    culprit: text(80),
    solution: text(4)
      .regex(/^\d{4}$/)
      .optional(),
    trap: text(4)
      .regex(/^\d{4}$/)
      .optional(),
    truth: text(),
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
    base: list(doc.extend({ plan: z.boolean().optional() })),
    docs: list(doc.extend({ secret: z.boolean().optional() })).optional(),
    suspects: list(z.object({ name: text(80), role: text(80), story: text() })),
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
    if (!c.suspects.some((a) => a.name === c.culprit))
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
export const display = text(60);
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
