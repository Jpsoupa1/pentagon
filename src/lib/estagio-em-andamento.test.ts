import { describe, expect, it } from "vitest";
import { estagioEmAndamento } from "./estagio-em-andamento";

/** Quarta-feira sem feriado: cada teste muda só o que quer olhar. */
const quarta = { diaSemana: 3, feriadoDeEstagio: false };
const as = (h: number, m: number) => ({ ...quarta, minutosAgora: h * 60 + m });

describe("estagioEmAndamento", () => {
  it("7h29 está fora e 7h30 já está dentro", () => {
    expect(estagioEmAndamento(as(7, 29))).toBe(false);
    expect(estagioEmAndamento(as(7, 30))).toBe(true);
  });

  it("11h59 está dentro e 12h00 já está fora", () => {
    expect(estagioEmAndamento(as(11, 59))).toBe(true);
    expect(estagioEmAndamento(as(12, 0))).toBe(false);
  });

  it("sábado e domingo ficam fora, mesmo no meio da manhã", () => {
    expect(estagioEmAndamento({ ...as(9, 0), diaSemana: 6 })).toBe(false);
    expect(estagioEmAndamento({ ...as(9, 0), diaSemana: 0 })).toBe(false);
  });

  it("feriado de estágio fica fora, mesmo em dia útil", () => {
    expect(estagioEmAndamento({ ...as(9, 0), feriadoDeEstagio: true })).toBe(false);
  });

  it("segunda e sexta contam como dia útil", () => {
    expect(estagioEmAndamento({ ...as(9, 0), diaSemana: 1 })).toBe(true);
    expect(estagioEmAndamento({ ...as(9, 0), diaSemana: 5 })).toBe(true);
  });
});
