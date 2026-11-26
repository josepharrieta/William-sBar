import { randomUUID } from "node:crypto";
import { beforeAll, expect, it } from "vitest";
import { POST } from "@/app/api/accounts/route";
import { PATCH } from "@/app/api/accounts/[id]/route";
import { GET } from "@/app/api/accounts/clock/route";
import { seedCatalog } from "@/server/catalog";
import { getDb } from "@/server/firebase-admin";
import { createUser } from "@/server/users";
import { resetEmulators, signIn } from "../helpers/emulator";

const db = getDb();
const password = "clave-segura";
let ana: string;
let juan: string;
let anaId: string;
let juanId: string;

beforeAll(async () => {
  await resetEmulators();
  anaId = (await createUser({ username: "ana", name: "Ana", password, role: "empleado" }, null)).uid;
  juanId = (await createUser({ username: "juan", name: "Juan", password, role: "empleado" }, null)).uid;
  ana = await signIn("ana", password);
  juan = await signIn("juan", password);
  await seedCatalog(db);
});

function request(method: string, token?: string, body?: object) {
  return new Request("http://test/api/accounts", {
    method,
    headers: token ? { authorization: "Bearer " + token } : undefined,
    body: body ? JSON.stringify({ requestId: randomUUID(), ...body }) : undefined,
  });
}

async function open(name: string, token = ana, requestId = randomUUID()) {
  const response = await POST(request("POST", token, { name, requestId }), { params: Promise.resolve({}) });
  expect(response.status).toBe(201);
  return (await response.json()).id as string;
}

function change(id: string, body: object, token = ana) {
  return PATCH(request("PATCH", token, body), { params: Promise.resolve({ id }) });
}

function account(id: string) {
  return db.doc("accounts/" + id);
}

async function itemId(id: string) {
  const items = await account(id).collection("items").get();
  expect(items.size).toBe(1);
  return items.docs[0]!.id;
}

const consume = (productId: string) => ({ action: "add", productId, variant: "unit" });

it("exige sesión y valida el nombre, registra quién abrió y distingue cuentas con el mismo nombre", async () => {
  expect((await POST(request("POST", undefined, { name: "Luis" }), { params: Promise.resolve({}) })).status).toBe(401);
  expect((await POST(request("POST", ana, { name: "   " }), { params: Promise.resolve({}) })).status).toBe(400);
  const requestId = randomUUID();
  const first = await open("Luis", ana, requestId);
  expect(await open("Luis", ana, requestId)).toBe(first);
  const second = await open("Luis", juan);
  expect(first).not.toBe(second);
  const saved = await account(first).get();
  expect(saved.data()).toMatchObject({ name: "Luis", status: "open", paid: 0, total: 0, count: 0, openedBy: anaId, openedByName: "Ana" });
  expect(saved.get("openedAt").toMillis()).toBeLessThanOrEqual(Date.now());
});

it("dos empleados piden la última unidad y exactamente uno puede anotarla", { timeout: 40000 }, async () => {
  await db.doc("products/pilsen").update({ stock: 1 });
  const ids = [await open("Mesa 1"), await open("Mesa 2", juan)];
  const attempt = { ...consume("pilsen"), requestId: randomUUID() };
  const responses = await Promise.all([change(ids[0]!, attempt, ana), change(ids[1]!, attempt, juan)]);
  expect(responses.map(r => r.status).sort()).toEqual([200, 409]);
  expect(await responses.find(r => r.status === 409)!.json()).toEqual({ error: "Agotado" });
  const winner = responses[0]!.ok ? 0 : 1;
  const id = ids[winner]!;
  expect((await change(id, attempt, [ana, juan][winner]!)).status).toBe(200);
  expect((await db.doc("products/pilsen").get()).get("stock")).toBe(0);
  expect((await account(id).get()).data()).toMatchObject({ total: 1300, count: 1 });
  const item = await account(id).collection("items").doc(await itemId(id)).get();
  expect(item.data()).toMatchObject({ productId: "pilsen", unitPrice: 1300, quantity: 1, actor: [anaId, juanId][winner] });
  expect(item.get("cost")).toBeUndefined();
  expect((await db.collection("ledger").where("accountId", "==", id).get()).docs[0]?.data()).toMatchObject({ type: "sale", amount: 1300, cost: 20000 / 24 });
});

