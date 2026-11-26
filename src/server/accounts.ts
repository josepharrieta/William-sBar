import { createHash } from "node:crypto";
import { Timestamp, type DocumentReference, type Transaction } from "firebase-admin/firestore";
import { balance, portion, type AccountChange, type AccountData, type AccountItem, type OpenAccount } from "@/lib/accounts";
import { productSchema, type Product } from "@/lib/inventory";
import { getDb } from "./firebase-admin";
import { HttpError } from "./http";
import { getWorkClock } from "./work-day";

const alwaysVisible = "9999-12-31";
type Account = AccountData<Timestamp>;
type Item = AccountItem<Timestamp>;
type Event = { actor: string; actorName: string; at: Timestamp; workDay: string };
type AccountContext = {
  tx: Transaction;
  ref: DocumentReference;
  account: Account;
  event: Event;
};

export async function readWorkClock() {
  const settings = await getDb().doc("settings/app").get();
  return getWorkClock(new Date(), settings.get("cutoffTime"));
}

async function mutateAccount(
  uid: string,
  id: string | null,
  input: OpenAccount | AccountChange,
  write: (tx: Transaction, event: Event) => Promise<string>,
) {
  const db = getDb();
  const audit = db.doc("auditLog/account-" + uid + "-" + input.requestId);
  const digest = createHash("sha256").update(JSON.stringify([id, input])).digest("hex");
  return db.runTransaction(async tx => {
    const [profile, previous, settings] = await tx.getAll(db.doc("users/" + uid), audit, db.doc("settings/app"));
    if (profile?.get("active") !== true || !["admin", "empleado"].includes(profile.get("role"))) {
      throw new HttpError(403, "No tiene permiso para esto.");
    }
    if (previous?.exists) {
      if (previous.get("fingerprint") !== digest) throw new HttpError(409, "La operación ya se usó con otros datos.");
      return { id: previous.get("target") as string };
    }
    const at = Timestamp.now();
    const { workDay } = getWorkClock(at.toDate(), settings?.get("cutoffTime"));
    const event: Event = { actor: uid, actorName: profile.get("name"), at, workDay };
    const target = await write(tx, event);
    tx.create(audit, {
      ...event, target, fingerprint: digest, action: "account." + ("action" in input ? input.action : "open"),
      ...("itemId" in input ? { itemId: input.itemId } : {}),
      ...("productId" in input ? { productId: input.productId, variant: input.variant } : {}),
    });
    return { id: target };
  });
}

export function openAccount(uid: string, input: OpenAccount) {
  const ref = getDb().collection("accounts").doc();
  return mutateAccount(uid, null, input, async (tx, event) => {
    const account: Account = {
      name: input.name, status: "open", total: 0, paid: 0, count: 0,
      workDay: event.workDay, visibleThrough: alwaysVisible,
      openedAt: event.at, openedBy: event.actor, openedByName: event.actorName,
    };
    tx.create(ref, account);
    return ref.id;
  });
}

function costFor(product: Product, stockUsed: number, cost: unknown): number | null {
  if (typeof cost !== "number" || !Number.isSafeInteger(cost) || cost < 0) return null;
  if (product.stockUnit === "ml") return cost * (stockUsed / product.bottleMl);
  return product.category === "Comidas" ? cost : cost / product.unitsPerBox;
}

function ledger(ctx: AccountContext, id: string, detail: Record<string, unknown>) {
  ctx.tx.create(getDb().doc("ledger/" + id), {
    ...ctx.event, ...detail, accountId: ctx.ref.id, accountName: ctx.account.name,
  });
}

async function addItem(ctx: AccountContext, change: Extract<AccountChange, { action: "add" }>) {
  const db = getDb();
  const productRef = db.doc("products/" + change.productId);
  const [productDoc, costDoc] = await ctx.tx.getAll(productRef, db.doc("productCosts/" + change.productId));
  const parsed = productSchema.safeParse(productDoc?.data());
  if (!parsed.success || !parsed.data.active) throw new HttpError(409, "Producto no disponible.");
  const product = { id: change.productId, ...parsed.data };
  const serving = portion(product, change.variant);
  if (!serving) throw new HttpError(400, "Seleccione un tamaño de trago válido.");
  if (serving.stockUsed === null) throw new HttpError(409, "Falta configurar los ml del trago.");
  if (product.stock < serving.stockUsed) throw new HttpError(409, "Agotado");
  const total = ctx.account.total + serving.price;
  if (!Number.isSafeInteger(total)) throw new HttpError(409, "El consumo supera el límite de la cuenta.");

  const ref = ctx.ref.collection("items").doc();
  const item: Item = {
    ...ctx.event, name: product.name, category: product.category, productId: product.id,
    variant: change.variant, stockUsed: serving.stockUsed, unitPrice: serving.price, quantity: 1, removed: false,
  };
  ctx.tx.update(productRef, { stock: product.stock - serving.stockUsed });
  ctx.tx.create(ref, item);
  ctx.tx.update(ctx.ref, { total, count: ctx.account.count + 1 });
  ledger(ctx, ref.id, {
    type: "sale", itemId: ref.id, productId: product.id, category: product.category, variant: change.variant,
    amount: serving.price, cost: costFor(product, serving.stockUsed, costDoc?.get("cost")),
  });
}

