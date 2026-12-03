import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ResumosDoDia } from "./ResumosDoDia";

type Prova = { titulo: string; dias: number } | null | undefined;
type Estudos = { feitoMin: number; metaMin: number } | null;

function html(prova: Prova, estudos: Estudos = null) {
  return renderToStaticMarkup(createElement(ResumosDoDia, { kcal: null, prova, estudos }));
}

describe("ResumosDoDia", () => {
  it("sem prova nos próximos 14 dias, mostra a célula com 'Sem prova'", () => {
    const saida = html(null, { feitoMin: 10, metaMin: 60 });
    expect(saida).toContain("Sem prova");
    expect(saida).toContain("Estudos");
  });

  it("com o pentágono em falha, as células de Provas e Estudos somem juntas", () => {
    const saida = html(undefined, null);
    expect(saida).not.toContain("Provas");
    expect(saida).not.toContain("Sem prova");
    expect(saida).not.toContain("Estudos");
  });

  it("com prova, mostra os dias e o título", () => {
    const saida = html({ titulo: "Redes", dias: 3 });
    expect(saida).toContain("3 dias");
    expect(saida).toContain("Redes");
  });
});
