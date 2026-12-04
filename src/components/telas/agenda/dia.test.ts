import { describe, expect, it } from "vitest";
import {
  diasDaSemana,
  emAndamento,
  nomeDoDia,
  ordenarDoDia,
  resolverDia,
  trocarSemana,
} from "./dia";

// 2026-12-03 é quinta-feira; a semana vai de 2026-11-30 (segunda) a 2026-12-06 (domingo).
const HOJE = "2026-12-03";

describe("resolverDia", () => {
  it("usa ?dia= quando é uma data", () => {
    expect(resolverDia({ dia: "2026-12-05" }, HOJE)).toBe("2026-12-05");
  });
  it("cai em hoje sem parâmetros ou com ?dia= inválido", () => {
    expect(resolverDia({}, HOJE)).toBe(HOJE);
    expect(resolverDia({ dia: "amanhã" }, HOJE)).toBe(HOJE);
    expect(resolverDia({ dia: "" }, HOJE)).toBe(HOJE);
    expect(resolverDia({ dia: "2026-02-31" }, HOJE)).toBe(HOJE);
  });
  it("?dia= inválido deixa o ?semana= antigo valer", () => {
    expect(resolverDia({ dia: "x", semana: "2026-10-19" }, HOJE)).toBe("2026-10-19");
  });
  it("?semana= antigo da semana de hoje cai em hoje", () => {
    expect(resolverDia({ semana: "2026-11-30" }, HOJE)).toBe(HOJE);
  });
  it("?semana= antigo de outra semana cai na segunda dela", () => {
    expect(resolverDia({ semana: "2026-10-21" }, HOJE)).toBe("2026-10-19");
  });
  it("?semana= inválido cai em hoje", () => {
    expect(resolverDia({ semana: "ontem" }, HOJE)).toBe(HOJE);
  });
  it("?dia= vale mais que ?semana=", () => {
    expect(resolverDia({ dia: "2026-12-04", semana: "2026-10-19" }, HOJE)).toBe("2026-12-04");
  });
});

describe("diasDaSemana", () => {
  it("vai de segunda a domingo, qualquer que seja o dia escolhido", () => {
    const esperado = [
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ];
    expect(diasDaSemana("2026-11-30")).toEqual(esperado);
    expect(diasDaSemana("2026-12-03")).toEqual(esperado);
    expect(diasDaSemana("2026-12-06")).toEqual(esperado);
  });
});

describe("trocarSemana", () => {
  it("mantém o dia da semana", () => {
    expect(trocarSemana("2026-12-03", 1)).toBe("2026-12-10");
    expect(trocarSemana("2026-12-03", -1)).toBe("2026-11-26");
  });
  it("atravessa a virada do ano", () => {
    expect(trocarSemana("2026-12-31", 1)).toBe("2027-01-07");
  });
});

describe("nomeDoDia", () => {
  it("dá o nome completo do dia", () => {
    expect(nomeDoDia("2026-12-03")).toBe("Quinta, 3 de dezembro");
    expect(nomeDoDia("2026-11-30")).toBe("Segunda, 30 de novembro");
  });
});

describe("ordenarDoDia", () => {
  it("põe o dia inteiro primeiro e ordena o resto por horário, com prazo depois da ocorrência no mesmo horário", () => {
    const lista = ordenarDoDia(
      [
        { dado: "tarde", minutos: 840, diaInteiro: false },
        { dado: "feriado", minutos: 0, diaInteiro: true },
        { dado: "manhã", minutos: 480, diaInteiro: false },
        { dado: "às 10", minutos: 600, diaInteiro: false },
      ],
      [
        { dado: "prova", minutos: 600 },
        { dado: "entrega", minutos: 700 },
      ],
    );
    expect(lista.map((i) => i.dado)).toEqual([
      "feriado",
      "manhã",
      "às 10",
      "prova",
      "entrega",
      "tarde",
    ]);
  });
  it("devolve lista vazia para um dia sem nada", () => {
    expect(ordenarDoDia([], [])).toEqual([]);
  });
});

describe("emAndamento", () => {
  it("vale do início até o fim, sem incluir o fim", () => {
    expect(emAndamento(600, 660, 600)).toBe(true);
    expect(emAndamento(600, 660, 659)).toBe(true);
    expect(emAndamento(600, 660, 660)).toBe(false);
    expect(emAndamento(600, 660, 599)).toBe(false);
  });
});
