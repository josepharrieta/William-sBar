import { z } from "zod";
import type { Category, Product } from "./inventory";

const requestId = z.uuid();
export const documentId = z.string().regex(/^[a-zA-Z0-9-]{1,100}$/);
export const variant = z.enum(["unit", "small", "large"]);

export const openAccountSchema = z.strictObject({
  requestId, name: z.string().trim().min(1, "Escriba el nombre del cliente.").max(100),
});

export const accountChangeSchema = z.discriminatedUnion("action", [
  z.strictObject({ requestId, action: z.literal("add"), productId: documentId, variant }),
  z.strictObject({ requestId, action: z.literal("remove"), itemId: documentId }),
  z.strictObject({ requestId, action: z.literal("pay"), amount: z.int().positive("El pago debe ser mayor a cero.").optional() }),
  z.strictObject({ requestId, action: z.literal("close") }),
  z.strictObject({ requestId, action: z.literal("reopen") }),
  z.strictObject({ requestId, action: z.literal("delete"), confirm: z.literal(true) }),
]);

export type OpenAccount = z.infer<typeof openAccountSchema>;
export type AccountChange = z.infer<typeof accountChangeSchema>;
type WithoutRequestId<T> = T extends unknown ? Omit<T, "requestId"> : never;
export type AccountAction = WithoutRequestId<AccountChange>;
export type Variant = z.infer<typeof variant>;
export type WorkClock = { workDay: string; refreshInMs: number };

export type AccountData<Timestamp> = {
  name: string;
  status: "open" | "closed" | "deleted";
  total: number;
  paid: number;
  count: number;
  workDay: string;
  visibleThrough: string;
  openedAt: Timestamp;
  openedBy: string;
  openedByName: string;
};

export type AccountItem<Timestamp> = {
  productId: string;
  name: string;
  category: Category;
  variant: Variant;
  stockUsed: number;
  unitPrice: number;
  quantity: 1;
  removed: boolean;
  at: Timestamp;
  workDay: string;
  actor: string;
  actorName: string;
};

export function balance(account: Pick<AccountData<unknown>, "total" | "paid">) {
  return Math.max(0, account.total - account.paid);
}

export function portion(product: Product, choice: Variant) {
  if (product.stockUnit === "unit") return choice === "unit" ? { price: product.price, stockUsed: 1 } : null;
  // Un trago no rebaja botellas: se descuentan con "Botella terminada" en Inventario.
  if (choice === "small") return { price: product.smallPrice, stockUsed: 0 };
  if (choice === "large") return { price: product.largePrice, stockUsed: 0 };
  return null;
}

export function servingName(name: string, choice: Variant) {
  if (choice === "unit") return name;
  return name + (choice === "small" ? " pequeño" : " grande");
}
