import { createUserSchema } from "@/lib/user-schemas";
import { getDb } from "./firebase-admin";
import { HttpError } from "./http";
import { createUser } from "./users";

// Primer administrador: solo lo llama el script local (scripts/create-admin.ts), nunca una pantalla ni una ruta.
export async function createFirstAdmin(input: { name: string; username: string; password: string }) {
  const data = createUserSchema.safeParse({ ...input, role: "admin" });
  if (!data.success) throw new Error(data.error.issues[0]?.message ?? "Datos no válidos.");
  const admins = await getDb().collection("users").where("role", "==", "admin").where("active", "==", true).limit(1).get();
  if (!admins.empty) throw new HttpError(409, "Ya existe un administrador: use la pantalla Usuarios.");
  return createUser(data.data, null);
}
