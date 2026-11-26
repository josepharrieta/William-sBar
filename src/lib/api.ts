import { getClientAuth } from "./firebase/client";

export const SESSION_EXPIRED = "session-expired";

export type ApiResult<T> = { ok: true; status: number; data: T } | { ok: false; status: number; error: string };
type ApiError = Extract<ApiResult<never>, { ok: false }>;
type ApiOptions = { method?: string; body?: unknown };

// Las peticiones al servidor llevan el token de la persona.
async function request(path: string, init: ApiOptions): Promise<Response | ApiError> {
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
  if (res.ok) return res;
  if (res.status === 401) window.dispatchEvent(new Event(SESSION_EXPIRED));
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  return { ok: false, status: res.status, error: data?.error ?? "Error del servidor." };
}

export async function apiFetch<T = unknown>(path: string, init: ApiOptions = {}): Promise<ApiResult<T>> {
  const result = await request(path, init);
  if (!(result instanceof Response)) return result;
  return { ok: true, status: result.status, data: await result.json().catch(() => null) as T };
}

export async function apiFile(path: string): Promise<ApiResult<Blob>> {
  const result = await request(path, {});
  if (!(result instanceof Response)) return result;
  try {
    return { ok: true, status: result.status, data: await result.blob() };
  } catch {
    return { ok: false, status: 0, error: "No se pudo descargar el archivo." };
  }
}
