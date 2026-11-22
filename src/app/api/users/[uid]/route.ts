import { updateUserSchema } from "@/lib/user-schemas";
import { parseBody } from "@/server/http";
import { route } from "@/server/route";
import { changePassword, changeRole, deleteUser } from "@/server/users";

export const PATCH = route<{ uid: string }>(["admin"], async ({ actor, req, params }) => {
  const patch = await parseBody(req, updateUserSchema);
  if ("password" in patch) await changePassword(actor.uid, params.uid, patch.password);
  else await changeRole(actor.uid, params.uid, patch.role);
});

export const DELETE = route<{ uid: string }>(["admin"], async ({ actor, params }) => {
  await deleteUser(actor.uid, params.uid);
});
