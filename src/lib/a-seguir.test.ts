import { describe, expect, it } from "vitest";
import { aSeguir, type EventoDoDia } from "./a-seguir";

const evento = (parcial: Partial<EventoDoDia>): EventoDoDia => ({
  chave: parcial.titulo ?? "x",
  titulo: "x",
  area: "aulas",
  inicioMin: 600,
  fimMin: 660,
  diaInteiro: false,
  encerrado: false,
  detalhe: null,
  ...parcial,
});

describe("A seguir", () => {
  it("o que está em andamento mostra Agora e até quando vai", () => {
    const [item] = aSeguir(
      [evento({ titulo: "Estudo DevOps", area: "estudos", inicioMin: 14 * 60, fimMin: 16 * 60 })],
      15 * 60,
    );
    expect(item).toMatchObject({
      hora: "Agora",
      agora: true,
      subtitulo: "até 16h00",
      area: "estudos",
    });
  });

  it("o que vem depois mostra o horário e a área com o detalhe", () => {
    const itens = aSeguir(
      [
        evento({
          titulo: "Pré treino",
          area: "meta",
          inicioMin: 16 * 60,
          fimMin: null,
          detalhe: "520 kcal",
        }),
        evento({ titulo: "Cálculo", inicioMin: 19 * 60 + 10, fimMin: 21 * 60, detalhe: "CEUB" }),
      ],
      15 * 60,
    );
    expect(itens.map((i) => [i.hora, i.titulo, i.subtitulo, i.agora])).toEqual([
      ["16h00", "Pré treino", "Meta · 520 kcal", false],
      ["19h10", "Cálculo", "Aulas · CEUB", false],
    ]);
  });

  it("deixa de fora o que já terminou, o que foi feito e o dia inteiro", () => {
    const itens = aSeguir(
      [
        evento({ titulo: "Passou", inicioMin: 8 * 60, fimMin: 9 * 60 }),
        evento({ titulo: "Feita", inicioMin: 18 * 60, encerrado: true }),
        evento({ titulo: "Feriado", diaInteiro: true, inicioMin: 0 }),
        evento({ titulo: "Vale", inicioMin: 18 * 60 }),
      ],
      12 * 60,
    );
    expect(itens.map((i) => i.titulo)).toEqual(["Vale"]);
  });

  it("refeição sem fim que começa agora entra como próxima, não como Agora", () => {
    const [item] = aSeguir(
      [evento({ titulo: "Almoço", area: "meta", inicioMin: 720, fimMin: null })],
      720,
    );
    expect(item).toMatchObject({ hora: "12h00", agora: false });
  });

  it("respeita o limite e a ordem do horário", () => {
    const eventos = [5, 3, 4, 1, 2].map((h) =>
      evento({ titulo: `E${h}`, inicioMin: (10 + h) * 60 }),
    );
    const itens = aSeguir(eventos, 9 * 60, 3);
    expect(itens.map((i) => i.titulo)).toEqual(["E1", "E2", "E3"]);
  });

  it("sem nada pela frente devolve lista vazia", () => {
    expect(aSeguir([], 600)).toEqual([]);
  });
});
