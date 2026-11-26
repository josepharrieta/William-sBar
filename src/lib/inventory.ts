import { z } from "zod";

export const categories = ["Cervezas", "Licores", "Refrescos", "Comidas"] as const;
export const units = { Cervezas: "unidades", Licores: "botellas", Refrescos: "unidades", Comidas: "porciones" };
const quantity = z.int().nonnegative({ error: "Ingrese un número entero mayor o igual a cero." });
const positive = z.int().positive({ error: "Ingrese un número entero mayor a cero." });
const requestId = z.uuid();
const name = z.string().trim().min(1, "Escriba el nombre del producto.").max(100);
const cost = quantity.nullable();
const measures = {
  bottleMl: positive,
  smallMl: positive.nullable(),
  largeMl: positive.nullable(),
};

const productFields = { name, stock: quantity, active: z.boolean() };
const unitFields = {
  category: z.enum(["Cervezas", "Refrescos", "Comidas"]),
  unitsPerBox: positive,
  price: quantity,
};
const liquorFields = {
  category: z.literal("Licores"),
  ...measures,
  smallPrice: quantity,
  largePrice: quantity,
};

export const productSchema = z.discriminatedUnion("category", [
  z.object({ ...productFields, ...unitFields, stockUnit: z.literal("unit") }),
  z.object({ ...productFields, ...liquorFields, stockUnit: z.literal("ml") }),
]);
export type Product = z.infer<typeof productSchema> & { id: string };
export type Category = Product["category"];

const validMeasures = ({ bottleMl, smallMl, largeMl }: MeasureInput) =>
  (smallMl ?? 0) <= bottleMl && (largeMl ?? 0) <= bottleMl && (smallMl === null || largeMl === null || smallMl < largeMl);

type MeasureInput = { bottleMl: number; smallMl: number | null; largeMl: number | null };
const measureError = "El trago pequeño debe ser menor que el grande y ambos deben caber en la botella.";

export const createProductSchema = z.discriminatedUnion("category", [
  z.strictObject({ requestId, name, stock: quantity, cost, ...unitFields }),
  z.strictObject({ requestId, name, stock: quantity, cost, ...liquorFields }).refine(validMeasures, measureError),
]);

export const changeProductSchema = z.union([
  z.strictObject({ requestId, action: z.literal("add"), amount: z.union([z.literal(-1), z.literal(1), z.literal("box")]) }),
  z.strictObject({ requestId, action: z.literal("count"), stock: quantity, expectedStock: quantity, expectedBottleMl: positive.optional() }),
  z.strictObject({ requestId, action: z.literal("price"), price: quantity }),
  z.strictObject({ requestId, action: z.literal("price"), smallPrice: quantity }),
  z.strictObject({ requestId, action: z.literal("price"), largePrice: quantity }),
  z.strictObject({ requestId, action: z.literal("cost"), cost }),
  z.strictObject({ requestId, action: z.literal("details"), cost, ...measures }).refine(validMeasures, measureError),
]);

export type CreateProduct = z.infer<typeof createProductSchema>;
export type ChangeProduct = z.infer<typeof changeProductSchema>;
type WithoutRequestId<T> = T extends unknown ? Omit<T, "requestId"> : never;
export type NewProduct = WithoutRequestId<CreateProduct>;
export type InventoryChange = WithoutRequestId<ChangeProduct>;

export function stockCount(product: Product) {
  return product.stockUnit === "ml" ? product.stock / product.bottleMl : product.stock;
}

export function stockStatus(product: Product) {
  if (product.stock === 0) return { label: "Agotado", className: "st-out" };
  if (stockCount(product) <= (product.category === "Comidas" ? 3 : 5)) {
    return { label: "Bajo", className: "st-low" };
  }
  return { label: "Disponible", className: "st-ok" };
}

export function costBasis(category: Category) {
  if (category === "Licores") return "bottle";
  return category === "Comidas" ? "unit" : "box";
}
