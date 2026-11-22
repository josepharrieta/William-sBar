import { s } from "@/lib/style";

// Marcador de pantallas que se construyen en su fase (4 Inventario, 5 Clientes, 6 Ganancias, 7 Reportes).
export function Placeholder({ title }: { title: string }) {
  return (
    <div className="glass rise" style={s("padding:60px 30px;text-align:center;display:flex;flex-direction:column;gap:8px")}>
      <div className="hd" style={s("font-size:24px;font-weight:700")}>{title}</div>
      <div className="muted">En construcción.</div>
    </div>
  );
}
