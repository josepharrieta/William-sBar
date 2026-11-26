import { accountChangeSchema, documentId } from "@/lib/accounts";
import { changeAccount } from "@/server/accounts";
import { HttpError, parseBody } from "@/server/http";
import { route } from "@/server/route";

export const PATCH = route<{ id: string }>(["admin", "empleado"], async ({ actor, params, req }) => {
  if (!documentId.safeParse(params.id).success) throw new HttpError(400, "Cuenta no válida.");
  return changeAccount(actor.uid, params.id, await parseBody(req, accountChangeSchema));
});
