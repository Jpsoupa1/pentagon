import { hmParaMin } from "../tempo";
import type { HojeApi } from "../meta-api";

// A Meta dentro da Home: refeições e treino entram na linha do dia e em "Próximos", e o card
// mostra a próxima refeição. O treino da Agenda é um bloco do serviço da agenda (área Meta): se ele
// já veio nas ocorrências do dia, a Home não o repete (`comTreino: false`). Sem treino no dia, a
// linha mostra "Descanso".

export type ItemMetaDoDia = {
  chave: string;
  tipo: "refeicao" | "treino" | "descanso";
  /** HH:MM. */
  inicio: string;
  /** HH:MM, só o treino tem. O descanso vale o dia todo e vem com "00:00". */
  fim: string | null;
  titulo: string;
  feito: boolean;
};

export function itensDaMetaNoDia(
  hoje: Pick<HojeApi, "refeicoes" | "treino_do_dia">,
  { comTreino }: { comTreino: boolean },
): ItemMetaDoDia[] {
  const itens: ItemMetaDoDia[] = hoje.refeicoes.map((r) => ({
    chave: `refeicao:${r.id}`,
    tipo: "refeicao",
    inicio: r.horario,
    fim: null,
    titulo: r.nome,
    feito: r.feito,
  }));
  const t = hoje.treino_do_dia;
  if (comTreino && t) {
    itens.push({
      chave: `treino:${t.id}`,
      tipo: "treino",
      inicio: t.horario_inicio,
      fim: t.horario_fim,
      titulo: `Treino ${t.letra} · ${t.nome}`,
      feito: false,
    });
  }
  if (comTreino && !t) {
    itens.push({
      chave: "descanso",
      tipo: "descanso",
      inicio: "00:00",
      fim: null,
      titulo: "Descanso, sem treino hoje",
      feito: false,
    });
  }
  return itens.sort((a, b) => hmParaMin(a.inicio) - hmParaMin(b.inicio));
}

/**
 * Junta duas listas já ordenadas por horário. Em horário igual a `base` vem primeiro, então um
 * compromisso da agenda nunca é empurrado por uma refeição.
 */
export function intercalarPorHorario<A extends { minutos: number }, B extends { minutos: number }>(
  base: readonly A[],
  extras: readonly B[],
): (A | B)[] {
  const saida: (A | B)[] = [];
  let i = 0;
  let j = 0;
  while (i < base.length || j < extras.length) {
    const pegaBase =
      j >= extras.length || (i < base.length && base[i].minutos <= extras[j].minutos);
    saida.push(pegaBase ? base[i++] : extras[j++]);
  }
  return saida;
}

/**
 * Próxima refeição que falta marcar: a primeira de horário igual ou depois de agora; se todas as
 * que faltam já passaram do horário, a mais cedo delas (está atrasada). Tudo marcado: null.
 */
export function proximaRefeicao<T extends { horario: string; feito: boolean }>(
  refeicoes: readonly T[],
  minutosAgora: number,
): T | null {
  const faltam = refeicoes
    .filter((r) => !r.feito)
    .sort((a, b) => hmParaMin(a.horario) - hmParaMin(b.horario));
  return faltam.find((r) => hmParaMin(r.horario) >= minutosAgora) ?? faltam[0] ?? null;
}

/**
 * "Próximos" da Home: os primeiros itens da linha do dia que ainda vão começar. Fica de fora o dia
 * inteiro, o que já acabou ou foi feito, o que está em andamento (é o "Agora") e o que o cartão
 * "Agora" já mostra (`ignorar`, por chave).
 */
export function proximosDaLinha<
  T extends { chave: string; minutos: number; diaInteiro: boolean; encerrado: boolean },
>(
  itens: readonly T[],
  {
    minutosAgora,
    ignorar = [],
    limite = 3,
  }: { minutosAgora: number; ignorar?: Iterable<string>; limite?: number },
): T[] {
  const fora = new Set(ignorar);
  return itens
    .filter((i) => !i.diaInteiro && !i.encerrado && i.minutos > minutosAgora && !fora.has(i.chave))
    .slice(0, limite);
}
