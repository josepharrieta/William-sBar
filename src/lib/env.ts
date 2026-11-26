import { z } from "zod";
import { isLocalEmulatorHost } from "./security";

const serverSchema = z
  .object({
    FIREBASE_PROJECT_ID: z.string().min(1),
    FIREBASE_CLIENT_EMAIL: z.email().optional(),
    FIREBASE_PRIVATE_KEY: z.string().min(1).optional(),
    FIRESTORE_EMULATOR_HOST: z.string().optional(),
    FIREBASE_AUTH_EMULATOR_HOST: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    for (const key of ["FIRESTORE_EMULATOR_HOST", "FIREBASE_AUTH_EMULATOR_HOST"] as const) {
      if (env[key] !== undefined && (!env.FIREBASE_PROJECT_ID.startsWith("demo-") || !isLocalEmulatorHost(env[key]))) {
        ctx.addIssue({ code: "custom", path: [key], message: "Use un proyecto demo- y un emulador local." });
      }
    }
    if (env.FIRESTORE_EMULATOR_HOST) return; // el emulador no usa credenciales
    for (const key of ["FIREBASE_CLIENT_EMAIL", "FIREBASE_PRIVATE_KEY"] as const) {
      if (!env[key]) ctx.addIssue({ code: "custom", path: [key], message: `${key} es obligatoria fuera del emulador` });
    }
  })
  // Vercel guarda la llave con \n escapados
  .transform((env) => ({ ...env, FIREBASE_PRIVATE_KEY: env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n") }));

export type ServerEnv = z.infer<typeof serverSchema>;

function parseEnv<T extends z.ZodType>(schema: T, raw: Record<string, string | undefined>): z.infer<T> {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const fields = result.error.issues.map((i) => i.path.join(".") || "(env)").join(", ");
    throw new Error(`Variables de entorno inválidas: ${fields}`);
  }
  return result.data;
}

export const parseServerEnv = (raw: Record<string, string | undefined>): ServerEnv => parseEnv(serverSchema, raw);

// Configuración web de Firebase: es pública (va en el navegador), no es un secreto.
const publicSchema = z.object({
  NEXT_PUBLIC_FIREBASE_API_KEY: z.string().min(1),
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: z.string().min(1),
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().min(1),
  NEXT_PUBLIC_FIREBASE_APP_ID: z.string().min(1),
  NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: z.string().optional(),
}).superRefine((env, ctx) => {
  const host = env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST;
  if (host !== undefined && (!env.NEXT_PUBLIC_FIREBASE_PROJECT_ID.startsWith("demo-") || !isLocalEmulatorHost(host))) {
    ctx.addIssue({ code: "custom", path: ["NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST"], message: "Use un proyecto demo- y un emulador local." });
  }
});

export type PublicEnv = z.infer<typeof publicSchema>;

export const parsePublicEnv = (raw: Record<string, string | undefined>): PublicEnv => parseEnv(publicSchema, raw);
