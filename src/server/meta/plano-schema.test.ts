import { describe, expect, it } from "vitest";
import { copiaDoPlanoExemplo } from "../../../tests/plano-exemplo";
import { caminhoLegivel, validarPlano } from "./plano-schema";

type Plano = ReturnType<typeof copiaDoPlanoExemplo>;

/** Os problemas como "campo: motivo", para os testes lerem a frase inteira. */
function problemasDe(mexer: (p: Plano) => void) {
  const plano = copiaDoPlanoExemplo();
  mexer(plano);
  const r = validarPlano(plano);
  return r.ok ? [] : r.problemas.map((p) => `${p.campo}: ${p.motivo}`);
}

describe("importação do plano: formato aceito", () => {
  it("aceita o plano de exemplo e completa os padrões", () => {
    const r = validarPlano(copiaDoPlanoExemplo());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.plano.substituir).toBe(false);
    expect(r.plano.perfil.pesoInicialKg).toBe("64.50");
    // O exercício sem incremento nem apelidos fica sem incremento e com listas vazias.
    const legPress = r.plano.treinos[1].exercicios[1];
    expect(legPress.incrementoKg).toBeUndefined();
    expect(legPress).toMatchObject({ apelidos: [], variantes: [] });
    expect(legPress.porPerna).toBe(false);
  });

  it("aceita decimais como número ou como texto e grava com duas casas", () => {
    const plano = copiaDoPlanoExemplo() as unknown as { perfil: Record<string, unknown> };
    plano.perfil.pesoInicialKg = 65;
    plano.perfil.meta1Kg = "68.5";
    const r = validarPlano(plano);
    expect(r.ok && [r.plano.perfil.pesoInicialKg, r.plano.perfil.meta1Kg]).toEqual([
      "65.00",
      "68.50",
    ]);
  });

  it("aceita substituir: true", () => {
    const r = validarPlano({ ...copiaDoPlanoExemplo(), substituir: true });
    expect(r.ok && r.plano.substituir).toBe(true);
  });

  it("aceita os limites de cima: 20 itens por refeição e 15 exercícios por treino", () => {
    const itens = Array.from({ length: 20 }, () => copiaDoPlanoExemplo().refeicoes[0].itens[0]);
    const exercicios = Array.from({ length: 15 }, (_, i) => ({
      nome: `Exercício ${i + 1}`,
      series: 10,
      repsMin: 50,
      repsMax: 50,
      incrementoKg: 10,
    }));
    expect(
      problemasDe((p) => {
        p.refeicoes[0].itens = itens;
        p.treinos[0].exercicios = exercicios as Plano["treinos"][number]["exercicios"];
      }),
    ).toEqual([]);
  });
});

