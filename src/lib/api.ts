import { getClientAuth } from "./firebase/client";

export const SESSION_EXPIRED = "session-expired";

export type ApiResult<T> = { ok: true; status: number; data: T } | { ok: false; status: number; error: string };

// Toda escritura y consulta privada pasa por las rutas de servidor con el token de la persona.
export async function apiFetch<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<ApiResult<T>> {
  const user = getClientAuth().currentUser;
  if (!user) return { ok: false, status: 401, error: "No autorizado." };
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? "GET",
      headers: { authorization: `Bearer ${await user.getIdToken()}`, "content-type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    return { ok: false, status: 0, error: "Sin conexión." };
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (res.status === 401) window.dispatchEvent(new Event(SESSION_EXPIRED));
  return res.ok ? { ok: true, status: res.status, data: data as T } : { ok: false, status: res.status, error: data?.error ?? "Error del servidor." };
}
