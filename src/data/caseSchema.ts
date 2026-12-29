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
  | {
      type: "facts";
      grid?: boolean;
      items: { name: string; text: string; send?: string }[];
    }
  | {
      type: "table";
      search?: string;
      columns: string[];
      rows: string[][];
      marked?: number[];
    }
  | { type: "receipt"; title: string; lines: string[] }
  | { type: "morse"; title: string }
  | { type: "mail"; from: string; date: string; subject: string; text: string }
  | {
      type: "chat";
      messages: { from: string; text: string; alert?: boolean }[];
    }
  | { type: "verse"; text: string; note?: string; initials?: boolean }
  | { type: "media"; media: Media; transcript?: string }
  | Plan;
export type Ending = {
  tone: "trap" | "truth";
  status: string;
  title?: string;
  lines: string[];
  note?: string;
  label: string;
  doc?: string;
};
export type Scene =
  | { type: "knocks"; value: string }
  | { type: "sign"; text: string; small: string };
export type Feed = {
  name: string;
  media: Media;
  scene?: Scene;
  morse?: boolean;
};
export type Hint = { label: string; text: string; direct?: string };
export type External = {
  id: string;
  title: string;
  text: string;
  label: string;
  button: string;
  digits?: number;
  after?: string;
  station?: boolean;
  // Llega cuando el servidor acepta la clave.
  content?: {
    audio?: { media: Media; normal: string; reverse: string };
    cameras?: Feed[];
    apps?: { name: string; blocks: Block[] }[];
    dispatch?: { name: string; text: string; label: string; button: string };
  };
};
// Una viñeta animada. `shot` lleva la cámara de un punto a otro: x e y en porcentaje
// de la imagen y acercamiento. Cada capa se desplaza (en %) y crece por su cuenta.
export type Panel = {
  when: string;
  title?: string;
  text: string;
  media: Media;
  // Narración: la viñeta dura lo que dure este audio.
  voice?: Media;
  shot?: { from: number[]; to: number[] };
  layers?: { media: Media; to: number[] }[];
  mood?: ("lluvia" | "ventana" | "relampago" | "balizas")[];
};
export type Dossier = {
  intro?: Panel[];
  items: {
    id: string;
    title: string;
    about: string;
    kind?: string;
    ref?: string;
    note?: string;
    print?: boolean;
    blocks: Block[];
  }[];
  report: {
    text: string;
    label: string;
    hint?: string;
    point?: { label: string; hint?: string };
  };
  station?: { name: string; address: string; clock: string };
  systems: External[];
  hints?: boolean;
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
  // Foto del catálogo que se sube desde el panel. Sin ella se dibuja el sobre.
  photo?: string;
  price: number;
  kitPrice?: number;
  offers?: Record<"digital" | "kit", Offer>;
  sections?: Section[];
  hasCode?: boolean;
  dossier?: Dossier;
  files?: Record<string, { url: string; type: string }>;
  available: boolean;
  // Compró el sobre y nadie ha usado su código: puede jugar sin esperarlo.
  waiting?: boolean;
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
  suspects: {
    name: string;
    role: string;
    code?: string;
    story: string;
    media?: Media;
  }[];
  tracks?: { name: string; reverse?: string; src?: string }[];
  cameras?: { name: string; photo: string }[];
  desktop?: Record<string, string>;
  // Avance guardado en la cuenta, con la forma de RecordData.
  progress?: {
    doc?: string;
    solved: boolean;
    notes: string;
    status: Record<string, string>;
    found: string[];
    hints: Hint[];
    saved: number;
  };
};
export const label = (c: CaseSchema) => "Caso #" + c.id + ": " + c.title;
// Un expediente sin lista propia usa las cinco secciones clásicas.
export const sectionsOf = (c: CaseSchema): Section[] =>
  c.sections ?? kinds.slice(0, 5).map((kind) => ({ kind, title: kind }));
export const catalog: CaseSchema[] = [];
export function replaceCatalog(list: CaseSchema[]) {
  catalog.splice(0, catalog.length, ...list);
}
