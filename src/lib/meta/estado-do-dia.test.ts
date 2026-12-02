import { describe, expect, it } from "vitest";
import {
  acaoInversa,
  AGUA_MAXIMA_ML,
  AGUA_PASSO_ML,
  corpoDoDia,
  estadoInicial,
  HISTORICO_DE_AGUA,
  reduzirDia,
  type EstadoDoDia,
} from "./estado-do-dia";

const vazio: EstadoDoDia = {
  feitas: [],
  aguaMl: 0,
  aguaHistorico: [],
  creatina: false,
  whey: false,
  pesoKg: null,
};

describe("estadoInicial", () => {
  it("junta as refeições marcadas e o que o dia já tem", () => {
    const e = estadoInicial({
      refeicoes: [
        { id: "a", feito: true },
        { id: "b", feito: false },
      ],
      dia: {
        data: "2026-12-02",
        agua_ml: 1250,
        agua_historico: [1000, 250],
        creatina: true,
        whey: false,
        peso_opcional_kg: 76.5,
      },
    } as Parameters<typeof estadoInicial>[0]);
    expect(e).toEqual({
      feitas: ["a"],
      aguaMl: 1250,
      aguaHistorico: [1000, 250],
      creatina: true,
      whey: false,
      pesoKg: 76.5,
    });
  });
});

describe("refeição", () => {
  it("marca e desmarca sem repetir o id", () => {
    const a = reduzirDia(vazio, { tipo: "refeicao", id: "x", feito: true });
    expect(reduzirDia(a, { tipo: "refeicao", id: "x", feito: true }).feitas).toEqual(["x"]);
    expect(reduzirDia(a, { tipo: "refeicao", id: "x", feito: false }).feitas).toEqual([]);
  });

  it("a ação inversa devolve só a refeição recusada", () => {
    let e = reduzirDia(vazio, { tipo: "refeicao", id: "x", feito: true });
    const acao = { tipo: "refeicao", id: "y", feito: true } as const;
    const antes = e;
    e = reduzirDia(e, acao);
    e = reduzirDia(e, acaoInversa(antes, acao));
    expect(e.feitas).toEqual(["x"]);
  });
});

describe("água", () => {
  it("soma 250 ml e guarda a variação", () => {
    const e = reduzirDia({ ...vazio, aguaMl: 1000 }, { tipo: "agua_somar", ml: AGUA_PASSO_ML });
    expect([e.aguaMl, e.aguaHistorico]).toEqual([1250, [250]]);
  });

  it("corrigir troca o total e a variação é a diferença", () => {
    const e = reduzirDia({ ...vazio, aguaMl: 1250 }, { tipo: "agua_corrigir", ml: 1000 });
    expect([e.aguaMl, e.aguaHistorico]).toEqual([1000, [-250]]);
  });

  it("corrigir para o mesmo valor não mexe no histórico", () => {
    const e = { ...vazio, aguaMl: 500, aguaHistorico: [500] };
    expect(reduzirDia(e, { tipo: "agua_corrigir", ml: 500 })).toBe(e);
  });

  it("desfazer tira a última variação, inclusive uma correção para baixo", () => {
    const e = { ...vazio, aguaMl: 1000, aguaHistorico: [1250, -250] };
    const d = reduzirDia(e, { tipo: "agua_desfazer" });
    expect([d.aguaMl, d.aguaHistorico]).toEqual([1250, [1250]]);
  });

  it("desfazer sem histórico não faz nada", () => {
    expect(reduzirDia(vazio, { tipo: "agua_desfazer" })).toBe(vazio);
  });

  it("nunca passa de 10 litros nem fica negativa", () => {
    const cheio = { ...vazio, aguaMl: AGUA_MAXIMA_ML - 100 };
    expect(reduzirDia(cheio, { tipo: "agua_somar", ml: 250 }).aguaMl).toBe(AGUA_MAXIMA_ML);
    expect(reduzirDia(vazio, { tipo: "agua_corrigir", ml: -50 }).aguaMl).toBe(0);
  });

  it("o histórico guarda só as últimas 50 variações", () => {
    let e = vazio;
    for (let i = 0; i < HISTORICO_DE_AGUA + 5; i++)
      e = reduzirDia(e, { tipo: "agua_somar", ml: 10 });
    expect(e.aguaHistorico).toHaveLength(HISTORICO_DE_AGUA);
  });

  it("a ação inversa restaura total e histórico de antes", () => {
    const antes = { ...vazio, aguaMl: 500, aguaHistorico: [500] };
    const acao = { tipo: "agua_somar", ml: 250 } as const;
    const depois = reduzirDia(antes, acao);
    expect(reduzirDia(depois, acaoInversa(antes, acao))).toEqual(antes);
  });
});

describe("suplementos e peso", () => {
  it("liga e desliga cada suplemento sem mexer no outro", () => {
    const e = reduzirDia(vazio, { tipo: "suplemento", qual: "creatina", valor: true });
    expect([e.creatina, e.whey]).toEqual([true, false]);
  });

  it("peso opcional entra e sai", () => {
    const e = reduzirDia(vazio, { tipo: "peso", kg: 64.5 });
    expect(e.pesoKg).toBe(64.5);
    expect(reduzirDia(e, { tipo: "peso", kg: null }).pesoKg).toBeNull();
  });

  it("a inversa do suplemento volta ao valor de antes", () => {
    const acao = { tipo: "suplemento", qual: "whey", valor: true } as const;
    expect(reduzirDia(reduzirDia(vazio, acao), acaoInversa(vazio, acao)).whey).toBe(false);
  });
});

describe("servidor", () => {
  it("a resposta da API substitui a água, os suplementos e o peso, e deixa as refeições", () => {
    const e = reduzirDia(
      { ...vazio, feitas: ["x"], aguaMl: 1500 },
      {
        tipo: "servidor",
        dia: {
          data: "2026-12-02",
          agua_ml: 1250,
          agua_historico: [1250],
          creatina: true,
          whey: false,
          peso_opcional_kg: null,
        },
      },
    );
    expect(e).toEqual({
      feitas: ["x"],
      aguaMl: 1250,
      aguaHistorico: [1250],
      creatina: true,
      whey: false,
      pesoKg: null,
    });
  });
});

describe("corpoDoDia", () => {
  it("monta o corpo certo de cada ação", () => {
    const d = "2026-12-02";
    expect(corpoDoDia(d, { tipo: "agua_somar", ml: 250 })).toEqual({ data: d, agua_delta: 250 });
    expect(corpoDoDia(d, { tipo: "agua_corrigir", ml: 1000 })).toEqual({ data: d, agua_ml: 1000 });
    expect(corpoDoDia(d, { tipo: "agua_desfazer" })).toEqual({ data: d, desfazer_agua: true });
    expect(corpoDoDia(d, { tipo: "suplemento", qual: "whey", valor: true })).toEqual({
      data: d,
      whey: true,
    });
    expect(corpoDoDia(d, { tipo: "peso", kg: null })).toEqual({ data: d, peso_opcional_kg: null });
  });
});
