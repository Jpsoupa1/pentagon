import { describe, expect, it } from "vitest";
import { proximoTreino, treinoDoDia, treinoEmFoco } from "./treinos";
import type { TreinoDoPlano } from "./tipos";

function treino(letra: string, diaSemana: number): TreinoDoPlano {
  return { letra, nome: `Treino ${letra}`, diaSemana, horarioInicio: "16:30", horarioFim: "18:00" };
}

// Plano padrão: A seg, B ter, C qui, D sex.
const plano = [treino("A", 1), treino("B", 2), treino("C", 4), treino("D", 5)];

// 2026-12-07 é segunda e 2026-12-13 é domingo.
describe("treinoDoDia", () => {
  it("devolve o treino do dia da semana", () => {
    expect(treinoDoDia(plano, "2026-12-07")?.letra).toBe("A");
    expect(treinoDoDia(plano, "2026-12-08")?.letra).toBe("B");
    expect(treinoDoDia(plano, "2026-12-10")?.letra).toBe("C");
    expect(treinoDoDia(plano, "2026-12-11")?.letra).toBe("D");
  });

  it("devolve null na quarta, no sábado e no domingo", () => {
    expect(treinoDoDia(plano, "2026-12-09")).toBeNull();
    expect(treinoDoDia(plano, "2026-12-12")).toBeNull();
    expect(treinoDoDia(plano, "2026-12-13")).toBeNull();
  });

  it("deriva o descanso dos dados: mover o treino C para a quarta muda o descanso", () => {
    const outro = [treino("A", 1), treino("C", 3)];
    expect(treinoDoDia(outro, "2026-12-09")?.letra).toBe("C");
    expect(treinoDoDia(outro, "2026-12-10")).toBeNull();
  });

  it("devolve o mesmo objeto recebido, sem perder campos extras", () => {
    const comId = [{ ...treino("A", 1), id: "abc" }];
    expect(treinoDoDia(comId, "2026-12-07")?.id).toBe("abc");
  });

  it("plano vazio não tem treino", () => {
    expect(treinoDoDia([], "2026-12-07")).toBeNull();
  });
});

describe("proximoTreino", () => {
  it("do descanso de quarta, o próximo é o C de quinta", () => {
    const r = proximoTreino(plano, "2026-12-09");
    expect(r).toMatchObject({ data: "2026-12-10", emDias: 1 });
    expect(r?.treino.letra).toBe("C");
  });

  it("do fim de semana, o próximo é o A de segunda", () => {
    expect(proximoTreino(plano, "2026-12-12")).toMatchObject({ data: "2026-12-14", emDias: 2 });
    expect(proximoTreino(plano, "2026-12-13")).toMatchObject({ data: "2026-12-14", emDias: 1 });
  });

  it("começa a contar de amanhã: num dia de treino devolve o seguinte", () => {
    expect(proximoTreino(plano, "2026-12-07")?.treino.letra).toBe("B");
    expect(proximoTreino(plano, "2026-12-11")?.treino.letra).toBe("A");
  });

  it("com um único treino na semana, o próximo é o da semana seguinte", () => {
    const so = [treino("A", 1)];
    expect(proximoTreino(so, "2026-12-07")).toMatchObject({ data: "2026-12-14", emDias: 7 });
  });

  it("plano vazio devolve null", () => {
    expect(proximoTreino([], "2026-12-07")).toBeNull();
  });
});

describe("treinoEmFoco", () => {
  it("usa o treino de hoje quando existe", () => {
    expect(treinoEmFoco(plano, "2026-12-08")).toMatchObject({ data: "2026-12-08", emDias: 0 });
  });

  it("no descanso usa o próximo", () => {
    const r = treinoEmFoco(plano, "2026-12-12");
    expect(r?.treino.letra).toBe("A");
    expect(r?.emDias).toBe(2);
  });
});
