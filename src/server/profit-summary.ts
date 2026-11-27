import { categories, type Category } from "@/lib/inventory";
import { fixedKeys, type Extra, type Fixed, type Payment, type Period, type ProfitSummary, type ProfitTotals, type Shift } from "@/lib/profits";

export type LedgerRow = (Payment & { type: "payment" }) | {
  id: string;
  type: "sale" | "bottle";
  workDay: string;
  category: Category;
  cost: number | null;
};

type ProfitData = {
  ledger: LedgerRow[];
  fixed: Fixed;
  hourlyRate: number;
  workDay: string;
  shifts: Shift[];
  extras: Extra[];
};

function cents(amount: number) {
  return Math.sign(amount) * Math.round((Math.abs(amount) + Number.EPSILON) * 100) || 0;
}

type Movements = {
  payments: Payment[];
  sales: Exclude<LedgerRow, { type: "payment" }>[];
  shifts: ProfitSummary["shifts"];
  extras: Extra[];
};

function totals(movements: Movements, fixed: Fixed, divisor: number): ProfitTotals {
  const purchaseCosts: Record<Category, number> = { Cervezas: 0, Licores: 0, Refrescos: 0, Comidas: 0 };
  let missingCost = 0;
  for (const sale of movements.sales) {
    if (sale.cost === null) missingCost++;
    else purchaseCosts[sale.category] += sale.cost;
  }
  const costs = Object.fromEntries(categories.map(category => [category, cents(purchaseCosts[category])])) as Record<Category, number>;
  const fixedCents = Object.fromEntries(fixedKeys.map(key => [key, cents(fixed[key] / divisor)])) as Fixed;
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  const income = sum(movements.payments.map(payment => cents(payment.amount)));
  const cost = sum(Object.values(costs));
  const fixedTotal = sum(Object.values(fixedCents));
  const payroll = sum(movements.shifts.map(shift => cents(shift.amount)));
  const extrasTotal = sum(movements.extras.map(extra => cents(extra.amount)));
  const expenses = fixedTotal + payroll + extrasTotal;
  return {
    income: income / 100, cost: cost / 100, fixedTotal: fixedTotal / 100, payroll: payroll / 100,
    extrasTotal: extrasTotal / 100, expenses: expenses / 100, net: (income - cost - expenses) / 100,
    costs: Object.fromEntries(categories.map(category => [category, costs[category] / 100])) as ProfitTotals["costs"],
    fixedForPeriod: Object.fromEntries(fixedKeys.map(key => [key, fixedCents[key] / 100])) as Fixed,
    paymentCount: movements.payments.length, missingCost,
  };
}

export function summarizeProfits(period: Period, data: ProfitData): ProfitSummary {
  const inPeriod = (date: string) => date >= period.start && date < period.end;
  const movements: Movements = { payments: [], sales: [], shifts: [], extras: [] };
  for (const entry of data.ledger) {
    if (!inPeriod(entry.workDay)) continue;
    if (entry.type === "payment") {
      const { id, workDay, amount, accountName } = entry;
      movements.payments.push({ id, workDay, amount, accountName });
    } else movements.sales.push(entry);
  }
  movements.shifts = data.shifts.filter(shift => !shift.removed && inPeriod(shift.date))
    .map(shift => ({ ...shift, amount: shift.hours * shift.hourlyRate }));
  movements.extras = data.extras.filter(extra => !extra.removed && inPeriod(extra.date));
  movements.payments.sort((a, b) => a.workDay.localeCompare(b.workDay));
  movements.shifts.sort((a, b) => a.date.localeCompare(b.date));
  movements.extras.sort((a, b) => a.date.localeCompare(b.date));

  const days: ProfitSummary["days"] = [];
  if (period.period === "month") {
    const byDay = new Map<string, Movements>();
    function forDay(date: string) {
      const group = byDay.get(date) ?? { payments: [], sales: [], shifts: [], extras: [] };
      byDay.set(date, group);
      return group;
    }
    for (const payment of movements.payments) forDay(payment.workDay).payments.push(payment);
    for (const sale of movements.sales) forDay(sale.workDay).sales.push(sale);
    for (const shift of movements.shifts) forDay(shift.date).shifts.push(shift);
    for (const extra of movements.extras) forDay(extra.date).extras.push(extra);
    if (Object.values(data.fixed).some(value => value > 0)) {
      for (let day = 1; day <= period.monthDays; day++) forDay(period.month + "-" + String(day).padStart(2, "0"));
    }
    for (const [date, movements] of [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      days.push({ date, ...totals(movements, data.fixed, period.monthDays) });
    }
  }
  return {
    ...totals(movements, data.fixed, period.period === "day" ? period.monthDays : 1),
    period, workDay: data.workDay, hourlyRate: data.hourlyRate, fixed: data.fixed,
    payments: movements.payments, shifts: movements.shifts, extras: movements.extras, days,
  };
}
