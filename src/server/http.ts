import type { z } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

// Lee el cuerpo JSON y lo valida con Zod; el primer error llega a la pantalla tal cual.
export async function parseBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const raw: unknown = await req.json().catch(() => {
    throw new HttpError(400, "Cuerpo de la petición no válido.");
  });
  const result = schema.safeParse(raw);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? "Datos no válidos.");
  return result.data;
}
