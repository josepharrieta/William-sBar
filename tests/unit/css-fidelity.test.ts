import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");

// Únicos cambios permitidos al CSS copiado:
// 1) las fuentes llegan por next/font (variables) y se anteponen a los nombres originales;
// 2) en .glass el -webkit-backdrop-filter va primero: con el orden original, Lightning CSS (Next)
//    descarta backdrop-filter sin prefijo y Chrome/Edge pierden el desenfoque (lo vigila el e2e).
const withFontVars = (css: string) =>
  css
    .replaceAll("'Bricolage Grotesque'", "var(--font-bricolage),'Bricolage Grotesque'")
    .replaceAll("'Inter'", "var(--font-inter),'Inter'")
    .replaceAll(
      "backdrop-filter:blur(24px) saturate(170%);-webkit-backdrop-filter:blur(24px) saturate(170%)",
      "-webkit-backdrop-filter:blur(24px) saturate(170%);backdrop-filter:blur(24px) saturate(170%)",
    );

describe("CSS global = <style> del prototipo", () => {
  const proto = read("design/Main.dc.html");
  const block = /<style>\n([\s\S]*?)<\/style>/.exec(proto)?.[1];
  const css = read("src/app/globals.css");

  it("el prototipo tiene su bloque <style>", () => {
    expect(block).toBeTruthy();
  });

  it("globals.css contiene el bloque completo, sin cambiar ni un valor", () => {
    expect(css).toContain(withFontVars(block!.trimEnd()));
  });

  it("extras.css define el acento y deja lista la capa de la foto", () => {
    const extras = read("src/app/extras.css");
    expect(extras).toMatch(/--accent:\s*#e5a85f/);
    expect(extras).toMatch(/--bg-image:\s*none/);
  });
});
