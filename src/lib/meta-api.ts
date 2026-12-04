import { z } from "zod";
import { letrasTreino, type StatusAjuste, type TipoAjuste } from "./dominio";
import { dataSchema, horaSchema } from "./validacao";

// Contrato da API da Meta: o que o servidor aceita (zod) e o que as telas recebem (tipos).
// As respostas usam snake_case, como os corpos das requisições da spec. Números chegam como número.

// ---------------------------------------------------------------- Entrada

/** Data de verdade (não só o formato): 2026-02-31 é recusada. */
export const dataMetaSchema = dataSchema.refine(
  (d) => {
    const [a, m, dia] = d.split("-").map(Number);
    const t = new Date(Date.UTC(a, m - 1, dia));
    return t.getUTCFullYear() === a && t.getUTCMonth() === m - 1 && t.getUTCDate() === dia;
  },
  { message: "Data inválida" },
);

export const consultaDiaSchema = z.object({ data: dataMetaSchema.optional() });

export const logRefeicaoSchema = z.object({ data: dataMetaSchema, feito: z.boolean() });

/** Água: ou o total do dia (`agua_ml`), ou uma variação (`agua_delta`), ou desfazer a última. */
export const diaSchema = z
  .object({
    data: dataMetaSchema,
    agua_ml: z.number().int().min(0).max(10_000).optional(),
    agua_delta: z.number().int().min(-2_000).max(2_000).optional(),
    desfazer_agua: z.literal(true).optional(),
    creatina: z.boolean().optional(),
    whey: z.boolean().optional(),
    peso_opcional_kg: z.number().min(40).max(200).nullable().optional(),
  })
  .refine(
    (d) => [d.agua_ml, d.agua_delta, d.desfazer_agua].filter((x) => x !== undefined).length <= 1,
    { message: "Use só um entre agua_ml, agua_delta e desfazer_agua", path: ["agua_ml"] },
  )
  .refine(
    (d) =>
      d.agua_ml !== undefined ||
      d.agua_delta !== undefined ||
      d.desfazer_agua !== undefined ||
      d.creatina !== undefined ||
      d.whey !== undefined ||
      d.peso_opcional_kg !== undefined,
    { message: "Nada para alterar" },
  );

export const abrirSessaoSchema = z.object({
  treino_id: z.uuid(),
  data: dataMetaSchema.optional(),
});

export const serieSchema = z.object({
  sessao_id: z.uuid(),
  exercicio_id: z.uuid(),
  numero: z.number().int().min(1).max(20),
  carga_kg: z.number().min(0).max(500),
  reps: z.number().int().min(1).max(50),
  concluida: z.boolean(),
  variante: z.string().trim().min(1).max(60).nullish(),
  chave_idem: z.string().trim().min(8).max(100),
});

export const pesagemSchema = z.object({
  data: dataMetaSchema,
  peso_kg: z.number().min(40).max(200),
  oficial: z.boolean(),
  /** Já existe oficial na semana: `true` troca a antiga pela nova. */
  substituir: z.boolean().optional(),
  origem: z.enum(["app", "voz"]).default("app"),
});

const medida = z.number().min(10).max(300).nullish();
export const medidasSchema = z
  .object({
    data: dataMetaSchema,
    braco_cm: medida,
    peito_cm: medida,
    cintura_cm: medida,
    coxa_cm: medida,
  })
  .refine(
    (m) =>
      [m.braco_cm, m.peito_cm, m.cintura_cm, m.coxa_cm].some((v) => v !== undefined && v !== null),
    { message: "Informe ao menos uma medida" },
  );

const camposDeLembrete = { ativo: z.boolean().optional(), horario: horaSchema.optional() };
const algumaMudanca = (v: { ativo?: boolean; horario?: string }) =>
  v.ativo !== undefined || v.horario !== undefined;

