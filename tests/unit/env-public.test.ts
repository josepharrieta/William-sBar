import { describe, expect, it } from "vitest";
import { parsePublicEnv } from "@/lib/env";

const ok = {
  NEXT_PUBLIC_FIREBASE_API_KEY: "k",
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "x.firebaseapp.com",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "x",
  NEXT_PUBLIC_FIREBASE_APP_ID: "1:2:web:3",
};

describe("parsePublicEnv", () => {
  it("acepta la configuración web sin emulador", () => {
    expect(parsePublicEnv(ok).NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST).toBeUndefined();
  });

  it("nombra la variable que falta", () => {
    expect(() => parsePublicEnv({ ...ok, NEXT_PUBLIC_FIREBASE_API_KEY: undefined })).toThrow(/NEXT_PUBLIC_FIREBASE_API_KEY/);
  });
});
