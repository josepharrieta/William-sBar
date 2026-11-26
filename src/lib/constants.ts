export const BAR_NAME = "William's Bar";
export const BAR_TIME_ZONE = "America/Costa_Rica";

export type Role = "admin" | "empleado";

// Mismas pestañas y mismo orden que el prototipo.
export const TABS = [
  { id: "inv", label: "Inventario", href: "/inventario" },
  { id: "cli", label: "Clientes", href: "/clientes" },
  { id: "gan", label: "Ganancias", href: "/ganancias" },
  { id: "rep", label: "Reportes", href: "/reportes" },
  { id: "usr", label: "Usuarios", href: "/usuarios" },
] as const;

export type TabId = (typeof TABS)[number]["id"];

// Los empleados solo ven Clientes.
export const tabsFor = (role: Role) => TABS.filter((t) => role === "admin" || t.id === "cli");

export const homeFor = (role: Role) => (role === "admin" ? TABS[0].href : TABS[1].href);
