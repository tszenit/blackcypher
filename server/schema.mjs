import { z } from "zod";
const text = (length = 4096) => z.string().trim().min(1).max(length);
const doc = z.object({ title: text(100), text: text(16000) });
const path = text(16000).regex(/^[Mm][MmLlHhVvAaQqCcZzSsTt0-9 .,+\n-]+$/);
const list = (item) => z.array(item).min(1).max(60);
export const identifier = text(24).regex(/^[0-9A-Za-z][0-9A-Za-z-]*$/);
export const schema = z
  .object({
    id: identifier,
    title: text(90),
    summary: text(1500),
    category: z
      .enum(["Investigación", "Desaparición", "Robo", "Cooperativo"])
      .default("Investigación"),
    cover: z.enum(["letter", "tower"]).default("letter"),
    price: z.literal(0).default(0),
    keyword: text(48).transform((x) => x.toUpperCase()),
    pin: text(3).regex(/^\d{3}$/),
    culprit: text(80),
    solution: text(4).regex(/^\d{4}$/),
    trap: text(4).regex(/^\d{4}$/),
    truth: text(),
    falseEnding: text(),
    plan: path,
    details: path.optional(),
    rooms: list(
      z.object({
        name: text(40),
        x: z.number().min(5).max(95),
        y: z.number().min(5).max(95),
        text: text(),
      }),
    ),
    base: list(doc.extend({ plan: z.boolean().optional() })),
    docs: list(doc.extend({ secret: z.boolean().optional() })),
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
    ),
    cameras: list(
      z.object({ name: text(48), photo: z.enum(["office", "room"]) }),
    ),
    desktop: z
      .record(text(65), text())
      .refine((d) => Object.keys(d).length > 0 && Object.keys(d).length <= 24),
  })
  .superRefine((c, ctx) => {
    const issue = (message) => ctx.addIssue({ code: "custom", message });
    if (!c.suspects.some((a) => a.name === c.culprit))
      issue("La persona responsable debe figurar en la lista de sospechosos.");
    if (c.trap === c.solution)
      issue("Los dos códigos finales deben ser diferentes.");
    for (const list of [
      c.rooms,
      c.suspects,
      c.tracks,
      c.cameras,
      c.docs,
      c.base,
    ]) {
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
