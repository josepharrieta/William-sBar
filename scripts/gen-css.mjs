import { readFileSync, writeFileSync } from "node:fs";

// Regenera src/app/globals.css desde design/Main.dc.html. Lo propio (tokens, foto) vive en extras.css.
const root = process.argv[2] ?? ".";
const proto = readFileSync(`${root}/design/Main.dc.html`, "utf8").replace(/\r\n/g, "\n");
const block = /<style>\n([\s\S]*?)<\/style>/.exec(proto)[1].trimEnd();
const withVars = block
  .replaceAll("'Bricolage Grotesque'", "var(--font-bricolage),'Bricolage Grotesque'")
  .replaceAll("'Inter'", "var(--font-inter),'Inter'")
  .replaceAll(
    "backdrop-filter:blur(24px) saturate(170%);-webkit-backdrop-filter:blur(24px) saturate(170%)",
    "-webkit-backdrop-filter:blur(24px) saturate(170%);backdrop-filter:blur(24px) saturate(170%)",
  );

const out = `/* COPIA EXACTA del <style> de design/Main.dc.html. No editar a mano: npm run design:css
   Únicos cambios: (1) las fuentes de next/font se anteponen con var(--font-*);
   (2) en .glass, -webkit-backdrop-filter va antes que backdrop-filter: con el orden original
   Lightning CSS (Next) descarta la versión sin prefijo y Chrome/Edge pierden el desenfoque.
   tests/unit/css-fidelity.test.ts compara este archivo con el prototipo. */
${withVars}
`;
writeFileSync(`${root}/src/app/globals.css`, out);
console.log("globals.css:", out.length, "bytes");
