import { describe, expect, it } from "vitest";
import { fracao, geometriaDosAneis } from "./anel";

describe("geometriaDosAneis", () => {
  it("dois anéis seguem o mockup da Home: raio 32 (9) e 20 (7)", () => {
    expect(geometriaDosAneis(2)).toEqual([
      { raio: 32, espessura: 9 },
      { raio: 20, espessura: 7 },
    ]);
  });

  it("os anéis não se sobrepõem nem passam do centro", () => {
    const aneis = geometriaDosAneis(3);
    expect(aneis).toHaveLength(3);
    for (let i = 1; i < aneis.length; i++) {
      const fora = aneis[i - 1].raio - aneis[i - 1].espessura / 2;
      const dentro = aneis[i].raio + aneis[i].espessura / 2;
      expect(dentro).toBeLessThan(fora);
    }
    expect(aneis.at(-1)!.raio).toBeGreaterThan(0);
  });

  it("para de criar anéis quando não cabem mais", () => {
    expect(geometriaDosAneis(20).length).toBeLessThan(20);
  });
});

describe("fracao", () => {
  it("limita entre 0 e 1 e trata valor inválido como 0", () => {
    expect(fracao(-1)).toBe(0);
    expect(fracao(0.4)).toBe(0.4);
    expect(fracao(3)).toBe(1);
    expect(fracao(Number.NaN)).toBe(0);
    expect(fracao(Number.POSITIVE_INFINITY)).toBe(0);
  });
});
