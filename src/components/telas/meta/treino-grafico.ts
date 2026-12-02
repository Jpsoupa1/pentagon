import { formatarKg } from "@/lib/meta/formato";
import { dataCurta } from "@/lib/tempo";

// Linha de evolução da carga no histórico do exercício. Só geometria e texto: o SVG fica no
// componente. Cada ponto é a maior carga de uma sessão, da mais antiga (esquerda) à mais nova.

export const GRAFICO = { largura: 320, altura: 150, esquerda: 44, direita: 14, topo: 14, base: 26 };

export type PontoGrafico = { x: number; y: number; data: string; cargaKg: number };

export type Grafico = {
  pontos: PontoGrafico[];
  /** Atributo `d` do caminho da linha (vazio com um ponto só). */
  linha: string;
  /** Linhas de apoio horizontais com o valor em kg. */
  guias: { y: number; rotulo: string }[];
  /** Texto para leitor de tela. */
  descricao: string;
};

const arred = (n: number) => Math.round(n * 10) / 10;

/** `sessoes` vem da API: da mais recente para a mais antiga. Sem sessão não há gráfico. */
export function montarGrafico(
  sessoes: readonly { data: string; melhor_carga_kg: number }[],
): Grafico | null {
  if (sessoes.length === 0) return null;
  const ordem = [...sessoes].reverse();
  const cargas = ordem.map((s) => s.melhor_carga_kg);
  let menor = cargas.reduce((a, c) => Math.min(a, c), Infinity);
  let maior = cargas.reduce((a, c) => Math.max(a, c), -Infinity);
  // Folga para a linha não colar nas bordas, e para carga constante não dividir por zero.
  const folga = Math.max((maior - menor) * 0.15, 1);
  menor = Math.max(0, menor - folga);
  maior += folga;

  const { largura, altura, esquerda, direita, topo, base } = GRAFICO;
  const areaX = largura - esquerda - direita;
  const areaY = altura - topo - base;
  const yDe = (kg: number) => topo + ((maior - kg) / (maior - menor)) * areaY;
  const xDe = (i: number) =>
    ordem.length === 1 ? esquerda + areaX / 2 : esquerda + (i / (ordem.length - 1)) * areaX;

  const pontos = ordem.map((s, i) => ({
    x: arred(xDe(i)),
    y: arred(yDe(s.melhor_carga_kg)),
    data: s.data,
    cargaKg: s.melhor_carga_kg,
  }));
  const linha =
    pontos.length > 1 ? pontos.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ") : "";
  const guias = [maior, (maior + menor) / 2, menor].map((kg) => ({
    y: arred(yDe(kg)),
    rotulo: formatarKg(Math.round(kg * 2) / 2),
  }));

  const primeira = ordem[0];
  const ultima = ordem[ordem.length - 1];
  const descricao =
    ordem.length === 1
      ? `Uma sessão: ${formatarKg(ultima.melhor_carga_kg)} kg em ${dataCurta(ultima.data)}.`
      : `Maior carga por sessão em ${ordem.length} sessões: de ${formatarKg(primeira.melhor_carga_kg)} kg em ${dataCurta(primeira.data)} a ${formatarKg(ultima.melhor_carga_kg)} kg em ${dataCurta(ultima.data)}.`;
  return { pontos, linha, guias, descricao };
}
