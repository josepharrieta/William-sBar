import { APP_CHECK_ERROR, isDemoEmulator } from "@/lib/security";
import { getAdminAppCheck } from "./firebase-admin";
import { HttpError } from "./http";

export async function verifyAppCheck(
  req: Request,
  env: Record<string, string | undefined> = process.env,
  verify = (token: string): Promise<{ appId: string }> => getAdminAppCheck().verifyToken(token),
) {
  if (isDemoEmulator(env.FIREBASE_PROJECT_ID, env.FIREBASE_AUTH_EMULATOR_HOST, env.FIRESTORE_EMULATOR_HOST)) return;
  const token = req.headers.get("x-firebase-appcheck");
  const app = env.NEXT_PUBLIC_FIREBASE_APP_ID;
  if (!token || !app) throw new HttpError(403, APP_CHECK_ERROR);
  const decoded = await verify(token).catch(() => null);
  if (decoded?.appId !== app) throw new HttpError(403, APP_CHECK_ERROR);
}
