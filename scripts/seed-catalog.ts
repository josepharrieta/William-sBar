import { seedCatalog } from "../src/server/catalog";
import { getDb } from "../src/server/firebase-admin";

const project = process.env.FIREBASE_PROJECT_ID;
if (!project || (!process.env.FIRESTORE_EMULATOR_HOST && process.argv[2] !== project)) {
  throw new Error("Fuera del emulador, confirme el proyecto con npm run catalogo:cargar -- ID_DEL_PROYECTO");
}
const created = await seedCatalog(getDb());
console.log("Catálogo de %s listo. Documentos nuevos: %d.", project, created);
