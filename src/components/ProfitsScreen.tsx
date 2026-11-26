"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import type { ProfitAction, ProfitSummary } from "@/lib/profits";
import { s } from "@/lib/style";
import { ProfitForms, type ProfitForm } from "./ProfitForms";
import { ProfitPeriodPicker, useProfitPeriod } from "./ProfitPeriodPicker";
import { ProfitNet, ProfitSummaryView } from "./ProfitSummaryView";

export function ProfitsScreen() {
  const { query: key } = useProfitPeriod();
  const [version, setVersion] = useState(0);
  const [data, setData] = useState<{ key: string; report?: ProfitSummary; error?: string } | null>(null);
  const [busy, setBusy] = useState<Partial<Record<ProfitForm, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<ProfitForm, string>>>({});
  const inflight = useRef(new Set<ProfitForm>());
  const retries = useRef(new Map<string, string>());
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
    <ProfitPeriodPicker resolvedDate={result?.report?.period.date} onChange={() => setErrors({})} />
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
