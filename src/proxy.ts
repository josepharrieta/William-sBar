import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { isDemoEmulator } from "@/lib/security";
import { buildCsp } from "@/server/csp";

export function proxy(request: NextRequest) {
  const nonce = randomBytes(16).toString("base64");
  const { FIREBASE_PROJECT_ID, FIREBASE_AUTH_EMULATOR_HOST, FIRESTORE_EMULATOR_HOST } = process.env;
  const emulators = isDemoEmulator(FIREBASE_PROJECT_ID, FIREBASE_AUTH_EMULATOR_HOST, FIRESTORE_EMULATOR_HOST)
    ? [FIREBASE_AUTH_EMULATOR_HOST, FIRESTORE_EMULATOR_HOST].map(host => "http://" + host)
    : [];
  const csp = buildCsp(nonce, { development: process.env.NODE_ENV === "development", emulators });

  const headers = new Headers(request.headers);
  headers.set("content-security-policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("content-security-policy", csp);
  response.headers.set("cache-control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/((?!api/|_next/|favicon.ico|fondo-bar.jpg).*)"],
};