/** Muda o liga/desliga e o horário de um lembrete da Meta. O horário do treino é o do próprio treino. */
export const lembreteMetaSchema = z
  .discriminatedUnion("alvo", [
    z.object({ alvo: z.enum(["pesagem", "creatina"]), ...camposDeLembrete }),
    z.object({ alvo: z.literal("refeicao"), id: z.uuid(), ...camposDeLembrete }),
    z.object({ alvo: z.literal("treino"), letra: z.enum(letrasTreino), ativo: z.boolean() }),
  ])
  .refine(algumaMudanca, { message: "Informe o liga/desliga ou o horário" });

export const decisaoAjusteSchema = z.object({ acao: z.enum(["aplicar", "dispensar"]) });

// ---------------------------------------------------------------- Saída

/** Item de uma refeição: `taco` é a chave em `src/server/meta/taco.ts` e `gramas` já inclui a porção. */
export type ItemRefeicao = {
  alimento: string;
  taco: string;
  quantidade: number;
  unidade: string;
  gramas: number;
};

export type PerfilApi = {
  altura_cm: number;
  peso_inicial_kg: number;
  data_inicial: string;
  meta1_kg: number;
  meta1_data: string;
  meta2_kg: number;
  ritmo2_min: number;
  ritmo2_max: number;
  /** Metas do plano. A meta do dia é esta mais `ajuste_*_aplicado`. */
  kcal_dia: number;
  proteina_g: number;
  carbo_g: number;
  gordura_g: number;
  agua_ml: number;
  creatina_g: number;
  ajuste_kcal_aplicado: number;
  ajuste_carbo_aplicado: number;
  limiar_baixo: number;
  limiar_alto: number;
  kcal_somar: number;
  kcal_tirar: number;
  lembrete_pesagem_ativo: boolean;
  lembrete_pesagem_horario: string;
  lembrete_creatina_ativo: boolean;
  lembrete_creatina_horario: string;
};

export type LembreteMetaApi = {
  alvo: "pesagem" | "creatina" | "refeicao" | "treino";
  /** Id da refeição ou letra do treino; nulo na pesagem e na creatina. */
  id: string | null;
  rotulo: string;
  /** Quando toca: "terça", "todo dia", "seg, ter, qui e sex". */
  quando: string;
  ativo: boolean;
  /** HH:MM. */
  horario: string;
  horario_editavel: boolean;
};

export type RefeicaoApi = {
  id: string;
  chave: string;
  ordem: number;
  nome: string;
  /** HH:MM. */
  horario: string;
  itens: ItemRefeicao[];
  kcal: number;
  proteina_g: number;
  carbo_g: number;
  gordura_g: number;
  substituicoes: string[];
  ativo: boolean;
  lembrete_ativo: boolean;
  lembrete_horario: string | null;
};

export type RefeicaoDoDiaApi = RefeicaoApi & { feito: boolean; marcado_em: string | null };

export type DiaApi = {
  data: string;
  agua_ml: number;
  /** Variações aplicadas, da mais antiga para a mais nova; desfazer tira a última. */
  agua_historico: number[];
  creatina: boolean;
  whey: boolean;
  peso_opcional_kg: number | null;
};

export type TreinoApi = {
  id: string;
  letra: string;
  nome: string;
  /** 0 = domingo ... 6 = sábado. */
  dia_semana: number;
  horario_inicio: string;
  horario_fim: string;
  lembrete_ativo: boolean;
  exercicios: number;
};

export type PesagemApi = {
  id: string;
  data: string;
  peso_kg: number;
  oficial: boolean;
  origem: string;
};

export type MedidaApi = {
  id: string;
  data: string;
  braco_cm: number | null;
  peito_cm: number | null;
  cintura_cm: number | null;
  coxa_cm: number | null;
};

export type AjusteApi = {
  id: string;
  data: string;
  tipo: TipoAjuste;
  /** Sempre positivo: o `tipo` dá o sinal. */
  kcal: number;
  carbo_g: number;
  status: StatusAjuste;
  decidido_em: string | null;
  pesagem_base_id: string | null;
};

export type SerieApi = {
  id: string;
  sessao_id: string;
  exercicio_id: string;
  numero: number;
  carga_kg: number;
  reps: number;
  concluida: boolean;
  variante: string | null;
  registrado_em: string;
  chave_idem: string;
};

