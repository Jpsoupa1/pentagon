import { describe, expect, it } from "vitest";
import { GRAFICO, montarGrafico } from "./treino-grafico";

// A API entrega da sessão mais recente para a mais antiga.
const sessoes = [
  { data: "2026-12-21", melhor_carga_kg: 65 },
  { data: "2026-12-14", melhor_carga_kg: 62.5 },
  { data: "2026-12-07", melhor_carga_kg: 60 },
];

describe("montarGrafico", () => {
  it("sem sessão não há gráfico", () => {
    expect(montarGrafico([])).toBeNull();
  });

  it("a linha vai da sessão mais antiga (esquerda) à mais nova (direita), com a carga maior mais acima", () => {
    const g = montarGrafico(sessoes)!;
    expect(g.pontos.map((p) => p.data)).toEqual(["2026-12-07", "2026-12-14", "2026-12-21"]);
    expect(g.pontos[0].x).toBe(GRAFICO.esquerda);
    expect(g.pontos[2].x).toBe(GRAFICO.largura - GRAFICO.direita);
    expect(g.pontos[2].y).toBeLessThan(g.pontos[0].y);
    expect(g.linha).toMatch(/^M44 [\d.]+ L[\d. ]+ L306 [\d.]+$/);
  });

  it("os pontos ficam dentro da área do desenho", () => {
    const g = montarGrafico(sessoes)!;
    for (const p of g.pontos) {
      expect(p.y).toBeGreaterThanOrEqual(GRAFICO.topo);
      expect(p.y).toBeLessThanOrEqual(GRAFICO.altura - GRAFICO.base);
    }
  });

  it("uma sessão só fica no meio, sem linha", () => {
    const g = montarGrafico([sessoes[0]])!;
    expect(g.pontos).toHaveLength(1);
    expect(g.linha).toBe("");
    expect(g.pontos[0].x).toBe((GRAFICO.esquerda + GRAFICO.largura - GRAFICO.direita) / 2);
    expect(g.descricao).toBe("Uma sessão: 65 kg em 21 dez.");
  });

  it("carga constante não quebra a escala (sem NaN) e vai para o meio", () => {
    const g = montarGrafico([
      { data: "2026-12-14", melhor_carga_kg: 50 },
      { data: "2026-12-07", melhor_carga_kg: 50 },
    ])!;
    expect(g.pontos.every((p) => Number.isFinite(p.y))).toBe(true);
    expect(g.pontos[0].y).toBe(g.pontos[1].y);
    expect(g.linha).not.toContain("NaN");
  });

  it("carga zero (peso do corpo) não gera guia negativa", () => {
    const g = montarGrafico([{ data: "2026-12-07", melhor_carga_kg: 0 }])!;
    expect(g.guias.every((guia) => !guia.rotulo.startsWith("-"))).toBe(true);
  });

  it("três guias, da maior carga para a menor, com vírgula decimal", () => {
    const g = montarGrafico(sessoes)!;
    expect(g.guias).toHaveLength(3);
    expect(g.guias[0].y).toBeLessThan(g.guias[2].y);
    expect(g.guias.map((x) => x.rotulo).every((r) => /^\d+(,\d)?$/.test(r))).toBe(true);
  });

  it("o texto alternativo resume a evolução", () => {
    expect(montarGrafico(sessoes)!.descricao).toBe(
      "Maior carga por sessão em 3 sessões: de 60 kg em 7 dez a 65 kg em 21 dez.",
    );
  });
});
