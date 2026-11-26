"use client";

import { useState, type FormEvent } from "react";
import { categories, type Category, type NewProduct } from "@/lib/inventory";
import { s } from "@/lib/style";
import { costLabel } from "./InventoryCard";

export function NewProductForm({ disabled, onSave }: {
  disabled: boolean;
  onSave: (product: NewProduct) => void;
}) {
  const [category, setCategory] = useState<Category>("Cervezas");
  const liquor = category === "Licores";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const number = (key: string) => Number(fields.get(key));
    const optional = (key: string) => fields.get(key) ? number(key) : null;
    const details = { name: String(fields.get("name")), cost: optional("cost") };
    if (category === "Licores") {
      const bottleMl = number("bottleMl");
      onSave({ ...details, category, bottleMl, stock: Math.round(number("stock") * bottleMl),
        smallPrice: number("smallPrice"), largePrice: number("largePrice"),
        smallMl: optional("smallMl"), largeMl: optional("largeMl"),
      });
    } else {
      onSave({ ...details, category, stock: number("stock"), unitsPerBox: number("unitsPerBox"), price: number("price") });
    }
  }

  return (
    <form className="glass rise" aria-label="Nuevo producto" onSubmit={submit}
      style={s("padding:22px;display:flex;flex-direction:column;gap:18px")}>
      <div className="hd" style={s("font-size:20px;font-weight:700")}>Nuevo producto</div>
      <div style={s("display:flex;flex-wrap:wrap;gap:8px")}>
        {categories.map(value => <button key={value} className={"pill " + (value === category ? "on" : "")}
          type="button" disabled={disabled} aria-pressed={value === category} onClick={() => setCategory(value)}>{value}</button>)}
      </div>
      <div style={s("display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:14px")}>
        <label className="lbl">Nombre
          <input className="inp" name="name" type="text" placeholder="Ej. Cacique Guaro" required maxLength={100} disabled={disabled} />
        </label>
        {liquor ? <>
          <label className="lbl">Botella (ml)<input className="inp" name="bottleMl" type="number" min={1} defaultValue={1000} required disabled={disabled} /></label>
          <label className="lbl">Precio pequeño (₡)<input className="inp" name="smallPrice" type="number" min={0} defaultValue={1500} required disabled={disabled} /></label>
          <label className="lbl">Precio grande (₡)<input className="inp" name="largePrice" type="number" min={0} defaultValue={2000} required disabled={disabled} /></label>
          <label className="lbl">Trago pequeño (ml)<input className="inp" name="smallMl" type="number" min={1} disabled={disabled} /></label>
          <label className="lbl">Trago grande (ml)<input className="inp" name="largeMl" type="number" min={1} disabled={disabled} /></label>
        </> : <>
          <label className="lbl">Unidades por caja
            <input className="inp" key={"box-" + category} name="unitsPerBox" type="number" min={1}
              defaultValue={category === "Comidas" ? 1 : 24} required disabled={disabled} />
          </label>
          <label className="lbl">Precio (₡)
            <input className="inp" key={"price-" + category} name="price" type="number" min={0}
              defaultValue={{ Cervezas: 1300, Comidas: 2000, Refrescos: 1000 }[category]} required disabled={disabled} />
          </label>
        </>}
        <label className="lbl">Stock inicial ({liquor ? "botellas" : "unidades"})
          <input className="inp" key={"stock-" + category} name="stock" type="number" min={0}
            step={liquor ? "any" : 1} defaultValue={0} required disabled={disabled} />
        </label>
        <label className="lbl">{costLabel[liquor ? "bottle" : category === "Comidas" ? "unit" : "box"]}
          <input className="inp" key={"cost-" + category} name="cost" type="number" min={0} disabled={disabled} />
        </label>
      </div>
      <div><button className="btn btn-primary" disabled={disabled}>Agregar al inventario</button></div>
    </form>
  );
}
