import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { fixedKeys, getPeriod, periodInputSchema, type Extra, type Fixed, type PeriodInput, type ProfitChange, type Shift } from "@/lib/profits";
import { getDb } from "./firebase-admin";
import { HttpError } from "./http";
import { summarizeProfits, type LedgerRow } from "./profit-summary";
import { assertActiveAdmin } from "./users";
import { getWorkClock } from "./work-day";

function nonnegative(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : fallback;
}

const hourlyRate = (value: unknown) => nonnegative(value, 1800);

export function parseProfitPeriod(query: URLSearchParams) {
  const period = periodInputSchema.safeParse({ period: query.get("period") ?? undefined, date: query.get("date") ?? undefined });
  if (!period.success) throw new HttpError(400, "Seleccione un período válido.");
  return period.data;
}

export async function readProfits(uid: string, input: PeriodInput) {
  const db = getDb();
  return db.runTransaction(async tx => {
    await assertActiveAdmin(tx, uid);
    const settings = await tx.get(db.doc("settings/app"));
    const { workDay } = getWorkClock(new Date(), settings.get("cutoffTime"));
    const period = getPeriod(input, workDay);
    function inPeriod(collection: string, field: string) {
      return tx.get(db.collection(collection).where(field, ">=", period.start).where(field, "<", period.end));
    }
    const [ledger, fixed, shifts, extras] = await Promise.all([
      inPeriod("ledger", "workDay"),
      tx.get(db.doc("expenses/fixed-" + period.month)),
      inPeriod("shifts", "date"),
      inPeriod("expenses", "date"),
    ]);
    return summarizeProfits(period, {
      workDay, hourlyRate: hourlyRate(settings.get("hourlyRate")),
      ledger: ledger.docs.map(doc => ({ ...doc.data(), id: doc.id } as LedgerRow)),
      fixed: Object.fromEntries(fixedKeys.map(key => [key, nonnegative(fixed.get(key), 0)])) as Fixed,
      shifts: shifts.docs.map(doc => ({ ...doc.data(), id: doc.id } as Shift)),
      extras: extras.docs.filter(doc => doc.get("type") === "other").map(doc => ({ ...doc.data(), id: doc.id } as Extra)),
    });
  }, { readOnly: true });
}

export function changeProfits(uid: string, input: ProfitChange) {
  const db = getDb();
  const audit = db.doc("auditLog/profit-" + uid + "-" + input.requestId);
  const digest = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  return db.runTransaction(async tx => {
    await assertActiveAdmin(tx, uid);
    const previous = await tx.get(audit);
    if (previous.exists) {
      if (previous.get("fingerprint") !== digest) throw new HttpError(409, "La operación ya se usó con otros datos.");
      return { id: previous.get("target") as string };
    }

    const settings = db.doc("settings/app");
    const at = FieldValue.serverTimestamp();
    let id: string;
    switch (input.action) {
      case "rate":
        id = settings.id;
        tx.set(settings, { hourlyRate: input.hourlyRate }, { merge: true });
        break;
      case "fixed": {
        const ref = db.doc("expenses/fixed-" + input.month);
        id = ref.id;
        tx.set(ref, { type: "fixed", month: input.month, [input.key]: input.amount }, { merge: true });
        break;
      }
      case "addShift": {
        const rate = hourlyRate((await tx.get(settings)).get("hourlyRate"));
        const ref = db.collection("shifts").doc();
        id = ref.id;
        tx.create(ref, { date: input.date, employee: input.employee, hours: input.hours, hourlyRate: rate, at, actor: uid });
        break;
      }
      case "addExpense": {
        const ref = db.collection("expenses").doc();
        id = ref.id;
        tx.create(ref, { type: "other", date: input.date, description: input.description, amount: input.amount, at, actor: uid });
        break;
      }
      case "removeShift":
      case "removeExpense": {
        id = input.id;
        const shift = input.action === "removeShift";
        const ref = db.collection(shift ? "shifts" : "expenses").doc(id);
        const entry = await tx.get(ref);
        if (!entry.exists || entry.get("removed") === true || (!shift && entry.get("type") !== "other")) {
          throw new HttpError(404, "El registro ya no está disponible.");
        }
        tx.update(ref, { removed: true, removedAt: at, removedBy: uid });
        break;
      }
    }
    tx.create(audit, { at, actor: uid, action: "profit." + input.action, target: id, fingerprint: digest });
    return { id };
  });
}
