import { getDb } from "./firebase-admin";
import { HttpError } from "./http";

const periodMs = 60_000;
export const ratePolicies = { api: 120, export: 12 };
export type RatePolicy = keyof typeof ratePolicies;
type Lease = { remaining: number; resetAt: number };
const leases = new Map<string, Lease>();
const reservations = new Map<string, Promise<void>>();

async function reserve(key: string, policy: RatePolicy) {
  const db = getDb();
  const ref = db.doc("_rateLimits/" + key);
  const lease = await db.runTransaction(async tx => {
    const snapshot = await tx.get(ref);
    const now = Date.now();
    const previousReset = snapshot.get("resetAt") as number | undefined;
    const active = typeof previousReset === "number" && previousReset > now;
    const resetAt = active ? previousReset : now + periodMs;
    const count = active ? (snapshot.get("count") as number) : 0;
    if (count >= ratePolicies[policy]) {
      throw new HttpError(429, "Demasiadas peticiones. Espere un momento e intente de nuevo.", {
        "retry-after": String(Math.ceil((resetAt - now) / 1000)),
      });
    }
    // Cada permiso reservado ya cuenta en toda la aplicación, incluso si esta instancia se apaga.
    const remaining = Math.min(policy === "api" ? 6 : 1, ratePolicies[policy] - count);
    tx.set(ref, { count: count + remaining, resetAt });
    return { remaining, resetAt };
  });
  leases.set(key, lease);
}

export async function checkRateLimit(uid: string, policy: RatePolicy) {
  const key = policy + "-" + uid;
  for (;;) {
    const lease = leases.get(key);
    if (lease && lease.remaining > 0 && lease.resetAt > Date.now()) {
      lease.remaining--;
      return;
    }
    let pending = reservations.get(key);
    if (!pending) {
      pending = reserve(key, policy).finally(() => reservations.delete(key));
      reservations.set(key, pending);
    }
    await pending;
  }
}
