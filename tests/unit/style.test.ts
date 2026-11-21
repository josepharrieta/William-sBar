import { describe, expect, it } from "vitest";
import { s } from "@/lib/style";

describe("s(): texto de estilo -> objeto de React", () => {
  it("convierte propiedades a camelCase y respeta valores con : y ,", () => {
    expect(s("grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr));gap:16px")).toEqual({
      gridTemplateColumns: "repeat(auto-fit,minmax(min(250px,100%),1fr))",
      gap: "16px",
    });
  });

  it("mantiene las variables CSS tal cual y tolera ; final y espacios", () => {
    expect(s(" --dx:-90px ; animation-delay:.42s;")).toEqual({ "--dx": "-90px", animationDelay: ".42s" });
  });
});
