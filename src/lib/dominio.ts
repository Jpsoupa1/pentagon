// Constantes do domínio usadas no banco, na API e na interface (sem dependências de servidor).

export const areaIds = ["aulas", "provas", "estudos", "estagio", "pessoal", "meta"] as const;
export type AreaId = (typeof areaIds)[number];

export const assessmentKinds = ["prova", "entrega", "trabalho", "apresentacao"] as const;
export type TipoAvaliacao = (typeof assessmentKinds)[number];

export const TIPO_AVALIACAO_NOME: Record<TipoAvaliacao, string> = {
  prova: "Prova",
  entrega: "Entrega",
  trabalho: "Trabalho",
  apresentacao: "Apresentação",
};

export const repeticoes = ["nunca", "diario", "semanal", "mensal"] as const;
export type Repeticao = (typeof repeticoes)[number];

export type HorarioEstudo = { ativo: boolean; inicio: string; minutos: number };
/** Chave = dia da semana (0 = domingo). */
export type HorariosEstudo = Record<string, HorarioEstudo>;

export const origensCard = ["aula", "erro"] as const;
export type OrigemCard = (typeof origensCard)[number];

export const resultadosCard = ["acertou", "errou"] as const;
export type ResultadoCard = (typeof resultadosCard)[number];

/** "dia" é a sessão do dia (agenda pelas caixas); "aleatorio" sorteia do acervo inteiro. */
export const modosCard = ["dia", "aleatorio"] as const;
export type ModoCard = (typeof modosCard)[number];

// ---------------------------------------------------------------- Meta (dieta, treino e peso)

/** Refeições do plano, na ordem do dia. A chave é única por usuário. */
export const chavesRefeicao = [
  "cafe_da_manha",
  "almoco",
  "pre_treino",
  "lanche",
  "jantar",
] as const;
export type ChaveRefeicao = (typeof chavesRefeicao)[number];

export const letrasTreino = ["A", "B", "C", "D"] as const;
export type LetraTreino = (typeof letrasTreino)[number];

/** `hoje` é a pesagem opcional da tela Hoje: nunca é oficial. */
export const origensPesagem = ["app", "voz", "hoje"] as const;
export type OrigemPesagem = (typeof origensPesagem)[number];

export const tiposAjuste = ["somar", "tirar"] as const;
export type TipoAjuste = (typeof tiposAjuste)[number];

export const statusAjuste = ["pendente", "aplicado", "dispensado"] as const;
export type StatusAjuste = (typeof statusAjuste)[number];

export const temas = ["claro", "escuro", "auto"] as const;
export type Tema = (typeof temas)[number];

export const coresDestaque = ["azul", "verde", "laranja", "grafite"] as const;
export type CorDestaque = (typeof coresDestaque)[number];

/** Faixas aceitas para uma sugestão de ajuste e para o total já aplicado ao perfil (kcal e g de carboidrato). */
export const LIMITES_AJUSTE = {
  kcal: { min: 1, max: 1000 },
  carboG: { min: 0, max: 250 },
  acumuladoKcal: 2000,
  acumuladoCarboG: 500,
} as const;
