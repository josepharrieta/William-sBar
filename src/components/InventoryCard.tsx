"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { stockCount, stockStatus, units, type InventoryChange, type Product } from "@/lib/inventory";
import { s } from "@/lib/style";

export const costLabel = { bottle: "Costo por botella ₡", box: "Costo por caja ₡", unit: "Costo por porción ₡" };
export type ProductCost = { cost: number | null; basis: keyof typeof costLabel };

export function NumberField({ label, value, disabled, optional, fractional, onSave, count }: {
  label: string;
  value: number | null;
  disabled: boolean;
  optional?: boolean;
  fractional?: boolean;
  count?: boolean;
  onSave: (value: number | null) => void;
}) {
  const [text, setText] = useState<string | null>(null);
  const original = useRef(value);
  const cancelled = useRef(false);

  function keyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Escape" && event.key !== "Enter") return;
    event.preventDefault();
    cancelled.current = event.key === "Escape";
    event.currentTarget.blur();
  }

  const input = <input className={count ? "big" : "inp"} style={count ? undefined : s("min-height:40px")}
    type="number" aria-label={label} min={0} step={fractional ? "any" : 1}
    value={text ?? value ?? ""} disabled={disabled}
    onFocus={() => { original.current = value; cancelled.current = false; }}
    onChange={event => setText(event.target.value)}
    onBlur={event => {
      setText(null);
      const cleaned = event.currentTarget.value.trim();
      if (cancelled.current || text === null || event.currentTarget.validity.badInput) return;
      const next = cleaned ? Number(cleaned) : null;
      if (next === original.current || (next === null && !optional)) return;
      onSave(next);
    }}
    onKeyDown={keyDown} />;
  return count ? input : <label className="lbl" style={s("flex-direction:row;align-items:center;gap:10px")}>
    {label}{input}
  </label>;
}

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
  const liquor = product.stockUnit === "ml";
  const count = Number(stockCount(product).toFixed(3));

  function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const number = (key: string) => {
      const value = fields.get(key);
      return value === null || value === "" ? null : Number(value);
    };
    onChange({
      action: "details", bottleMl: Number(fields.get("bottleMl")), smallMl: number("smallMl"),
      largeMl: number("largeMl"), cost: number("cost"),
    });
  }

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
        <NumberField count label="Conteo total" value={count} fractional={liquor} disabled={disabled}
          onSave={value => {
            if (value === null) return;
            const initial = observed.current;
            onChange({
              action: "count", stock: liquor ? Math.round(value * initial.bottleMl) : value,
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
      </div>
      {liquor ? <>
        <NumberField label="Precio pequeño ₡" value={product.smallPrice} disabled={disabled}
          onSave={value => value !== null && onChange({ action: "price", smallPrice: value })} />
        <NumberField label="Precio grande ₡" value={product.largePrice} disabled={disabled}
          onSave={value => value !== null && onChange({ action: "price", largePrice: value })} />
      </> : <NumberField label="Precio ₡" value={product.price} disabled={disabled}
        onSave={value => value !== null && onChange({ action: "price", price: value })} />}
      <details>
        <summary className="muted">{liquor ? "Botella, tragos y costo" : "Costo de compra"}</summary>
        {liquor ? <form onSubmit={saveDetails} key={[product.bottleMl, product.smallMl, product.largeMl, cost?.cost].join(":")}
          style={s("display:grid;gap:10px;margin-top:10px")}>
          <label className="lbl">Botella (ml)<input className="inp" name="bottleMl" type="number" min={1} required defaultValue={product.bottleMl} disabled={disabled} /></label>
          <label className="lbl">Trago pequeño (ml)<input className="inp" name="smallMl" type="number" min={1} defaultValue={product.smallMl ?? ""} disabled={disabled} /></label>
          <label className="lbl">Trago grande (ml)<input className="inp" name="largeMl" type="number" min={1} defaultValue={product.largeMl ?? ""} disabled={disabled} /></label>
          <label className="lbl">{costLabel.bottle}<input className="inp" name="cost" type="number" min={0} defaultValue={cost?.cost ?? ""} disabled={disabled} /></label>
          <button className="btn" disabled={disabled}>Guardar</button>
        </form> : <div style={s("margin-top:10px")}>
          <NumberField label={costLabel[cost?.basis ?? (product.category === "Comidas" ? "unit" : "box")]}
            value={cost?.cost ?? null} disabled={disabled} optional onSave={cost => onChange({ action: "cost", cost })} />
        </div>}
      </details>
      {error && <div role="alert">{error}</div>}
    </article>
  );
}
