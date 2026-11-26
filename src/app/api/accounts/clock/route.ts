import { readWorkClock } from "@/server/accounts";
import { route } from "@/server/route";

export const GET = route(["admin", "empleado"], async () => Response.json(await readWorkClock(), {
  headers: { "cache-control": "no-store" },
}));