/** Série concluída de uma sessão passada (histórico e última sessão só trazem as concluídas). */
export type SerieFeitaApi = Pick<SerieApi, "numero" | "carga_kg" | "reps" | "variante">;

export type ExercicioApi = {
  id: string;
  ordem: number;
  nome: string;
  series: number;
  reps_min: number;
  reps_max: number;
  por_perna: boolean;
  descanso_s: number;
  incremento_kg: number;
  variantes: string[];
  apelidos: string[];
};

export type SessaoApi = {
  id: string;
  treino_id: string;
  data: string;
  iniciado_em: string;
  concluido_em: string | null;
};

/** Última sessão concluída em que o exercício foi feito: dados crus para a sugestão de carga. */
export type UltimaSessaoApi = {
  sessao_id: string;
  data: string;
  concluido_em: string;
  series: SerieFeitaApi[];
};

/** A meta que está valendo: a Meta 1 até bater o peso ou passar o prazo, depois a Meta 2. */
export type MetaAtivaApi = {
  meta: 1 | 2;
  alvo_kg: number;
  /** Prazo da Meta 1; a Meta 2 não tem prazo fixo. */
  data_alvo: string | null;
};

export type HojeApi = {
  data: string;
  /** 0 = domingo ... 6 = sábado. */
  dia_semana: number;
  perfil: PerfilApi;
  refeicoes: RefeicaoDoDiaApi[];
  dia: DiaApi;
  treino_do_dia: TreinoApi | null;
  /** Todas as fichas, para os chips A, B, C e D. */
  treinos: TreinoApi[];
  /** Pesagem mais recente de qualquer origem (a da tela Hoje inclusive). */
  peso_atual: PesagemApi | null;
  meta_ativa: MetaAtivaApi;
  /** Sugestão de ajuste de calorias esperando decisão (no máximo uma). */
  ajuste_pendente: AjusteApi | null;
  aviso_academia: string | null;
};

export type DietaApi = {
  perfil: PerfilApi;
  refeicoes: RefeicaoApi[];
  ajustes_aplicados: AjusteApi[];
};

/** Sessão concluída, com as séries gravadas e o resumo que o Concluir devolveu. */
export type SessaoConcluidaApi = SessaoApi & { series: SerieApi[]; resumo: ResumoSessaoApi };

export type FichaApi = {
  treino: TreinoApi;
  treinos: TreinoApi[];
  /** Sessão aberta de hoje, se existir, com as séries já gravadas. */
  sessao_aberta: (SessaoApi & { series: SerieApi[] }) | null;
  /** Sessão deste treino já concluída hoje: a tela mostra o resumo e trava os campos. */
  sessao_concluida_hoje: SessaoConcluidaApi | null;
  exercicios: (ExercicioApi & { ultima_sessao: UltimaSessaoApi | null })[];
};

export type AbrirSessaoApi = SessaoApi & { reaproveitada: boolean; series: SerieApi[] };

export type ResumoSessaoApi = {
  sessao_id: string;
  treino: { letra: string; nome: string };
  concluido_em: string;
  duracao_min: number;
  series_feitas: number;
  series_previstas: number;
  /** Soma de carga × reps das séries concluídas. */
  volume_kg: number;
  /** Carga acima de tudo o que já foi concluído antes no exercício (sem histórico não há recorde). */
  recordes: { exercicio_id: string; nome: string; carga_kg: number; anterior_kg: number }[];
};

export type HistoricoExercicioApi = {
  exercicio: ExercicioApi;
  /** Da mais recente para a mais antiga. */
  sessoes: {
    sessao_id: string;
    data: string;
    series: SerieFeitaApi[];
    melhor_carga_kg: number;
    volume_kg: number;
  }[];
};

export type ProgressoApi = {
  perfil: PerfilApi;
  meta_ativa: MetaAtivaApi;
  /** Da mais antiga para a mais nova. */
  pesagens: PesagemApi[];
  medidas: MedidaApi[];
  ajustes: AjusteApi[];
};

export type CriarPesagemApi = { pesagem: PesagemApi; substituida: PesagemApi | null };
