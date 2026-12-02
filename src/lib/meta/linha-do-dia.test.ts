import { describe, expect, it } from "vitest";
import type { HojeApi } from "../meta-api";
import {
  intercalarPorHorario,
  itensDaMetaNoDia,
  proximaRefeicao,
  proximosDaLinha,
} from "./linha-do-dia";

const refeicao = (id: string, nome: string, horario: string, feito = false) =>
  ({ id, nome, horario, feito }) as HojeApi["refeicoes"][number];

const treino = {
  id: "t1",
  letra: "B",
  nome: "Pernas",
  horario_inicio: "16:00",
  horario_fim: "17:20",
} as NonNullable<HojeApi["treino_do_dia"]>;

const refeicoes = [
  refeicao("r3", "Pré treino", "16:00"),
  refeicao("r1", "Café da manhã", "06:45", true),
  refeicao("r2", "Almoço", "12:30", true),
];

describe("itensDaMetaNoDia", () => {
  it("põe refeições e treino em ordem de horário, com o horário vindo do dado", () => {
    const itens = itensDaMetaNoDia({ refeicoes, treino_do_dia: treino }, { comTreino: true });
    expect(itens.map((i) => [i.inicio, i.titulo])).toEqual([
      ["06:45", "Café da manhã"],
      ["12:30", "Almoço"],
      ["16:00", "Pré treino"],
      ["16:00", "Treino B · Pernas"],
    ]);
    expect(itens.at(-1)).toMatchObject({ tipo: "treino", fim: "17:20" });
  });

  it("com a Agenda já trazendo o treino, só as refeições entram", () => {
    const itens = itensDaMetaNoDia({ refeicoes, treino_do_dia: treino }, { comTreino: false });
    expect(itens.map((i) => i.tipo)).toEqual(["refeicao", "refeicao", "refeicao"]);
  });

  it("dia sem treino mostra o descanso, antes das refeições", () => {
    const itens = itensDaMetaNoDia({ refeicoes, treino_do_dia: null }, { comTreino: true });
    expect(itens.some((i) => i.tipo === "treino")).toBe(false);
    expect(itens[0]).toMatchObject({ tipo: "descanso", titulo: "Descanso, sem treino hoje" });
  });

  it("com comTreino desligado também não inventa descanso", () => {
    const itens = itensDaMetaNoDia({ refeicoes, treino_do_dia: null }, { comTreino: false });
    expect(itens.some((i) => i.tipo === "descanso")).toBe(false);
  });

  it("guarda se a refeição já foi marcada", () => {
    const itens = itensDaMetaNoDia({ refeicoes, treino_do_dia: null }, { comTreino: false });
    expect(itens.map((i) => i.feito)).toEqual([true, true, false]);
  });
});

describe("intercalarPorHorario", () => {
  it("mantém a ordem e deixa a base na frente em horário igual", () => {
    const base = [
      { minutos: 450, id: "estagio" },
      { minutos: 960, id: "bloco" },
    ];
    const extras = [
      { minutos: 405, id: "cafe" },
      { minutos: 960, id: "pre" },
      { minutos: 1350, id: "jantar" },
    ];
    expect(intercalarPorHorario(base, extras).map((x) => x.id)).toEqual([
      "cafe",
      "estagio",
      "bloco",
      "pre",
      "jantar",
    ]);
  });

  it("uma lista vazia devolve a outra", () => {
    expect(intercalarPorHorario([], [{ minutos: 1 }])).toEqual([{ minutos: 1 }]);
    expect(intercalarPorHorario([{ minutos: 1 }], [])).toEqual([{ minutos: 1 }]);
  });
});

describe("proximaRefeicao", () => {
  it("é a primeira que falta, de horário igual ou depois de agora", () => {
    expect(proximaRefeicao(refeicoes, 13 * 60)?.id).toBe("r3");
    expect(proximaRefeicao(refeicoes, 16 * 60)?.id).toBe("r3");
  });

  it("passou do horário de todas: a mais cedo que falta, atrasada", () => {
    expect(proximaRefeicao(refeicoes, 23 * 60)?.id).toBe("r3");
  });

  it("tudo marcado: nenhuma", () => {
    expect(
      proximaRefeicao(
        refeicoes.map((r) => ({ ...r, feito: true })),
        600,
      ),
    ).toBeNull();
  });
});

describe("proximosDaLinha", () => {
  const item = (chave: string, minutos: number, extra: object = {}) => ({
    chave,
    minutos,
    diaInteiro: false,
    encerrado: false,
    ...extra,
  });
  const linha = [
    item("feriado", 0, { diaInteiro: true }),
    item("cafe", 405, { encerrado: true }),
    item("agora", 840),
    item("treino", 960),
    item("lanche", 1110),
    item("aula", 1150),
    item("jantar", 1335),
  ];

  it("pega só o que ainda vai começar, nos primeiros três", () => {
    const r = proximosDaLinha(linha, { minutosAgora: 900 });
    expect(r.map((i) => i.chave)).toEqual(["treino", "lanche", "aula"]);
  });

  it("não repete o que o cartão Agora já mostra", () => {
    const r = proximosDaLinha(linha, { minutosAgora: 900, ignorar: ["treino"] });
    expect(r.map((i) => i.chave)).toEqual(["lanche", "aula", "jantar"]);
  });

  it("no instante exato do início o item já é o Agora, não o próximo", () => {
    expect(proximosDaLinha(linha, { minutosAgora: 960 }).map((i) => i.chave)[0]).toBe("lanche");
  });

  it("à noite, sem nada pela frente, devolve vazio", () => {
    expect(proximosDaLinha(linha, { minutosAgora: 1400 })).toEqual([]);
  });
});
