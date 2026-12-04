import { addDias, DIAS, diaDaSemana, MESES, segundaDe } from "@/lib/tempo";
import { dataSchema } from "@/lib/validacao";

// Lógica pura da Agenda: qual dia a tela mostra, os sete dias da faixa e a ordem da lista do dia.
// Roda igual no servidor (que carrega a semana) e no cliente (que troca de dia sem recarregar).

// O formato vem do dataSchema; o ida e volta recusa dia que não existe (2026-02-31).
const ehData = (s: string | undefined): s is string =>
  dataSchema.safeParse(s).success && addDias(s as string, 0) === s;

/**
 * O dia que a tela mostra, pela URL.
 * `?dia=` vale se for uma data. Sem ele, o `?semana=` antigo cai em hoje (se hoje está nessa
 * semana) ou na segunda dela. Sem nenhum dos dois, ou com `?dia=` inválido, é hoje.
 */
export function resolverDia(params: { dia?: string; semana?: string }, hoje: string): string {
  if (ehData(params.dia)) return params.dia;
  if (ehData(params.semana)) {
    const segunda = segundaDe(params.semana);
    return segundaDe(hoje) === segunda ? hoje : segunda;
  }
  return hoje;
}

/** Segunda a domingo da semana do dia. */
export function diasDaSemana(dia: string): string[] {
  const segunda = segundaDe(dia);
  return Array.from({ length: 7 }, (_, i) => addDias(segunda, i));
}

/** O mesmo dia da semana, uma semana antes (-1) ou depois (1). */
export function trocarSemana(dia: string, sentido: -1 | 1): string {
  return addDias(dia, sentido * 7);
}

/** "Quinta, 4 de dezembro": o nome acessível de um dia da faixa. */
export function nomeDoDia(data: string): string {
  const [, mes, dia] = data.split("-").map(Number);
  return `${DIAS[diaDaSemana(data)]}, ${dia} de ${MESES[mes - 1]}`;
}

export type ItemDoDia<O, P> =
  { tipo: "ocorrencia"; minutos: number; dado: O } | { tipo: "prazo"; minutos: number; dado: P };

/**
 * Ordena a lista do dia: dia inteiro primeiro, depois ocorrências e prazos por horário.
 * No mesmo horário, a ocorrência vem antes do prazo.
 */
export function ordenarDoDia<O, P>(
  ocorrencias: { dado: O; minutos: number; diaInteiro: boolean }[],
  prazos: { dado: P; minutos: number }[],
): ItemDoDia<O, P>[] {
  const inteiros = ocorrencias
    .filter((o) => o.diaInteiro)
    .map((o) => ({ tipo: "ocorrencia" as const, minutos: 0, dado: o.dado }));
  const demais: ItemDoDia<O, P>[] = [
    ...ocorrencias
      .filter((o) => !o.diaInteiro)
      .map((o) => ({ tipo: "ocorrencia" as const, minutos: o.minutos, dado: o.dado })),
    ...prazos.map((p) => ({ tipo: "prazo" as const, minutos: p.minutos, dado: p.dado })),
  ].sort((a, b) => a.minutos - b.minutos || (a.tipo === "ocorrencia" ? -1 : 1));
  return [...inteiros, ...demais];
}

/** Em andamento: já começou e ainda não terminou. */
export function emAndamento(inicioMin: number, fimMin: number, agoraMin: number): boolean {
  return inicioMin <= agoraMin && agoraMin < fimMin;
}
