import { describe, expect, it } from "vitest";
import {
  calcularPentagono,
  pontoDoEixo,
  pontosDaGrade,
  type EntradaPentagono,
} from "./pentagono-dia";

/** Quarta-feira, 10h00, sem nada previsto: cada teste liga só o que quer olhar. */
const vazio: EntradaPentagono = {
  minutosAgora: 10 * 60,
  diaSemana: 3,
  aulas: [],
  feriadoDeEstagio: false,
  meta: null,
  estudos: { planejadoMin: 0, feitoMin: 0, metaMin: 120 },
  prova: null,
};

const com = (parcial: Partial<EntradaPentagono>): EntradaPentagono => ({ ...vazio, ...parcial });
const eixo = (e: EntradaPentagono, id: string) =>
  calcularPentagono(e).eixos.find((x) => x.id === id)!;

describe("ordem e forma da saída", () => {
  it("devolve os 5 eixos na ordem Aulas, Estágio, Meta, Estudos, Provas", () => {
    const r = calcularPentagono(vazio);
    expect(r.eixos.map((e) => e.id)).toEqual(["aulas", "estagio", "meta", "estudos", "provas"]);
    expect(r.eixos.map((e) => e.nome)).toEqual(["Aulas", "Estágio", "Meta", "Estudos", "Provas"]);
  });

  it("nenhum ativo: porcentagem 0, tudo em 0 e o texto de dia vazio", () => {
    // Domingo: sem estágio, e o resto do dia também está vazio.
    const r = calcularPentagono(com({ diaSemana: 0 }));
    expect(r.eixos.every((e) => !e.ativo && e.v === 0)).toBe(true);
    expect(r.porcentagem).toBe(0);
    expect(r.semNada).toBe(true);
    expect(r.resumo.esquerda).toBe("Sem nada previsto hoje");
  });
});

describe("Aulas", () => {
  const aula = { inicioMin: 19 * 60, fimMin: 21 * 60 };

  it("sem aula no dia fica inativo", () => {
    expect(eixo(vazio, "aulas")).toMatchObject({ ativo: false, v: 0, detalhe: "Sem aula hoje" });
  });

  it("limites: 0 antes da aula e 1 depois dela", () => {
    expect(eixo(com({ aulas: [aula], minutosAgora: 18 * 60 }), "aulas")).toMatchObject({
      ativo: true,
      v: 0,
    });
    expect(eixo(com({ aulas: [aula], minutosAgora: 19 * 60 }), "aulas").v).toBe(0);
    expect(eixo(com({ aulas: [aula], minutosAgora: 21 * 60 }), "aulas").v).toBe(1);
    expect(eixo(com({ aulas: [aula], minutosAgora: 23 * 60 }), "aulas").v).toBe(1);
  });

  it("aula em andamento: proporção do tempo passado", () => {
    const e = eixo(com({ aulas: [aula], minutosAgora: 19 * 60 + 30 }), "aulas");
    expect(e.v).toBeCloseTo(0.25);
    expect(e.detalhe).toBe("Aula em andamento");
  });

  it("várias aulas contam pelo tempo total, sem contar o intervalo", () => {
    const duas = [
      { inicioMin: 8 * 60, fimMin: 10 * 60 },
      { inicioMin: 19 * 60, fimMin: 21 * 60 },
    ];
    // Terminou a primeira (120 de 240 min).
    expect(eixo(com({ aulas: duas, minutosAgora: 12 * 60 }), "aulas").v).toBeCloseTo(0.5);
    // Metade da segunda (180 de 240 min).
    expect(eixo(com({ aulas: duas, minutosAgora: 20 * 60 }), "aulas").v).toBeCloseTo(0.75);
  });

  it("aula de duração zero ou invertida não conta", () => {
    const e = eixo(com({ aulas: [{ inicioMin: 600, fimMin: 600 }] }), "aulas");
    expect(e.ativo).toBe(false);
  });
});

describe("Estágio", () => {
  it("antes das 7h30 vale 0, às 9h45 vale a metade, às 12h vale 1", () => {
    expect(eixo(com({ minutosAgora: 7 * 60 }), "estagio")).toMatchObject({ ativo: true, v: 0 });
    expect(eixo(com({ minutosAgora: 9 * 60 + 45 }), "estagio").v).toBeCloseTo(0.5);
    expect(eixo(com({ minutosAgora: 12 * 60 }), "estagio").v).toBe(1);
    expect(eixo(com({ minutosAgora: 15 * 60 }), "estagio")).toMatchObject({
      v: 1,
      detalhe: "Estágio concluído",
    });
  });

  it("sábado e domingo ficam inativos", () => {
    for (const diaSemana of [0, 6]) {
      expect(eixo(com({ diaSemana }), "estagio")).toMatchObject({
        ativo: false,
        v: 0,
        detalhe: "Sem estágio no fim de semana",
      });
    }
  });

  it("feriado com a área estágio cancelada fica inativo", () => {
    expect(eixo(com({ feriadoDeEstagio: true }), "estagio")).toMatchObject({
      ativo: false,
      v: 0,
      detalhe: "Sem estágio no feriado",
    });
  });
});

