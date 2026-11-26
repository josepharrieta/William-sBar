import { expect, it } from "vitest";
import { getPeriod, periodInputSchema } from "@/lib/profits";
import { summarizeProfits } from "@/server/profit-summary";

const data: Parameters<typeof summarizeProfits>[1] = {
  ledger: [
    { id: "p1", type: "payment", workDay: "2024-02-01", amount: 5000, accountName: "Ana" },
    { id: "p2", type: "payment", workDay: "2024-02-02", amount: 4000, accountName: "Beto" },
    { id: "s1", type: "sale", workDay: "2024-02-01", cost: 2500, category: "Cervezas" },
    { id: "s2", type: "sale", workDay: "2024-02-01", cost: -100, category: "Cervezas" },
    { id: "s3", type: "sale", workDay: "2024-02-02", cost: 500, category: "Licores" },
    { id: "s4", type: "sale", workDay: "2024-02-02", cost: null, category: "Refrescos" },
  ],
  fixed: { alquiler: 2900, luz: 1450, agua: 0, internet: 0 },
  shifts: [{ id: "sh", date: "2024-02-01", employee: "María", hours: 2, hourlyRate: 1800 }],
  extras: [
    { id: "e1", date: "2024-02-01", description: "Hielo", amount: 250 },
    { id: "e2", date: "2024-02-02", description: "Transporte", amount: 100 },
  ],
  hourlyRate: 2000,
  workDay: "2024-02-29",
};

it("usa pagos y costos de venta del día, gastos prorrateados y tarifa histórica", () => {
  const day = summarizeProfits(getPeriod({ period: "day", date: "2024-02-01" }, data.workDay), data);
  expect(day).toMatchObject({
    income: 5000, cost: 2400, fixedTotal: 150, payroll: 3600, extrasTotal: 250,
    expenses: 4000, net: -1400, missingCost: 0, hourlyRate: 2000,
  });
  expect(day.payments).toMatchObject([{ amount: 5000, accountName: "Ana" }]);
  expect(day.fixedForPeriod).toEqual({ alquiler: 100, luz: 50, agua: 0, internet: 0 });
});

it("usa todo el mes y muestra los días con gasto fijo aunque no haya cobros", () => {
  const month = summarizeProfits(getPeriod({ period: "month", date: "2024-02" }, data.workDay), data);
  expect(month).toMatchObject({
    income: 9000, cost: 2900, fixedTotal: 4350, payroll: 3600, extrasTotal: 350,
    expenses: 8300, net: -2200, missingCost: 1,
  });
  expect(month.days).toHaveLength(29);
  expect(month.days[1]).toMatchObject({ date: "2024-02-02", net: 3250 });
  expect(month.days[28]).toMatchObject({ date: "2024-02-29", paymentCount: 0, net: -150 });
});

it("valida fechas reales y conserva el costo fraccional de las ventas", () => {
  expect(periodInputSchema.safeParse({ period: "day", date: "2025-02-29" }).success).toBe(false);
  expect(periodInputSchema.safeParse({ period: "month", date: "2024-02-01" }).success).toBe(false);
  expect(getPeriod({ period: "month", date: "2024-12" }, data.workDay).end).toBe("2025-01-01");
  const ledger = Array.from({ length: 24 }, (_, i) => ({
    id: String(i), type: "sale" as const, workDay: "2024-02-01", cost: 20_000 / 24, category: "Cervezas" as const,
  }));
  const summary = summarizeProfits(getPeriod({ period: "month", date: "2024-02" }, data.workDay), { ...data, ledger });
  expect(summary.cost).toBe(20_000);
});
