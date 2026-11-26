import { NextResponse } from "next/server";
import type { Role } from "@/lib/constants";
import { getAdminAuth, getDb } from "./firebase-admin";
import { HttpError } from "./http";
import { verifyAppCheck } from "./app-check";
import { checkRateLimit, type RatePolicy } from "./rate-limit";

export type Actor = { uid: string; name: string; username: string; role: Role };

// Token válido y no revocado -> el usuario existe y sigue activo -> el rol sale del documento
// (no del token: un admin degradado con token viejo no conserva permisos).
export async function authenticate(req: Request): Promise<Actor> {
  const token = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!token) throw new HttpError(401, "No autorizado.");
  const decoded = await getAdminAuth()
    .verifyIdToken(token, true)
    .catch(() => {
      throw new HttpError(401, "No autorizado.");
    });
  const u = (await getDb().doc(`users/${decoded.uid}`).get()).data();
  if (!u || u.active !== true) throw new HttpError(401, "Sesión no válida.");
  return { uid: decoded.uid, name: u.name, username: u.username, role: u.role };
}

type Ctx<P> = { params: Promise<P> };

// Orden fijo de toda ruta: token -> rol -> (la ruta valida con Zod y ejecuta la transacción).
export function route<P = Record<string, never>>(
  roles: readonly Role[],
  fn: (a: { actor: Actor; req: Request; params: P }) => Promise<unknown>,
  ratePolicy: (req: Request) => RatePolicy = () => "api",
) {
  return async (req: Request, ctx: Ctx<P>): Promise<Response> => {
    try {
      await verifyAppCheck(req);
      const actor = await authenticate(req);
      if (!roles.includes(actor.role)) throw new HttpError(403, "No tiene permiso para esto.");
      await checkRateLimit(actor.uid, ratePolicy(req));
      const out = await fn({ actor, req, params: await ctx.params });
      const response = out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
      response.headers.set("cache-control", "no-store");
      return response;
    } catch (e) {
      if (e instanceof HttpError) {
        const headers = new Headers(e.headers);
        headers.set("cache-control", "no-store");
        return NextResponse.json({ error: e.message }, { status: e.status, headers });
      }
      console.error(e);
      return NextResponse.json({ error: "Error del servidor." }, { status: 500, headers: { "cache-control": "no-store" } });
    }
  };
}
