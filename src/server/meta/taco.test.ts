import { describe, expect, it } from "vitest";
import {
  ALIMENTOS,
  decimosParaNumeric,
  inteiroDeDecimos,
  macrosDaPorcao,
  macrosDasPorcoes,
  paraDecimos,
  somarMacros,
} from "./taco";

describe("macros por porção", () => {
  it("calcula exato, em milésimos, a partir dos valores por 100 g", () => {
    // 150 g de ovo cozido: 219 kcal, 19,95 g de P, 14,25 g de G e 0,9 g de C.
    expect(macrosDaPorcao({ taco: "ovo_cozido", gramas: 150 })).toEqual({
      kcal: 219000,
      proteinaG: 19950,
      carboG: 900,
      gorduraG: 14250,
    });
  });

  it("arredonda a 0,1 só na refeição, com meio para cima e sem erro de ponto flutuante", () => {
    // 50 g de alface + 50 g de tomate: 1,2 g de P e 2,4 g de C exatos (1,20 e 2,40).
    const salada = paraDecimos(
      macrosDasPorcoes([
        { taco: "alface_crespa", gramas: 50 },
        { taco: "tomate", gramas: 50 },
      ]),
    );
    expect(salada.proteinaG).toBe(12);
    expect(salada.carboG).toBe(24);
    // 150 g de ovo: 19,95 g de P vira 20,0 (200 décimos).
    expect(paraDecimos(macrosDaPorcao({ taco: "ovo_cozido", gramas: 150 })).proteinaG).toBe(200);
  });

  it("whey de um scoop (30 g) bate o rótulo: 120 kcal, 24 P, 3 C, 1,5 G", () => {
    expect(paraDecimos(macrosDaPorcao({ taco: "whey", gramas: 30 }))).toEqual({
      kcal: 1200,
      proteinaG: 240,
      carboG: 30,
      gorduraG: 15,
    });
  });

  it("soma porções e converte para o banco e para exibição", () => {
    const total = macrosDasPorcoes([
      { taco: "banana_prata", gramas: 80 },
      { taco: "aveia_flocos", gramas: 50 },
    ]);
    expect(total).toEqual(
      somarMacros([
        macrosDaPorcao({ taco: "banana_prata", gramas: 80 }),
        macrosDaPorcao({ taco: "aveia_flocos", gramas: 50 }),
      ]),
    );
    expect(decimosParaNumeric(7774)).toBe("777.4");
    expect(inteiroDeDecimos(7774)).toBe(777);
    expect(inteiroDeDecimos(7775)).toBe(778);
  });

  it("todo alimento diz de onde veio o valor", () => {
    for (const a of Object.values(ALIMENTOS)) {
      expect(["TACO 4ª ed.", "Rótulo médio"]).toContain(a.fonte);
    }
    expect(ALIMENTOS.leite_integral.fonte).toBe("Rótulo médio");
    expect(ALIMENTOS.whey.fonte).toBe("Rótulo médio");
    expect(ALIMENTOS.ovo_cozido.fonte).toBe("TACO 4ª ed.");
  });
});
