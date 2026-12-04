import { describe, expect, it } from "vitest";
import { fracaoDaMeta, metaDoDia, totaisDoDia } from "./totais";
import type { PerfilMeta, RefeicaoDoPlano } from "./tipos";

// Refeições e metas inventadas. Somadas dão 2.250 / 160 / 276 / 55; a meta do perfil (2.243 / 158 /
// 278 / 55) é outra conta, a do plano, e a soma das marcadas nunca depende dela.
const plano: RefeicaoDoPlano[] = [
  { id: "cafe", kcal: 520, proteinaG: 28, carboG: 66, gorduraG: 16 },
  { id: "almoco", kcal: 640, proteinaG: 52, carboG: 78, gorduraG: 12 },
  { id: "pre", kcal: 330, proteinaG: 26, carboG: 42, gorduraG: 7 },
  { id: "lanche", kcal: 300, proteinaG: 12, carboG: 38, gorduraG: 10 },
  { id: "jantar", kcal: 460, proteinaG: 42, carboG: 52, gorduraG: 10 },
];

const perfil: Pick<
  PerfilMeta,
  | "kcalDia"
  | "proteinaG"
  | "carboG"
  | "gorduraG"
  | "aguaMl"
  | "creatinaG"
  | "ajusteKcalAplicado"
  | "ajusteCarboAplicado"
> = {
  kcalDia: 2243,
  proteinaG: 158,
  carboG: 278,
  gorduraG: 55,
  aguaMl: 2800,
  creatinaG: 3,
  ajusteKcalAplicado: 0,
  ajusteCarboAplicado: 0,
};

describe("totaisDoDia", () => {
  it("café e almoço marcados somam 1.160 kcal e 80 g de proteína", () => {
    expect(totaisDoDia(plano, ["cafe", "almoco"])).toEqual({
      kcal: 1160,
      proteinaG: 80,
      carboG: 144,
      gorduraG: 28,
      feitas: 2,
      total: 5,
    });
  });

  it("dia novo, sem nenhuma marcada, começa zerado", () => {
    expect(totaisDoDia(plano, [])).toEqual({
      kcal: 0,
      proteinaG: 0,
      carboG: 0,
      gorduraG: 0,
      feitas: 0,
      total: 5,
    });
  });

  it("todas marcadas fecham a soma do plano", () => {
    const t = totaisDoDia(plano, new Set(plano.map((r) => r.id)));
    expect([t.kcal, t.proteinaG, t.carboG, t.gorduraG]).toEqual([2250, 160, 276, 55]);
    expect(t.feitas).toBe(5);
  });

  it("ignora id que não é de refeição do plano e marcação repetida", () => {
    expect(totaisDoDia(plano, ["cafe", "cafe", "de-outro-usuario"]).kcal).toBe(520);
  });

  it("refeição desligada no plano não entra na soma nem no total", () => {
    const desligada = plano.map((r) => (r.id === "lanche" ? { ...r, ativo: false } : r));
    const t = totaisDoDia(desligada, ["lanche", "cafe"]);
    expect(t.kcal).toBe(520);
    expect(t.feitas).toBe(1);
    expect(t.total).toBe(4);
  });

  it("não acumula ruído de ponto flutuante em macros com casa decimal", () => {
    const quebradas: RefeicaoDoPlano[] = [
      { id: "a", kcal: 100.1, proteinaG: 0.1, carboG: 0.2, gorduraG: 0 },
      { id: "b", kcal: 200.2, proteinaG: 0.2, carboG: 0.1, gorduraG: 0 },
    ];
    const t = totaisDoDia(quebradas, ["a", "b"]);
    expect(t.proteinaG).toBe(0.3);
    expect(t.carboG).toBe(0.3);
    expect(t.kcal).toBe(300.3);
  });
});

describe("metaDoDia", () => {
  it("sem ajuste devolve o plano", () => {
    expect(metaDoDia(perfil)).toEqual({
      kcal: 2243,
      proteinaG: 158,
      carboG: 278,
      gorduraG: 55,
      aguaMl: 2800,
      creatinaG: 3,
    });
  });

  it("com 250 kcal aplicadas a meta vai a 2.493 kcal e 340 g de carboidrato", () => {
    const m = metaDoDia({ ...perfil, ajusteKcalAplicado: 250, ajusteCarboAplicado: 62 });
    expect(m.kcal).toBe(2493);
    expect(m.carboG).toBe(340);
    expect(m.proteinaG).toBe(158);
    expect(m.gorduraG).toBe(55);
  });

  it("ajuste de tirar é negativo e soma com os anteriores", () => {
    const m = metaDoDia({ ...perfil, ajusteKcalAplicado: 250 - 200, ajusteCarboAplicado: 62 - 50 });
    expect(m.kcal).toBe(2293);
    expect(m.carboG).toBe(290);
  });
});

describe("fracaoDaMeta", () => {
  it("devolve a proporção entre 0 e 1", () => {
    expect(fracaoDaMeta(1160, 2243)).toBeCloseTo(0.5172, 4);
    expect(fracaoDaMeta(0, 2243)).toBe(0);
  });

  it("trava em 1 quando passa da meta e em 0 com meta inválida", () => {
    expect(fracaoDaMeta(4000, 2243)).toBe(1);
    expect(fracaoDaMeta(100, 0)).toBe(0);
    expect(fracaoDaMeta(-5, 100)).toBe(0);
    expect(fracaoDaMeta(Number.NaN, 100)).toBe(0);
  });
});
