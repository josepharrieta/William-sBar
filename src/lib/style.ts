import type { CSSProperties } from "react";

// Permite pegar los estilos en línea del prototipo tal cual, sin retraducirlos a mano.
// shortcut: no soporta ';' dentro de valores (url(data:...)) ni prefijos -ms-; no los usa el prototipo.
export function s(css: string): CSSProperties {
  const out: Record<string, string> = {};
  for (const decl of css.split(";")) {
    const i = decl.indexOf(":");
    if (i < 0) continue;
    const prop = decl.slice(0, i).trim();
    if (!prop) continue;
    const key = prop.startsWith("--")
      ? prop
      : prop.replace(/^-(\w)/, (_, c: string) => c.toUpperCase()).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    out[key] = decl.slice(i + 1).trim();
  }
  return out as CSSProperties;
}
