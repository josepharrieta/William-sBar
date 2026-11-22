import { BAR_NAME, TABS, type Role, type TabId } from "@/lib/constants";
import { s } from "@/lib/style";

// Encabezado del prototipo. Los empleados solo ven Clientes (en la fase 2 el servidor y las reglas también lo imponen).
export function AppHeader({ name, role, tab, onTab, onLogout }: {
  name: string;
  role: Role;
  tab: TabId;
  onTab: (t: TabId) => void;
  onLogout: () => void;
}) {
  const tabs = TABS.filter((t) => role === "admin" || t.id === "cli");
  return (
    <header className="glass" style={s("display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;padding:14px 22px;border-radius:26px")}>
      <div style={s("display:flex;align-items:center;gap:14px")}>
        <div style={s("width:46px;height:46px;border-radius:16px;display:flex;align-items:center;justify-content:center;background:rgba(255,235,210,.1);border:1px solid rgba(255,235,210,.25)")}>
          <svg width="26" height="26" viewBox="0 0 64 64" fill="none" stroke="#f7efe6" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M16 20h28l-3 32a4 4 0 0 1-4 4H23a4 4 0 0 1-4-4z" />
            <path d="M44 26h4a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5h-5" />
            <path d="M17 20c0-5 4-8 9-6 3-5 12-4 14 2 3 0 5 2 4 4" />
          </svg>
        </div>
        <div>
          <div className="hd" style={s("font-size:22px;font-weight:800;letter-spacing:-.01em")}>{BAR_NAME}</div>
          <div className="muted" style={s("font-size:13px")}>{name} · {role === "admin" ? "Administrador" : "Empleado"}</div>
        </div>
      </div>
      <nav style={s("display:flex;flex-wrap:wrap;gap:8px")} aria-label="Secciones">
        {tabs.map((t) => (
          <button key={t.id} className={`pill ${tab === t.id ? "on" : ""}`} onClick={() => onTab(t.id)}>{t.label}</button>
        ))}
      </nav>
      <button className="btn" onClick={onLogout}>Salir</button>
    </header>
  );
}
