import { describe, expect, it } from "vitest";
import { estadoDoTimer, iniciarTimer, restante } from "./timer";

// Relógio parado: todo teste passa o instante, nenhum lê a hora real.
const inicio = new Date("2026-12-07T19:30:00Z");
const seg = (s: number) => new Date(inicio.getTime() + s * 1000);

describe("iniciarTimer", () => {
  it("termina a duração depois do início", () => {
    expect(iniciarTimer(inicio, 120)).toEqual(seg(120));
  });

  it("duração negativa não volta no tempo", () => {
    expect(iniciarTimer(inicio, -5)).toEqual(inicio);
  });

  it("duração não finita vira 0 e o instante continua válido", () => {
    for (const duracao of [Number.NaN, Infinity, -Infinity]) {
      const termina = iniciarTimer(inicio, duracao);
      expect(termina).toEqual(inicio);
      expect(Number.isNaN(termina.getTime())).toBe(false);
    }
  });
});

describe("restante", () => {
  const termina = iniciarTimer(inicio, 120);

  it("recém iniciado mostra a duração inteira", () => {
    expect(restante(termina, inicio)).toBe(120);
  });

  it("tela bloqueada por 90 s: ao voltar faltam 30 s", () => {
    expect(restante(termina, seg(90))).toBe(30);
  });

  it("arredonda para cima: 29,2 s ainda mostram 30", () => {
    expect(restante(termina, new Date(seg(90).getTime() + 800))).toBe(30);
    expect(restante(termina, new Date(seg(119).getTime() + 1))).toBe(1);
  });

  it("no instante final e depois dele fica em 0, nunca negativo", () => {
    expect(restante(termina, seg(120))).toBe(0);
    expect(restante(termina, seg(500))).toBe(0);
  });

  it("sem término marcado devolve 0", () => {
    expect(restante(null, inicio)).toBe(0);
  });
});

describe("estadoDoTimer", () => {
  const termina = iniciarTimer(inicio, 60);

  it("parado sem término", () => {
    expect(estadoDoTimer(null, inicio)).toBe("parado");
  });

  it("correndo enquanto falta tempo", () => {
    expect(estadoDoTimer(termina, inicio)).toBe("correndo");
    expect(estadoDoTimer(termina, seg(59))).toBe("correndo");
  });

  it("acabou no instante final e depois dele", () => {
    expect(estadoDoTimer(termina, seg(60))).toBe("acabou");
    expect(estadoDoTimer(termina, seg(3600))).toBe("acabou");
  });
});
