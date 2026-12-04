import { describe, expect, it } from "vitest";
import { sugerirProgressao, type EntradaProgressao } from "./progressao";
import type { SerieFeita } from "./tipos";

const serie = (cargaKg: number, reps: number, concluida = true): SerieFeita => ({
  cargaKg,
  reps,
  concluida,
});

/** Exercício pesado: 4 séries de 6 a 8, incremento de 2,5 kg. */
function exercicio(ultimaSessao: SerieFeita[] | null, parcial: Partial<EntradaProgressao> = {}) {
  return sugerirProgressao({
    seriesPrevistas: 4,
    repsMin: 6,
    repsMax: 8,
    incrementoKg: 2.5,
    ultimaSessao,
    ...parcial,
  });
}

describe("sugerirProgressao", () => {
  it("sem histórico pede para definir a carga inicial", () => {
    expect(exercicio(null)).toEqual({ tipo: "definir" });
    expect(exercicio([])).toEqual({ tipo: "definir" });
  });

  it("sessão sem nenhuma série concluída também conta como sem histórico", () => {
    expect(exercicio([serie(60, 8, false), serie(60, 8, false)])).toEqual({ tipo: "definir" });
  });

  it("todas as séries no reps_max a 60 kg sobe para 62,5 kg", () => {
    const r = exercicio([serie(60, 8), serie(60, 8), serie(60, 8), serie(60, 8)]);
    expect(r).toEqual({ tipo: "subir", cargaKg: 62.5, saltoMaior: false });
  });

  it("uma série abaixo do reps_max mantém os 60 kg", () => {
    const r = exercicio([serie(60, 8), serie(60, 8), serie(60, 7), serie(60, 8)]);
    expect(r).toEqual({ tipo: "manter", cargaKg: 60 });
  });

  it("reps acima do reps_max também conta como bateu a faixa", () => {
    const r = exercicio([serie(60, 9), serie(60, 8), serie(60, 8), serie(60, 8)]);
    expect(r.tipo).toBe("subir");
  });

  it("menos séries concluídas do que as previstas mantém, mesmo todas no reps_max", () => {
    const r = exercicio([serie(60, 8), serie(60, 8), serie(60, 8)]);
    expect(r).toEqual({ tipo: "manter", cargaKg: 60 });
  });

  it("série não concluída fica fora da conta", () => {
    const r = exercicio([
      serie(60, 8),
      serie(60, 8),
      serie(60, 8),
      serie(60, 8),
      serie(60, 3, false),
    ]);
    expect(r.tipo).toBe("subir");
    const faltando = exercicio([serie(60, 8), serie(60, 8), serie(60, 8), serie(60, 8, false)]);
    expect(faltando).toEqual({ tipo: "manter", cargaKg: 60 });
  });

  it("usa a maior carga da sessão como referência", () => {
    const r = exercicio([serie(50, 8), serie(60, 8), serie(60, 8), serie(60, 8)]);
    expect(r).toEqual({ tipo: "subir", cargaKg: 62.5, saltoMaior: false });
  });

  describe("faixa de 2% a 5%", () => {
    it("pega o menor múltiplo do incremento dentro da faixa", () => {
      // 100 kg, incremento 1: 2% é 2 kg, então 2 passos (e não 1, que é 1%).
      const r = exercicio([serie(100, 8), serie(100, 8), serie(100, 8), serie(100, 8)], {
        incrementoKg: 1,
      });
      expect(r).toEqual({ tipo: "subir", cargaKg: 102, saltoMaior: false });
    });

    it("2% exato entra na faixa", () => {
      // 125 kg x 2% = 2,5 kg.
      const r = exercicio([serie(125, 8), serie(125, 8), serie(125, 8), serie(125, 8)]);
      expect(r).toEqual({ tipo: "subir", cargaKg: 127.5, saltoMaior: false });
    });

    it("5% exato entra na faixa", () => {
      // 50 kg x 5% = 2,5 kg.
      const r = exercicio([serie(50, 8), serie(50, 8), serie(50, 8), serie(50, 8)]);
      expect(r).toEqual({ tipo: "subir", cargaKg: 52.5, saltoMaior: false });
    });

    it("sem múltiplo na faixa: 20 kg com incremento 2,5 é 12,5%, sobe o menor acima de 2% e avisa", () => {
      const r = exercicio([serie(20, 8), serie(20, 8), serie(20, 8), serie(20, 8)]);
      expect(r).toEqual({ tipo: "subir", cargaKg: 22.5, saltoMaior: true });
    });

    it("sem múltiplo na faixa, mesmo com carga média: 40 kg e passo 2,5 dá 6,25%", () => {
      const r = exercicio([serie(40, 8), serie(40, 8), serie(40, 8), serie(40, 8)]);
      expect(r).toEqual({ tipo: "subir", cargaKg: 42.5, saltoMaior: true });
    });

    it("carga alta pede mais de um passo: 200 kg e passo 2,5 sobe 5 kg", () => {
      const r = exercicio([serie(200, 8), serie(200, 8), serie(200, 8), serie(200, 8)]);
      expect(r).toEqual({ tipo: "subir", cargaKg: 205, saltoMaior: false });
    });

    it("não acumula erro de ponto flutuante com incremento de 1 kg e carga decimal", () => {
      const r = exercicio([serie(32.5, 15), serie(32.5, 15), serie(32.5, 15), serie(32.5, 15)], {
        repsMin: 12,
        repsMax: 15,
        incrementoKg: 1,
      });
      // 2% de 32,5 é 0,65 kg: um passo de 1 kg (3,08%).
      expect(r).toEqual({ tipo: "subir", cargaKg: 33.5, saltoMaior: false });
    });
  });

  it("lista enorme de séries não estoura a pilha", () => {
    const enorme = Array.from({ length: 500_000 }, () => serie(60, 8));
    expect(exercicio(enorme)).toEqual({ tipo: "subir", cargaKg: 62.5, saltoMaior: false });
  });

  it("carga zero (peso do corpo) sobe um incremento sem aviso", () => {
    const r = exercicio([serie(0, 8), serie(0, 8), serie(0, 8), serie(0, 8)]);
    expect(r).toEqual({ tipo: "subir", cargaKg: 2.5, saltoMaior: false });
  });

  describe("entradas inválidas nunca sobem", () => {
    const quatro = (cargaKg: number, reps = 8) => [
      serie(cargaKg, reps),
      serie(cargaKg, reps),
      serie(cargaKg, reps),
      serie(cargaKg, reps),
    ];

    it.each([
      ["zero", 0],
      ["negativo", -2.5],
      ["NaN", Number.NaN],
      ["Infinity", Infinity],
      ["acima de 50 kg", 50.5],
    ])("incremento %s mantém", (_nome, incrementoKg) => {
      expect(exercicio(quatro(60), { incrementoKg })).toEqual({ tipo: "manter", cargaKg: 60 });
    });

    it("incremento de 50 kg ainda é válido", () => {
      expect(exercicio(quatro(60), { incrementoKg: 50 }).tipo).toBe("subir");
    });

    it.each([
      ["seriesPrevistas zero", { seriesPrevistas: 0 }],
      ["seriesPrevistas NaN", { seriesPrevistas: Number.NaN }],
      ["seriesPrevistas negativa", { seriesPrevistas: -1 }],
      ["repsMax zero", { repsMax: 0 }],
      ["repsMax NaN", { repsMax: Number.NaN }],
      ["repsMax Infinity", { repsMax: Infinity }],
    ])("%s mantém", (_nome, parcial) => {
      expect(exercicio(quatro(60), parcial)).toEqual({ tipo: "manter", cargaKg: 60 });
    });

    it.each([
      ["NaN", Number.NaN],
      ["Infinity", Infinity],
      ["negativa", -10],
      ["acima de 1000 kg", 1001],
    ])("carga %s na sessão não vira histórico", (_nome, cargaKg) => {
      expect(exercicio(quatro(cargaKg))).toEqual({ tipo: "definir" });
    });

    it.each([
      ["zero", 0],
      ["NaN", Number.NaN],
      ["negativa", -1],
    ])("reps %s na sessão não vira histórico", (_nome, reps) => {
      expect(exercicio(quatro(60, reps))).toEqual({ tipo: "definir" });
    });

    it("série inválida sai da conta e as válidas decidem", () => {
      const sessao = [...quatro(60), serie(Number.NaN, 8), serie(Infinity, 8)];
      expect(exercicio(sessao)).toEqual({ tipo: "subir", cargaKg: 62.5, saltoMaior: false });
      const faltando = [...quatro(60).slice(0, 3), serie(Number.NaN, 8)];
      expect(exercicio(faltando)).toEqual({ tipo: "manter", cargaKg: 60 });
    });

    it("carga de 1000 kg ainda é aceita", () => {
      expect(exercicio(quatro(1000)).tipo).toBe("subir");
    });
  });
});
