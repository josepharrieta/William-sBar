"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import type { ProfitAction, ProfitSummary } from "@/lib/profits";
import { s } from "@/lib/style";
import { ProfitForms, type ProfitForm } from "./ProfitForms";
import { ProfitNet, ProfitSummaryView } from "./ProfitSummaryView";

type View = "day" | "month";

export function ProfitsScreen() {
  const [view, setView] = useState<View>("day");
  const [date, setDate] = useState({ day: "", month: "" });
  const [version, setVersion] = useState(0);
  const [data, setData] = useState<{ key: string; report?: ProfitSummary; error?: string } | null>(null);
  const [busy, setBusy] = useState<Partial<Record<ProfitForm, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<ProfitForm, string>>>({});
  const inflight = useRef(new Set<ProfitForm>());
  const retries = useRef(new Map<string, string>());
  const query = new URLSearchParams({ period: view });
  if (date[view]) query.set("date", date[view]);
  const key = query.toString();
  const result = data?.key === key ? data : null;

  useEffect(() => {
    let ignore = false;
    apiFetch<ProfitSummary>("/api/profits?" + key).then(result => {
      if (ignore) return;
      setData(result.ok ? { key, report: result.data } : { key, error: result.error });
    });
    return () => { ignore = true; };
  }, [key, version]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") setVersion(previous => previous + 1);
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);

  function changeView(next: View) {
    if (next === "month" && !date.month && date.day) setDate(previous => ({ ...previous, month: previous.day.slice(0, 7) }));
    setView(next);
    setErrors({});
  }

  async function save(form: ProfitForm, action: ProfitAction) {
    if (inflight.current.has(form)) return false;
    const retryKey = JSON.stringify(action);
    const requestId = retries.current.get(retryKey) ?? crypto.randomUUID();
    inflight.current.add(form);
    setBusy(previous => ({ ...previous, [form]: true }));
    setErrors(previous => ({ ...previous, [form]: "" }));
    try {
      const result = await apiFetch("/api/profits", { method: "POST", body: { ...action, requestId } });
      if (result.ok) {
        retries.current.delete(retryKey);
        setVersion(previous => previous + 1);
        return true;
      }
      if (result.status === 0 || result.status >= 500) retries.current.set(retryKey, requestId);
      else retries.current.delete(retryKey);
      setErrors(previous => ({ ...previous, [form]: result.error }));
      return false;
    } finally {
      inflight.current.delete(form);
      setBusy(previous => ({ ...previous, [form]: false }));
    }
  }

  return <section aria-label="Ganancias" style={s("display:flex;flex-direction:column;gap:20px")}>
    <div className="glass rise" style={s("padding:18px 20px;display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between")}>
      <div style={s("display:flex;gap:8px")}>
        {([["day", "Día"], ["month", "Mes"]] as const).map(([value, label]) =>
          <button className={"pill " + (view === value ? "on" : "")} key={value}
            aria-pressed={view === value} onClick={() => changeView(value)}>{label}</button>,
        )}
      </div>
      <input key={view} className="inp" type={view === "day" ? "date" : "month"} aria-label={view === "day" ? "Día" : "Mes"}
        style={s("width:auto;max-width:100%;color-scheme:dark")}
        value={date[view] || result?.report?.period.date || ""} onChange={event => {
          setDate({ ...date, [view]: event.target.value });
          setErrors({});
        }} />
    </div>
    {!result && <p role="status">Cargando ganancias…</p>}
    {result?.error && <div role="alert">
      {result.error} <button className="btn" onClick={() => { setData(null); setVersion(version + 1); }}>Reintentar</button>
    </div>}
    {result?.report && <>
      <ProfitSummaryView report={result.report} />
      <ProfitForms key={result.report.period.date} report={result.report} busy={busy} errors={errors} save={save} />
      <ProfitNet report={result.report} />
    </>}
  </section>;
}
