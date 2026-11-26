"use client";

import type { FormEvent } from "react";
import { fixedKeys, fixedLabels, profitDate, profitMoney, type ProfitAction, type ProfitSummary } from "@/lib/profits";
import { s } from "@/lib/style";
import { NumberField } from "./NumberField";

export type ProfitForm = "fixed" | "shifts" | "extras";
const panel = s("padding:22px;display:flex;flex-direction:column;gap:16px");
const title = s("font-size:18px;font-weight:700;margin:0");
const subGrid = s("display:grid;grid-template-columns:repeat(auto-fit,minmax(min(170px,100%),1fr));gap:14px");
const calendar = s("color-scheme:dark");
const row = s("display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;border-radius:16px;background:rgba(8,5,3,.35);border:1px solid rgba(255,235,210,.12)");

function EntryRow({ title, date, detail, amount, disabled, onRemove }: {
  title: string;
  date: string;
  detail?: string;
  amount: number;
  disabled: boolean;
  onRemove: () => void;
}) {
  return <div style={row}>
    <div style={s("flex:1 1 160px;min-width:0;overflow-wrap:anywhere")}>
      <div style={s("font-weight:600")}>{title}</div>
      <div className="muted" style={s("font-size:13px")}>{profitDate(date)}{detail && " · " + detail}</div>
    </div>
    <strong className="hd">{profitMoney(amount)}</strong>
    <button className="btn btn-sq" aria-label={"Quitar " + title} disabled={disabled} onClick={onRemove}>×</button>
  </div>;
}

export function ProfitForms({ report, busy, errors, save }: {
  report: ProfitSummary;
  busy: Partial<Record<ProfitForm, boolean>>;
  errors: Partial<Record<ProfitForm, string>>;
  save: (form: ProfitForm, action: ProfitAction) => Promise<boolean>;
}) {
  const { period, workDay } = report;
  const date = period.period === "day" ? period.date : workDay.startsWith(period.month) ? workDay : period.start;

  async function addShift(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const success = await save("shifts", {
      action: "addShift", employee: String(fields.get("employee")).trim(),
      date: String(fields.get("date")), hours: Number(fields.get("hours")),
    });
    if (success) form.reset();
  }

  async function addExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const success = await save("extras", {
      action: "addExpense", description: String(fields.get("description")).trim(),
      date: String(fields.get("date")), amount: Number(fields.get("amount")),
    });
    if (success) form.reset();
  }

  return <>
    <section className="glass rise" style={panel}>
      <div>
        <h2 className="hd" style={title}>Gastos fijos de {profitDate(period.month)}</h2>
        <div className="muted" style={s("font-size:13px;margin-top:4px")}>
          Monto de todo el mes. En la vista por día se descuenta solo la parte que le toca a ese día.
        </div>
      </div>
      <div style={s("display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:14px")}>
        {fixedKeys.map(key => <NumberField key={key} stacked label={fixedLabels[key]} value={report.fixed[key]}
          disabled={!!busy.fixed} onSave={amount => {
            if (amount !== null) void save("fixed", { action: "fixed", month: period.month, key, amount });
          }} />)}
      </div>
      {errors.fixed && <div role="alert">{errors.fixed}</div>}
    </section>
    <section className="glass rise" style={panel}>
      <h2 className="hd" style={title}>Empleados (pago por hora)</h2>
      <div style={s("max-width:260px")}>
        <NumberField stacked label="Pago por hora (₡)" value={report.hourlyRate} disabled={!!busy.shifts}
          onSave={rate => { if (rate !== null) void save("shifts", { action: "rate", hourlyRate: rate }); }} />
      </div>
      <form style={subGrid} onSubmit={addShift}>
        <label className="lbl">Empleado
          <input className="inp" name="employee" type="text" placeholder="Nombre" maxLength={120} required disabled={busy.shifts} />
        </label>
        <label className="lbl">Horas trabajadas
          <input className="inp" name="hours" type="number" min={0.5} max={24} step={0.5} required disabled={busy.shifts} />
        </label>
        <label className="lbl">Fecha
          <input className="inp" name="date" type="date" style={calendar} defaultValue={date} required disabled={busy.shifts} />
        </label>
        <div style={s("display:flex;align-items:flex-end")}><button className="btn btn-primary" disabled={busy.shifts}>Agregar horas</button></div>
      </form>
      {errors.shifts && <div role="alert">{errors.shifts}</div>}
      {!report.shifts.length && <div className="muted" style={s("font-size:14px")}>No hay horas registradas en este período.</div>}
      {report.shifts.map(shift => <EntryRow key={shift.id} title={shift.employee} date={shift.date}
        detail={shift.hours.toLocaleString("es-CR") + " h · " + profitMoney(shift.hourlyRate) + "/h"}
        amount={shift.amount} disabled={!!busy.shifts}
        onRemove={() => void save("shifts", { action: "removeShift", id: shift.id })} />)}
    </section>
    <section className="glass rise" style={panel}>
      <h2 className="hd" style={title}>Otros gastos</h2>
      <form style={subGrid} onSubmit={addExpense}>
        <label className="lbl">Descripción
          <input className="inp" name="description" type="text" placeholder="Ej. Hielo" maxLength={120} required disabled={busy.extras} />
        </label>
        <label className="lbl">Monto (₡)
          <input className="inp" name="amount" type="number" min={1} step={1} required disabled={busy.extras} />
        </label>
        <label className="lbl">Fecha
          <input className="inp" name="date" type="date" style={calendar} defaultValue={date} required disabled={busy.extras} />
        </label>
        <div style={s("display:flex;align-items:flex-end")}><button className="btn btn-primary" disabled={busy.extras}>Agregar gasto</button></div>
      </form>
      {errors.extras && <div role="alert">{errors.extras}</div>}
      {!report.extras.length && <div className="muted" style={s("font-size:14px")}>No hay otros gastos en este período.</div>}
      {report.extras.map(extra => <EntryRow key={extra.id} title={extra.description} date={extra.date}
        amount={extra.amount} disabled={!!busy.extras}
        onRemove={() => void save("extras", { action: "removeExpense", id: extra.id })} />)}
    </section>
  </>;
}
