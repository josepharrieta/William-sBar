import { randomUUID } from "node:crypto";
import { beforeAll, expect, it } from "vitest";
import { POST } from "@/app/api/products/route";
import { PATCH } from "@/app/api/products/[id]/route";
import { seedCatalog } from "@/server/catalog";
import { getDb } from "@/server/firebase-admin";
import { createUser } from "@/server/users";
import { resetEmulators, signIn } from "../helpers/emulator";

let admin: string;
let employee: string;
const password = "clave-segura";
const db = getDb();

beforeAll(async () => {
  await resetEmulators();
  await createUser({ name: "Admin", username: "admin", password, role: "admin" }, null);
  await createUser({ name: "Ana", username: "ana", password, role: "empleado" }, null);
  admin = await signIn("admin", password);
  employee = await signIn("ana", password);
  await seedCatalog(db);
});

function request(body: object, token: string, method = "PATCH") {
  return new Request("http://test/api/products", {
    method, headers: { authorization: "Bearer " + token },
    body: JSON.stringify({ requestId: randomUUID(), ...body }),
  });
}

function patch(id: string, body: object, token = admin) {
  return PATCH(request(body, token), { params: Promise.resolve({ id }) });
}

it("valida permisos e impide existencias negativas y precios inválidos", async () => {
  expect((await patch("imperial", { action: "add", amount: 1 }, employee)).status).toBe(403);
  expect((await patch("imperial", { action: "add", amount: -1 })).status).toBe(409);
  expect((await patch("imperial", { action: "price", price: -1 })).status).toBe(400);
  expect((await patch("imperial", { action: "count", stock: 1.5, expectedStock: 0 })).status).toBe(400);
});

it("suma una unidad y una caja concurrentemente, deduplica y protege conteos desactualizados", async () => {
  const unit = { action: "add", amount: 1, requestId: randomUUID() };
  const results = await Promise.all([patch("pilsen", unit), patch("pilsen", { action: "add", amount: "box" })]);
  expect(results.map(result => result.status)).toEqual([200, 200]);
  expect((await patch("pilsen", unit)).status).toBe(200);
  expect((await patch("pilsen", { action: "count", stock: 7, expectedStock: 0 })).status).toBe(409);
  expect((await db.doc("products/pilsen").get()).get("stock")).toBe(25);
  expect((await patch("pilsen", { action: "count", stock: 7, expectedStock: 25 })).status).toBe(200);
  expect((await patch("pilsen", { action: "add", amount: -1 })).status).toBe(200);
  expect((await db.doc("products/pilsen").get()).get("stock")).toBe(6);
  expect((await db.collection("auditLog").where("target", "==", "pilsen").get()).size).toBe(4);
});

it("guarda licores en ml y separa costos y precios", async () => {
  expect((await patch("cacique", { action: "add", amount: 1 })).status).toBe(200);
  expect((await patch("cacique", { action: "price", smallPrice: 1600 })).status).toBe(200);
  expect((await patch("cacique", { action: "details", bottleMl: 750, smallMl: 50, largeMl: 30, cost: 8900 })).status).toBe(400);
  expect((await patch("cacique", { action: "details", bottleMl: 750, smallMl: 30, largeMl: 50, cost: 8900 })).status).toBe(200);
  expect((await db.doc("products/cacique").get()).data()).toMatchObject({ stock: 1000, bottleMl: 750, smallMl: 30, largeMl: 50, smallPrice: 1600, largePrice: 2000 });
  expect((await db.doc("products/cacique").get()).get("cost")).toBeUndefined();
  expect((await db.doc("productCosts/cacique").get()).data()).toEqual({ basis: "bottle", cost: 8900 });
});

it("crea un producto y su costo en la misma operación", async () => {
  const body = { requestId: randomUUID(), category: "Comidas", name: "Patacones", unitsPerBox: 1, price: 2000, stock: 3, cost: null };
  const call = (token: string) => POST(request(body, token, "POST"), { params: Promise.resolve({}) });
  expect((await call(employee)).status).toBe(403);
  const response = await call(admin);
  expect(response.status).toBe(201);
  const { id } = await response.json();
  expect(await (await call(admin)).json()).toEqual({ id });
  expect((await db.doc("products/" + id).get()).data()).toMatchObject({ name: "Patacones", stock: 3, active: true });
  expect((await db.doc("productCosts/" + id).get()).data()).toEqual({ basis: "unit", cost: null });
});
