import { beforeAll, describe, expect, it } from "vitest";

const PROJECT = "demo-williams-bar";
process.env.FIREBASE_PROJECT_ID ??= PROJECT;

describe("emulador de Firestore", () => {
  beforeAll(() => {
    expect(process.env.FIRESTORE_EMULATOR_HOST, "corra con npm run test:integration").toBeTruthy();
  });

  it("el Admin SDK escribe y lee dentro de una transacción", async () => {
    const { getDb } = await import("@/server/firebase-admin");
    const db = getDb();
    const ref = db.collection("_probe").doc("t1");
    await db.runTransaction(async (tx) => {
      tx.set(ref, { n: 1 });
    });
    expect((await ref.get()).data()).toEqual({ n: 1 });
  });

  it("las reglas niegan toda escritura sin sesión", async () => {
    const host = process.env.FIRESTORE_EMULATOR_HOST!;
    const res = await fetch(
      `http://${host}/v1/projects/${PROJECT}/databases/(default)/documents/products`,
      { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ fields: {} }) },
    );
    expect(res.status).toBe(403);
  });

  it("las reglas niegan toda lectura sin sesión", async () => {
    const host = process.env.FIRESTORE_EMULATOR_HOST!;
    const res = await fetch(`http://${host}/v1/projects/${PROJECT}/databases/(default)/documents/accounts`);
    expect(res.status).toBe(403);
  });
});
