import { describe, expect, it } from "vitest";
import { varianteDoFundo } from "./fundo";

describe("varianteDoFundo", () => {
  it.each([
    ["/", "base"],
    ["/agenda", "base"],
    ["/ajustes", "base"],
    ["/meta", "meta"],
    ["/meta/treino", "meta"],
    ["/meta/dieta", "dieta"],
    ["/meta/progresso", "base"],
    ["/provas", "provas"],
    ["/estudos", "estudos"],
    ["/plano/inicio", "estudos"],
    ["/estagio", "estagio"],
  ])("%s usa o fundo %s", (caminho, esperado) => {
    expect(varianteDoFundo(caminho)).toBe(esperado);
  });

  it("não confunde prefixo parecido (/metade, /provas-x)", () => {
    expect(varianteDoFundo("/metade")).toBe("base");
    expect(varianteDoFundo("/provas-x")).toBe("base");
  });
});
