import { useStore } from "./store";
import { create } from "zustand";
import {
  catalog,
  sectionsOf,
  type CaseSchema,
  type Section,
} from "./data/caseSchema";
import { useAccount, type RecordData } from "./store";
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
  function enter() {
    patch({ started: true });
    if (!c.dossier) useNav.setState({ launch: true });
    go(firstPage(c));
  }
  function find(key: string) {
    const current = useStore.getState().accounts[user.email]?.cases[id];
    if (!current || current.found.includes(key)) return;
    patch({ found: [...current.found, key] });
  }
  return { c, r, find, patch, enter, go, user, update };
}
export function percent(r: RecordData) {
  return r.solved ? 100 : Math.min(90, 10 + r.found.length * 10);
}
