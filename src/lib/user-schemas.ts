import { z } from "zod";

export const INTERNAL_DOMAIN = "williamsbar.internal";

// Letras, números, punto, guion y guion bajo: lo que cabe en la parte local de la dirección interna.
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,30}$/, "El usuario debe tener de 3 a 30 caracteres: letras, números, punto, guion o guion bajo.");

export const passwordSchema = z
  .string()
  .min(8, "La clave debe tener al menos 8 caracteres.")
  .max(128, "La clave es demasiado larga.");

export const nameSchema = z.string().trim().min(1, "Escriba el nombre.").max(60, "El nombre es demasiado largo.");

export const roleSchema = z.enum(["admin", "empleado"], { error: "Rol no válido." });

export const createUserSchema = z.strictObject({
  name: nameSchema,
  username: usernameSchema,
  password: passwordSchema,
  role: roleSchema,
});

// Una sola cosa por vez: o la clave o el rol
export const updateUserSchema = z.union([z.strictObject({ password: passwordSchema }), z.strictObject({ role: roleSchema })], {
  error: "Envíe la clave o el rol.",
});

export type CreateUser = z.infer<typeof createUserSchema>;

export const usernameToEmail = (username: string) => `${username.trim().toLowerCase()}@${INTERNAL_DOMAIN}`;
