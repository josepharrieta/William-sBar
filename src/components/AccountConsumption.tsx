"use client";

import { useState } from "react";
import type { Timestamp } from "firebase/firestore";
import { portion, servingName, type AccountAction, type AccountItem, type Variant } from "@/lib/accounts";
import { categories, type Category, type Product } from "@/lib/inventory";
import { s } from "@/lib/style";

export type ClientItem = AccountItem<Timestamp> & { id: string };
const crc = new Intl.NumberFormat("es-CR");
export const money = (amount: number) => "₡" + crc.format(amount);
const row = "display:flex;flex-wrap:wrap;";

// Licores: un trago no rebaja la botella, solo exige que quede alguna; se muestra cuántas hay.
function available(product: Product, variant: Variant) {
  const serving = portion(product, variant);
  if (!serving) return 0;
  if (product.stockUnit === "ml") return Math.ceil(product.stock / product.bottleMl);
  return product.stock >= serving.stockUsed ? Math.floor(product.stock / serving.stockUsed) : 0;
}

export function AccountMenu({ products, locked, onAction }: {
  products: Product[];
  locked: boolean;
  onAction: (action: AccountAction) => void;
}) {
  const [category, setCategory] = useState<Category | "Todo">("Todo");
  const [motion, setMotion] = useState("swapB");
  const filtered = products.filter(product => category === "Todo" || product.category === category);
  const choices = filtered.flatMap(product => {
    const variants: Variant[] = product.stockUnit === "ml" ? ["small", "large"] : ["unit"];
    return variants.map(variant => ({ product, variant }));
  });

  return <div style={s("display:flex;flex-direction:column;gap:14px")}>
    <div className="hd" style={s("font-size:18px;font-weight:700")}>Agregar consumo</div>
    <div style={s(row + "gap:8px")}>
      {(["Todo", ...categories] as const).map(value => <button className={"pill " + (category === value ? "on" : "")}
        key={value} aria-pressed={category === value} onClick={() => {
          setCategory(value);
          setMotion(previous => previous === "swapA" ? "swapB" : "swapA");
        }}>{value}</button>)}
    </div>
    {!choices.length && <div className="muted" style={s("font-size:14px")}>No hay productos en esta categoría.</div>}
    <div style={s("display:grid;grid-template-columns:repeat(auto-fill,minmax(min(170px,100%),1fr));gap:10px")}>
      {choices.map(({ product, variant }, index) => {
        const serving = portion(product, variant);
        if (!serving) return null;
        const count = available(product, variant);
        const unit = product.stockUnit === "ml" ? (count === 1 ? " botella" : " botellas") : " disp.";
        const status = count ? count + unit : "Agotado";
        return <button key={product.id + "-" + variant} className={"pick " + motion}
          style={{ animationDelay: Math.min(index, 14) * 0.03 + "s" }}
          disabled={locked || !count} onClick={() => onAction({ action: "add", productId: product.id, variant })}>
          <span>{servingName(product.name, variant)}</span>
          <small>{money(serving.price)} · {status}</small>
        </button>;
      })}
    </div>
  </div>;
}

export function AccountConsumption({ items, products, open, locked, onAction }: {
  items: ClientItem[];
  products: Product[];
  open: boolean;
  locked: boolean;
  onAction: (action: AccountAction) => void;
}) {
  const groups = new Map<string, { item: ClientItem; count: number }>();
  for (const item of items) {
    const key = [item.productId, item.variant, item.unitPrice].join(":");
    const group = groups.get(key);
    if (group) {
      group.item = item;
      group.count += item.quantity;
    } else {
      groups.set(key, { item, count: item.quantity });
    }
  }
  const byProduct = new Map(products.map(product => [product.id, product]));
  return <section aria-label="Consumo de la cuenta" style={s("display:flex;flex-direction:column;gap:10px")}>
    <div className="hd" style={s("font-size:18px;font-weight:700")}>Consumo</div>
    {!groups.size && <div className="muted" style={s("font-size:14px")}>Aún no hay consumo anotado.</div>}
    {[...groups].map(([key, { item, count }]) => {
      const product = byProduct.get(item.productId);
      return <div className="rise" key={key}
        style={s(row + "align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;border-radius:18px;background:rgba(8,5,3,.35);border:1px solid rgba(255,235,210,.12)")}>
        <div style={s("flex:1 1 160px;min-width:0;overflow-wrap:anywhere")}>
          <div style={s("font-weight:600;font-size:16px")}>{servingName(item.name, item.variant)}</div>
          <div className="muted" style={s("font-size:13px")}>{money(item.unitPrice)} c/u</div>
        </div>
        <div style={s("display:flex;align-items:center;gap:10px")}>
          {open && <button className="btn btn-sq" aria-label="Quitar uno" disabled={locked}
            onClick={() => onAction({ action: "remove", itemId: item.id })}>−</button>}
          <span className="hd" style={s("font-size:20px;font-weight:700;min-width:28px;text-align:center")}>{count}</span>
          {open && <button className="btn btn-sq" aria-label="Agregar uno"
            disabled={locked || !product || !available(product, item.variant)}
            onClick={() => onAction({ action: "add", productId: item.productId, variant: item.variant })}>+</button>}
        </div>
        <div className="hd" style={s("font-size:18px;font-weight:700;min-width:90px;text-align:right")}>{money(item.unitPrice * count)}</div>
      </div>;
    })}
  </section>;
}
