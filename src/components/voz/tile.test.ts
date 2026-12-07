import { describe, expect, it } from "vitest";
import { tileDaAcao } from "./tile";

describe("tileDaAcao", () => {
  it.each([
    ["refeicao", "check", "var(--meta)"],
    ["agua", "gota", "var(--estagio)"],
    ["carga", "halter", "var(--lembretes)"],
    ["peso", "meta", "var(--meta)"],
    ["treino", "meta", "var(--meta)"],
  ])("tipo %s vira o tile da Meta", (tipo, icone, cor) => {
    expect(tileDaAcao({ tipo })).toEqual({ variante: tipo, meta: true, cor, icone });
  });

  it.each([
    ["marcar_refeicao", "refeicao"],
    ["adicionar_agua", "agua"],
    ["registrar_carga", "carga"],
    ["registrar_peso", "peso"],
    ["marcar_treino", "treino"],
  ])("sem tipo da Meta, deriva pela ferramenta %s", (ferramenta, variante) => {
    const t = tileDaAcao({ tipo: "criado", ferramenta });
    expect(t.variante).toBe(variante);
    expect(t.meta).toBe(true);
  });

  it("o tipo vale mais que a ferramenta", () => {
    expect(tileDaAcao({ tipo: "agua", ferramenta: "registrar_peso" }).variante).toBe("agua");
  });

  it.each([
    ["aulas", "aulas", "var(--aulas)"],
    ["provas", "provas", "var(--provas)"],
    ["estudos", "estudos", "var(--estudos)"],
    ["estagio", "estagio", "var(--estagio)"],
    ["pessoal", "lembretes", "var(--lembretes)"],
    ["meta", "meta", "var(--meta)"],
  ])(
    "ação antiga da área %s ganha o ícone e a cor da área, sem botão da Meta",
    (areaId, icone, cor) => {
      expect(tileDaAcao({ tipo: "criado", areaId })).toEqual({
        variante: "padrao",
        meta: false,
        cor,
        icone,
      });
    },
  );

  it.each([
    [{ tipo: "criado" }],
    [{ tipo: "apagado", ferramenta: "criar_lembrete", areaId: null }],
    [{ ferramenta: "toString" }],
    [{ tipo: "constructor" }],
    [{ tipo: "criado", areaId: "constructor" }],
    [{ tipo: "criado", areaId: "inexistente" }],
    [{}],
  ])("ação antiga %j sem área válida cai no lembrete, sem botão da Meta", (acao) => {
    expect(tileDaAcao(acao)).toEqual({
      variante: "padrao",
      meta: false,
      cor: "var(--lembretes)",
      icone: "lembretes",
    });
  });

  it("a categoria vale mais que o tipo e a ferramenta", () => {
    const t = tileDaAcao({ categoria: "agua", tipo: "peso", ferramenta: "registrar_peso" });
    expect(t.variante).toBe("agua");
    expect(tileDaAcao({ categoria: null, tipo: "peso" }).variante).toBe("peso");
    expect(tileDaAcao({ categoria: "constructor", ferramenta: "adicionar_agua" }).variante).toBe(
      "agua",
    );
  });

  // Contrato com o servidor: ação como `visaoDaExecucao` devolve (tipo é o selo, não a categoria).
  it("uma ação real do servidor da Meta vira o tile certo e as outras ações ficam padrão", () => {
    const aguaDoServidor = {
      id: "a1",
      tipo: "alterado",
      status: "feita",
      areaId: "meta",
      titulo: "Água",
      campos: [{ rotulo: "Água do dia", antes: "1,25 L", depois: "1,75 L" }],
      conflitos: [],
      conflitoDecisao: null,
      categoria: "agua",
      ferramenta: "adicionar_agua",
      resumo: "Água: 1,25 para 1,75 L",
      href: "/meta",
    } as const;
    expect(tileDaAcao(aguaDoServidor)).toEqual({
      variante: "agua",
      meta: true,
      cor: "var(--estagio)",
      icone: "gota",
    });
    const lembreteDoServidor = { tipo: "criado", categoria: null, ferramenta: null };
    expect(tileDaAcao(lembreteDoServidor)).toMatchObject({
      variante: "padrao",
      meta: false,
      icone: "lembretes",
    });
  });
});
