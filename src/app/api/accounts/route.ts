import { openAccountSchema } from "@/lib/accounts";
import { openAccount } from "@/server/accounts";
import { parseBody } from "@/server/http";
import { route } from "@/server/route";

export const POST = route(["admin", "empleado"], async ({ actor, req }) => {
  const input = await parseBody(req, openAccountSchema);
  return Response.json(await openAccount(actor.uid, input), { status: 201 });
});