describe("Meta", () => {
  const base = {
    refeicoesFeitas: 0,
    refeicoesTotal: 5,
    aguaMl: 0,
    aguaMetaMl: 3500,
    creatina: false,
    treinoDoDia: false,
    treinoConcluido: false,
  };

  it("sem perfil da Meta fica inativo", () => {
    expect(eixo(vazio, "meta")).toMatchObject({
      ativo: false,
      v: 0,
      detalhe: "Meta não configurada",
    });
  });

  it("dia sem treino: média de refeições, água e creatina", () => {
    const meta = { ...base, refeicoesFeitas: 5, aguaMl: 3500, creatina: false };
    const e = eixo(com({ meta }), "meta");
    expect(e.ativo).toBe(true);
    expect(e.v).toBeCloseTo(2 / 3);
  });

  it("dia de treino: o treino concluído entra como quarta parte", () => {
    const feito = { ...base, refeicoesFeitas: 5, aguaMl: 3500, creatina: true, treinoDoDia: true };
    expect(eixo(com({ meta: { ...feito, treinoConcluido: true } }), "meta").v).toBe(1);
    expect(eixo(com({ meta: feito }), "meta").v).toBeCloseTo(0.75);
  });

  it("treino concluído num dia sem treino não conta", () => {
    const meta = { ...base, treinoDoDia: false, treinoConcluido: true };
    expect(eixo(com({ meta }), "meta").v).toBe(0);
  });

  it("água acima da meta passa de 1 e é cortada em 1", () => {
    const meta = { ...base, aguaMl: 9000, refeicoesFeitas: 5, creatina: true };
    expect(eixo(com({ meta }), "meta").v).toBe(1);
  });

  it("meta de água zero não divide por zero", () => {
    const meta = { ...base, aguaMetaMl: 0, aguaMl: 500, refeicoesFeitas: 5, creatina: true };
    const e = eixo(com({ meta }), "meta");
    expect(Number.isFinite(e.v)).toBe(true);
    expect(e.v).toBe(1);
  });

  it("o detalhe diz refeições, litros, creatina e treino", () => {
    const meta = { ...base, refeicoesFeitas: 2, aguaMl: 1250, treinoDoDia: true };
    expect(eixo(com({ meta }), "meta").detalhe).toBe(
      "2 de 5 refeições, 1,25 de 3,5 L, creatina pendente, treino pendente",
    );
  });
});

describe("Estudos", () => {
  it("nada planejado e nada feito fica inativo", () => {
    expect(eixo(vazio, "estudos")).toMatchObject({ ativo: false, v: 0 });
  });

  it("planejado e nada feito: ativo em 0", () => {
    const e = eixo(com({ estudos: { planejadoMin: 60, feitoMin: 0, metaMin: 120 } }), "estudos");
    expect(e).toMatchObject({ ativo: true, v: 0 });
  });

  it("nada planejado mas algo feito: ativo", () => {
    const e = eixo(com({ estudos: { planejadoMin: 0, feitoMin: 30, metaMin: 120 } }), "estudos");
    expect(e).toMatchObject({ ativo: true, v: 0.25, detalhe: "30 de 120 min" });
  });

  it("meta de 90 e de 120 minutos mudam a fração", () => {
    const estudos = { planejadoMin: 90, feitoMin: 90 };
    expect(eixo(com({ estudos: { ...estudos, metaMin: 90 } }), "estudos").v).toBe(1);
    expect(eixo(com({ estudos: { ...estudos, metaMin: 120 } }), "estudos").v).toBeCloseTo(0.75);
  });

  it("passar da meta fica em 1", () => {
    const estudos = { planejadoMin: 300, feitoMin: 300, metaMin: 120 };
    expect(eixo(com({ estudos }), "estudos").v).toBe(1);
  });
});

describe("Provas", () => {
  it("sem prova nos próximos 14 dias fica inativo", () => {
    expect(eixo(vazio, "provas")).toMatchObject({
      ativo: false,
      v: 0,
      detalhe: "Sem prova nos próximos 14 dias",
    });
  });

  it("checklist vazio fica inativo, mesmo com prova no prazo", () => {
    const prova = { titulo: "Redes", dias: 3, itens: 0, feitos: 0 };
    expect(eixo(com({ prova }), "provas")).toMatchObject({ ativo: false, v: 0 });
  });

  it("itens marcados sobre o total da prova mais próxima", () => {
    const prova = { titulo: "Redes", dias: 3, itens: 5, feitos: 2 };
    expect(eixo(com({ prova }), "provas")).toMatchObject({
      ativo: true,
      v: 0.4,
      detalhe: "Redes em 3 dias, 2 de 5 itens",
    });
  });

  it("o detalhe diz hoje e amanhã", () => {
    const prova = { titulo: "Redes", itens: 4, feitos: 4 };
    expect(eixo(com({ prova: { ...prova, dias: 0 } }), "provas").detalhe).toContain("Redes hoje");
    expect(eixo(com({ prova: { ...prova, dias: 1 } }), "provas").detalhe).toContain("Redes amanhã");
  });
});

