import { createHash } from "node:crypto";
import { FieldValue, Timestamp, type Transaction } from "firebase-admin/firestore";
import { costBasis, productSchema, type ChangeProduct, type CreateProduct, type Product } from "@/lib/inventory";
import { getDb } from "./firebase-admin";
import { HttpError } from "./http";
import { assertActiveAdmin } from "./users";
import { getWorkClock } from "./work-day";

async function mutateProduct(
  uid: string,
  input: CreateProduct | ChangeProduct,
  productId: string | null,
  write: (tx: Transaction) => Promise<string>,
) {
  const db = getDb();
  const audit = db.doc("auditLog/inventory-" + uid + "-" + input.requestId);
  const fingerprint = createHash("sha256").update(JSON.stringify([productId, input])).digest("hex");
  return db.runTransaction(async tx => {
    await assertActiveAdmin(tx, uid);
    const previous = await tx.get(audit);
    if (previous.exists) {
      if (previous.get("fingerprint") !== fingerprint) throw new HttpError(409, "La operación ya se usó con otros datos.");
      return { id: previous.get("target") as string };
    }
    const id = await write(tx);
    tx.create(audit, {
      at: FieldValue.serverTimestamp(), actor: uid, target: id, fingerprint,
      action: "product." + ("action" in input ? input.action : "create"),
    });
    return { id };
  });
}

export function createProduct(uid: string, input: CreateProduct) {
  const db = getDb();
  const ref = db.collection("products").doc();
  const data = productSchema.parse({ ...input, active: true, stockUnit: input.category === "Licores" ? "ml" : "unit" });
  return mutateProduct(uid, input, null, async tx => {
    tx.create(ref, data);
    tx.create(db.doc("productCosts/" + ref.id), { basis: costBasis(data.category), cost: input.cost });
    return ref.id;
  });
}

function updateStock(product: Product, change: Extract<ChangeProduct, { action: "add" | "count" }>) {
  if (change.action === "count") {
    const bottleMl = product.stockUnit === "ml" ? product.bottleMl : undefined;
    if (change.expectedStock !== product.stock || change.expectedBottleMl !== bottleMl) {
      throw new HttpError(409, "El conteo cambió. Revise las existencias e intente de nuevo.");
    }
    return change.stock;
  }
  if (change.amount === "box" && (product.stockUnit !== "unit" || product.unitsPerBox <= 1)) {
    throw new HttpError(400, "El producto no se cuenta por cajas.");
  }
  const step = change.amount === "box" ? (product.stockUnit === "unit" ? product.unitsPerBox : 0)
    : change.amount * (product.stockUnit === "ml" ? product.bottleMl : 1);
  const stock = product.stock + step;
  if (!Number.isSafeInteger(stock) || stock < 0) throw new HttpError(409, "El ajuste supera las existencias o el límite de conteo.");
  return stock;
}

export function changeProduct(uid: string, id: string, change: ChangeProduct) {
  const db = getDb();
  const ref = db.doc("products/" + id);
  return mutateProduct(uid, change, id, async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists) throw new HttpError(404, "Producto no encontrado.");
    const parsed = productSchema.safeParse(snapshot.data());
    if (!parsed.success || !parsed.data.active) throw new HttpError(409, "El producto no está disponible.");
    const product = { id, ...parsed.data };

    switch (change.action) {
      case "add":
      case "count":
        tx.update(ref, { stock: updateStock(product, change) });
        break;
      case "price":
        if ("price" in change) {
          if (product.stockUnit !== "unit") throw new HttpError(400, "Indique el tamaño del trago.");
          tx.update(ref, { price: change.price });
        } else {
          if (product.stockUnit !== "ml") throw new HttpError(400, "El producto tiene un precio por unidad.");
          tx.update(ref, "smallPrice" in change ? { smallPrice: change.smallPrice } : { largePrice: change.largePrice });
        }
        break;
      case "finish": {
        if (product.stockUnit !== "ml") throw new HttpError(400, "Solo los licores se llevan por botella.");
        if (product.stock <= 0) throw new HttpError(409, "Agotado");
        const [settings, costDoc] = await tx.getAll(db.doc("settings/app"), db.doc("productCosts/" + id));
        const cost: unknown = costDoc?.get("cost");
        const at = Timestamp.now();
        tx.update(ref, { stock: Math.max(0, product.stock - product.bottleMl) });
        // El costo completo de la botella entra a Ganancias hoy; sin costo queda marcado como pendiente.
        tx.create(db.collection("ledger").doc(), {
          type: "bottle", category: product.category, productId: id, productName: product.name,
          cost: typeof cost === "number" && Number.isSafeInteger(cost) && cost >= 0 ? cost : null,
          actor: uid, at, workDay: getWorkClock(at.toDate(), settings?.get("cutoffTime")).workDay,
        });
        break;
      }
      case "cost":
        break;
    }
    if ("cost" in change) {
      tx.set(db.doc("productCosts/" + id), { basis: costBasis(product.category), cost: change.cost });
    }
    return id;
  });
}
