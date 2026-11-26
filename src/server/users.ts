import { FieldValue, type Transaction } from "firebase-admin/firestore";
import type { Role } from "@/lib/constants";
import { usernameToEmail, type CreateUser } from "@/lib/user-schemas";
import { getAdminAuth, getDb } from "./firebase-admin";
import { HttpError } from "./http";

export type PublicUser = { uid: string; name: string; username: string; role: Role };

const userRef = (uid: string) => getDb().doc(`users/${uid}`);

function audit(tx: Transaction, actorUid: string | null, action: string, target: string, detail?: Record<string, unknown>) {
  tx.set(getDb().collection("auditLog").doc(), { at: FieldValue.serverTimestamp(), actor: actorUid ?? "script", action, target, ...detail });
}

// Se vuelve a comprobar DENTRO de la transacción: dos administradores que se eliminan a la vez
// no pueden dejar el sistema sin administradores.
export async function assertActiveAdmin(tx: Transaction, uid: string) {
  const a = (await tx.get(userRef(uid))).data();
  if (!a || a.active !== true || a.role !== "admin") throw new HttpError(403, "No tiene permiso para esto.");
}

async function activeTarget(tx: Transaction, uid: string) {
  const t = (await tx.get(userRef(uid))).data();
  if (!t || t.active !== true) throw new HttpError(404, "Ese usuario no existe.");
  return t;
}

// La cuenta de Firebase Auth no puede ir dentro de la transacción de Firestore: si Firestore falla, se deshace.
export async function createUser(input: CreateUser, actorUid: string | null): Promise<PublicUser> {
  const auth = getAdminAuth();
  const user = await auth.createUser({ email: usernameToEmail(input.username), password: input.password, displayName: input.name }).catch((e: { code?: string }) => {
    throw e.code === "auth/email-already-exists" ? new HttpError(409, "Ese usuario ya existe.") : e;
  });
  try {
    await auth.setCustomUserClaims(user.uid, { role: input.role });
    await getDb().runTransaction(async (tx) => {
      if (actorUid) await assertActiveAdmin(tx, actorUid);
      tx.set(userRef(user.uid), { name: input.name, username: input.username, role: input.role, active: true, createdAt: FieldValue.serverTimestamp() });
      audit(tx, actorUid, "user.create", user.uid, { username: input.username, role: input.role });
    });
  } catch (e) {
    await auth.deleteUser(user.uid).catch(() => {});
    throw e;
  }
  return { uid: user.uid, name: input.name, username: input.username, role: input.role };
}

export async function listUsers(): Promise<PublicUser[]> {
  // shortcut: lee todos y ordena en memoria (un bar tiene decenas de usuarios); con miles, indexar.
  const docs = (await getDb().collection("users").get()).docs.filter((d) => d.data().active === true);
  docs.sort((a, b) => (a.data().createdAt?.toMillis() ?? 0) - (b.data().createdAt?.toMillis() ?? 0));
  return docs.map((d) => ({ uid: d.id, name: d.data().name, username: d.data().username, role: d.data().role }));
}

export async function changePassword(actorUid: string, uid: string, password: string) {
  await getDb().runTransaction(async (tx) => {
    await assertActiveAdmin(tx, actorUid);
    await activeTarget(tx, uid);
    audit(tx, actorUid, "user.password", uid);
  });
  const auth = getAdminAuth();
  await auth.updateUser(uid, { password });
  if (uid !== actorUid) await auth.revokeRefreshTokens(uid); // la persona vuelve a entrar con la clave nueva
}

export async function changeRole(actorUid: string, uid: string, role: Role) {
  if (uid === actorUid) throw new HttpError(403, "No puede cambiar su propio rol.");
  await getDb().runTransaction(async (tx) => {
    await assertActiveAdmin(tx, actorUid);
    await activeTarget(tx, uid);
    tx.update(userRef(uid), { role });
    audit(tx, actorUid, "user.role", uid, { role });
  });
  const auth = getAdminAuth();
  await auth.setCustomUserClaims(uid, { role });
  await auth.revokeRefreshTokens(uid); // el token nuevo trae el rol nuevo
}

// "Eliminar" = desactivar: el documento queda (auditoría) y Firebase bloquea la cuenta y sus sesiones.
export async function deleteUser(actorUid: string, uid: string) {
  if (uid === actorUid) throw new HttpError(403, "No puede eliminarse a sí mismo.");
  await getDb().runTransaction(async (tx) => {
    await assertActiveAdmin(tx, actorUid);
    await activeTarget(tx, uid);
    tx.update(userRef(uid), { active: false, deletedAt: FieldValue.serverTimestamp() });
    audit(tx, actorUid, "user.delete", uid);
  });
  const auth = getAdminAuth();
  await auth.updateUser(uid, { disabled: true });
  await auth.revokeRefreshTokens(uid);
}
