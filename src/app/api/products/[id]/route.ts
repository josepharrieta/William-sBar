import { z } from "zod";
import { changeProductSchema } from "@/lib/inventory";
import { HttpError, parseBody } from "@/server/http";
import { changeProduct } from "@/server/inventory";
import { route } from "@/server/route";

const idSchema = z.string().regex(/^[a-zA-Z0-9-]{1,100}$/);

export const PATCH = route<{ id: string }>(["admin"], async ({ actor, params, req }) => {
  if (!idSchema.safeParse(params.id).success) throw new HttpError(400, "Producto no válido.");
  return changeProduct(actor.uid, params.id, await parseBody(req, changeProductSchema));
});
