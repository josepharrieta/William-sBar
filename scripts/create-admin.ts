// Crea el PRIMER administrador. Se corre una sola vez, desde la computadora del desarrollador:
//   npm run admin:crear -- --name "Jackeline" --user jackeline
// Lee FIREBASE_* de .env.local (o del emulador si FIRESTORE_EMULATOR_HOST está definido).
// La clave se pide por la terminal sin mostrarse; nunca va en argumentos ni en el repositorio.
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { parseServerEnv } from "@/lib/env";
import { createFirstAdmin } from "@/server/bootstrap";

try {
  process.loadEnvFile(".env.local");
} catch {
  // sin .env.local: se usa lo que ya esté en el entorno (emulador)
}

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let typed = "";
    const onData = (chunk: string) => {
      for (const c of chunk) {
        if (c === "\r" || c === "\n") {
          stdin.setRawMode?.(false);
          stdin.pause();
          stdin.off("data", onData);
          process.stdout.write("\n");
          return resolve(typed);
        }
        if (c === "\u0003") process.exit(130); // Ctrl+C
        typed = c === "\u007f" || c === "\b" ? typed.slice(0, -1) : typed + c;
      }
    };
    stdin.on("data", onData);
  });
}

async function main() {
  const { values } = parseArgs({ options: { name: { type: "string" }, user: { type: "string" } } });
  if (!values.name || !values.user) throw new Error('Uso: npm run admin:crear -- --name "Nombre" --user usuario');

  const env = parseServerEnv(process.env);
  const emulator = Boolean(env.FIRESTORE_EMULATOR_HOST);
  console.log(`Proyecto: ${env.FIREBASE_PROJECT_ID} (${emulator ? "emulador" : "REAL"})`);
  if (!emulator) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const typed = await rl.question("Escriba el ID del proyecto para confirmar: ");
    rl.close();
    if (typed.trim() !== env.FIREBASE_PROJECT_ID) throw new Error("No coincide: cancelado.");
  }

  // ADMIN_PASSWORD solo existe para pruebas automáticas contra el emulador
  const password = process.env.ADMIN_PASSWORD ?? (await askHidden("Clave (mínimo 8 caracteres): "));
  const admin = await createFirstAdmin({ name: values.name, username: values.user, password });
  console.log(`Administrador creado: ${admin.name} (${admin.username}). Ya puede entrar con su usuario y clave.`);
}

main().then(
  () => process.exit(0),
  (e: unknown) => {
    console.error(`Error: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  },
);
