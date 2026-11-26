import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { isDemoEmulator, SESSION_IDLE_MS } from "@/lib/security";
import { verifyAppCheck } from "@/server/app-check";
import { buildCsp } from "@/server/csp";
import { parseBody } from "@/server/http";
import { z } from "zod";

const demo = {
  FIREBASE_PROJECT_ID: "demo-williams-bar",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
  FIRESTORE_EMULATOR_HOST: "localhost:8080",
};

it("solo omite App Check para el proyecto de demostración con ambos emuladores locales", async () => {
  const verifier = vi.fn();
  const request = new Request("http://test");
  expect(isDemoEmulator("real-project", "localhost:9099", "localhost:8080")).toBe(false);
  expect(isDemoEmulator("demo-project", "http://localhost:9099", "localhost:8080")).toBe(false);
  expect(isDemoEmulator("demo-project", "localhost:9099", "firestore.googleapis.com:8080")).toBe(false);
  await expect(verifyAppCheck(request, demo, verifier)).resolves.toBeUndefined();
  expect(verifier).not.toHaveBeenCalled();
});

it("exige un token válido y de la app registrada fuera del emulador", async () => {
  const env = { FIREBASE_PROJECT_ID: "real-project", NEXT_PUBLIC_FIREBASE_APP_ID: "williams-web" };
  const verify = vi.fn(async () => ({ appId: "williams-web" }));
  await expect(verifyAppCheck(new Request("http://test"), env, verify)).rejects.toMatchObject({ status: 403 });
  const request = new Request("http://test", { headers: { "X-Firebase-AppCheck": "token-de-prueba" } });
  await expect(verifyAppCheck(request, env, verify)).resolves.toBeUndefined();
  expect(verify).toHaveBeenCalledWith("token-de-prueba");
  verify.mockResolvedValueOnce({ appId: "otra-app" });
  await expect(verifyAppCheck(request, env, verify)).rejects.toMatchObject({ status: 403 });
  verify.mockRejectedValueOnce(new Error("interno"));
  await expect(verifyAppCheck(request, env, verify)).rejects.toMatchObject({ status: 403 });
});

it("la CSP de producción exige nonce y HTTPS y excluye orígenes locales", () => {
  const production = buildCsp("abc123", { development: false });
  const script = production.split("; ").find(directive => directive.startsWith("script-src "));
  expect(script).toContain("'nonce-abc123'");
  expect(script).not.toMatch(/unsafe-inline|unsafe-eval/);
  expect(production).toContain("frame-ancestors 'none'");
  expect(production).toContain("upgrade-insecure-requests");
  expect(production).not.toMatch(/localhost|127\.0\.0\.1/);
  const local = buildCsp("other", { development: true, emulators: ["http://127.0.0.1:8080"] });
  expect(local).toContain("http://127.0.0.1:8080");
  expect(local).not.toContain("upgrade-insecure-requests");
  expect(SESSION_IDLE_MS).toBe(30 * 60 * 1000);
});

it("pone un límite a cuerpos JSON aun sin Content-Length", async () => {
  const request = new Request("http://test", { method: "POST", body: JSON.stringify({ name: "a".repeat(17000) }) });
  await expect(parseBody(request, z.object({ name: z.string() }))).rejects.toMatchObject({ status: 413 });
});

it("la CSP deja pasar el dominio al que el SDK de App Check pide el token", () => {
  // Se lee del SDK instalado: en el emulador App Check está apagado y un bloqueo solo aparecería en producción.
  const sdk = readFileSync("node_modules/@firebase/app-check/dist/esm/index.esm.js", "utf8");
  const endpoint = /https:\/\/[a-z.-]*firebaseappcheck\.googleapis\.com/.exec(sdk)?.[0];
  expect(endpoint).toBeTruthy();
  const connect = buildCsp("n", { development: false }).split("; ").find(d => d.startsWith("connect-src "));
  expect(connect!.split(" ")).toContain(endpoint);
});
