import { hmParaMin, partesLocais } from "./tempo";

export type Periodo = "manha" | "tarde" | "noite";

export const PERIODOS: { id: Periodo; titulo: string }[] = [
  { id: "manha", titulo: "Manhã" },
  { id: "tarde", titulo: "Tarde" },
  { id: "noite", titulo: "Noite" },
];

/** Manhã até 11h59, Tarde de 12h00 a 17h59, Noite a partir das 18h00. `minutos` conta desde a meia-noite local. */
export function periodoDosMinutos(minutos: number): Periodo {
  if (minutos < 12 * 60) return "manha";
  if (minutos < 18 * 60) return "tarde";
  return "noite";
}

/** Período de um instante, pelo relógio do fuso do dono. */
export function periodoDoInstante(instante: Date, fuso?: string): Periodo {
  return periodoDosMinutos(partesLocais(instante, fuso).minutos);
}

/** Período de um horário "HH:MM" (lembretes da Meta, que já vêm no relógio do dono). */
export function periodoDoHorario(hm: string): Periodo {
  return periodoDosMinutos(hmParaMin(hm));
}

/** Divide os itens nos três períodos, sempre na ordem Manhã, Tarde, Noite (grupo vazio fica com lista vazia). */
export function agruparPorPeriodo<T>(itens: T[], periodoDe: (item: T) => Periodo) {
  return PERIODOS.map((p) => ({ ...p, itens: itens.filter((i) => periodoDe(i) === p.id) }));
}
