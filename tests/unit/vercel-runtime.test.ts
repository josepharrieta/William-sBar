import { execFileSync } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import { createRequire } from "node:module";
import { expect, it } from "vitest";

// El entorno de funciones de Vercel no permite require() de módulos solo-ESM: en producción
// toda ruta privada respondía 500 (jwks-rsa -> jose 6). Aquí se reproduce desactivando esa función.
it("firebase-admin carga sin require() de módulos ESM", () => {
  const code = "require('firebase-admin/app-check'); require('firebase-admin/auth'); process.stdout.write('ok')";
  expect(execFileSync(process.execPath, ["--no-experimental-require-module", "-e", code], { encoding: "utf8" })).toBe("ok");
});

// jwks-rsa es lo que verifica los tokens de App Check: con la versión de jose forzada debe seguir sacando la llave.
it("jwks-rsa sigue convirtiendo una llave pública JWK a PEM", async () => {
  const { retrieveSigningKeys } = createRequire(import.meta.url)("jwks-rsa/src/utils.js");
  const { publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", use: "sig", alg: "RS256" };
  const [key] = await retrieveSigningKeys([jwk]);
  expect(key.kid).toBe("k1");
  expect(key.getPublicKey().trim()).toBe(publicKey.export({ format: "pem", type: "spki" }).toString().trim());
});
