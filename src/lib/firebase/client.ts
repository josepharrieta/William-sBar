import { getApps, initializeApp } from "firebase/app";
import { browserSessionPersistence, connectAuthEmulator, getAuth, initializeAuth, type Auth } from "firebase/auth";
import { parsePublicEnv } from "@/lib/env";
import { initAppCheck } from "./app-check";

// Solo para el navegador. Las variables NEXT_PUBLIC_* deben nombrarse literalmente para que Next las incluya.
// La sesión dura lo que dure la pestaña (computadoras compartidas del bar).
export function getClientAuth(): Auth {
  const env = parsePublicEnv({
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST,
  });
  const existing = getApps()[0];
  const app =
    existing ??
    initializeApp({
      apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      appId: env.NEXT_PUBLIC_FIREBASE_APP_ID,
    });
  initAppCheck(app);
  const auth = existing ? getAuth(app) : initializeAuth(app, { persistence: browserSessionPersistence });
  const host = env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST;
  if (host && !auth.emulatorConfig) connectAuthEmulator(auth, `http://${host}`, { disableWarnings: true });
  return auth;
}
