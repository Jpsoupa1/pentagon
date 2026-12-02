import { describe, expect, it } from "vitest";
import { lerDecimal, medidaDentroDaFaixa, pesoDentroDaFaixa } from "./entrada";

describe("lerDecimal", () => {
  it("aceita vírgula e ponto", () => {
    expect(lerDecimal("64,5")).toEqual({ tipo: "valor", valor: 64.5 });
    expect(lerDecimal(" 64.55 ")).toEqual({ tipo: "valor", valor: 64.55 });
    expect(lerDecimal("80")).toEqual({ tipo: "valor", valor: 80 });
  });

  it("texto em branco é vazio", () => {
    expect(lerDecimal("")).toEqual({ tipo: "vazio" });
    expect(lerDecimal("   ")).toEqual({ tipo: "vazio" });
  });

  it("recusa letras, sinal, notação científica e vários separadores", () => {
    for (const t of ["abc", "-64", "1e2", "64,5,1", "64,", ",5", "64,556", "7 6", "∞", "NaN"]) {
      expect(lerDecimal(t), t).toEqual({ tipo: "invalido" });
    }
  });
});

describe("faixas", () => {
  it("peso vai de 40 a 200 kg, com os limites dentro", () => {
    expect([39.99, 40, 200, 200.01].map(pesoDentroDaFaixa)).toEqual([false, true, true, false]);
  });

  it("medida vai de 10 a 300 cm", () => {
    expect([9.9, 10, 300, 300.1].map(medidaDentroDaFaixa)).toEqual([false, true, true, false]);
  });
});
