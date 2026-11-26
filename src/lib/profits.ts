import { z } from "zod";
import type { Category } from "./inventory";

export const fixedLabels = { alquiler: "Alquiler", luz: "Luz", agua: "Agua", internet: "Internet" };
export const costLabels: Record<Category, string> = {
  Cervezas: "Cajas de cerveza", Licores: "Licores", Refrescos: "Refrescos", Comidas: "Comidas",
};
const fixedKey = z.enum(["alquiler", "luz", "agua", "internet"]);
export const fixedKeys = fixedKey.options;
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Seleccione un mes válido.");
const day = z.iso.date({ error: "Seleccione una fecha válida." });
const cols = z.int().nonnegative({ error: "Ingrese un monto en colones mayor o igual a cero." });
const method = z.enum(["day", "month"]);
const name = z.string().trim().min(1, "Complete la descripción o el nombre.").max(120);

export const periodInputSchema = z.object({ period: method.default("day"), date: z.string().optional() })
  .refine(input => input.date === undefined || (input.period === "day" ? day : month).safeParse(input.date).success, "Seleccione un período válido.");
export type PeriodInput = z.infer<typeof periodInputSchema>;
export type Period = ReturnType<typeof getPeriod>;

function formatDay(date: Date) {
  return date.getUTCFullYear() > 9999 ? "\uffff" : date.toISOString().slice(0, 10);
}

export function getPeriod(input: PeriodInput, workDay: string) {
  const date = input.date ?? (input.period === "day" ? workDay : workDay.slice(0, 7));
  const month = date.slice(0, 7);
  const start = input.period === "day" ? date : month + "-01";
  const next = new Date(start + "T00:00:00Z");
  if (input.period === "day") next.setUTCDate(next.getUTCDate() + 1);
  else next.setUTCMonth(next.getUTCMonth() + 1);
  const monthEnd = new Date(month + "-01T00:00:00Z");
  monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1, 0);
  return { period: input.period, date, month, start, end: formatDay(next), monthDays: monthEnd.getUTCDate() };
}

const requestId = z.uuid();
const itemId = z.string().regex(/^[a-zA-Z0-9-]{1,100}$/);
export const profitChangeSchema = z.discriminatedUnion("action", [
  z.strictObject({ requestId, action: z.literal("fixed"), month, key: fixedKey, amount: cols }),
  z.strictObject({ requestId, action: z.literal("rate"), hourlyRate: cols }),
  z.strictObject({
    requestId, action: z.literal("addShift"),
    employee: name, date: day, hours: z.number().positive().max(24).multipleOf(0.5),
  }),
  z.strictObject({ requestId, action: z.literal("removeShift"), id: itemId }),
  z.strictObject({ requestId, action: z.literal("addExpense"), description: name, date: day, amount: cols.positive() }),
  z.strictObject({ requestId, action: z.literal("removeExpense"), id: itemId }),
]);

export type ProfitChange = z.infer<typeof profitChangeSchema>;
type WithoutRequestId<T> = T extends unknown ? Omit<T, "requestId"> : never;
export type ProfitAction = WithoutRequestId<ProfitChange>;
export type Fixed = Record<z.infer<typeof fixedKey>, number>;
export type Shift = { id: string; date: string; employee: string; hours: number; hourlyRate: number; removed?: boolean };
export type Extra = { id: string; date: string; description: string; amount: number; removed?: boolean };

export type ProfitTotals = {
  income: number;
  cost: number;
  costs: Record<Category, number>;
  missingCost: number;
  fixedTotal: number;
  fixedForPeriod: Fixed;
  payroll: number;
  extrasTotal: number;
  expenses: number;
  net: number;
  paymentCount: number;
};

export type Payment = { id: string; workDay: string; amount: number; accountName: string };
export type ProfitSummary = ProfitTotals & {
  period: Period;
  workDay: string;
  hourlyRate: number;
  fixed: Fixed;
  payments: Payment[];
  shifts: (Shift & { amount: number })[];
  extras: Extra[];
  days: (ProfitTotals & { date: string })[];
};

const colon = new Intl.NumberFormat("es-CR", { maximumFractionDigits: 2 });
export function profitMoney(amount: number) {
  return (amount < 0 ? "−" : "") + "₡" + colon.format(Math.abs(amount));
}

export function profitDate(date: string) {
  const [year, month, day] = date.split("-");
  return day ? day + "/" + month + "/" + year : month + "/" + year;
}
