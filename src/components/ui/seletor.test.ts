import { describe, expect, it } from "vitest";
import { estiloSeletor, posicaoSeletor } from "./seletor";

describe("posicaoSeletor", () => {
  it("anda uma largura por opção", () => {
    expect(posicaoSeletor(0, 4)).toEqual({ n: 4, i: 0, visivel: true });
    expect(posicaoSeletor(3, 4)).toEqual({ n: 4, i: 3, visivel: true });
  });

  it("opção ausente ou fora da faixa esconde o seletor e não desloca", () => {
    expect(posicaoSeletor(-1, 3)).toEqual({ n: 3, i: 0, visivel: false });
    expect(posicaoSeletor(3, 3).visivel).toBe(false);
    expect(posicaoSeletor(Number.NaN, 3).visivel).toBe(false);
  });

  it("sem opções não divide por zero", () => {
    expect(posicaoSeletor(0, 0)).toEqual({ n: 1, i: 0, visivel: true });
  });

  it("entrega as variáveis do CSS", () => {
    expect(estiloSeletor(2, 5)).toEqual({ "--n": 5, "--i": 2 });
  });
});
