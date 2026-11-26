import type { z } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public headers?: HeadersInit,
  ) {
    super(message);
  }
}

// Lee el cuerpo JSON y lo valida con Zod; el primer error llega a la pantalla tal cual.
export async function parseBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const limit = 16 * 1024;
  const tooLarge = () => new HttpError(413, "La petición supera el tamaño permitido.");
  if (Number(req.headers.get("content-length")) > limit) throw tooLarge();
  const reader = req.body?.getReader();
  if (!reader) throw new HttpError(400, "Cuerpo de la petición no válido.");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let raw: unknown;
  try {
    let size = 0;
    let text = "";
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > limit) {
        void reader.cancel().catch(() => {});
        throw tooLarge();
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    raw = JSON.parse(text + decoder.decode());
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "Cuerpo de la petición no válido.");
  } finally {
    reader.releaseLock();
  }
  const result = schema.safeParse(raw);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? "Datos no válidos.");
  return result.data;
}
