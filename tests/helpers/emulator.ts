// Utilidades compartidas por las pruebas de integración (Vitest) y e2e (Playwright).
// Requieren los emuladores: corra con npm run test:integration / npm run test:e2e.
import { usernameToEmail } from "@/lib/user-schemas";

export const PROJECT = "demo-williams-bar";
process.env.FIREBASE_PROJECT_ID ??= PROJECT;

function host(name: "FIREBASE_AUTH_EMULATOR_HOST" | "FIRESTORE_EMULATOR_HOST"): string {
  const h = process.env[name];
  if (!h) throw new Error(`Falta ${name}: corra con npm run test:integration o npm run test:e2e`);
  return h;
}

export async function resetEmulators(): Promise<void> {
  await fetch(`http://${host("FIREBASE_AUTH_EMULATOR_HOST")}/emulator/v1/projects/${PROJECT}/accounts`, { method: "DELETE" });
  await fetch(`http://${host("FIRESTORE_EMULATOR_HOST")}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
}

// Inicia sesión como lo haría el navegador y devuelve el token de identidad.
export async function signIn(username: string, password: string): Promise<string> {
  const res = await fetch(`http://${host("FIREBASE_AUTH_EMULATOR_HOST")}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: usernameToEmail(username), password, returnSecureToken: true }),
  });
  const data = (await res.json()) as { idToken?: string };
  if (!res.ok || !data.idToken) throw new Error(`signIn falló para ${username}: ${res.status}`);
  return data.idToken;
}
