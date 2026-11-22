import { beforeEach, describe, expect, it } from "vitest";
import { resetEmulators, signIn } from "../helpers/emulator";
import { getAdminAuth, getDb } from "@/server/firebase-admin";
import { createUser } from "@/server/users";
import { createFirstAdmin } from "@/server/bootstrap";
import * as usersRoute from "@/app/api/users/route";
import * as userRoute from "@/app/api/users/[uid]/route";
import * as meRoute from "@/app/api/me/route";

const PW = "clave-segura-1";
type Handler = (req: Request, ctx: never) => Promise<Response>;

async function call(fn: Handler, method: string, path: string, token?: string, body?: unknown, params: Record<string, string> = {}) {
  const res = await fn(
    new Request(`http://test${path}`, {
      method,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { params: Promise.resolve(params) } as never,
  );
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

const mk = (username: string, role: "admin" | "empleado") => createUser({ name: username.toUpperCase(), username, password: PW, role }, null);
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeEach(resetEmulators);

describe("autenticación de las rutas", () => {
  it("sin token, con token falso o con token de otro tipo: 401", async () => {
    for (const token of [undefined, "basura", "Bearer"]) {
      expect((await call(meRoute.GET, "GET", "/api/me", token)).status).toBe(401);
      expect((await call(usersRoute.GET, "GET", "/api/users", token)).status).toBe(401);
      expect((await call(usersRoute.POST, "POST", "/api/users", token, {})).status).toBe(401);
    }
  });

  it("el empleado no entra a las rutas de administrador: 403", async () => {
    const ana = await mk("ana", "empleado");
    const jack = await mk("jack", "admin");
    const t = await signIn("ana", PW);
    expect((await call(meRoute.GET, "GET", "/api/me", t)).status).toBe(200);
    expect((await call(usersRoute.GET, "GET", "/api/users", t)).status).toBe(403);
    expect((await call(usersRoute.POST, "POST", "/api/users", t, { name: "X", username: "xxx", password: PW, role: "admin" })).status).toBe(403);
    expect((await call(userRoute.PATCH, "PATCH", `/api/users/${jack.uid}`, t, { role: "empleado" }, { uid: jack.uid })).status).toBe(403);
    expect((await call(userRoute.PATCH, "PATCH", `/api/users/${ana.uid}`, t, { role: "admin" }, { uid: ana.uid })).status).toBe(403);
    expect((await call(userRoute.DELETE, "DELETE", `/api/users/${jack.uid}`, t, undefined, { uid: jack.uid })).status).toBe(403);
  });

  it("manda el rol del documento, no el del token: un admin degradado con token viejo recibe 403", async () => {
    const bea = await mk("bea", "admin");
    const t = await signIn("bea", PW); // el token todavía dice admin
    await getDb().doc(`users/${bea.uid}`).update({ role: "empleado" });
    expect((await call(usersRoute.GET, "GET", "/api/users", t)).status).toBe(403);
  });

  it("un usuario sin documento o desactivado recibe 401", async () => {
    const cris = await mk("cris", "empleado");
    const t = await signIn("cris", PW);
    await getDb().doc(`users/${cris.uid}`).update({ active: false });
    expect((await call(meRoute.GET, "GET", "/api/me", t)).status).toBe(401);
    await getAdminAuth().createUser({ email: "huerfano@williamsbar.internal", password: PW });
    const th = await signIn("huerfano", PW);
    expect((await call(meRoute.GET, "GET", "/api/me", th)).status).toBe(401);
  });
});

describe("crear y listar", () => {
  it("el administrador crea un usuario: rol en el token, documento, auditoría y sin la clave en ningún lado", async () => {
    await mk("jack", "admin");
    const t = await signIn("jack", PW);
    const r = await call(usersRoute.POST, "POST", "/api/users", t, { name: "Pedro Mora", username: "Pedro", password: "otra-clave-77", role: "empleado" });
    expect(r.status).toBe(201);
    const uid = (r.body.user as { uid: string }).uid;
    expect((await getAdminAuth().getUser(uid)).customClaims).toEqual({ role: "empleado" });
    expect((await getDb().doc(`users/${uid}`).get()).data()).toMatchObject({ name: "Pedro Mora", username: "pedro", role: "empleado", active: true });

    const audit = (await getDb().collection("auditLog").get()).docs.map((d) => d.data());
    expect(audit.some((a) => a.action === "user.create" && a.target === uid)).toBe(true);

    const dump = JSON.stringify([(await getDb().collection("users").get()).docs.map((d) => d.data()), audit]);
    expect(dump).not.toContain("otra-clave-77");
    expect(dump).not.toContain(PW);

    const login = await signIn("pedro", "otra-clave-77");
    expect((await call(meRoute.GET, "GET", "/api/me", login)).body).toMatchObject({ name: "Pedro Mora", username: "pedro", role: "empleado" });
  });

  it("valida la entrada con Zod: 400", async () => {
    await mk("jack", "admin");
    const t = await signIn("jack", PW);
    const bad = [
      { name: "X", username: "xxx", password: "corta", role: "empleado" },
      { name: "X", username: "con espacio", password: PW, role: "empleado" },
      { name: "X", username: "xxx", password: PW, role: "dueño" },
      { name: "X", username: "xxx", password: PW, role: "empleado", uid: "otro" },
      { name: "", username: "xxx", password: PW, role: "empleado" },
    ];
    for (const b of bad) expect((await call(usersRoute.POST, "POST", "/api/users", t, b)).status).toBe(400);
    expect((await call(usersRoute.POST, "POST", "/api/users", t, "no-es-objeto")).status).toBe(400);
  });

  it("rechaza un usuario repetido (sin importar mayúsculas): 409", async () => {
    await mk("jack", "admin");
    await mk("ana", "empleado");
    const t = await signIn("jack", PW);
    const r = await call(usersRoute.POST, "POST", "/api/users", t, { name: "Otra", username: "ANA", password: PW, role: "empleado" });
    expect(r.status).toBe(409);
    expect(r.body.error).toBe("Ese usuario ya existe.");
  });

  it("lista solo usuarios activos y sin datos sensibles", async () => {
    await mk("jack", "admin");
    const ana = await mk("ana", "empleado");
    await mk("beto", "empleado");
    const t = await signIn("jack", PW);
    await call(userRoute.DELETE, "DELETE", `/api/users/${ana.uid}`, t, undefined, { uid: ana.uid });
    const r = await call(usersRoute.GET, "GET", "/api/users", t);
    const list = r.body.users as { username: string }[];
    expect(list.map((u) => u.username).sort()).toEqual(["beto", "jack"]);
    expect(JSON.stringify(r.body)).not.toMatch(/williamsbar\.internal|password/);
  });
});

describe("cambiar clave", () => {
  it("la clave vieja deja de servir, la nueva sirve y las sesiones del usuario se cierran", async () => {
    await mk("jack", "admin");
    const ana = await mk("ana", "empleado");
    const tJack = await signIn("jack", PW);
    const tAna = await signIn("ana", PW);
    await delay(1100); // la revocación de Firebase tiene resolución de segundos
    const r = await call(userRoute.PATCH, "PATCH", `/api/users/${ana.uid}`, tJack, { password: "clave-nueva-99" }, { uid: ana.uid });
    expect(r.status).toBe(200);
    await expect(signIn("ana", PW)).rejects.toThrow();
    await signIn("ana", "clave-nueva-99");
    expect((await call(meRoute.GET, "GET", "/api/me", tAna)).status).toBe(401);
    expect(JSON.stringify((await getDb().collection("auditLog").get()).docs.map((d) => d.data()))).not.toContain("clave-nueva-99");
  });

  it("rechaza una clave de menos de 8 caracteres: 400", async () => {
    const ana = await mk("ana", "empleado");
    await mk("jack", "admin");
    const t = await signIn("jack", PW);
    expect((await call(userRoute.PATCH, "PATCH", `/api/users/${ana.uid}`, t, { password: "1234567" }, { uid: ana.uid })).status).toBe(400);
  });
});

describe("cambiar rol", () => {
  it("el administrador cambia el rol de otro; el token nuevo lo refleja y el viejo se cierra", async () => {
    await mk("jack", "admin");
    const ana = await mk("ana", "empleado");
    const tJack = await signIn("jack", PW);
    const tAna = await signIn("ana", PW);
    await delay(1100);
    expect((await call(userRoute.PATCH, "PATCH", `/api/users/${ana.uid}`, tJack, { role: "admin" }, { uid: ana.uid })).status).toBe(200);
    expect((await getAdminAuth().getUser(ana.uid)).customClaims).toEqual({ role: "admin" });
    expect((await call(meRoute.GET, "GET", "/api/me", tAna)).status).toBe(401);
    const nuevo = await signIn("ana", PW);
    expect((await call(usersRoute.GET, "GET", "/api/users", nuevo)).status).toBe(200);
  });

  it("nadie se cambia su propio rol", async () => {
    const jack = await mk("jack", "admin");
    const t = await signIn("jack", PW);
    const r = await call(userRoute.PATCH, "PATCH", `/api/users/${jack.uid}`, t, { role: "empleado" }, { uid: jack.uid });
    expect(r.status).toBe(403);
    expect((await getDb().doc(`users/${jack.uid}`).get()).data()?.role).toBe("admin");
  });

  it("usuario inexistente: 404", async () => {
    await mk("jack", "admin");
    const t = await signIn("jack", PW);
    expect((await call(userRoute.PATCH, "PATCH", "/api/users/nada", t, { role: "admin" }, { uid: "nada" })).status).toBe(404);
  });
});

describe("eliminar", () => {
  it("desactiva al usuario: pierde la sesión al instante y no puede volver a entrar", async () => {
    await mk("jack", "admin");
    const ana = await mk("ana", "empleado");
    const tJack = await signIn("jack", PW);
    const tAna = await signIn("ana", PW);
    expect((await call(meRoute.GET, "GET", "/api/me", tAna)).status).toBe(200);
    const r = await call(userRoute.DELETE, "DELETE", `/api/users/${ana.uid}`, tJack, undefined, { uid: ana.uid });
    expect(r.status).toBe(200);
    expect((await call(meRoute.GET, "GET", "/api/me", tAna)).status).toBe(401);
    expect((await getAdminAuth().getUser(ana.uid)).disabled).toBe(true);
    expect((await getDb().doc(`users/${ana.uid}`).get()).data()?.active).toBe(false);
    await expect(signIn("ana", PW)).rejects.toThrow();
    const audit = (await getDb().collection("auditLog").get()).docs.map((d) => d.data());
    expect(audit.some((a) => a.action === "user.delete" && a.target === ana.uid)).toBe(true);
  });

  it("nadie se elimina a sí mismo", async () => {
    const jack = await mk("jack", "admin");
    const t = await signIn("jack", PW);
    expect((await call(userRoute.DELETE, "DELETE", `/api/users/${jack.uid}`, t, undefined, { uid: jack.uid })).status).toBe(403);
    expect((await getDb().doc(`users/${jack.uid}`).get()).data()?.active).toBe(true);
  });

  it("siempre queda un administrador: dos administradores que se eliminan a la vez, solo uno lo logra", async () => {
    const a = await mk("ana", "admin");
    const b = await mk("beto", "admin");
    const ta = await signIn("ana", PW);
    const tb = await signIn("beto", PW);
    const [r1, r2] = await Promise.all([
      call(userRoute.DELETE, "DELETE", `/api/users/${b.uid}`, ta, undefined, { uid: b.uid }),
      call(userRoute.DELETE, "DELETE", `/api/users/${a.uid}`, tb, undefined, { uid: a.uid }),
    ]);
    const statuses = [r1.status, r2.status];
    expect(statuses.filter((s) => s === 200)).toHaveLength(1);
    expect(statuses.filter((s) => s === 401 || s === 403)).toHaveLength(1);
    const admins = await getDb().collection("users").where("role", "==", "admin").where("active", "==", true).get();
    expect(admins.size).toBe(1);
  });

  it("usuario inexistente o ya eliminado: 404", async () => {
    await mk("jack", "admin");
    const ana = await mk("ana", "empleado");
    const t = await signIn("jack", PW);
    await call(userRoute.DELETE, "DELETE", `/api/users/${ana.uid}`, t, undefined, { uid: ana.uid });
    expect((await call(userRoute.DELETE, "DELETE", `/api/users/${ana.uid}`, t, undefined, { uid: ana.uid })).status).toBe(404);
  });
});

describe("primer administrador (script local)", () => {
  it("se crea una sola vez", async () => {
    const first = await createFirstAdmin({ name: "Jackeline", username: "jackeline", password: PW });
    expect((await getAdminAuth().getUser(first.uid)).customClaims).toEqual({ role: "admin" });
    await expect(createFirstAdmin({ name: "Otro", username: "otro", password: PW })).rejects.toThrow(/ya existe/i);
  });

  it("valida igual que la pantalla (clave corta)", async () => {
    await expect(createFirstAdmin({ name: "J", username: "jackeline", password: "corta" })).rejects.toThrow(/8 caracteres/);
  });
});
