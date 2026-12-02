import { describe, expect, it } from "vitest";
import { sugestaoParaAjuste } from "./sugestao-dieta";

describe("sugestaoParaAjuste", () => {
  it("somar 62 g de carboidrato vira 220 g de arroz cozido", () => {
    expect(sugestaoParaAjuste({ tipo: "somar", carbo_g: 62 })).toMatchObject({
      gramas: 220,
      carboG: 62,
      kcal: 282,
    });
  });

  it("tirar 50 g de carboidrato vira 180 g de arroz cozido", () => {
    const s = sugestaoParaAjuste({ tipo: "tirar", carbo_g: 50 });
    expect(s.gramas).toBe(180);
    expect(s.texto).toContain("tire cerca de 180 g de arroz cozido");
  });

  it("nunca sugere menos de 10 g", () => {
    expect(sugestaoParaAjuste({ tipo: "somar", carbo_g: 0 }).gramas).toBe(10);
  });
});
