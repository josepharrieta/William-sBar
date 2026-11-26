import { BAR_NAME } from "./constants";
import { categories } from "./inventory";
import { costLabels, fixedKeys, fixedLabels, profitDate, profitMoney, type ProfitSummary } from "./profits";

export type ReportFormat = "pdf" | "xlsx";
export type ReportRow = { kind: "heading" | "detail" | "total"; label: string; amount: number | null };
export type Report = { title: string; period: ProfitSummary["period"]; subtitle: string; rows: ReportRow[] };
export type ReportPreview = Report & { revision: string };

export function makeReport(summary: ProfitSummary): Report {
  const daily = summary.period.period === "day";
  const rows: ReportRow[] = [];
  const heading = (label: string) => rows.push({ kind: "heading", label, amount: null });
  const detail = (label: string, amount: number | null) => rows.push({ kind: "detail", label, amount });
  const total = (label: string, amount: number) => rows.push({ kind: "total", label, amount });

  heading("Ingresos");
  if (!summary.payments.length) detail("Sin pagos en este período", null);
  for (const payment of summary.payments) {
    detail(payment.accountName + (daily ? "" : " · " + profitDate(payment.workDay)), payment.amount);
  }
  total("Total ingresos", summary.income);

  heading("Costos de compra");
  for (const category of categories) detail(costLabels[category], summary.costs[category]);
  if (summary.missingCost) {
    detail(summary.missingCost === 1
      ? "Hay 1 movimiento con el costo pendiente."
      : "Hay " + summary.missingCost + " movimientos con el costo pendiente.", null);
  }
  total("Total costos de compra", summary.cost);

  heading("Gastos");
  for (const key of fixedKeys) {
    detail(fixedLabels[key] + (daily ? " (parte del día)" : ""), summary.fixedForPeriod[key]);
  }
  detail("Empleados", summary.payroll);
  for (const shift of summary.shifts) {
    const hours = shift.hours.toLocaleString("es-CR") + " h";
    detail(shift.employee + " · " + profitDate(shift.date) + " · " + hours + " · " + profitMoney(shift.hourlyRate) + "/h", shift.amount);
  }
  detail("Otros gastos", summary.extrasTotal);
  for (const extra of summary.extras) detail(extra.description + " · " + profitDate(extra.date), extra.amount);
  total("Total gastos", summary.expenses);

  if (!daily && summary.days.length) {
    heading("Ganancia neta por día");
    for (const day of summary.days) {
      const payments = day.paymentCount + (day.paymentCount === 1 ? " pago" : " pagos");
      detail(
        profitDate(day.date) + " · " + payments + " · Ingresos " + profitMoney(day.income)
          + " · Costos y gastos " + profitMoney(day.cost + day.expenses),
        day.net,
      );
    }
  }
  total("GANANCIA NETA", summary.net);
  return {
    title: BAR_NAME + " - Reporte de ganancias",
    subtitle: (daily ? "Día " : "Mes ") + profitDate(summary.period.date),
    period: summary.period,
    rows,
  };
}

export function reportFilename(date: string, format: ReportFormat) {
  return "ganancias-" + date + "." + format;
}
