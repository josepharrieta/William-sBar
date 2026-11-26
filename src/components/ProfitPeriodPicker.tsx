"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { s } from "@/lib/style";

type View = "day" | "month";
type Selection = { view: View; day: string; month: string };
const PeriodContext = createContext<{
  selection: Selection;
  setView: (view: View) => void;
  setDate: (date: string) => void;
} | null>(null);

export function ProfitPeriodProvider({ children }: { children: ReactNode }) {
  const [selection, setSelection] = useState<Selection>({ view: "day", day: "", month: "" });
  return <PeriodContext.Provider value={{
    selection,
    setView: view => setSelection(previous => ({
      ...previous, view, month: previous.month || (view === "month" ? previous.day.slice(0, 7) : ""),
    })),
    setDate: date => setSelection(previous => ({ ...previous, [previous.view]: date })),
  }}>{children}</PeriodContext.Provider>;
}

export function useProfitPeriod() {
  const value = useContext(PeriodContext);
  if (!value) throw new Error("El selector requiere ProfitPeriodProvider.");
  const params = new URLSearchParams({ period: value.selection.view });
  const date = value.selection[value.selection.view];
  if (date) params.set("date", date);
  return { ...value, query: params.toString() };
}

export function ProfitPeriodPicker({ resolvedDate, onChange, disabled, report }: {
  resolvedDate?: string;
  onChange?: () => void;
  disabled?: boolean;
  report?: boolean;
}) {
  const { selection, setView, setDate } = useProfitPeriod();
  const { view } = selection;
  const layout = "padding:18px 20px;display:flex;flex-wrap:wrap;gap:14px;align-items:center";
  return <div className="glass rise" style={s(layout + (report ? "" : ";justify-content:space-between"))}>
    <div style={s("display:flex;gap:8px")}>
      {([["day", "Día"], ["month", "Mes"]] as const).map(([value, label]) =>
        <button className={"pill " + (view === value ? "on" : "")} key={value}
          aria-pressed={view === value} disabled={disabled} onClick={() => { setView(value); onChange?.(); }}>{label}</button>,
      )}
    </div>
    <input key={view} className="inp" type={view === "day" ? "date" : "month"} aria-label={view === "day" ? "Día" : "Mes"}
      style={s("width:auto;max-width:100%;color-scheme:dark")} disabled={disabled}
      value={selection[view] || resolvedDate || ""} onChange={event => {
        setDate(event.target.value);
        onChange?.();
      }} />
  </div>;
}
