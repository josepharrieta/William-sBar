import { beforeEach, expect, it } from "vitest";
import { resetEmulators } from "../helpers/emulator";
import { getDb } from "@/server/firebase-admin";
import { seedCatalog } from "@/server/catalog";

beforeEach(resetEmulators);

it("carga el menú del prototipo en cero y conserva los cambios al repetir la carga", async () => {
  const db = getDb();
  await seedCatalog(db);
  const products = await db.collection("products").get();
  expect(products.size).toBe(30);
  for (const [category, count] of Object.entries({ Cervezas: 11, Licores: 6, Refrescos: 6, Comidas: 7 })) {
    expect(products.docs.filter(p => p.get("category") === category)).toHaveLength(count);
  }
  for (const p of products.docs) {
    expect(p.get("stock")).toBe(0);
    expect(p.get("active")).toBe(true);
    expect(p.get("cost")).toBeUndefined();
  }
  expect((await db.doc("products/cacique").get()).data()).toMatchObject({ smallPrice: 1500, largePrice: 2000, bottleMl: 1000 });
  expect((await db.doc("products/cacique").get()).data()).not.toHaveProperty("smallMl");
  expect((await db.doc("settings/app").get()).data()).toMatchObject({ cutoffTime: "00:00", timeZone: "America/Costa_Rica" });
  expect((await db.doc("productCosts/imperial").get()).get("cost")).toBe(20000);
  await db.doc("products/imperial").update({ stock: 12, price: 1400 });
  await db.doc("productCosts/imperial").update({ cost: 21000 });
  await seedCatalog(db);
  expect((await db.doc("products/imperial").get()).data()).toMatchObject({ stock: 12, price: 1400 });
  expect((await db.doc("productCosts/imperial").get()).get("cost")).toBe(21000);
});
