import { describe, expect, it } from "vitest";
import { aparenciaDe, corDaBarra } from "./aparencia";

describe("corDaBarra", () => {
  const CLARO = "(prefers-color-scheme: light)";
  const ESCURO = "(prefers-color-scheme: dark)";

  it("no tema manual todas as metas seguem o tema, qualquer que seja o aparelho", () => {
    expect(corDaBarra("claro", ESCURO)).toBe("#F2F2F7");
    expect(corDaBarra("escuro", CLARO)).toBe("#000000");
  });

  it("no tema automático cada meta segue o aparelho", () => {
    expect(corDaBarra("auto", CLARO)).toBe("#F2F2F7");
    expect(corDaBarra("auto", ESCURO)).toBe("#000000");
    expect(corDaBarra("auto", null)).toBe("#F2F2F7");
  });
});

describe("aparenciaDe", () => {
  it("sem ajustes ou com as colunas ainda ausentes: auto e azul", () => {
    const padrao = { tema: "auto", destaque: "azul" };
    expect(aparenciaDe(undefined)).toEqual(padrao);
    expect(aparenciaDe(null)).toEqual(padrao);
    expect(aparenciaDe({})).toEqual(padrao);
    expect(aparenciaDe({ tema: null, corDestaque: null })).toEqual(padrao);
  });

  it("lê tema e destaque válidos, inclusive o grafite", () => {
    expect(aparenciaDe({ tema: "escuro", corDestaque: "grafite" })).toEqual({
      tema: "escuro",
      destaque: "grafite",
    });
    expect(aparenciaDe({ tema: "claro", corDestaque: "laranja" })).toEqual({
      tema: "claro",
      destaque: "laranja",
    });
  });

  it("valor desconhecido (e o roxo, que saiu) cai no padrão, sem lixo no atributo", () => {
    expect(aparenciaDe({ tema: "neon", corDestaque: "vermelho" })).toEqual({
      tema: "auto",
      destaque: "azul",
    });
    expect(aparenciaDe({ corDestaque: "roxo" }).destaque).toBe("azul");
    expect(aparenciaDe({ tema: '"><script>', corDestaque: 'azul" onload="x' }).tema).toBe("auto");
  });

  it("ignora o movimento do fundo, que o app não usa mais", () => {
    expect(aparenciaDe({ movimentoFundo: false })).toEqual({ tema: "auto", destaque: "azul" });
  });
});
