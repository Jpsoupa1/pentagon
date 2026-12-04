import { describe, expect, it } from "vitest";
import { barrasDaSemana } from "./estudos-semana";

describe("barrasDaSemana", () => {
  it("devolve sete barras de segunda a domingo, com a letra de cada dia", () => {
    const barras = barrasDaSemana({});
    expect(barras.map((b) => b.letra)).toEqual(["S", "T", "Q", "Q", "S", "S", "D"]);
    expect(barras[0].rotulo).toBe("Segunda: 0 minutos");
    expect(barras[6].rotulo).toBe("Domingo: 0 minutos");
  });

  it("semana sem dado: todas as barras em zero", () => {
    expect(barrasDaSemana({}).every((b) => b.altura === 0 && b.minutos === 0)).toBe(true);
  });

  it("o dia mais cheio chega a 1 e os outros são proporcionais", () => {
    const barras = barrasDaSemana({ 1: 60, 3: 120, 5: 30 });
    expect(barras[2]).toMatchObject({ minutos: 120, altura: 1 });
    expect(barras[0].altura).toBeCloseTo(0.5);
    expect(barras[4].altura).toBeCloseTo(0.25);
    expect(barras[2].rotulo).toBe("Quarta: 120 minutos");
  });

  it("dia sem dado fica em zero sem afetar o resto", () => {
    const barras = barrasDaSemana({ 2: 45 });
    expect(barras[1].altura).toBe(1);
    expect(barras[0]).toMatchObject({ minutos: 0, altura: 0 });
  });

  it("valor negativo ou inválido conta como zero", () => {
    const barras = barrasDaSemana({ 1: -10, 2: Number.NaN, 3: 20 });
    expect(barras.map((b) => b.minutos)).toEqual([0, 0, 20, 0, 0, 0, 0]);
  });

  it("1 minuto usa o singular no rótulo", () => {
    expect(barrasDaSemana({ 4: 1 })[3].rotulo).toBe("Quinta: 1 minuto");
  });
});
