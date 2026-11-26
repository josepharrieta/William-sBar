import { periodInputSchema, profitChangeSchema } from "@/lib/profits";
import { HttpError, parseBody } from "@/server/http";
import { changeProfits, readProfits } from "@/server/profits";
import { route } from "@/server/route";

export const GET = route(["admin"], async ({ actor, req }) => {
  const query = new URL(req.url).searchParams;
  const period = periodInputSchema.safeParse({ period: query.get("period") ?? undefined, date: query.get("date") ?? undefined });
  if (!period.success) throw new HttpError(400, "Seleccione un período válido.");
  return Response.json(await readProfits(actor.uid, period.data), { headers: { "cache-control": "no-store" } });
});

export const POST = route(["admin"], async ({ actor, req }) => {
  return changeProfits(actor.uid, await parseBody(req, profitChangeSchema));
});
