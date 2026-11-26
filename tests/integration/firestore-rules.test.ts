import { beforeAll, expect, it } from "vitest";
import { PROJECT, resetEmulators, signIn } from "../helpers/emulator";
import { createUser } from "@/server/users";
import { getDb } from "@/server/firebase-admin";

const shared = ["products/p", "accounts/a", "accounts/a/items/i", "accounts/a/payments/p"];
const privateDocs = ["productCosts/p", "ledger/l", "expenses/e", "shifts/s", "settings/app", "auditLog/a"];
const password = "prueba-local";
let admin: string, employee: string, adminId: string, employeeId: string;

async function access(path: string, token?: string, method = "GET") {
  const url = "http://" + process.env.FIRESTORE_EMULATOR_HOST + "/v1/projects/" + PROJECT + "/databases/(default)/documents/" + path;
  return (await fetch(url, {
    method, headers: { "content-type": "application/json", ...(token && { authorization: "Bearer " + token }) },
    body: method === "PATCH" ? JSON.stringify({ fields: {} }) : undefined,
  })).status;
}

beforeAll(async () => {
  await resetEmulators();
  adminId = (await createUser({ name: "Admin", username: "admin", password, role: "admin" }, null)).uid;
  employeeId = (await createUser({ name: "Ana", username: "ana", password, role: "empleado" }, null)).uid;
  admin = await signIn("admin", password);
  employee = await signIn("ana", password);
  const batch = getDb().batch();
  for (const path of [...shared, ...privateDocs]) batch.set(getDb().doc(path), { present: true });
  await batch.commit();
});

it("aplica los permisos de lectura y deniega escrituras a ambos roles", async () => {
  for (const path of [...shared, ...privateDocs]) {
    expect(await access(path, admin), path).toBe(200);
    expect(await access(path, employee), path).toBe(shared.includes(path) ? 200 : 403);
    expect(await access(path), path).toBe(403);
    for (const token of [employee, admin]) expect(await access(path, token, "PATCH"), path).toBe(403);
  }
  expect(await access("users/" + employeeId, employee)).toBe(200);
  expect(await access("users/" + adminId, employee)).toBe(403);
  expect(await access("users", employee)).toBe(403);
  expect(await access("users", admin)).toBe(200);
  expect(await access("users/" + employeeId, employee, "PATCH")).toBe(403);
  await getDb().doc("_rateLimits/api-test").set({ count: 1, resetAt: 1 });
  expect(await access("_rateLimits/api-test", employee)).toBe(403);
  expect(await access("_rateLimits/api-test", admin)).toBe(403);
});

it("consulta el perfil actual incluso si el token aún es válido", async () => {
  const profile = getDb().doc("users/" + adminId);
  await profile.update({ role: "empleado" });
  expect(await access("ledger/l", admin)).toBe(403);
  await profile.update({ active: false });
  expect(await access("accounts/a", admin)).toBe(403);
  expect(await access("users/" + adminId, admin)).toBe(403);
});