describe("importação do plano: o que é negado", () => {
  it("recusa alimento fora da tabela TACO e diz onde", () => {
    const problemas = problemasDe((p) => {
      p.refeicoes[1].itens[2].taco = "picanha_na_brasa";
    });
    expect(problemas).toEqual([
      expect.stringMatching(/^refeicoes\[2\]\.itens\[3\]\.taco: Alimento fora da tabela TACO/),
    ]);
  });

  it("recusa horário inválido nas refeições e no treino", () => {
    const problemas = problemasDe((p) => {
      p.refeicoes[0].horario = "25:00";
      p.refeicoes[1].horario = "7:30";
      p.horario_treino.inicio = "18h";
    });
    expect(problemas).toEqual([
      "horario_treino.inicio: Hora inválida (HH:MM)",
      "refeicoes[1].horario: Hora inválida (HH:MM)",
      "refeicoes[2].horario: Hora inválida (HH:MM)",
    ]);
  });

  it("recusa treino que termina antes de começar", () => {
    expect(
      problemasDe((p) => {
        p.horario_treino = { inicio: "19:00", fim: "18:00" };
      }),
    ).toEqual(["horario_treino.fim: O fim precisa ser depois do início."]);
  });

  it.each([
    ["altura abaixo", (p: Plano) => (p.perfil.alturaCm = 99), "perfil.alturaCm"],
    ["altura acima", (p: Plano) => (p.perfil.alturaCm = 251), "perfil.alturaCm"],
    ["altura com fração", (p: Plano) => (p.perfil.alturaCm = 172.5), "perfil.alturaCm"],
    ["peso abaixo", (p: Plano) => (p.perfil.pesoInicialKg = "29.9"), "perfil.pesoInicialKg"],
    ["peso acima", (p: Plano) => (p.perfil.meta2Kg = "301"), "perfil.meta2Kg"],
    ["peso em texto livre", (p: Plano) => (p.perfil.meta1Kg = "setenta"), "perfil.meta1Kg"],
    ["calorias acima", (p: Plano) => (p.perfil.kcalDia = 10_001), "perfil.kcalDia"],
    ["água abaixo", (p: Plano) => (p.perfil.aguaMl = 499), "perfil.aguaMl"],
    [
      "séries zero",
      (p: Plano) => (p.treinos[0].exercicios[0].series = 0),
      "treinos[1].exercicios[1].series",
    ],
    [
      "séries acima",
      (p: Plano) => (p.treinos[0].exercicios[0].series = 11),
      "treinos[1].exercicios[1].series",
    ],
    [
      "reps zero",
      (p: Plano) => (p.treinos[1].exercicios[0].repsMin = 0),
      "treinos[2].exercicios[1].repsMin",
    ],
    [
      "reps acima",
      (p: Plano) => (p.treinos[1].exercicios[0].repsMax = 51),
      "treinos[2].exercicios[1].repsMax",
    ],
    [
      "incremento negativo",
      (p: Plano) => ((p.treinos[0].exercicios[1] as { incrementoKg?: number }).incrementoKg = -1),
      "treinos[1].exercicios[2].incrementoKg",
    ],
    [
      "incremento acima",
      (p: Plano) => ((p.treinos[0].exercicios[1] as { incrementoKg?: number }).incrementoKg = 10.5),
      "treinos[1].exercicios[2].incrementoKg",
    ],
    [
      "gramas zero",
      (p: Plano) => (p.refeicoes[0].itens[0].gramas = 0),
      "refeicoes[1].itens[1].gramas",
    ],
    ["dia da semana 7", (p: Plano) => (p.treinos[0].diaSemana = 7), "treinos[1].diaSemana"],
  ])("recusa número fora da faixa: %s", (_nome, mexer, campo) => {
    const problemas = problemasDe(mexer);
    expect(problemas).toHaveLength(1);
    expect(problemas[0].startsWith(`${campo}: `)).toBe(true);
  });

  it("recusa repetições máximas menores que as mínimas", () => {
    expect(
      problemasDe((p) => {
        p.treinos[0].exercicios[0].repsMin = 12;
        p.treinos[0].exercicios[0].repsMax = 8;
      }),
    ).toEqual([
      "treinos[1].exercicios[1].repsMax: O máximo de repetições não pode ser menor que o mínimo.",
    ]);
  });

  it("recusa data impossível, data fora do intervalo e meta antes do início", () => {
    expect(
      problemasDe((p) => {
        p.perfil.dataInicial = "2026-02-31";
      }),
    ).toEqual(["perfil.dataInicial: Data inválida"]);
    expect(
      problemasDe((p) => {
        p.perfil.meta1Data = "2101-01-01";
      }),
    ).toEqual(["perfil.meta1Data: Use uma data entre 2020 e 2100."]);
    expect(
      problemasDe((p) => {
        p.perfil.meta1Data = p.perfil.dataInicial;
      }),
    ).toEqual(["perfil.meta1Data: A data da meta 1 precisa ser depois da data inicial."]);
  });

  it("recusa ritmo máximo menor que o mínimo", () => {
    expect(
      problemasDe((p) => {
        p.perfil.ritmo2Min = "0.50";
        p.perfil.ritmo2Max = "0.30";
      }),
    ).toEqual(["perfil.ritmo2Max: O ritmo máximo não pode ser menor que o mínimo."]);
  });

  it("recusa listas acima dos limites", () => {
    const base = copiaDoPlanoExemplo();
    const refeicoes = problemasDe((p) => {
      p.refeicoes = Array.from({ length: 11 }, () => base.refeicoes[0]);
    });
    expect(refeicoes).toContain("refeicoes: Use no máximo 10.");

    const itens = problemasDe((p) => {
      p.refeicoes[0].itens = Array.from({ length: 21 }, () => base.refeicoes[0].itens[0]);
    });
    expect(itens).toEqual(["refeicoes[1].itens: Use no máximo 20."]);

    const treinos = problemasDe((p) => {
      p.treinos = Array.from({ length: 8 }, () => base.treinos[0]);
    });
    expect(treinos).toContain("treinos: Use no máximo 7.");

    const exercicios = problemasDe((p) => {
      p.treinos[0].exercicios = Array.from({ length: 16 }, (_, i) => ({
        ...base.treinos[0].exercicios[0],
        nome: `Exercício ${i}`,
      }));
    });
    expect(exercicios).toEqual(["treinos[1].exercicios: Use no máximo 15."]);
  });

  it("recusa lista vazia de refeições, de itens e de exercícios", () => {
    expect(problemasDe((p) => (p.refeicoes = []))).toEqual(["refeicoes: Informe pelo menos 1."]);
    expect(problemasDe((p) => (p.refeicoes[0].itens = []))).toEqual([
      "refeicoes[1].itens: Informe pelo menos 1.",
    ]);
    expect(problemasDe((p) => (p.treinos[0].exercicios = []))).toEqual([
      "treinos[1].exercicios: Informe pelo menos 1.",
    ]);
  });

  it("recusa chave, ordem, letra e exercício repetidos", () => {
    expect(
      problemasDe((p) => {
        p.refeicoes[1].chave = p.refeicoes[0].chave;
        p.refeicoes[2].ordem = 1;
        p.treinos[1].letra = "A";
        p.treinos[0].exercicios[1].nome = " SUPINO reto ";
      }),
    ).toEqual([
      "refeicoes[2].chave: Já existe uma refeição com este valor de chave.",
      "refeicoes[3].ordem: Já existe uma refeição com este valor de ordem.",
      "treinos[1].exercicios[2].nome: Já existe um exercício com este nome neste treino.",
      "treinos[2].letra: Já existe um treino com esta letra.",
    ]);
  });

  it("recusa chave de refeição e letra de treino que o banco não aceita", () => {
    const problemas = problemasDe((p) => {
      p.refeicoes[0].chave = "ceia";
      p.treinos[0].letra = "E";
    });
    expect(problemas).toEqual([
      expect.stringMatching(/^refeicoes\[1\]\.chave: Use uma destas chaves: cafe_da_manha/),
      "treinos[1].letra: Use uma destas letras: A, B, C, D.",
    ]);
  });

  it("recusa campo desconhecido, versão errada e campo que falta", () => {
    expect(problemasDe((p) => Object.assign(p, { dieta: [] }))).toEqual([
      "(arquivo): Campo desconhecido: dieta.",
    ]);
    expect(problemasDe((p) => (p.versao = 2))).toEqual([
      "versao: Versão do plano não suportada. Use 1.",
    ]);
    expect(
      problemasDe((p) => {
        delete (p.perfil as Partial<Plano["perfil"]>).alturaCm;
        delete (p.refeicoes[0] as Partial<Plano["refeicoes"][number]>).itens;
      }),
    ).toEqual(["perfil.alturaCm: Campo obrigatório.", "refeicoes[1].itens: Campo obrigatório."]);
  });

  it("recusa o que não é objeto, lista ou texto, sem vazar o conteúdo", () => {
    for (const entrada of [null, "texto", 42, []]) {
      const r = validarPlano(entrada);
      expect(r.ok).toBe(false);
    }
    const r = validarPlano({ ...copiaDoPlanoExemplo(), refeicoes: "segredo-do-dono" });
    expect(JSON.stringify(r)).not.toContain("segredo-do-dono");
  });

  it("devolve no máximo 20 problemas", () => {
    const plano = copiaDoPlanoExemplo();
    plano.refeicoes = Array.from({ length: 10 }, (_, i) => ({
      ...plano.refeicoes[0],
      chave: "ceia",
      ordem: i + 1,
    }));
    const r = validarPlano({ ...plano, treinos: [], perfil: {} });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problemas.length).toBeLessThanOrEqual(20);
  });
});

describe("caminhoLegivel", () => {
  it("conta a partir de 1 e separa por ponto", () => {
    expect(caminhoLegivel(["treinos", 0, "exercicios", 2, "series"])).toBe(
      "treinos[1].exercicios[3].series",
    );
    expect(caminhoLegivel([])).toBe("(arquivo)");
  });
});
