"use client";

import { useRef, useState } from "react";
import { stockCount, stockStatus, units, type InventoryChange, type Product } from "@/lib/inventory";
import { s } from "@/lib/style";
import { NumberField } from "./NumberField";

export const costLabel = { bottle: "Costo por botella ₡", box: "Costo por caja ₡", unit: "Costo por porción ₡" };
export type ProductCost = { cost: number | null; basis: keyof typeof costLabel };

export function InventoryCard({ product, cost, disabled, anim, index, error, onChange }: {
  product: Product;
  cost?: ProductCost;
  disabled: boolean;
  anim: string;
  index: number;
  error?: string;
  onChange: (change: InventoryChange) => void;
}) {
  const status = stockStatus(product);
  const step = product.stockUnit === "ml" ? product.bottleMl : 1;
  const boxes = product.stockUnit === "unit" && product.unitsPerBox > 1 ? product.unitsPerBox : 0;
  const observed = useRef({ stock: product.stock, bottleMl: step });
  const [confirmFinish, setConfirmFinish] = useState(false);
  const liquor = product.stockUnit === "ml";
  const count = Number(stockCount(product).toFixed(3));

  return (
    <article aria-label={product.name} className={"glass lift " + anim}
      style={{ ...s("padding:20px;display:flex;flex-direction:column;gap:14px"), animationDelay: Math.min(index, 14) * 0.04 + "s" }}>
      <div style={s("display:flex;justify-content:space-between;align-items:flex-start;gap:10px")}>
        <div style={s("min-width:0;overflow-wrap:anywhere")}>
          <div className="eyebrow">{product.category}</div>
          <div className="hd" style={s("font-size:22px;font-weight:700;letter-spacing:-.01em;margin-top:2px")}>{product.name}</div>
        </div>
        <span className={"chip " + status.className}>{status.label}</span>
      </div>
      <div style={s("display:flex;flex-wrap:wrap;align-items:baseline;gap:10px")} onFocus={() => {
        observed.current = { stock: product.stock, bottleMl: step };
      }}>
        <NumberField count label="Conteo total" value={count} disabled={disabled}
          onSave={value => {
            if (value === null) return;
            const initial = observed.current;
            onChange({
              action: "count", stock: liquor ? value * initial.bottleMl : value,
              expectedStock: initial.stock, expectedBottleMl: liquor ? initial.bottleMl : undefined,
            });
          }} />
        <span className="muted" style={s("font-size:14px")}>{units[product.category]}</span>
      </div>
      {boxes > 0 && <div style={s("font-size:13px;color:rgba(247,239,230,.85)")}>
        {Math.floor(product.stock / boxes)} cajas completas + {product.stock % boxes} sueltas · {boxes} por caja
      </div>}
      <div style={s("display:flex;flex-wrap:wrap;gap:8px")}>
        <button className="btn btn-sq" aria-label={liquor ? "Restar una botella" : "Restar una unidad"}
          disabled={disabled || product.stock < step} onClick={() => onChange({ action: "add", amount: -1 })}>−</button>
        <button className="btn btn-sq" aria-label={liquor ? "Sumar una botella" : "Sumar una unidad"}
          disabled={disabled} onClick={() => onChange({ action: "add", amount: 1 })}>+</button>
        {boxes > 0 && <button className="btn" disabled={disabled} onClick={() => onChange({ action: "add", amount: "box" })}>+ 1 caja</button>}
        {liquor && <button className="btn" disabled={disabled || product.stock <= 0} onBlur={() => setConfirmFinish(false)}
          onClick={() => {
            // dos toques: suma el costo a Ganancias y no se puede deshacer
            if (!confirmFinish) return setConfirmFinish(true);
            setConfirmFinish(false);
            onChange({ action: "finish" });
          }}>{confirmFinish ? "Confirmar: terminada" : "Botella terminada"}</button>}
      </div>
      {liquor ? <>
        <NumberField label="Precio pequeño ₡" value={product.smallPrice} disabled={disabled}
          onSave={value => value !== null && onChange({ action: "price", smallPrice: value })} />
        <NumberField label="Precio grande ₡" value={product.largePrice} disabled={disabled}
          onSave={value => value !== null && onChange({ action: "price", largePrice: value })} />
      </> : <NumberField label="Precio ₡" value={product.price} disabled={disabled}
        onSave={value => value !== null && onChange({ action: "price", price: value })} />}
      <details>
        <summary className="muted">Costo de compra</summary>
        <div style={s("margin-top:10px")}>
          <NumberField label={costLabel[cost?.basis ?? (liquor ? "bottle" : product.category === "Comidas" ? "unit" : "box")]}
            value={cost?.cost ?? null} disabled={disabled} optional onSave={cost => onChange({ action: "cost", cost })} />
        </div>
      </details>
      {error && <div role="alert">{error}</div>}
    </article>
  );
}