it("cada trago consume sus ml y quitarlo devuelve la medida y revierte el costo originales", async () => {
  const id = await open("Licor");
  const liquor = db.doc("products/cacique");
  await liquor.update({ stock: 1000 });
  expect((await change(id, { action: "add", productId: "cacique", variant: "small" })).status).toBe(409);
  await liquor.update({ smallMl: 30, largeMl: 50 });
  await db.doc("productCosts/cacique").update({ cost: 9000 });
  expect((await change(id, { action: "add", productId: "cacique", variant: "large" })).status).toBe(200);
  const item = await itemId(id);
  expect((await liquor.get()).get("stock")).toBe(950);
  await liquor.update({ largeMl: 60, largePrice: 2200 });
  await db.doc("productCosts/cacique").update({ cost: 12000 });
  expect((await account(id).get()).get("total")).toBe(2000);
  expect((await change(id, { action: "remove", itemId: item })).status).toBe(200);
  expect((await change(id, { action: "remove", itemId: item })).status).toBe(409);
  expect((await liquor.get()).get("stock")).toBe(1000);
  const ledger = await db.collection("ledger").where("accountId", "==", id).get();
  expect(ledger.docs.map(d => d.get("cost")).sort((a, b) => a - b)).toEqual([-450, 450]);
  expect((await account(id).get()).data()).toMatchObject({ total: 0, count: 0 });
  expect((await change(id, { action: "add", productId: "cacique", variant: "small" })).status).toBe(200);
  expect((await liquor.get()).get("stock")).toBe(970);
});

it("impide cobrar de más en dos sesiones y cerrar cobra solo el pendiente", { timeout: 40000 }, async () => {
  const id = await open("Pago");
  await db.doc("products/imperial").update({ stock: 5 });
  expect((await change(id, consume("imperial"))).status).toBe(200);
  const amount = { action: "pay", amount: 800 };
  const payments = await Promise.all([change(id, amount), change(id, amount, juan)]);
  expect(payments.map(r => r.status).sort()).toEqual([200, 409]);
  expect((await account(id).get()).data()).toMatchObject({ status: "open", paid: 800 });
  const close = { action: "close", requestId: randomUUID() };
  expect((await change(id, close, juan)).status).toBe(200);
  expect((await change(id, close, juan)).status).toBe(200);
  expect((await account(id).get()).data()).toMatchObject({ status: "closed", paid: 1300, closedBy: juanId });
  expect(await (await change(id, consume("imperial"))).json()).toEqual({ error: "La cuenta ya se cerró" });
  expect((await change(id, { action: "reopen" })).status).toBe(200);
  expect((await change(id, consume("imperial"))).status).toBe(200);
  expect((await change(id, { action: "pay" })).status).toBe(200);
  expect((await change(id, { action: "pay" })).status).toBe(409);
  expect((await account(id).get()).data()).toMatchObject({ status: "open", paid: 2600, total: 2600 });
  const docs = await account(id).collection("payments").get();
  expect(docs.docs.map(d => d.get("amount")).sort((a, b) => a - b)).toEqual([500, 800, 1300]);
  expect(docs.docs.find(d => d.get("amount") === 500)?.get("actor")).toBe(juanId);
});

it("oculta eliminadas y cerradas pagadas de días previos y conserva pagos y documentos", async () => {
  const id = await open("Eliminar");
  await db.doc("products/sol").update({ stock: 1 });
  await change(id, consume("sol"));
  await change(id, { action: "pay" });
  expect((await change(id, { action: "delete" })).status).toBe(400);
  expect((await change(id, { action: "delete", confirm: true })).status).toBe(200);
  expect((await account(id).get()).get("status")).toBe("deleted");
  expect(await (await change(id, { action: "reopen" })).json()).toEqual({ error: "La cuenta fue eliminada." });
  const ledger = await db.collection("ledger").where("accountId", "==", id).get();
  expect(ledger.docs.find(d => d.get("type") === "payment")?.get("amount")).toBe(1300);
  expect((await db.doc("products/sol").get()).get("stock")).toBe(0);
  expect((await db.collection("auditLog").where("target", "==", id).get()).docs.map(d => d.get("action")))
    .toEqual(expect.arrayContaining(["account.open", "account.add", "account.pay", "account.delete"]));

  const opened = await open("Abierta ayer");
  const closed = await open("Cerrada ayer");
  const today = await open("Cerrada hoy");
  await change(closed, { action: "close" });
  await change(today, { action: "close" });
  await account(closed).update({ visibleThrough: "2000-01-01", closedDay: "2000-01-01" });
  await account(opened).update({ workDay: "2000-01-01" });
  const clock = await GET(request("GET", ana), { params: Promise.resolve({}) });
  const { workDay } = await clock.json();
  const visible = (await db.collection("accounts").where("visibleThrough", ">=", workDay).get()).docs.map(d => d.id);
  expect(visible).toEqual(expect.arrayContaining([opened, today]));
  expect(visible).not.toContain(closed);
  expect(visible).not.toContain(id);
});

it("conserva el pago y el inventario si quitar un consumo dejaría el total por debajo de lo cobrado", async () => {
  const id = await open("Consumo pagado");
  await db.doc("products/corona").update({ stock: 1 });
  expect((await change(id, consume("corona"))).status).toBe(200);
  expect((await change(id, { action: "pay" })).status).toBe(200);
  const item = await itemId(id);
  const rejected = await change(id, { action: "remove", itemId: item });
  expect(rejected.status).toBe(409);
  expect((await account(id).get()).data()).toMatchObject({ total: 1300, paid: 1300, count: 1 });
  expect((await account(id).collection("items").doc(item).get()).get("removed")).toBe(false);
  expect((await db.doc("products/corona").get()).get("stock")).toBe(0);
});
