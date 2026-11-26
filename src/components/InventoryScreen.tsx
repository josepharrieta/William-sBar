"use client";

import { useEffect, useRef, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { apiFetch } from "@/lib/api";
import { getClientDb } from "@/lib/firebase/firestore";
import { categories, productSchema, stockCount, units, type Category, type InventoryChange, type NewProduct, type Product } from "@/lib/inventory";
import { s } from "@/lib/style";
import { InventoryCard, type ProductCost } from "./InventoryCard";
import { NewProductForm } from "./NewProductForm";

const grid = "display:grid;gap:16px;";
const row = "display:flex;flex-wrap:wrap;";
const number = new Intl.NumberFormat("es-CR", { maximumFractionDigits: 3 });
const collator = new Intl.Collator("es-CR");

function InventoryTotals({ products }: { products: Product[] }) {
  return <div style={s(grid + "grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr))")}>
    {categories.map((category, index) => {
      const group = products.filter(p => p.category === category);
      const total = group.reduce((sum, product) => sum + stockCount(product), 0);
      const boxes = group.reduce((sum, product) =>
        sum + (product.stockUnit === "unit" && product.unitsPerBox > 1 ? Math.floor(product.stock / product.unitsPerBox) : 0), 0);
      const out = group.filter(product => product.stock === 0).length;
      const showBoxes = category === "Cervezas" || category === "Refrescos";
      return <div key={category} className="glass lift rise"
        style={{ ...s("padding:20px 22px;display:flex;flex-direction:column;gap:6px"), animationDelay: index * 0.08 + "s" }}>
        <div className="eyebrow">{category}</div>
        <div className="hd" style={s("font-size:46px;font-weight:800;letter-spacing:-.03em;line-height:1.05")}>{number.format(total)}</div>
        <div className="muted" style={s("font-size:13px")}>{units[category]} en total</div>
        <div style={s("font-size:13px;color:rgba(247,239,230,.85)")}>
          {showBoxes && boxes + " cajas completas · "}{out} {out === 1 ? "agotado" : "agotados"}
        </div>
      </div>;
    })}
  </div>;
}

export function InventoryScreen() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [costs, setCosts] = useState<Record<string, ProductCost>>({});
  const [watching, setWatching] = useState(false);
  const [watchingCosts, setWatchingCosts] = useState(false);
  const [online, setOnline] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "Todo">("Todo");
  const [anim, setAnim] = useState("swapB");
  const [showNew, setShowNew] = useState(false);
  const pending = useRef(new Set<string>());
  const retries = useRef(new Map<string, string>());
  const [busy, setBusy] = useState<string[]>([]);

  useEffect(() => {
    const db = getClientDb();
    const subscribeError = () => setLoadError("No se pudo cargar el inventario.");
    const onConnection = () => setOnline(navigator.onLine);
    onConnection();
    window.addEventListener("online", onConnection);
    window.addEventListener("offline", onConnection);
    const unwatchProducts = onSnapshot(collection(db, "products"), { includeMetadataChanges: true }, snapshot => {
      setWatching(!snapshot.metadata.fromCache);
      if (snapshot.metadata.fromCache) return;
      const menu = snapshot.docs.flatMap(doc => {
        const entry = productSchema.safeParse(doc.data());
        return entry.success && entry.data.active ? [{ id: doc.id, ...entry.data }] : [];
      });
      setProducts(menu.sort((a, b) => categories.indexOf(a.category) - categories.indexOf(b.category) || collator.compare(a.name, b.name)));
    }, subscribeError);
    const unwatchCosts = onSnapshot(collection(db, "productCosts"), { includeMetadataChanges: true }, snapshot => {
      setWatchingCosts(!snapshot.metadata.fromCache);
      if (snapshot.metadata.fromCache) return;
      setCosts(Object.fromEntries(snapshot.docs.map(doc => [doc.id, doc.data() as ProductCost])));
    }, subscribeError);
    return () => {
      unwatchProducts();
      unwatchCosts();
      window.removeEventListener("online", onConnection);
      window.removeEventListener("offline", onConnection);
    };
  }, []);

  const locked = !watching || !watchingCosts || !online || !!loadError;
  async function save(id: string | null, body: NewProduct | InventoryChange) {
    const key = id ?? "new";
    if (locked || !navigator.onLine || pending.current.has(key)) return;
    const retryKey = JSON.stringify([key, body]);
    const requestId = retries.current.get(retryKey) ?? crypto.randomUUID();
    pending.current.add(key);
    setBusy(Array.from(pending.current));
    setErrors(previous => ({ ...previous, [key]: "" }));
    try {
      const result = await apiFetch(id ? "/api/products/" + id : "/api/products", {
        method: id ? "PATCH" : "POST", body: { ...body, requestId },
      });
      if (!result.ok) {
        if (result.status === 0 || result.status >= 500) retries.current.set(retryKey, requestId);
        else retries.current.delete(retryKey);
        setErrors(previous => ({ ...previous, [key]: result.error }));
        return;
      }
      retries.current.delete(retryKey);
      if (!id) {
        setShowNew(false);
        setQuery("");
        setCategory("Todo");
      }
    } finally {
      pending.current.delete(key);
      setBusy(Array.from(pending.current));
    }
  }

  const filtered = (products ?? []).filter(product =>
    (category === "Todo" || product.category === category) &&
    product.name.toLocaleLowerCase("es-CR").includes(query.trim().toLocaleLowerCase("es-CR")),
  );

  return <section aria-label="Inventario" style={s("display:flex;flex-direction:column;gap:20px")}>
    {products && <InventoryTotals products={products} />}
    <div className="glass rise" style={s("padding:18px 20px;display:flex;flex-direction:column;gap:16px;animation-delay:.25s")}>
      <div style={s(row + "gap:12px;align-items:center;justify-content:space-between")}>
        <div style={s("flex:1 1 240px;min-width:0")}>
          <input className="inp" type="search" aria-label="Buscar producto" placeholder="Buscar producto"
            value={query} onChange={event => setQuery(event.target.value)} />
        </div>
        <button className="btn btn-primary" aria-expanded={showNew} disabled={locked || busy.includes("new")}
          onClick={() => { setShowNew(!showNew); setErrors(previous => ({ ...previous, new: "" })); }}>
          {showNew ? "Cerrar formulario" : "Nuevo producto"}
        </button>
      </div>
      <div style={s(row + "gap:8px")}>
        {(["Todo", ...categories] as const).map(value => <button className={"pill " + (category === value ? "on" : "")}
          aria-pressed={category === value} key={value} onClick={() => {
            setCategory(value);
            setAnim(previous => previous === "swapA" ? "swapB" : "swapA");
          }}>{value}</button>)}
      </div>
    </div>
    {loadError ? <p role="alert">{loadError}</p>
      : !online || (!watching && products) ? <p role="status">Sin conexión</p>
      : !products && <p role="status">Cargando inventario…</p>}
    {showNew && <NewProductForm disabled={locked || busy.includes("new")} onSave={body => void save(null, body)} />}
    {errors.new && <p role="alert">{errors.new}</p>}
    {products && filtered.length === 0 && <div role="status" className="glass" style={s("padding:40px;text-align:center")}>
      <span className="muted">{products.length ? "No hay productos que coincidan con la búsqueda." : "No hay productos en el inventario."}</span>
    </div>}
    <div style={s(grid + "grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr))")}>
      {filtered.map((product, index) => <InventoryCard key={product.id} product={product} cost={costs[product.id]}
        disabled={locked || busy.includes(product.id)} anim={anim} index={index} error={errors[product.id]}
        onChange={change => void save(product.id, change)} />)}
    </div>
  </section>;
}
