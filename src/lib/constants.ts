export const BAR_NAME = "William's Bar";

export type Role = "admin" | "empleado";

// Mismas pestañas y mismo orden que el prototipo.
export const TABS = [
  { id: "inv", label: "Inventario" },
  { id: "cli", label: "Clientes" },
  { id: "gan", label: "Ganancias" },
  { id: "rep", label: "Reportes" },
  { id: "usr", label: "Usuarios" },
] as const;

export type TabId = (typeof TABS)[number]["id"];
