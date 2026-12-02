import { addDias, diaDaSemana } from "../tempo";
import type { DataCivil } from "./tipos";

type ComDiaDaSemana = { diaSemana: number };

export type ProximoTreino<T> = { treino: T; data: DataCivil; emDias: number };

/**
 * Treino marcado para o dia da semana de `data`, ou null (descanso). Vem dos dados, então mudar o
 * dia de um treino no plano muda o descanso sem mexer no código. Com dois treinos no mesmo dia da
 * semana vale o primeiro da lista.
 */
export function treinoDoDia<T extends ComDiaDaSemana>(
  treinos: readonly T[],
  data: DataCivil,
): T | null {
  const dia = diaDaSemana(data);
  return treinos.find((t) => t.diaSemana === dia) ?? null;
}

/** Próximo treino a partir de amanhã (até 7 dias à frente). Null se o plano não tem treino. */
export function proximoTreino<T extends ComDiaDaSemana>(
  treinos: readonly T[],
  data: DataCivil,
): ProximoTreino<T> | null {
  for (let emDias = 1; emDias <= 7; emDias++) {
    const alvo = addDias(data, emDias);
    const treino = treinoDoDia(treinos, alvo);
    if (treino) return { treino, data: alvo, emDias };
  }
  return null;
}

/**
 * Treino que a tela mostra: o de hoje (`emDias` 0) ou, no descanso, o próximo.
 * Serve para os chips "A Seg, B Ter..." do Treino e para o cartão da Hoje.
 */
export function treinoEmFoco<T extends ComDiaDaSemana>(
  treinos: readonly T[],
  data: DataCivil,
): ProximoTreino<T> | null {
  const hoje = treinoDoDia(treinos, data);
  return hoje ? { treino: hoje, data, emDias: 0 } : proximoTreino(treinos, data);
}
