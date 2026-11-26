import { describe, expect, it } from "vitest";
import { parseServerEnv } from "@/lib/env";

const prod = {
  FIREBASE_PROJECT_ID: "williams-bar",
  FIREBASE_CLIENT_EMAIL: "svc@williams-bar.iam.gserviceaccount.com",
  // como la entrega Vercel: con \n escapados (barra + n)
  FIREBASE_PRIVATE_KEY: String.raw`-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n`,
};

describe("parseServerEnv", () => {
  it("rechaza si falta el id del proyecto", () => {
    expect(() => parseServerEnv({})).toThrow(/FIREBASE_PROJECT_ID/);
  });

  it("en producción exige correo y llave de servicio", () => {
    expect(() => parseServerEnv({ FIREBASE_PROJECT_ID: "williams-bar" })).toThrow(
      /FIREBASE_CLIENT_EMAIL|FIREBASE_PRIVATE_KEY/,
    );
  });

  it("convierte los \n escapados de la llave en saltos de línea reales", () => {
    const env = parseServerEnv(prod);
    expect(env.FIREBASE_PRIVATE_KEY).toBe("-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n");
  });

  it("con emulador no exige llave de servicio", () => {
    const env = parseServerEnv({
      FIREBASE_PROJECT_ID: "demo-williams-bar",
      FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
    });
    expect(env.FIREBASE_PRIVATE_KEY).toBeUndefined();
  });

  it("rechaza un correo de servicio inválido", () => {
    expect(() => parseServerEnv({ ...prod, FIREBASE_CLIENT_EMAIL: "no-es-correo" })).toThrow(
      /FIREBASE_CLIENT_EMAIL/,
    );
  });

  it("rechaza emuladores remotos y emuladores en proyectos reales", () => {
    expect(() => parseServerEnv({ ...prod, FIREBASE_AUTH_EMULATOR_HOST: "localhost:9099" })).toThrow(/FIREBASE_AUTH_EMULATOR_HOST/);
    expect(() => parseServerEnv({ FIREBASE_PROJECT_ID: "demo-williams-bar", FIRESTORE_EMULATOR_HOST: "db.example.com:8080" }))
      .toThrow(/FIRESTORE_EMULATOR_HOST/);
  });
});