async function removeItem(ctx: AccountContext, itemId: string) {
  const db = getDb();
  const ref = ctx.ref.collection("items").doc(itemId);
  const item = (await ctx.tx.get(ref)).data() as Item | undefined;
  if (!item) throw new HttpError(404, "Consumo no encontrado.");
  if (item.removed) throw new HttpError(409, "Ya se quitó ese consumo.");
  const total = ctx.account.total - item.unitPrice;
  if (total < ctx.account.paid) throw new HttpError(409, "Quitar este consumo dejaría el total por debajo de lo pagado.");
  const productRef = db.doc("products/" + item.productId);
  const [productDoc, sale] = await ctx.tx.getAll(productRef, db.doc("ledger/" + itemId));
  const stock = productDoc?.get("stock") + item.stockUsed;
  if (!Number.isSafeInteger(stock) || !sale?.exists) {
    throw new HttpError(409, "No se pudo devolver este consumo al inventario.");
  }
  ctx.tx.update(productRef, { stock });
  ctx.tx.update(ref, { removed: true, removedAt: ctx.event.at, removedBy: ctx.event.actor });
  ctx.tx.update(ctx.ref, { total, count: ctx.account.count - 1 });
  const cost = sale.get("cost") as number | null;
  ledger(ctx, db.collection("ledger").doc().id, {
    type: "sale", itemId, productId: item.productId, category: item.category, variant: item.variant,
    amount: -item.unitPrice, cost: cost === null ? null : -cost, reverses: itemId,
    originalWorkDay: item.workDay,
  });
}

function recordPayment(ctx: AccountContext, amount: number) {
  const ref = ctx.ref.collection("payments").doc();
  ctx.tx.create(ref, { ...ctx.event, amount });
  ledger(ctx, ref.id, { type: "payment", paymentId: ref.id, amount });
}

export function changeAccount(uid: string, id: string, change: AccountChange) {
  const ref = getDb().doc("accounts/" + id);
  return mutateAccount(uid, id, change, async (tx, event) => {
    const account = (await tx.get(ref)).data() as Account | undefined;
    if (!account) throw new HttpError(404, "Cuenta no encontrada.");
    if (account.status === "deleted") throw new HttpError(409, "La cuenta fue eliminada.");
    const ctx = { tx, ref, account, event };

    if (change.action === "delete") {
      tx.update(ref, { status: "deleted", visibleThrough: "", deletedAt: event.at, deletedBy: event.actor });
      return id;
    }
    if (change.action === "reopen") {
      if (account.status !== "closed") throw new HttpError(409, "La cuenta ya está abierta.");
      tx.update(ref, { status: "open", visibleThrough: alwaysVisible, reopenedAt: event.at, reopenedBy: event.actor });
      return id;
    }
    if (account.status !== "open") throw new HttpError(409, "La cuenta ya se cerró");

    switch (change.action) {
      case "add":
        await addItem(ctx, change);
        break;
      case "remove":
        await removeItem(ctx, change.itemId);
        break;
      case "pay": {
        const due = balance(account);
        if (!due) throw new HttpError(409, "La cuenta no tiene saldo pendiente.");
        const amount = change.amount ?? due;
        if (amount > due) throw new HttpError(409, "El pago supera el saldo pendiente.");
        recordPayment(ctx, amount);
        tx.update(ref, { paid: account.paid + amount });
        break;
      }
      case "close": {
        const due = balance(account);
        if (due) recordPayment(ctx, due);
        tx.update(ref, {
          status: "closed", paid: account.paid + due, visibleThrough: event.workDay,
          closedAt: event.at, closedBy: event.actor, closedDay: event.workDay,
        });
        break;
      }
    }
    return id;
  });
}
