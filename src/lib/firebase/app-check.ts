import type { FirebaseApp } from "firebase/app";
import { getToken, initializeAppCheck, ReCaptchaEnterpriseProvider, type AppCheck } from "firebase/app-check";
import { isDemoEmulator } from "@/lib/security";

export function usesDemoEmulators(app: FirebaseApp) {
  return isDemoEmulator(
    app.options.projectId,
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST,
    process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST,
  );
}

let appCheck: AppCheck | undefined;

export function initAppCheck(app: FirebaseApp) {
  const key = process.env.NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY;
  if (!key || usesDemoEmulators(app)) return undefined;
  appCheck ??= initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(key),
    isTokenAutoRefreshEnabled: true,
  });
  return appCheck;
}

export async function appCheckToken(app: FirebaseApp) {
  if (usesDemoEmulators(app)) return undefined;
  const instance = initAppCheck(app);
  if (!instance) throw new Error("App Check requiere la clave pública del sitio.");
  return (await getToken(instance)).token;
}
