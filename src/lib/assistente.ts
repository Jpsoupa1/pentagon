import type { AreaId } from "./dominio";

// Textos e tipos do assistente de voz usados pela tela e pelo servidor (sem dependências de servidor).

/** Recusa fixa, escrita no app: a tela nunca mostra o texto gerado pela IA. */
export const MENSAGEM_FORA_DO_ESCOPO =
  "Isso fica fora do que eu faço aqui. Posso ajudar com sua agenda, aulas, provas, estudos, estágio e lembretes.";

export const MENSAGEM_PARTE_IGNORADA =
  "Uma parte do pedido ficou de fora: ela não tem a ver com a sua rotina no Pentagon.";

export const MENSAGEM_SEM_CREDITOS = "O assistente volta quando os créditos renovarem.";

export const SUGESTOES_DE_PEDIDO = [
  "O que eu tenho hoje à tarde?",
  "Me lembra de revisar Cálculo amanhã às três",
  "O que eu estudo agora?",
] as const;

export const LIMITE_TEXTO_PEDIDO = 500;
export const LIMITE_POR_HORA = 60;

/**
 * Preços do modelo em US$ por milhão de tokens. Atualize aqui quando a Anthropic mudar a tabela.
 * Escrita no cache custa 1,25× a entrada; leitura do cache, 0,1×.
 */
export const PRECOS_POR_MILHAO = {
  "claude-sonnet-5-5": { entrada: 2, saida: 10, cacheEscrita: 2.5, cacheLeitura: 0.2 },
} as const;

/** Créditos mensais da API que vêm com o plano (não acumulam). */
export const CREDITOS_MENSAIS_USD = 100;

export type TokensUsados = {
  entrada: number;
  saida: number;
  cacheEscrita: number;
  cacheLeitura: number;
};

export function custoEmDolares(modelo: string, t: TokensUsados): number {
  const p =
    PRECOS_POR_MILHAO[modelo as keyof typeof PRECOS_POR_MILHAO] ??
    PRECOS_POR_MILHAO["claude-sonnet-5-5"];
  return (
    (t.entrada * p.entrada +
      t.saida * p.saida +
      t.cacheEscrita * p.cacheEscrita +
      t.cacheLeitura * p.cacheLeitura) /
    1_000_000
  );
}

// ---------------------------------------------------------------- O que a tela recebe

export type TipoDeAcao = "alterado" | "criado" | "concluido" | "apagado";
export type StatusDaAcao = "feita" | "proposta" | "desfeita" | "descartada";

export const ROTULO_DA_ACAO: Record<TipoDeAcao, string> = {
  alterado: "ALTERADO",
  criado: "CRIADO",
  concluido: "CONCLUÍDO",
  apagado: "APAGADO",
};

export type ConflitoVisivel = {
  titulo: string;
  horario: string;
  /** Rótulo do botão de correção (ex.: "Mover sessão para 16:00"); null quando não há sugestão. */
  correcao: string | null;
};

/** Categoria de uma ação da Meta: diz qual tile o painel desenha. */
export const categoriasMeta = ["refeicao", "agua", "carga", "peso", "treino"] as const;
export type CategoriaMeta = (typeof categoriasMeta)[number];

/** O que as ferramentas da Meta guardam em cada ação, para o painel e o "Ver na Meta". */
export type AcaoMeta = {
  categoria: CategoriaMeta;
  /** Nome da ferramenta que fez a ação (`registrar_peso`, `adicionar_agua`...). */
  ferramenta: string;
  /** Ex.: "Água: 1,25 para 1,75 L". Montado pelo servidor, nunca pelo modelo. */
  resumo: string;
  /** Rota da Meta que mostra o resultado (`/meta`, `/meta/treino?treino=B`, `/meta/progresso`). */
  href: string;
};

export type AcaoVisivel = {
  id: string;
  /** Selo da ação (criado, alterado...). Não é a categoria da Meta: veja `categoria`. */
  tipo: TipoDeAcao;
  status: StatusDaAcao;
  areaId: AreaId | null;
  titulo: string;
  campos: { rotulo: string; antes: string | null; depois: string | null }[];
  conflitos: ConflitoVisivel[];
  conflitoDecisao: string | null;
  /** Só nas propostas de concluir conteúdo do plano. */
  plano: PropostaDoPlano | null;
  /** Ações das ferramentas da Meta: categoria (tile), ferramenta, resumo e link. Null nas demais. */
  categoria: CategoriaMeta | null;
  ferramenta: string | null;
  resumo: string | null;
  href: string | null;
};

export type ItemDeConsulta = {
  chave: string;
  titulo: string;
  areaId: AreaId | null;
  quando: string;
  feito: boolean;
};

/** Como o plano avalia a conclusão de um conteúdo (a nota vem do que o app tem, não da IA). */
export type AvaliacaoVisivel =
  { tipo: "nota"; minima: number; aprovacoes: number } | { tipo: "aprovacao" };

export type ItemParaConcluir = {
  codigo: string;
  titulo: string;
  criterio: string;
  avaliacao: AvaliacaoVisivel | null;
};

/** Proposta de concluir conteúdo do plano: um item definido ou os atuais para escolher. */
export type PropostaDoPlano = {
  notaDita: number | null;
  itens: ItemParaConcluir[];
  definido: boolean;
};

export type ExecucaoVisivel = {
  id: string;
  texto: string;
  tipo: "acoes" | "consulta" | "fora_do_escopo" | "erro" | "pendente";
  ignorouParte: boolean;
  acoes: AcaoVisivel[];
  consulta: { titulo: string; itens: ItemDeConsulta[] } | null;
  /** Resposta montada pelo app para perguntas sobre o plano de estudos. */
  respostaDoPlano: string[] | null;
  falhas: string[];
};
