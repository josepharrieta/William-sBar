"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch, apiFile, type ApiResult } from "@/lib/api";
import { profitMoney } from "@/lib/profits";
import { reportFilename, type ReportFormat, type ReportPreview } from "@/lib/reports";
import { s } from "@/lib/style";
import { ProfitPeriodPicker, useProfitPeriod } from "./ProfitPeriodPicker";

const kindClass = { heading: "rr-h", detail: "rr-r", total: "rr-t" };

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ReportsScreen() {
  const { query } = useProfitPeriod();
  const [version, setVersion] = useState(0);
  const [data, setData] = useState<{ query: string; result: ApiResult<ReportPreview> } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const downloading = useRef(false);
  const mounted = useRef(false);
  const result = data?.query === query ? data.result : null;
  const report = result?.ok ? result.data : null;

  useEffect(() => {
    let ignore = false;
    apiFetch<ReportPreview>("/api/reports?" + query).then(result => {
      if (!ignore) setData({ query, result });
    });
    return () => { ignore = true; };
  }, [query, version]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function reload() {
    setData(null);
    setVersion(previous => previous + 1);
  }

  async function download(format: ReportFormat) {
    if (!report || downloading.current) return;
    downloading.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const params = new URLSearchParams({
        period: report.period.period, date: report.period.date, format, revision: report.revision,
      });
      const result = await apiFile("/api/reports?" + params.toString());
      if (!mounted.current) return;
      if (!result.ok) {
        setNotice({ text: result.error, error: true });
        if (result.status === 409) reload();
        return;
      }
      saveFile(result.data, reportFilename(report.period.date, format));
      setNotice({ text: "Archivo listo.", error: false });
    } finally {
      downloading.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return <section aria-label="Reportes" style={s("display:flex;flex-direction:column;gap:20px")}>
    <ProfitPeriodPicker report resolvedDate={report?.period.date} disabled={busy} onChange={() => setNotice(null)} />
    <section className="glass rise" style={s("padding:24px;display:flex;flex-direction:column;gap:4px")}>
      <div style={s("display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:center;margin-bottom:8px")}>
        <div>
          <h1 className="hd" style={s("margin:0;font-size:24px;font-weight:800")}>Reporte de ganancias</h1>
          {report && <div className="muted" style={s("font-size:14px")}>{report.subtitle}</div>}
        </div>
        <div style={s("display:flex;gap:10px;flex-wrap:wrap")}>
          <button className="btn btn-primary" disabled={!report || busy} onClick={() => void download("pdf")}>Exportar PDF</button>
          <button className="btn" disabled={!report || busy} onClick={() => void download("xlsx")}>Exportar Excel</button>
        </div>
      </div>
      {!result && <div role="status" className="muted">Cargando reporte…</div>}
      {result && !result.ok && <div role="alert">
        {result.error} <button className="btn" onClick={reload}>Reintentar</button>
      </div>}
      {busy && <div role="status" className="muted">Preparando archivo…</div>}
      {notice && <div role={notice.error ? "alert" : "status"} className="muted" style={s("font-size:14px")}>{notice.text}</div>}
      {report?.rows.map((row, index) => {
        const net = row.kind === "total" && row.label === "GANANCIA NETA";
        return <div className={"rr " + kindClass[row.kind]} key={index}>
          <span style={s("min-width:0;overflow-wrap:anywhere")}>{row.label}</span>
          {row.amount !== null && (net
            ? <output aria-label="Ganancia neta" style={s("white-space:nowrap")}>{profitMoney(row.amount)}</output>
            : <span style={s("white-space:nowrap")}>{profitMoney(row.amount)}</span>)}
        </div>;
      })}
    </section>
  </section>;
}
