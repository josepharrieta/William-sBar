import { getClientAuth } from "./firebase/client";
import { appCheckToken } from "./firebase/app-check";
import { APP_CHECK_ERROR } from "./security";

export const SESSION_EXPIRED = "session-expired";

export type ApiResult<T> = { ok: true; status: number; data: T } | { ok: false; status: number; error: string };
type ApiError = Extract<ApiResult<never>, { ok: false }>;
type ApiOptions = { method?: string; body?: unknown };

// Las peticiones al servidor llevan el token de la persona.
async function request(path: string, init: ApiOptions): Promise<Response | ApiError> {
  const auth = getClientAuth();
  const user = auth.currentUser;
  if (!user) return { ok: false, status: 401, error: "No autorizado." };
  let res: Response;
  try {
    const check = await appCheckToken(auth.app).catch(() => null);
    if (check === null) return { ok: false, status: 403, error: APP_CHECK_ERROR };
    const idToken = await user.getIdToken();
    if (auth.currentUser !== user) return { ok: false, status: 401, error: "No autorizado." };
    res = await fetch(path, {
      method: init.method ?? "GET",
      headers: {
        authorization: `Bearer ${idToken}`, "content-type": "application/json",
        ...(check ? { "X-Firebase-AppCheck": check } : {}),
      },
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
