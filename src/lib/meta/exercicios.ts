/** Exercício como a regra precisa dele: o nome e os apelidos que a voz aceita. */
export type ExercicioNomeado = { nome: string; apelidos: readonly string[] };

export type ResolucaoDoExercicio<T extends ExercicioNomeado> =
  | { tipo: "um"; exercicio: T }
  /** Mais de um combina: o assistente devolve as opções e não grava. */
  | { tipo: "varios"; opcoes: T[] }
  | { tipo: "nenhum" };

/** Minúsculas, sem acento nem pontuação, com espaços simples: "Tríceps  corda!" vira "triceps corda". */
export function normalizarNome(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const palavras = (texto: string) => texto.split(" ").filter(Boolean);

/**
 * Acha o exercício que o usuário falou entre os de um treino. Três passos, e o primeiro que
 * encontra alguém decide:
 * 1. o texto é igual ao nome ou a um apelido;
 * 2. todas as palavras do texto aparecem no nome ou num apelido ("cadeira" acha "cadeira extensora");
 * 3. o nome ou um apelido inteiro está dentro do texto ("agachamento livre no smith" acha "agachamento").
 * Mais de um achado no mesmo passo é ambiguidade, e quem chama pergunta em vez de escolher.
 */
export function resolverExercicio<T extends ExercicioNomeado>(
  texto: string,
  exercicios: readonly T[],
): ResolucaoDoExercicio<T> {
  const consulta = normalizarNome(texto);
  if (!consulta) return { tipo: "nenhum" };
  const palavrasDaConsulta = new Set(palavras(consulta));
  const nomesDe = (e: T) => [e.nome, ...e.apelidos].map(normalizarNome).filter(Boolean);

  const passos: ((nomes: string[]) => boolean)[] = [
    (nomes) => nomes.includes(consulta),
    (nomes) =>
      nomes.some((n) => {
        const dele = new Set(palavras(n));
        return [...palavrasDaConsulta].every((p) => dele.has(p));
      }),
    (nomes) => nomes.some((n) => palavras(n).every((p) => palavrasDaConsulta.has(p))),
  ];
  for (const combina of passos) {
    const achados = exercicios.filter((e) => combina(nomesDe(e)));
    if (achados.length === 1) return { tipo: "um", exercicio: achados[0] };
    if (achados.length > 1) return { tipo: "varios", opcoes: achados };
  }
  return { tipo: "nenhum" };
}
