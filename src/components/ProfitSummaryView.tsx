import Link from "next/link";
import { categories } from "@/lib/inventory";
import { costLabels, fixedKeys, fixedLabels, profitDate, profitMoney, type ProfitSummary } from "@/lib/profits";
import { s } from "@/lib/style";

const hd = s("font-size:18px;font-weight:700;margin:0");
const box = s("padding:22px;display:flex;flex-direction:column;gap:12px");
const row = s("display:flex;justify-content:space-between;gap:8px;font-size:14px");
const item = s("display:flex;justify-content:space-between;gap:10px;padding:12px 16px;border-radius:16px;background:rgba(8,5,3,.35);border:1px solid rgba(255,235,210,.12)");

export function ProfitSummaryView({ report }: { report: ProfitSummary }) {
  const daily = report.period.period === "day";
  return <>
    <div style={s("display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:16px")}>
      <div className="glass lift rise" style={s("padding:22px;display:flex;flex-direction:column;gap:6px;animation-delay:.05s")}>
        <div className="eyebrow">Ingresos</div>
        <div className="hd" style={s("font-size:44px;font-weight:800;letter-spacing:-.03em;overflow-wrap:anywhere")}>{profitMoney(report.income)}</div>
        <div className="muted" style={s("font-size:13px")}>{report.paymentCount} {report.paymentCount === 1 ? "pago recibido" : "pagos recibidos"}</div>
      </div>
      <div className="glass lift rise" style={s("padding:22px;display:flex;flex-direction:column;gap:6px;animation-delay:.12s")}>
        <div className="eyebrow">Costos</div>
        <div className="hd" style={s("font-size:44px;font-weight:800;letter-spacing:-.03em;overflow-wrap:anywhere")}>{profitMoney(report.cost)}</div>
        <div style={s("display:flex;flex-direction:column;gap:4px;margin-top:6px")}>
          {categories.map(category => <div style={row} key={category}>
            <span className="muted">{costLabels[category]}</span><strong>{profitMoney(report.costs[category])}</strong>
          </div>)}
        </div>
      </div>
    </div>
    {daily ? <section className="glass rise" style={box}>
      <h2 className="hd" style={hd}>Montos cobrados del día</h2>
      {!report.payments.length && <div className="muted" style={s("font-size:14px")}>No hay pagos en este día.</div>}
      {report.payments.map(payment => <div key={payment.id} style={item}>
        <span className="muted" style={s("min-width:0;overflow-wrap:anywhere")}>{payment.accountName}</span>
        <strong className="hd">{profitMoney(payment.amount)}</strong>
      </div>)}
    </section> : <section className="glass rise" style={box}>
      <h2 className="hd" style={hd}>Día por día</h2>
      {!report.days.length && <div className="muted" style={s("font-size:14px")}>No hay movimientos en este mes.</div>}
      {report.days.length > 0 && <div style={s("overflow-x:auto")} role="region" aria-label="Totales diarios" tabIndex={0}>
        <div style={s("display:flex;flex-direction:column;gap:8px;min-width:460px")}>
          {report.days.map(day => <div key={day.date}
            style={s("display:grid;grid-template-columns:1.2fr .6fr 1fr 1fr 1fr;gap:10px;align-items:center;padding:12px 16px;border-radius:16px;background:rgba(8,5,3,.35);border:1px solid rgba(255,235,210,.12);font-size:14px")}>
            <strong>{profitDate(day.date)}</strong>
            <span className="muted">{day.paymentCount} {day.paymentCount === 1 ? "pago" : "pagos"}</span>
            <span title="Ingresos">{profitMoney(day.income)}</span>
            <span className="muted" title="Costos y gastos">{profitMoney(-(day.cost + day.expenses))}</span>
            <strong className="hd" title="Ganancia neta">{profitMoney(day.net)}</strong>
          </div>)}
        </div>
      </div>}
    </section>}
    <section className="glass rise" style={box}>
      <h2 className="hd" style={hd}>Costos de compra</h2>
      <p className="muted" style={s("margin:0;font-size:13px")}>
        Cada consumo conserva el costo que tenía al anotarse. Los costos por producto se editan en Inventario.
      </p>
      {report.missingCost > 0 && <p role="status" style={s("margin:0;font-size:14px")}>
        {report.missingCost === 1 ? "Hay 1 movimiento con el costo pendiente." : "Hay " + report.missingCost + " movimientos con el costo pendiente."}
      </p>}
      <div><Link className="btn" href="/inventario">Ir a Inventario</Link></div>
    </section>
    <section className="glass rise" style={s("padding:22px;display:flex;flex-direction:column;gap:10px")}>
      <div style={s("display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px")}>
        <h2 className="hd" style={hd}>Gastos</h2>
        <strong className="hd" style={s("font-size:28px;font-weight:800")}>{profitMoney(report.expenses)}</strong>
      </div>
      {fixedKeys.map(key => <div style={row} key={key}>
        <span className="muted">{fixedLabels[key]}{daily && " (parte del día)"}</span>
        <strong>{profitMoney(report.fixedForPeriod[key])}</strong>
      </div>)}
      <div style={row}><span className="muted">Empleados</span><strong>{profitMoney(report.payroll)}</strong></div>
      <div style={row}><span className="muted">Otros gastos</span><strong>{profitMoney(report.extrasTotal)}</strong></div>
    </section>
  </>;
}

export function ProfitNet({ report }: { report: ProfitSummary }) {
  const label = report.period.period === "day" ? "del día " : "del mes ";
  return <section className="glass rise"
    style={s("padding:30px 26px;display:flex;flex-direction:column;gap:8px;align-items:center;text-align:center;border-color:var(--accent);animation:rise .7s cubic-bezier(.2,.8,.2,1) backwards,glow 3.4s ease-in-out 1s infinite")}>
    <div className="eyebrow">Ganancia total {label}{profitDate(report.period.date)}</div>
    <output aria-label="Ganancia neta" className="hd"
      style={s("max-width:100%;overflow-wrap:anywhere;font-size:clamp(40px,12vw,64px);font-weight:800;letter-spacing:-.04em;line-height:1.05;color:var(--accent)")}>
      {profitMoney(report.net)}
    </output>
    <div className="muted" style={s("font-size:14px")}>Ingresos {profitMoney(report.income)} − costos {profitMoney(report.cost)} − gastos {profitMoney(report.expenses)}</div>
  </section>;
}
