import type { CSSProperties } from "react";

/**
 * Posição do seletor do controle segmentado. Os segmentos têm a mesma largura, então o seletor
 * mede 1/n e anda `i` larguras (o CSS faz a conta com --n e --i). Valor fora das opções esconde o seletor.
 */
export function posicaoSeletor(indice: number, total: number) {
  const n = Math.max(1, Math.trunc(total));
  const achou = Number.isInteger(indice) && indice >= 0 && indice < n;
  return { n, i: achou ? indice : 0, visivel: achou };
}

export function estiloSeletor(indice: number, total: number): CSSProperties {
  const { n, i } = posicaoSeletor(indice, total);
  return { "--n": n, "--i": i } as CSSProperties;
}
