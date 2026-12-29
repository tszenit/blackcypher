import { output } from "./sound";
import { create } from "zustand";
import {
  catalog,
  sectionsOf,
  type CaseSchema,
  type Section,
} from "./data/caseSchema";
import { blank, useAccount, useStore, type RecordData } from "./store";
// Solo la sección Documentos puede repetirse, por eso se distingue por su título.
export const pageOf = (s: Section) =>
  s.kind === "Documentos" ? (`Sección:${s.title}` as const) : s.kind;
export type Page =
  | ReturnType<typeof pageOf>
  | "Mis Casos"
  | "Amigos"
  | "Catálogo"
  | "Mi Cuenta"
  | "Respaldo PDF"
  | "Expediente";
// Un expediente continuo no tiene secciones: todo ocurre en una sola pantalla.
export const firstPage = (c: CaseSchema): Page =>
  c.dossier ? "Expediente" : pageOf(sectionsOf(c)[0]);
type Nav = {
  page: Page;
  id: string;
  go: (p: Page, id?: string) => void;
  launch: boolean;
};
export const useNav = create<Nav>((set) => ({
  page: "Mis Casos",
  id: "",
  launch: false,
  go: (page, id) => {
    window.scrollTo(0, 0);
    set((s) => ({ page, id: id ?? s.id }));
  },
}));
export function useCase() {
  const { id, go } = useNav();
  const c = catalog.find((x) => x.id === id) ?? catalog[0];
  const { user, update } = useAccount();
  const r = user.cases[id];
  function patch(v: Partial<RecordData>) {
    const state = useStore.getState();
    if (state.current !== user.email) return;
    const fresh = state.accounts[state.current];
    state.save({
      ...fresh,
      cases: { ...fresh.cases, [id]: { ...fresh.cases[id], ...v } },
    });
  }
  const enter = () => openCase(c);
  function find(key: string) {
    const current = useStore.getState().accounts[user.email]?.cases[id];
    if (!current || current.found.includes(key)) return;
    patch({ found: [...current.found, key] });
  }
  return { c, r, find, patch, enter, go, user, update };
}
// En qué va cada caso y cómo se llama su botón, igual en toda la app.
export function stage(c: CaseSchema, r?: RecordData) {
  // Un expediente recién abierto o reiniciado parte otra vez por la cinemática.
  if (!r?.started || (c.dossier && !r.found.length))
    return { action: "Abrir caso", note: "" };
  if (r.solved) return { action: "Revisar caso", note: "resuelto" };
  const read = r.found.filter((x) => x.startsWith("doc:")).length;
  return {
    action: "Continuar caso",
    note: read
      ? `en curso, ${read} de ${c.dossier?.items.length} piezas leídas`
      : "en curso",
  };
}
// Abre un caso desde la biblioteca o el catálogo y vuelve a la sección donde quedó.
export function openCase(c: CaseSchema, page?: Page) {
  const state = useStore.getState(),
    user = state.accounts[state.current],
    old = user.cases[c.id],
    pages = c.dossier ? [] : sectionsOf(c).map(pageOf);
  state.save({
    ...user,
    cases: {
      ...user.cases,
      [c.id]: {
        ...(old ?? blank()),
        ...(!page && { started: true }),
      },
    },
  });
  if (!page && c.dossier?.intro) output();
  if (!page && !c.dossier && !old?.started) useNav.setState({ launch: true });
  const last = pages.find((x) => x === old?.page);
  useNav.getState().go(page ?? last ?? firstPage(c), c.id);
}
export function percent(r: RecordData) {
  return r.solved ? 100 : Math.min(90, 10 + r.found.length * 10);
}
