import { createHash } from "node:crypto";
import { z } from "zod";
import { makeReport, reportFilename } from "@/lib/reports";
import { HttpError } from "@/server/http";
import { parseProfitPeriod, readProfits } from "@/server/profits";
import { reportExcel } from "@/server/report-excel";
import { reportPdf } from "@/server/report-pdf";
import { route } from "@/server/route";

export const runtime = "nodejs";

const formatSchema = z.enum(["pdf", "xlsx"]).optional();
const revisionSchema = z.string().regex(/^[a-f0-9]{64}$/);
const cacheControl = "no-store";

export const GET = route(["admin"], async ({ actor, req }) => {
  const query = new URL(req.url).searchParams;
  const format = formatSchema.safeParse(query.get("format") ?? undefined);
  if (!format.success) throw new HttpError(400, "Formato de reporte no válido.");
  const requestedRevision = query.get("revision");
  if (format.data && !revisionSchema.safeParse(requestedRevision).success) {
    throw new HttpError(400, "Cargue el reporte antes de exportar.");
  }

  const report = makeReport(await readProfits(actor.uid, parseProfitPeriod(query)));
  const revision = createHash("sha256").update(JSON.stringify(report)).digest("hex");
  if (!format.data) return Response.json({ ...report, revision }, { headers: { "cache-control": cacheControl } });
  if (revision !== requestedRevision) throw new HttpError(409, "Los datos cambiaron. Revise el reporte y vuelva a exportarlo.");

  const body = format.data === "pdf" ? await reportPdf(report) : await reportExcel(report);
  const type = format.data === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  return new Response(new Uint8Array(body), {
    headers: {
      "content-type": type,
      "content-disposition": 'attachment; filename="' + reportFilename(report.period.date, format.data) + '"',
      "cache-control": cacheControl,
    },
  });
}, req => new URL(req.url).searchParams.has("format") ? "export" : "api");
