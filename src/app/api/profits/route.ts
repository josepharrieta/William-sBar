import { profitChangeSchema } from "@/lib/profits";
import { parseBody } from "@/server/http";
import { changeProfits, parseProfitPeriod, readProfits } from "@/server/profits";
import { route } from "@/server/route";

export const GET = route(["admin"], async ({ actor, req }) => {
  const query = new URL(req.url).searchParams;
  return Response.json(await readProfits(actor.uid, parseProfitPeriod(query)), { headers: { "cache-control": "no-store" } });
});

export const POST = route(["admin"], async ({ actor, req }) => {
  return changeProfits(actor.uid, await parseBody(req, profitChangeSchema));
});
