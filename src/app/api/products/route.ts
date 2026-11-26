import { createProductSchema } from "@/lib/inventory";
import { parseBody } from "@/server/http";
import { createProduct } from "@/server/inventory";
import { route } from "@/server/route";

export const POST = route(["admin"], async ({ actor, req }) => {
  const body = await parseBody(req, createProductSchema);
  return Response.json(await createProduct(actor.uid, body), { status: 201 });
});
