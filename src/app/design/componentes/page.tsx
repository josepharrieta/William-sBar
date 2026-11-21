import { s } from "@/lib/style";

// Muestrario de los componentes base con el marcado exacto del prototipo (datos de ejemplo).
export default function Componentes() {
  return (
    <div style={s("max-width:1280px;margin:0 auto;padding:24px;display:flex;flex-direction:column;gap:20px")}>
      <h1 className="hd" style={s("margin:0;font-size:34px;font-weight:800;letter-spacing:-.02em")}>Componentes base</h1>

      <div style={s("display:grid;grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr));gap:16px")}>
        {[["Cervezas", "48", "unidades en total", "2 cajas completas · 1 agotado"], ["Licores", "6", "botellas en total", "0 cajas completas · 2 agotados"]].map(([label, total, unit, sub], i) => (
          <div key={label} className="glass lift rise" style={s(`padding:20px 22px;display:flex;flex-direction:column;gap:6px;animation-delay:${i * 0.08}s`)}>
            <div className="eyebrow">{label}</div>
            <div className="hd" style={s("font-size:46px;font-weight:800;letter-spacing:-.03em;line-height:1.05")}>{total}</div>
            <div className="muted" style={s("font-size:13px")}>{unit}</div>
            <div style={s("font-size:13px;color:rgba(247,239,230,.85)")}>{sub}</div>
          </div>
        ))}
      </div>

      <div className="glass rise" style={s("padding:18px 20px;display:flex;flex-direction:column;gap:16px;animation-delay:.25s")}>
        <div style={s("display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between")}>
          <div style={s("flex:1 1 240px;min-width:0")}><input className="inp" type="search" placeholder="Buscar producto" aria-label="Buscar producto" /></div>
          <button className="btn btn-primary">Nuevo producto</button>
        </div>
        <div style={s("display:flex;flex-wrap:wrap;gap:8px")}>
          <button className="pill on">Todo</button>
          <button className="pill">Cervezas</button>
          <button className="pill">Licores</button>
          <button className="pill">Refrescos</button>
          <button className="pill">Comidas</button>
        </div>
      </div>

      <div style={s("display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:16px")}>
        {[["Imperial", "Disponible", "st-ok", 48], ["Pilsen", "Bajo", "st-low", 4], ["Sol", "Agotado", "st-out", 0]].map(([name, status, cls, qty], i) => (
          <div key={name} className="glass lift swapA" style={s(`padding:20px;display:flex;flex-direction:column;gap:14px;animation-delay:${i * 0.04}s`)}>
            <div style={s("display:flex;justify-content:space-between;align-items:flex-start;gap:10px")}>
              <div style={s("min-width:0")}>
                <div className="eyebrow">Cervezas</div>
                <div className="hd" style={s("font-size:22px;font-weight:700;letter-spacing:-.01em;margin-top:2px")}>{name}</div>
              </div>
              <span className={`chip ${cls}`}>{status}</span>
            </div>
            <div style={s("display:flex;align-items:baseline;gap:10px")}>
              <input className="big" type="number" min="0" defaultValue={qty} aria-label="Conteo total" />
              <span className="muted" style={s("font-size:14px")}>unidades</span>
            </div>
            <div style={s("font-size:13px;color:rgba(247,239,230,.85)")}>2 cajas completas + 0 sueltas · 24 por caja</div>
            <div style={s("display:flex;flex-wrap:wrap;gap:8px")}>
              <button className="btn btn-sq" aria-label="Restar una unidad">−</button>
              <button className="btn btn-sq" aria-label="Sumar una unidad">+</button>
              <button className="btn">+ 1 caja</button>
            </div>
            <label className="lbl" style={s("flex-direction:row;align-items:center;gap:10px")}>Precio ₡
              <input className="inp" type="number" min="0" defaultValue={1300} style={s("min-height:40px")} />
            </label>
          </div>
        ))}
      </div>

      <div className="glass rise" style={s("padding:24px;display:flex;flex-direction:column;gap:22px")}>
        <div style={s("display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px")}>
          <div>
            <div className="eyebrow">Cuenta abierta</div>
            <div className="hd" style={s("font-size:32px;font-weight:800;letter-spacing:-.02em")}>Don Carlos</div>
          </div>
          <div style={s("text-align:right")}>
            <div className="eyebrow">Debe</div>
            <div className="hd" style={s("font-size:36px;font-weight:800;letter-spacing:-.02em")}>₡4.300</div>
            <div className="muted" style={s("font-size:13px")}>Consumo ₡4.300 · Pagado ₡0</div>
          </div>
        </div>
        <div style={s("display:grid;grid-template-columns:repeat(auto-fill,minmax(min(170px,100%),1fr));gap:10px")}>
          <button className="pick swapB"><span>Imperial</span><small>₡1.300 · 12 disp.</small></button>
          <button className="pick swapB" disabled><span>Sol</span><small>₡1.300 · sin stock</small></button>
        </div>
        <div className="rise" style={s("display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;border-radius:18px;background:rgba(8,5,3,.35);border:1px solid rgba(255,235,210,.12)")}>
          <div style={s("flex:1 1 160px;min-width:0")}>
            <div style={s("font-weight:600;font-size:16px")}>Imperial</div>
            <div className="muted" style={s("font-size:13px")}>₡1.300 c/u</div>
          </div>
          <div style={s("display:flex;align-items:center;gap:10px")}>
            <button className="btn btn-sq" aria-label="Quitar uno">−</button>
            <span className="hd" style={s("font-size:20px;font-weight:700;min-width:28px;text-align:center")}>2</span>
            <button className="btn btn-sq" aria-label="Agregar uno">+</button>
          </div>
          <div className="hd" style={s("font-size:18px;font-weight:700;min-width:90px;text-align:right")}>₡2.600</div>
        </div>
        <div style={s("display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end")}>
          <input className="inp" type="number" min="0" placeholder="Monto (vacío = todo)" aria-label="Monto del pago" style={s("width:200px")} />
          <button className="btn btn-primary">Pago</button>
          <button className="btn">Cerrar cuenta</button>
          <button className="btn" disabled>Eliminar cliente</button>
        </div>
      </div>

      <div style={s("display:flex;flex-direction:column;gap:10px;max-width:420px")}>
        <button className="ccard"><span style={s("display:flex;flex-direction:column;gap:2px;min-width:0")}><span className="hd" style={s("font-size:17px;font-weight:700")}>Don Carlos</span><span className="muted" style={s("font-size:13px")}>21/11 · 3 artículos</span></span><span className="hd" style={s("font-size:17px;font-weight:700")}>₡4.300</span></button>
        <button className="ccard on"><span style={s("display:flex;flex-direction:column;gap:2px;min-width:0")}><span className="hd" style={s("font-size:17px;font-weight:700")}>Doña Ana</span><span className="muted" style={s("font-size:13px")}>21/11 · 1 artículos</span></span><span className="hd" style={s("font-size:17px;font-weight:700")}>₡1.500</span></button>
      </div>

      <div className="glass rise" style={s("padding:24px;display:flex;flex-direction:column;gap:4px")}>
        <div className="hd" style={s("font-size:24px;font-weight:800")}>Reporte de ganancias</div>
        <div className="rr rr-h"><span>Ingresos</span><span></span></div>
        <div className="rr rr-r"><span>Don Carlos</span><span>₡4.300</span></div>
        <div className="rr rr-t"><span>Total ingresos</span><span>₡4.300</span></div>
      </div>
    </div>
  );
}
