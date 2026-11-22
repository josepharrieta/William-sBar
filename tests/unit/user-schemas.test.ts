import { describe, expect, it } from "vitest";
import { createUserSchema, passwordSchema, updateUserSchema, usernameSchema, usernameToEmail } from "@/lib/user-schemas";

describe("usuario", () => {
  it("se normaliza a minúsculas y sin espacios", () => {
    expect(usernameSchema.parse("  Ana.Lopez ")).toBe("ana.lopez");
  });

  it.each(["an", "ana lopez", "ana@bar.com", "a".repeat(31), "ñandú"])("rechaza %j", (u) => {
    expect(usernameSchema.safeParse(u).success).toBe(false);
  });

  it("se convierte en la dirección interna", () => {
    expect(usernameToEmail("Ana")).toBe("ana@williamsbar.internal");
  });
});

describe("clave", () => {
  it("mínimo 8 caracteres", () => {
    const r = passwordSchema.safeParse("1234567");
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe("La clave debe tener al menos 8 caracteres.");
    expect(passwordSchema.safeParse("12345678").success).toBe(true);
  });
});

describe("crear usuario", () => {
  const ok = { name: "Ana", username: "ana", password: "clave-ana-123", role: "empleado" };

  it("acepta datos válidos", () => {
    expect(createUserSchema.parse(ok)).toEqual(ok);
  });

  it("rechaza rol desconocido y campos de más (nadie se pone un uid ni un permiso)", () => {
    expect(createUserSchema.safeParse({ ...ok, role: "dueño" }).success).toBe(false);
    expect(createUserSchema.safeParse({ ...ok, uid: "x" }).success).toBe(false);
    expect(createUserSchema.safeParse({ ...ok, active: true }).success).toBe(false);
  });
});

describe("editar usuario", () => {
  it("acepta clave o rol, no ambos ni ninguno", () => {
    expect(updateUserSchema.safeParse({ password: "clave-nueva-1" }).success).toBe(true);
    expect(updateUserSchema.safeParse({ role: "admin" }).success).toBe(true);
    expect(updateUserSchema.safeParse({ password: "clave-nueva-1", role: "admin" }).success).toBe(false);
    expect(updateUserSchema.safeParse({}).success).toBe(false);
  });
});
