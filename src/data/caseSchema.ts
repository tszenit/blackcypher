export type Doc = { title: string; text: string };
export type CaseSchema = {
  id: string;
  title: string;
  summary: string;
  category: string;
  cover: string;
  price: number;
  available: boolean;
  keyword: string;
  pin: string;
  // El servidor quita estos campos del catálogo. Solo los ve el propietario.
  culprit?: string;
  solution?: string;
  trap?: string;
  truth?: string;
  falseEnding?: string;
  plan: string;
  details?: string;
  rooms: { name: string; x: number; y: number; text: string }[];
  base: (Doc & { plan?: boolean })[];
  docs: (Doc & { secret?: boolean })[];
  suspects: { name: string; role: string; story: string }[];
  tracks: { name: string; reverse?: string; src?: string }[];
  cameras: { name: string; photo: string }[];
  desktop: Record<string, string>;
};
export const label = (c: CaseSchema) => "Caso #" + c.id + ": " + c.title;
export const catalog: CaseSchema[] = [];
export function replaceCatalog(list: CaseSchema[]) {
  catalog.splice(0, catalog.length, ...list);
}
