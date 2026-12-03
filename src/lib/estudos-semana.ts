import { DIAS } from "./tempo";

/** Segunda a domingo: a ordem da semana do Pentagon (`semanaDe`). */
const ORDEM = [1, 2, 3, 4, 5, 6, 0] as const;

export type BarraDoDia = {
  /** Letra embaixo da barra. */
  letra: string;
  minutos: number;
  /** De 0 a 1, em relação ao dia mais cheio da semana. */
  altura: number;
  /** O que o leitor de tela diz: "Segunda: 90 minutos". */
  rotulo: string;
};

/**
 * As sete barras de Estudos. `minutosPorDia` é indexado pelo dia da semana (0 = domingo); dia sem
 * entrada, negativo ou inválido conta como zero. A altura é proporcional ao dia mais cheio.
 */
export function barrasDaSemana(minutosPorDia: Partial<Record<number, number>>): BarraDoDia[] {
  const minutos = ORDEM.map((d) => {
    const m = minutosPorDia[d];
    return typeof m === "number" && Number.isFinite(m) && m > 0 ? Math.round(m) : 0;
  });
  const maximo = Math.max(...minutos);
  return ORDEM.map((d, i) => ({
    letra: DIAS[d][0],
    minutos: minutos[i],
    altura: maximo > 0 ? minutos[i] / maximo : 0,
    rotulo: `${DIAS[d]}: ${minutos[i]} ${minutos[i] === 1 ? "minuto" : "minutos"}`,
  }));
}
