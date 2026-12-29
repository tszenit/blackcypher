import { create } from "zustand";
import { pbkdf2Async } from "@noble/hashes/pbkdf2.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { online, request, type Profile } from "./service";
import {
  catalog,
  replaceCatalog,
  type CaseSchema,
  type Hint,
} from "./data/caseSchema";
export type Lock = { fails: number; until: number };
export type RecordData = {
  amount: number;
  date: string;
  method: string;
  delivery: boolean;
  ready: boolean;
  started: boolean;
  solved: boolean;
  notes: string;
  found: string[];
  status: Record<string, string>;
  pin?: Lock;
  // Expediente continuo: documento abierto, pistas consultadas y última copia en la cuenta.
  doc?: string;
  hints?: Hint[];
  saved?: number;
  // Última sección abierta de un caso con secciones.
  page?: string;
};
export const blank = (): RecordData => ({
  ready: true,
  started: false,
  solved: false,
  delivery: false,
  amount: 0,
  method: "Acceso digital",
  date: new Date().toLocaleString("es-CL"),
  notes: "",
  status: {},
  found: [],
});
export type Account = Profile & {
  hash?: string;
  alerts: boolean;
  code: string;
  lock?: Lock;
  cases: Record<string, RecordData>;
};
type State = {
  accounts: Record<string, Account>;
  current: string;
  save: (a: Account) => void;
  logout: (remove?: boolean) => void;
  version: number;
};
const key = "black-cypher.2";
const session = "bc-session";
const memory = new Map<string, string>();
export let temporary = false;
try {
  localStorage.setItem("bc-probe", "1");
  localStorage.removeItem("bc-probe");
} catch {
  temporary = true;
}
export function read<T>(name: string, empty: T): T {
  try {
    return (
      JSON.parse(
        (temporary ? memory.get(name) : localStorage.getItem(name)) || "null",
      ) ?? empty
    );
  } catch {
    return empty;
  }
}
export function write(name: string, data: unknown) {
  const value = JSON.stringify(data);
  if (temporary) memory.set(name, value);
  else
    try {
      localStorage.setItem(name, value);
    } catch {
      throw Error(
        "Se agotó el espacio local. Libera espacio e inténtalo de nuevo.",
      );
    }
}
function identifier() {
  return (
    "BC-" +
    Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) =>
      n.toString(16).padStart(2, "0"),
    )
      .join("")
      .toUpperCase()
  );
}
export function localAccounts() {
  return read<Record<string, Account>>(key, {});
}
function migrate() {
  if (online || read(key, null)) return;
  const older = read<{ state?: { accounts?: Record<string, Account> } }>(
    "black-cypher.1",
    {},
  );
  const items = Object.values(older.state?.accounts ?? {}).filter(
    (a) => a.hash && !a.email.endsWith("@demo.invalid"),
  );
  if (items.length)
    write(
      key,
      Object.fromEntries(
        items.map((a) => [a.email, { ...a, id: identifier(), cases: {} }]),
      ),
    );
}
migrate();
const local = online ? {} : localAccounts();
const current = read<string>(session, "");
export const useStore = create<State>((set, get) => ({
  accounts: local,
  current: local[current] ? current : "",
  version: 0,
  save(a) {
    if (online) {
      write("bc-progress:" + a.id, { cases: a.cases, alerts: a.alerts });
      set({ accounts: { [a.email]: a }, current: a.email });
    } else {
      const next = { ...localAccounts(), [a.email]: { ...a } };
      write(key, next);
      write(session, a.email);
      set({ accounts: next, current: a.email });
    }
  },
  logout(remove) {
    const u = get().accounts[get().current];
    if (online) {
      if (remove && u) write("bc-progress:" + u.id, null);
      replaceCatalog([]);
    } else {
      if (remove && u) {
        const all = localAccounts();
        delete all[u.email];
        write(key, all);
      }
      write(session, "");
    }
    set({ current: "", accounts: online ? {} : localAccounts() });
  },
}));
export async function loadCatalog() {
  const email = useStore.getState().current;
  const list = await request<CaseSchema[]>("catalog");
  const { accounts, current, save } = useStore.getState();
  if (email !== current) return;
  replaceCatalog(list);
  const user = accounts[current],
    cases = adopt(user.cases, list);
  if (cases !== user.cases) save({ ...user, cases });
  useStore.setState((s) => ({ version: s.version + 1 }));
}
// Trae lo guardado en la cuenta para los casos que este equipo todavía no conoce.
function adopt(cases: Account["cases"], list: CaseSchema[]) {
  const news = list.filter((c) => c.progress && !cases[c.id]?.started);
  return news.length
    ? {
        ...cases,
        ...Object.fromEntries(
          news.map((c) => [
            c.id,
            { ...blank(), ...cases[c.id], started: true, ...c.progress },
          ]),
        ),
      }
    : cases;
}
export function updateCase(id: string, change: Partial<CaseSchema>) {
  replaceCatalog(catalog.map((c) => (c.id === id ? { ...c, ...change } : c)));
  useStore.setState((s) => ({ version: s.version + 1 }));
}
export async function connect(profile: Profile) {
  const list = await request<CaseSchema[]>("catalog");
  replaceCatalog(list);
  const progress = read<Pick<Account, "cases" | "alerts">>(
    "bc-progress:" + profile.id,
    { cases: {}, alerts: true },
  );
  useStore.getState().save({
    ...profile,
    code: "",
    cases: adopt(progress.cases, list),
    alerts: progress.alerts,
  });
}
export async function restore() {
  if (online) {
    const p = await request<Profile | null>("session");
    if (p) await connect(p);
  }
}
export function useAccount() {
  const { accounts, current, save, logout } = useStore();
  const user = accounts[current];
  return {
    user,
    logout,
    update: (v: Partial<Account>) => {
      const live = useStore.getState();
      if (live.current === current && live.accounts[current])
        save({ ...live.accounts[current], ...v });
    },
  };
}
async function passwordHash(
  password: string,
  salt: string = identifier() + identifier(),
) {
  const enc = new TextEncoder(),
    raw = enc.encode(password),
    s = enc.encode(salt);
  let bytes: Uint8Array;
  if (crypto.subtle) {
    const key = await crypto.subtle.importKey("raw", raw, "PBKDF2", false, [
      "deriveBits",
    ]);
    bytes = new Uint8Array(
      await crypto.subtle.deriveBits(
        { name: "PBKDF2", salt: s, iterations: 600000, hash: "SHA-256" },
        key,
        256,
      ),
    );
  } else
    bytes = await pbkdf2Async(sha256, raw, s, {
      c: 600000,
      dkLen: 32,
      asyncTick: 30,
    });
  return salt + ":" + btoa(String.fromCharCode(...bytes));
}
async function verify(user: Account, password: string) {
  if (
    !user.hash ||
    (await passwordHash(password, user.hash.split(":")[0])) !== user.hash
  )
    throw Error("La contraseña es incorrecta. Inténtalo de nuevo.");
}
export async function authenticate(
  signup: boolean,
  name: string,
  email: string,
  password: string,
  marketing = false,
) {
  if (online)
    return connect(
      await request<Profile>(signup ? "register" : "login", {
        name,
        email,
        password,
        marketing,
        terms: signup,
      }),
    );
  const u = localAccounts()[email],
    save = useStore.getState().save;
  if (!signup) {
    if (!u) throw Error("No hay una cuenta con ese correo. Puedes crear una.");
    await verify(u, password);
    save(u);
    return;
  }
  const duplicate = "Este correo ya está registrado. Inicia sesión.";
  if (u) throw Error(duplicate);
  if (!/^[\p{L}\p{N}][\p{L}\p{N} ._-]{2,19}$/u.test(name))
    throw Error("Usa entre 3 y 20 letras o números en tu nombre de usuario.");
  const plain = (text: string) =>
    text
      .normalize("NFD")
      .replace(/[^\p{L}\p{N}]/gu, "")
      .toLowerCase();
  if (Object.values(localAccounts()).some((a) => plain(a.name) === plain(name)))
    throw Error("Ese nombre de usuario ya existe. Elige otro.");
  const hash = await passwordHash(password);
  if (localAccounts()[email]) throw Error(duplicate);
  save({
    id: identifier(),
    name,
    email,
    hash,
    alerts: true,
    cases: {},
    code: "",
  });
}
export async function manage(user: Account, old: string, password?: string) {
  if (online)
    await request(password ? "password" : "delete", {
      old,
      password,
      confirm: password ? undefined : "ELIMINAR",
    });
  else {
    await verify(user, old);
    if (password)
      useStore.getState().save({ ...user, hash: await passwordHash(password) });
  }
}
