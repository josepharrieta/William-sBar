import { randomUUID } from "node:crypto";
import { beforeAll, expect, it } from "vitest";
import { GET, POST } from "@/app/api/profits/route";
import { seedCatalog } from "@/server/catalog";
import { getDb } from "@/server/firebase-admin";
import { createUser } from "@/server/users";
import { resetEmulators, signIn } from "../helpers/emulator";

const db = getDb();
let admin: string;
let employee: string;
const ctx = { params: Promise.resolve({}) };

beforeAll(async () => {
  await resetEmulators();
  const password = "clave-segura";
  await createUser({ name: "Admin", username: "admin", password, role: "admin" }, null);
  await createUser({ name: "Empleado", username: "empleado", password, role: "empleado" }, null);
  admin = await signIn("admin", password);
  employee = await signIn("empleado", password);
  await seedCatalog(db);
});

function request(token: string, query = "", body?: object) {
  return new Request("http://test/api/profits" + query, {
    method: body ? "POST" : "GET", headers: { authorization: "Bearer " + token },
    body: body ? JSON.stringify({ requestId: randomUUID(), ...body }) : undefined,
  });
}

const submit = (body: object) => POST(request(admin, "", body), ctx);

it("protege las lecturas y escrituras y valida fechas y montos", async () => {
  expect((await GET(request(employee), ctx)).status).toBe(403);
  expect((await POST(request(employee, "", { action: "rate", hourlyRate: 100 }), ctx)).status).toBe(403);
  expect((await GET(request(admin, "?period=day&date=2025-02-29"), ctx)).status).toBe(400);
  expect((await submit({ action: "rate", hourlyRate: -1 })).status).toBe(400);
  expect((await submit({ action: "addShift", employee: "Ana", date: "2024-02-29", hours: 0 })).status).toBe(400);
  expect((await submit({ action: "addExpense", description: "Hielo", date: "2024-02-30", amount: 100 })).status).toBe(400);
});

it("calcula día y mes desde el libro, guarda la tarifa del turno y deduplica gastos", async () => {
  await db.doc("ledger/cobro").set({ type: "payment", workDay: "2024-02-15", accountName: "Jimena", amount: 5000 });
  await db.doc("ledger/venta").set({ type: "sale", workDay: "2024-02-15", category: "Cervezas", cost: 20000 / 24, amount: 1300 });
  await db.doc("ledger/marzo").set({ type: "payment", workDay: "2024-03-01", accountName: "Fuera", amount: 8000 });
  expect((await submit({ action: "fixed", month: "2024-02", key: "alquiler", amount: 2900 })).status).toBe(200);
  expect((await submit({ action: "fixed", month: "2024-02", key: "luz", amount: 1450 })).status).toBe(200);
  const shift = await submit({ action: "addShift", employee: "Ana", date: "2024-02-15", hours: 1.5 });
  const { id: shiftId } = await shift.json();
  expect((await submit({ action: "rate", hourlyRate: 2100 })).status).toBe(200);
  const expense = { action: "addExpense", description: "Hielo", date: "2024-02-15", amount: 200, requestId: randomUUID() };
  const created = await (await submit(expense)).json();
  expect(await (await submit(expense)).json()).toEqual(created);

  const day = await GET(request(admin, "?period=day&date=2024-02-15"), ctx);
  expect(day.status).toBe(200);
  expect(await day.json()).toMatchObject({
    income: 5000, cost: 833.33, fixedTotal: 150, payroll: 2700, extrasTotal: 200, expenses: 3050, net: 1116.67, hourlyRate: 2100,
  });
  expect((await db.doc("shifts/" + shiftId).get()).data()).toMatchObject({ hours: 1.5, hourlyRate: 1800 });
  const month = await GET(request(admin, "?period=month&date=2024-02"), ctx);
  expect(await month.json()).toMatchObject({
    income: 5000, cost: 833.33, fixedTotal: 4350, payroll: 2700, extrasTotal: 200, expenses: 7250, net: -3083.33,
  });

  expect((await submit({ action: "removeShift", id: shiftId })).status).toBe(200);
  expect((await submit({ action: "removeExpense", id: created.id })).status).toBe(200);
  expect(await (await GET(request(admin, "?period=day&date=2024-02-15"), ctx)).json()).toMatchObject({
    income: 5000, payroll: 0, extrasTotal: 0, expenses: 150, net: 4016.67,
  });
  expect((await db.collection("auditLog").where("target", "==", shiftId).get()).docs.map(doc => doc.get("action")))
    .toEqual(expect.arrayContaining(["profit.addShift", "profit.removeShift"]));
});
