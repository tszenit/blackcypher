export type Doc = { title: string; text: string };
export type Offer = { base: number; total: number; promo: string };
// Lugar de un archivo que se sube aparte. Su dirección llega en `files`.
export type Media = {
  slot: string;
  kind: "audio" | "image" | "video";
  label: string;
};
export type Plan = {
  type: "plan";
  width: number;
  height: number;
  walls: string;
  details?: string;
  accents?: string;
  zones: {
    name: string;
    x: number;
    y: number;
    w: number;
    h: number;
    text: string;
  }[];
};
export type Block =
  | { type: "text"; text: string }
  | { type: "facts"; items: { name: string; text: string }[] }
  | { type: "table"; search?: string; columns: string[]; rows: string[][] }
  | { type: "mail"; from: string; date: string; subject: string; text: string }
  | {
      type: "chat";
      messages: { from: string; text: string; alert?: boolean }[];
    }
  | { type: "verse"; text: string; note?: string }
  | { type: "media"; media: Media; transcript?: string }
  | Plan;
export type Ending = {
  tone: "trap" | "truth";
  status: string;
  lines: string[];
  note?: string;
  label: string;
};
export type External = {
  id: string;
  title: string;
  text: string;
  label: string;
  button: string;
  digits?: number;
  after?: string;
  // Llega cuando el servidor acepta la clave.
  content?: {
    audio?: { media: Media; normal: string; reverse: string };
    cameras?: { name: string; media: Media; help?: string }[];
    apps?: { name: string; blocks: Block[] }[];
    dispatch?: { name: string; text: string; label: string; button: string };
  };
};
export type Dossier = {
  intro?: { when: string; text: string; media: Media }[];
  items: {
    id: string;
    title: string;
    about: string;
    print?: boolean;
    blocks: Block[];
  }[];
  report: { text: string; label: string };
  systems: External[];
  endings: Ending[];
};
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
  dossier?: Dossier;
  files?: Record<string, { url: string; type: string }>;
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
  suspects: { name: string; role: string; story: string; media?: Media }[];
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
