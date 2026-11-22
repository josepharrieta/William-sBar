import { afterEach, describe, expect, it, vi } from "vitest";
import DesignLayout from "@/app/design/layout";

afterEach(() => vi.unstubAllEnvs());

describe("rutas /design (solo desarrollo)", () => {
  it("dan 404 en producción", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(() => DesignLayout({ children: null })).toThrow();
  });

  it("se muestran fuera de producción", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(() => DesignLayout({ children: null })).not.toThrow();
  });
});
