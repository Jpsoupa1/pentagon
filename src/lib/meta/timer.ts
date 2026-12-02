/**
 * Timer de descanso por instante de término, nunca por contagem de ticks: com a tela bloqueada o
 * navegador congela os intervalos, mas o relógio segue. Quem chama passa o `agora` (nunca há
 * `new Date()` aqui), então o teste e o servidor controlam o tempo.
 */

export type EstadoTimer = "parado" | "correndo" | "acabou";

/** Instante em que o descanso termina se começar em `agora`. */
export function iniciarTimer(agora: Date, duracaoS: number): Date {
  // Duração não finita (NaN, Infinity) vira 0: um Date inválido quebraria quem grava ou formata.
  const segundos = Number.isFinite(duracaoS) ? Math.max(0, duracaoS) : 0;
  return new Date(agora.getTime() + segundos * 1000);
}

/** Segundos que faltam, arredondados para cima (o relógio mostra 1 até chegar a 0) e nunca negativos. */
export function restante(terminaEm: Date | null, agora: Date): number {
  if (!terminaEm) return 0;
  return Math.max(0, Math.ceil((terminaEm.getTime() - agora.getTime()) / 1000));
}

/** `parado` sem término marcado, `correndo` enquanto falta tempo, `acabou` a partir do instante final. */
export function estadoDoTimer(terminaEm: Date | null, agora: Date): EstadoTimer {
  if (!terminaEm) return "parado";
  return restante(terminaEm, agora) > 0 ? "correndo" : "acabou";
}
