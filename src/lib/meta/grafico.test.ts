import { describe, expect, it } from "vitest";
import { descricaoDoGrafico, geometriaDoGrafico, GRAFICO, textoDaTendencia } from "./grafico";
import type { Pesagem } from "./tipos";

const perfil = {
  pesoInicialKg: 64.5,
  dataInicial: "2026-12-01",
  meta1Kg: 68,
  meta1Data: "2027-01-31",
  meta2Kg: 72,
  ritmo2Min: 0.2,
  ritmo2Max: 0.35,
};

const oficial = (id: string, data: string, pesoKg: number): Pesagem => ({
  id,
  data,
  pesoKg,
  oficial: true,
});

describe("geometriaDoGrafico", () => {
  const inicial = [oficial("a", "2026-12-01", 64.5)];

  it("a primeira pesagem fica no começo do eixo e entre as metas", () => {
    const g = geometriaDoGrafico(inicial, perfil, "2026-12-02");
    expect(g.pontos).toHaveLength(1);
    expect(g.pontos[0].x).toBe(GRAFICO.esquerda);
    const [m2, m1] = g.metas;
    expect([m2.qual, m2.y]).toEqual([2, GRAFICO.topo]);
    expect(m1.y).toBeGreaterThan(m2.y);
    expect(g.pontos[0].y).toBeGreaterThan(m1.y);
    expect(g.pontos[0].y).toBeLessThanOrEqual(GRAFICO.base);
  });

  it("tudo cabe na caixa do desenho", () => {
    const g = geometriaDoGrafico(
      [inicial[0], oficial("b", "2026-12-08", 76.7), oficial("c", "2027-03-02", 83)],
      perfil,
      "2027-03-03",
    );
    for (const p of g.pontos) {
      expect(p.x).toBeGreaterThanOrEqual(GRAFICO.esquerda);
      expect(p.x).toBeLessThanOrEqual(GRAFICO.direita);
      expect(p.y).toBeGreaterThanOrEqual(GRAFICO.topo);
      expect(p.y).toBeLessThanOrEqual(GRAFICO.base);
    }
  });

  it("pontos saem em ordem de data, com a pesagem mais nova mais à direita", () => {
    const g = geometriaDoGrafico(
      [oficial("c", "2026-12-15", 65.5), oficial("a", "2026-12-01", 64.5)],
      perfil,
      "2026-12-16",
    );
    expect(g.pontos.map((p) => p.id)).toEqual(["a", "c"]);
    expect(g.pontos[1].x).toBeGreaterThan(g.pontos[0].x);
  });

  it("peso acima da Meta 2 amplia o eixo em vez de sair do desenho", () => {
    const g = geometriaDoGrafico([oficial("a", "2026-12-01", 92)], perfil, "2026-12-02");
    expect(g.pontos[0].y).toBeGreaterThanOrEqual(GRAFICO.topo);
    expect(g.metas[0].y).toBeGreaterThan(GRAFICO.topo);
  });

  it("rotula os meses do período", () => {
    const g = geometriaDoGrafico(inicial, perfil, "2026-12-02");
    expect(g.eixo.map((m) => m.rotulo)).toEqual(["dez", "jan", "fev"]);
    expect(g.eixo[0].x).toBe(GRAFICO.esquerda);
  });

  it("a visão de semanas mostra só as últimas 12 semanas, com o eixo a cada duas semanas", () => {
    const antiga = oficial("a", "2026-12-01", 64.5);
    const recente = oficial("b", "2027-03-02", 66);
    const g = geometriaDoGrafico([antiga, recente], perfil, "2027-03-03", "semanas");
    expect(g.pontos.map((p) => p.id)).toEqual(["b"]);
    expect(g.pontos[0].x).toBeGreaterThan(GRAFICO.esquerda);
    expect(g.pontos[0].x).toBeLessThanOrEqual(GRAFICO.direita);
    expect(g.eixo.length).toBeGreaterThanOrEqual(6);
    expect(g.eixo.every((e) => /^\d{1,2} [a-z]{3}$/.test(e.rotulo))).toBe(true);
    expect(g.eixo.at(-1)?.x).toBe(GRAFICO.direita);
  });

  it("a visão de semanas sem pesagens na janela ainda desenha as metas", () => {
    const g = geometriaDoGrafico(
      [oficial("a", "2026-12-01", 64.5)],
      perfil,
      "2027-03-03",
      "semanas",
    );
    expect(g.pontos).toEqual([]);
    expect(g.metas).toHaveLength(2);
  });

  it("a trajetória planejada começa no peso inicial, passa pela Meta 1 e termina na borda direita", () => {
    const g = geometriaDoGrafico(inicial, perfil, "2026-12-02");
    const partes = g.planejada.split(/[ML]/).filter(Boolean);
    expect(partes).toHaveLength(3);
    expect(partes[0]).toBe(`${GRAFICO.esquerda} ${g.pontos[0].y} `);
    expect(partes[1].trim().endsWith(` ${g.metas[1].y}`)).toBe(true);
    expect(partes[2].startsWith(`${GRAFICO.direita} `)).toBe(true);
  });

  it("sem pesagens ainda desenha as metas e a trajetória", () => {
    const g = geometriaDoGrafico([], perfil, "2026-12-02");
    expect(g.pontos).toEqual([]);
    expect(g.metas).toHaveLength(2);
    expect(g.planejada).toMatch(/^M/);
  });
});

