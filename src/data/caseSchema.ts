export type Doc = { title: string; text: string };
export type Offer = { base: number; total: number; promo: string };
export const kinds = [
  "Tablero",
  "Evidencias",
  "Audios",
  "Sospechosos",
  "Terminal",
  "Documentos",
] as const;
export type Section = {
  kind: (typeof kinds)[number];
  title: string;
  docs?: Doc[];
};
export type CaseSchema = {
  id: string;
  title: string;
  summary: string;
  category: string;
  level?: string;
  hours?: string;
  cover: string;
  price: number;
  kitPrice?: number;
  offers?: Record<"digital" | "kit", Offer>;
  sections?: Section[];
  hasCode?: boolean;
  available: boolean;
  keyword?: string;
  pin?: string;
  // El servidor quita estos campos del catálogo. Solo los ve el propietario.
  culprit?: string;
  solution?: string;
  trap?: string;
  truth?: string;
  falseEnding?: string;
  plan?: string;
  details?: string;
  rooms?: { name: string; x: number; y: number; text: string }[];
  base: (Doc & { plan?: boolean })[];
  docs?: (Doc & { secret?: boolean })[];
  suspects: { name: string; role: string; story: string }[];
  tracks?: { name: string; reverse?: string; src?: string }[];
  cameras?: { name: string; photo: string }[];
  desktop?: Record<string, string>;
};
export const label = (c: CaseSchema) => "Caso #" + c.id + ": " + c.title;
// Un expediente sin lista propia usa las cinco secciones clásicas.
export const sectionsOf = (c: CaseSchema): Section[] =>
  c.sections ?? kinds.slice(0, 5).map((kind) => ({ kind, title: kind }));
export const catalog: CaseSchema[] = [];
export function replaceCatalog(list: CaseSchema[]) {
  catalog.splice(0, catalog.length, ...list);
}
