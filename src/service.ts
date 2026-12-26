export const online = !!document.querySelector('meta[name="bc-service"]');
export type Profile = {
  id: string;
  name: string;
  email: string;
  owner: boolean;
};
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
    throw Error(result.error || "No se pudo completar la operación.");
  }
  return result;
}