describe("porcentagem", () => {
  it("é a média dos eixos ativos, arredondada, e o inativo fica de fora", () => {
    const r = calcularPentagono(
      com({
        // Estágio ativo em 0,5 (9h45); Estudos ativo em 0,25. Os outros três inativos.
        minutosAgora: 9 * 60 + 45,
        estudos: { planejadoMin: 60, feitoMin: 30, metaMin: 120 },
      }),
    );
    expect(r.eixos.filter((e) => e.ativo)).toHaveLength(2);
    expect(r.porcentagem).toBe(38); // (0,5 + 0,25) / 2 = 37,5 arredonda para 38
    expect(r.semNada).toBe(false);
  });

  it("limite inferior: tudo ativo e zerado vale 0", () => {
    const r = calcularPentagono(
      com({
        minutosAgora: 6 * 60,
        aulas: [{ inicioMin: 19 * 60, fimMin: 21 * 60 }],
        estudos: { planejadoMin: 60, feitoMin: 0, metaMin: 120 },
        prova: { titulo: "P", dias: 2, itens: 3, feitos: 0 },
        meta: {
          refeicoesFeitas: 0,
          refeicoesTotal: 5,
          aguaMl: 0,
          aguaMetaMl: 3500,
          creatina: false,
          treinoDoDia: true,
          treinoConcluido: false,
        },
      }),
    );
    expect(r.eixos.every((e) => e.ativo && e.v === 0)).toBe(true);
    expect(r.porcentagem).toBe(0);
    expect(r.semNada).toBe(false);
  });

  it("limite superior: tudo ativo e cheio vale 100", () => {
    const r = calcularPentagono(
      com({
        minutosAgora: 23 * 60,
        aulas: [{ inicioMin: 19 * 60, fimMin: 21 * 60 }],
        estudos: { planejadoMin: 120, feitoMin: 120, metaMin: 120 },
        prova: { titulo: "P", dias: 2, itens: 3, feitos: 3 },
        meta: {
          refeicoesFeitas: 5,
          refeicoesTotal: 5,
          aguaMl: 3500,
          aguaMetaMl: 3500,
          creatina: true,
          treinoDoDia: true,
          treinoConcluido: true,
        },
      }),
    );
    expect(r.porcentagem).toBe(100);
  });

  it("todo v fica entre 0 e 1 mesmo com entradas fora do normal", () => {
    const r = calcularPentagono(
      com({
        minutosAgora: 5000,
        aulas: [{ inicioMin: 100, fimMin: 200 }],
        estudos: { planejadoMin: 10, feitoMin: 9999, metaMin: 0 },
        prova: { titulo: "P", dias: 1, itens: 2, feitos: 9 },
        meta: {
          refeicoesFeitas: 9,
          refeicoesTotal: 5,
          aguaMl: -50,
          aguaMetaMl: 3500,
          creatina: true,
          treinoDoDia: false,
          treinoConcluido: false,
        },
      }),
    );
    for (const e of r.eixos) {
      expect(e.v).toBeGreaterThanOrEqual(0);
      expect(e.v).toBeLessThanOrEqual(1);
      expect(Number.isNaN(e.v)).toBe(false);
    }
    expect(r.porcentagem).toBeLessThanOrEqual(100);
  });
});

describe("resumo do cartão", () => {
  it("estágio à esquerda e refeições à direita", () => {
    const r = calcularPentagono(
      com({
        minutosAgora: 13 * 60,
        meta: {
          refeicoesFeitas: 2,
          refeicoesTotal: 5,
          aguaMl: 0,
          aguaMetaMl: 3500,
          creatina: false,
          treinoDoDia: false,
          treinoConcluido: false,
        },
      }),
    );
    expect(r.resumo).toEqual({ esquerda: "Estágio concluído", direita: "2 de 5 refeições" });
  });
});

describe("geometria", () => {
  it("v = 1 no topo cai em (150, 45) e v = 0 no centro (150, 145)", () => {
    expect(pontoDoEixo(0, 1)).toEqual([150, 45]);
    expect(pontoDoEixo(0, 0)).toEqual([150, 145]);
  });

  it("bate com os pontos do mockup (Aulas 0,2 e Estágio 1)", () => {
    const [x0, y0] = pontoDoEixo(0, 0.2);
    expect([x0, y0]).toEqual([150, 125]);
    const [x1, y1] = pontoDoEixo(1, 1);
    expect(x1).toBeCloseTo(245.1, 1);
    expect(y1).toBeCloseTo(114.1, 1);
  });

  it("a grade tem 3 pentágonos de 5 pontos, em 1/3, 2/3 e 1", () => {
    const grade = pontosDaGrade();
    expect(grade).toHaveLength(3);
    expect(grade[2]).toBe("150,45 245.1,114.1 208.8,225.9 91.2,225.9 54.9,114.1");
    expect(grade[0].split(" ")).toHaveLength(5);
  });
});
