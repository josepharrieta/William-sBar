import { expect, it } from "vitest";
import { GET } from "@/app/api/me/route";
import { getAdminAuth, getDb } from "@/server/firebase-admin";
import { ratePolicies } from "@/server/rate-limit";
import { createUser } from "@/server/users";
import { resetEmulators, signIn } from "../helpers/emulator";

it("aplica una cuota compartida por usuario y comunica cuándo se puede reintentar", { timeout: 40000 }, async () => {
  await resetEmulators();
  const password = "clave-segura";
  const user = await createUser({ name: "Ana", username: "ana", password, role: "empleado" }, null);
  await createUser({ name: "Juan", username: "juan", password, role: "empleado" }, null);
  const ana = await signIn("ana", password);
  const juan = await signIn("juan", password);
  const counter = getDb().doc("_rateLimits/api-" + user.uid);
  await counter.set({ count: ratePolicies.api - 1, resetAt: Date.now() + 60_000 });
  const verify = (token: string) => GET(new Request("http://test/api/me", { headers: { authorization: "Bearer " + token } }),
    { params: Promise.resolve({}) });

  const results = await Promise.all([verify(ana), verify(ana)]);
  expect(results.map(response => response.status).sort()).toEqual([200, 429]);
  const limited = results.find(response => response.status === 429)!;
  expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
  expect(limited.headers.get("cache-control")).toBe("no-store");
  expect((await verify(juan)).status).toBe(200);
  await counter.update({ resetAt: Date.now() - 1 });
  expect((await verify(ana)).status).toBe(200);
  const reserved = (await counter.get()).get("count");
  expect(reserved).toBeGreaterThan(1);
  expect((await verify(ana)).status).toBe(200);
  expect((await counter.get()).get("count")).toBe(reserved);
});

it("la creación de usuario vuelve a comprobar el rol en la transacción y revierte el alta si falla", async () => {
  const password = "clave-segura";
  const actor = await createUser({ name: "Laura", username: "laura", password, role: "empleado" }, null);
  await expect(createUser({ name: "Nuevo usuario", username: "nuevo", password, role: "empleado" }, actor.uid))
    .rejects.toMatchObject({ status: 403 });
  await expect(getAdminAuth().getUserByEmail("nuevo@williamsbar.internal")).rejects.toMatchObject({ code: "auth/user-not-found" });
  expect((await getDb().collection("users").where("username", "==", "nuevo").get()).empty).toBe(true);
});
