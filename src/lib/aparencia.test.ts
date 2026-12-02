import { describe, expect, it } from "vitest";
import { aparenciaDe } from "./aparencia";

describe("aparenciaDe", () => {
  it("sem ajustes ou com as colunas ainda ausentes: auto, azul, on", () => {
    const padrao = { tema: "auto", destaque: "azul", movimento: "on" };
    expect(aparenciaDe(undefined)).toEqual(padrao);
    expect(aparenciaDe(null)).toEqual(padrao);
    expect(aparenciaDe({})).toEqual(padrao);
    expect(aparenciaDe({ tema: null, corDestaque: null, movimentoFundo: null })).toEqual(padrao);
  });

  it("lê tema, destaque e movimento válidos", () => {
    expect(aparenciaDe({ tema: "escuro", corDestaque: "roxo", movimentoFundo: false })).toEqual({
      tema: "escuro",
      destaque: "roxo",
      movimento: "off",
    });
    expect(aparenciaDe({ tema: "claro", corDestaque: "laranja", movimentoFundo: true })).toEqual({
      tema: "claro",
      destaque: "laranja",
      movimento: "on",
    });
  });

  it("valor fora da lista cai no padrão, para o atributo do <html> nunca receber lixo", () => {
    expect(aparenciaDe({ tema: "neon", corDestaque: "vermelho" })).toEqual({
      tema: "auto",
      destaque: "azul",
      movimento: "on",
    });
    expect(aparenciaDe({ tema: '"><script>', corDestaque: 'azul" onload="x' }).tema).toBe("auto");
  });
});