describe("descricaoDoGrafico", () => {
  it("diz a última pesagem e as metas", () => {
    expect(descricaoDoGrafico([oficial("a", "2026-12-01", 64.5)], perfil)).toBe(
      "1 pesagem. Última: 64,5 kg em 01/12/2026. Metas: 68 kg até 31/01/2027 e 72 kg depois.",
    );
  });

  it("sem pesagem avisa", () => {
    expect(descricaoDoGrafico([], perfil)).toContain("Nenhuma pesagem ainda.");
  });
});

describe("textoDaTendencia", () => {
  const meta1 = { meta: 1 as const, alvoKg: 68 };

  it("sem duas oficiais não há ritmo", () => {
    expect(
      textoDaTendencia({
        pesagens: [oficial("a", "2026-12-01", 64.5)],
        pesoAtual: 64.5,
        metaAtiva: meta1,
        hoje: "2026-12-02",
      }),
    ).toContain("faltam duas pesagens oficiais");
  });

  it("com ritmo positivo estima a data da meta", () => {
    const texto = textoDaTendencia({
      pesagens: [oficial("a", "2026-12-01", 64), oficial("b", "2026-12-08", 64.5)],
      pesoAtual: 64.5,
      metaAtiva: meta1,
      hoje: "2026-12-08",
    });
    expect(texto).toContain("Ganhando 0,5 kg por semana");
    // 3,5 kg a 0,5 kg por semana: 49 dias depois de 08/12.
    expect(texto).toContain("os 68 kg chegam em 26/01/2027");
  });

  it("peso caindo não tem data estimada", () => {
    const texto = textoDaTendencia({
      pesagens: [oficial("a", "2026-12-01", 65), oficial("b", "2026-12-08", 64.5)],
      pesoAtual: 64.5,
      metaAtiva: meta1,
      hoje: "2026-12-08",
    });
    expect(texto).toContain("Perdendo 0,5 kg por semana");
    expect(texto).toContain("não dá para estimar");
  });

  it("peso já no alvo", () => {
    const texto = textoDaTendencia({
      pesagens: [oficial("a", "2026-12-01", 66), oficial("b", "2026-12-08", 68)],
      pesoAtual: 68,
      metaAtiva: meta1,
      hoje: "2026-12-08",
    });
    expect(texto).toContain("já está nos 68 kg");
  });
});
