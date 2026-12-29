import { create } from "zustand";
export const online = !!document.querySelector('meta[name="bc-service"]');
// La edición de prueba responde sin servidor: sus cuentas viven en este equipo.
export const trial = !!document.querySelector('meta[name="bc-app"]');
export type Profile = {
  id: string;
  name: string;
  email: string;
  marketing?: boolean;
  terms?: boolean;
  password?: boolean;
};
export type Config = {
  business: string;
  rut: string;
  address: string;
  contact: string;
  shipping: number;
  theme: string;
  banner: string;
  google: boolean;
  mail: boolean;
  webpay: string;
  version: string;
  promo: {
    name: string;
    type: string;
    value: number;
    ends: number;
    kind: string;
    some: boolean;
  } | null;
};
export const useConfig = create<{ config?: Config }>(() => ({}));
// Google no permite su ingreso dentro de una app: allí se oculta el botón.
export const inApp = /BlackCypherApp/.test(navigator.userAgent);
export const pesos = (n: number) => "$" + n.toLocaleString("es-CL");
let config: Promise<Config> | undefined;
export function getConfig(fresh = false) {
  if (fresh || !config) {
    config = request<Config>("config");
    config.then(
      (c) => {
        document.documentElement.dataset.season = c.theme;
        useConfig.setState({ config: c });
      },
      () => (config = undefined),
    );
  }
  return config;
}
export function message(err: unknown) {
  return err instanceof Error
    ? err.message
    : "No pudimos completar la operación.";
}
export async function request<T>(
  action: string,
  data: object = {},
): Promise<T> {
  if (!online) throw Error("Esta función necesita la versión conectada.");
  let res: Response;
  try {
    res = await fetch("/api/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw Error(
      "No hay conexión con Black Cypher. Revisa la red y vuelve a intentarlo.",
    );
  }
  const result = await res.json().catch(() => {
    throw Error("El servidor no está disponible. Inténtalo de nuevo.");
  });
  if (!res.ok) {
    if (res.status === 401 && action !== "login")
      window.dispatchEvent(new Event("session-ended"));
    // `wait` son los segundos que faltan cuando el servidor bloquea los intentos.
    throw Object.assign(
      Error(result.error || "No se pudo completar la operación."),
      { wait: result.wait as number | undefined },
    );
  }
  return result;
}
