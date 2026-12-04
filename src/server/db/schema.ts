import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";
import { categoriasSessao, turnos } from "../../lib/estudos";
import type { AcaoMeta } from "../../lib/assistente";
import type { ItemRefeicao } from "../../lib/meta-api";
import type { Avaliacao, BlocosPlanoAjustes, Recrutamento } from "../../lib/plano";
import { precosRecurso, tiposAvaliacaoRoadmap, tiposPortao } from "../../lib/roadmap";
import {
  areaIds,
  assessmentKinds,
  chavesRefeicao,
  coresDestaque,
  LIMITES_AJUSTE,
  letrasTreino,
  modosCard,
  origensCard,
  origensPesagem,
  repeticoes,
  resultadosCard,
  statusAjuste,
  temas,
  tiposAjuste,
  type AreaId as AreaIdDominio,
  type HorariosEstudo,
} from "../../lib/dominio";

export type { AreaId, HorarioEstudo, HorariosEstudo } from "../../lib/dominio";

const tz = { withTimezone: true, mode: "date" } as const;
const criadoEm = () => timestamp("created_at", tz).notNull().defaultNow();
const atualizadoEm = () =>
  timestamp("updated_at", tz)
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
const dono = () =>
  text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

/** Condição `coluna IN (...)` para os `check` de colunas de texto com valores fixos do domínio. */
const noConjunto = (coluna: AnyPgColumn, valores: readonly string[]) =>
  sql`${coluna} IN (${sql.join(
    valores.map((v) => sql.raw(`'${v}'`)),
    sql`, `,
  )})`;

// ---------------------------------------------------------------- Auth.js

export const users = pgTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("email_verified", tz),
  image: text("image"),
  createdAt: criadoEm(),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", tz).notNull(),
});

// ---------------------------------------------------------------- Áreas (fixas, por seed)

export const areaEnum = pgEnum("area_id", areaIds);

export const areas = pgTable("areas", {
  id: areaEnum("id").primaryKey(),
  nome: text("nome").notNull(),
  cor: text("cor").notNull(),
  fundo: text("fundo").notNull(),
  texto: text("texto").notNull(),
  ordem: smallint("ordem").notNull(),
});

// ---------------------------------------------------------------- Agenda

export const subjects = pgTable(
  "subjects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    nome: text("nome").notNull(),
    sigla: text("sigla").notNull(),
    professor: text("professor"),
    sala: text("sala"),
    limiteFaltas: smallint("limite_faltas").notNull().default(0),
    createdAt: criadoEm(),
    updatedAt: atualizadoEm(),
  },
  (t) => [index("subjects_user_idx").on(t.userId)],
);

/**
 * Compromisso único ou recorrente. `inicio` é o instante (UTC) da primeira ocorrência;
 * a hora local dela, no fuso `fuso`, vale para todas as repetições.
 * Recorrência semanal: `diasSemana` (0 = domingo ... 6 = sábado) entre `repeteDesde` e `repeteAte`.
 */
export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    titulo: text("titulo").notNull(),
    areaId: areaEnum("area_id").notNull(),
    subjectId: uuid("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    local: text("local"),
    notas: text("notas"),
    inicio: timestamp("inicio", tz).notNull(),
    duracaoMin: integer("duracao_min").notNull(),
    diaInteiro: boolean("dia_inteiro").notNull().default(false),
    fuso: text("fuso").notNull().default("America/Sao_Paulo"),
    diasSemana: smallint("dias_semana").array(),
    repeteDesde: date("repete_desde"),
    repeteAte: date("repete_ate"),
    lembrarMin: integer("lembrar_min"),
    /** Sessão semanal de uma trilha sem datas (Segurança): o compromisso é o horário dela. */
    trackId: uuid("track_id").references(() => studyTracks.id, { onDelete: "set null" }),
    createdAt: criadoEm(),
    updatedAt: atualizadoEm(),
  },
  (t) => [index("events_user_inicio_idx").on(t.userId, t.inicio)],
);

export const exceptionKindEnum = pgEnum("exception_kind", ["cancelada", "movida"]);

/** Uma ocorrência específica cancelada (feriado) ou movida (academia trocada num dia só). */
export const eventExceptions = pgTable(
  "event_exceptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    data: date("data").notNull(),
    tipo: exceptionKindEnum("tipo").notNull(),
    novoInicio: timestamp("novo_inicio", tz),
    novaDuracaoMin: integer("nova_duracao_min"),
    motivo: text("motivo"),
    createdAt: criadoEm(),
  },
  (t) => [uniqueIndex("event_exceptions_event_data_uq").on(t.eventId, t.data)],
);

export const absences = pgTable(
  "absences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    data: date("data").notNull(),
    quantidade: smallint("quantidade").notNull().default(1),
    nota: text("nota"),
    createdAt: criadoEm(),
  },
  (t) => [uniqueIndex("absences_subject_data_uq").on(t.subjectId, t.data)],
);

export const assessmentKindEnum = pgEnum("assessment_kind", assessmentKinds);

export const assessments = pgTable(
  "assessments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    tipo: assessmentKindEnum("tipo").notNull(),
    titulo: text("titulo").notNull(),
    subjectId: uuid("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    entregaEm: timestamp("entrega_em", tz).notNull(),
    peso: numeric("peso", { precision: 5, scale: 2, mode: "number" }),
    nota: numeric("nota", { precision: 5, scale: 2, mode: "number" }),
    anotacoes: text("anotacoes"),
    concluidaEm: timestamp("concluida_em", tz),
    lembrarMin: integer("lembrar_min"),
    createdAt: criadoEm(),
    updatedAt: atualizadoEm(),
  },
  (t) => [index("assessments_user_entrega_idx").on(t.userId, t.entregaEm)],
);

export const checklistItems = pgTable(
  "checklist_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    assessmentId: uuid("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    texto: text("texto").notNull(),
    feito: boolean("feito").notNull().default(false),
    posicao: integer("posicao").notNull().default(0),
    createdAt: criadoEm(),
  },
  (t) => [index("checklist_assessment_idx").on(t.assessmentId)],
);

// ---------------------------------------------------------------- Estudos

export type FaseTrilha = {
  id: number;
  nome: string;
  curto: string;
  prova: string;
  /** Trilhas sem datas: o que a fase cobre, onde praticar e quando ela está consolidada. */
  temas?: string[];
  praticas?: string[];
  consolidada?: string;
};
export type MarcoTrilha = { data: string; titulo: string; fase: number; prova?: boolean };

export const studyTracks = pgTable(
  "study_tracks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    slug: text("slug").notNull(),
    nome: text("nome").notNull(),
    inicio: date("inicio").notNull(),
    /** Sem fim: a trilha não tem prazo e avança por fase (`faseAtual`). */
    fim: date("fim"),
    fases: jsonb("fases").$type<FaseTrilha[]>().notNull().default([]),
    marcos: jsonb("marcos").$type<MarcoTrilha[]>().notNull().default([]),
    /** Trilha sem datas: a fase em estudo, que só avança quando a anterior está consolidada. */
    faseAtual: smallint("fase_atual"),
    createdAt: criadoEm(),
  },
  (t) => [uniqueIndex("study_tracks_user_slug_uq").on(t.userId, t.slug)],
);

export const studyWeeks = pgTable(
  "study_weeks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trackId: uuid("track_id")
      .notNull()
      .references(() => studyTracks.id, { onDelete: "cascade" }),
    numero: smallint("numero").notNull(),
    inicio: date("inicio").notNull(),
    fase: smallint("fase").notNull(),
    tema: text("tema").notNull(),
    parte: text("parte").notNull().default(""),
  },
  (t) => [uniqueIndex("study_weeks_track_numero_uq").on(t.trackId, t.numero)],
);

export const sessionStatusEnum = pgEnum("study_session_status", ["pendente", "feita"]);
export const sessionShiftEnum = pgEnum("study_session_shift", turnos);
export const sessionKindEnum = pgEnum("study_session_kind", categoriasSessao);

export const studySessions = pgTable(
  "study_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    trackId: uuid("track_id")
      .notNull()
      .references(() => studyTracks.id, { onDelete: "cascade" }),
    weekId: uuid("week_id")
      .notNull()
      .references(() => studyWeeks.id, { onDelete: "cascade" }),
    data: date("data").notNull(),
    /** Manhã, tarde ou noite: o horário vem de Ajustes pela chave `<dia>-<turno>`. */
    turno: sessionShiftEnum("turno").notNull().default("manha"),
    categoria: sessionKindEnum("categoria").notNull().default("conteudo"),
    /** Estudo que acontece de propósito dentro de outro compromisso (a manhã, durante o estágio). */
    permiteSobreposicao: boolean("permite_sobreposicao").notNull().default(false),
    tipo: text("tipo").notNull(),
    conteudo: text("conteudo").notNull(),
    status: sessionStatusEnum("status").notNull().default("pendente"),
    /** Horário próprio (HH:MM) quando a sessão foi movida; sem ele, vale o horário do dia em Ajustes. */
    horaInicio: text("hora_inicio"),
    feitaEm: timestamp("feita_em", tz),
    updatedAt: atualizadoEm(),
  },
  (t) => [
    uniqueIndex("study_sessions_track_data_turno_uq").on(t.trackId, t.data, t.turno),
    // O pentágono do dia soma as sessões feitas num intervalo de `feita_em` de um usuário.
    index("study_sessions_user_feita_idx").on(t.userId, t.feitaEm),
  ],
);

/** Revisão de sexta de uma semana: etapas do roteiro feitas, nota de 0 a 10 e pontos fracos. */
export const studyReviews = pgTable(
  "study_reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    weekId: uuid("week_id")
      .notNull()
      .references(() => studyWeeks.id, { onDelete: "cascade" }),
    etapas: jsonb("etapas").$type<boolean[]>().notNull().default([false, false, false, false]),
    nota: smallint("nota"),
    pontosFracos: text("pontos_fracos"),
    createdAt: criadoEm(),
    updatedAt: atualizadoEm(),
  },
  (t) => [uniqueIndex("study_reviews_user_week_uq").on(t.userId, t.weekId)],
);

export const errorOriginEnum = pgEnum("study_error_origin", ["revisao_semanal", "pratica"]);

/** Caderno de erros: cada erro volta para a revisão espaçada de domingo em `revisarEm`. */
export const studyErrors = pgTable(
  "study_errors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    data: date("data").notNull(),
    tema: text("tema").notNull(),
    errei: text("errei").notNull(),
    correto: text("correto").notNull(),
    revisarEm: date("revisar_em").notNull(),
    origem: errorOriginEnum("origem"),
    sessionId: uuid("session_id").references(() => studySessions.id, { onDelete: "set null" }),
    /** Quantas vezes errou de novo na revisão de domingo. */
    reincidencias: smallint("reincidencias").notNull().default(0),
    /** Acertou na revisão: sai da lista. */
    resolvidoEm: timestamp("resolvido_em", tz),
    createdAt: criadoEm(),
    updatedAt: atualizadoEm(),
  },
  (t) => [index("study_errors_user_revisar_idx").on(t.userId, t.revisarEm)],
);

// ---------------------------------------------------------------- Flashcards

export const cardOriginEnum = pgEnum("flashcard_origin", origensCard);
export const cardResultEnum = pgEnum("flashcard_result", resultadosCard);
export const cardModeEnum = pgEnum("flashcard_mode", modosCard);

/**
 * Acervo de flashcards. Nada aqui é apagado ou escondido por revisar: o card só sai se o
 * usuário apagar. `chave` é o id do JSON importado (ex.: cka-arq-001).
 */
export const flashcards = pgTable(
  "flashcards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    chave: text("chave").notNull(),
    trilha: text("trilha").notNull(),
    tema: text("tema").notNull(),
    frente: text("frente").notNull(),
    verso: text("verso").notNull(),
    codigo: text("codigo"),
    origem: cardOriginEnum("origem").notNull(),
    /** Data que veio no JSON (`criado_em`). */
    criadoEm: date("criado_em").notNull(),
    caixa: smallint("caixa").notNull().default(1),
    /** Próxima revisão na sessão do dia. Sem data: card novo, nunca revisado. */
    proximaEm: date("proxima_em"),
    suspenso: boolean("suspenso").notNull().default(false),
    acertos: integer("acertos").notNull().default(0),
    erros: integer("erros").notNull().default(0),
    createdAt: criadoEm(),
    updatedAt: atualizadoEm(),
  },
  (t) => [uniqueIndex("flashcards_user_chave_uq").on(t.userId, t.chave)],
);

/** Cada resposta dada. O id vem do aparelho: reenviar da fila offline não grava de novo. */
export const flashcardAnswers = pgTable(
  "flashcard_answers",
  {
    id: uuid("id").primaryKey(),
    userId: dono(),
    cardId: uuid("card_id")
      .notNull()
      .references(() => flashcards.id, { onDelete: "cascade" }),
    /** Dia local em que respondeu (vale para o agendamento, mesmo sincronizando depois). */
    data: date("data").notNull(),
    respondidaEm: timestamp("respondida_em", tz).notNull(),
    resultado: cardResultEnum("resultado").notNull(),
    modo: cardModeEnum("modo").notNull(),
    caixaAntes: smallint("caixa_antes").notNull(),
    caixaDepois: smallint("caixa_depois").notNull(),
    createdAt: criadoEm(),
  },
  (t) => [index("flashcard_answers_user_data_idx").on(t.userId, t.data)],
);

// ---------------------------------------------------------------- Roadmap das trilhas

/**
 * Catálogo do Roadmap: igual para todos os usuários e regravado pelo seed a cada deploy.
 * O progresso de cada um fica em roadmap_requirement_progress e roadmap_practice_progress.
 */
export const roadmapTrails = pgTable("roadmap_trails", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  nome: text("nome").notNull(),
  subtitulo: text("subtitulo"),
  /** Ícone do card do próximo portão ("pentagono" ou "escudo"). */
  icone: text("icone").notNull().default("pentagono"),
  /** Título grande da página, o parágrafo abaixo dele e os números do cabeçalho. */
  titulo: text("titulo").notNull(),
  sobre: text("sobre").notNull(),
  numeros: jsonb("numeros").$type<string[]>().notNull().default([]),
  inicio: date("inicio").notNull(),
  /** Estação inicial do mapa (ex.: "Semana zero", "Começo"). */
  rotuloInicio: text("rotulo_inicio").notNull().default("Começo"),
  /** Estação final do mapa (ex.: "Primeira vaga") e a nota dela. */
  meta: text("meta").notNull(),
  metaNota: text("meta_nota"),
  createdAt: criadoEm(),
});

/** Períodos em que a trilha para (ex.: a Segurança pausa nas retas finais das provas da DevOps). */
export const roadmapBreaks = pgTable(
  "roadmap_breaks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trailId: uuid("trail_id")
      .notNull()
      .references(() => roadmapTrails.id, { onDelete: "cascade" }),
    posicao: smallint("posicao").notNull(),
    rotulo: text("rotulo").notNull(),
    inicio: date("inicio").notNull(),
    fim: date("fim").notNull(),
    /** Cor da fase da outra trilha que motiva a pausa. */
    cor: text("cor").notNull(),
    trilhaLigadaId: uuid("trilha_ligada_id").references(() => roadmapTrails.id, {
      onDelete: "set null",
    }),
  },
  (t) => [uniqueIndex("roadmap_breaks_trail_posicao_uq").on(t.trailId, t.posicao)],
);

export const portaoEnum = pgEnum("roadmap_gate_kind", tiposPortao);
export const precoRecursoEnum = pgEnum("roadmap_pricing", precosRecurso);
export const avaliacaoRoadmapEnum = pgEnum("roadmap_assessment_kind", tiposAvaliacaoRoadmap);

export const roadmapPhases = pgTable(
  "roadmap_phases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trailId: uuid("trail_id")
      .notNull()
      .references(() => roadmapTrails.id, { onDelete: "cascade" }),
    posicao: smallint("posicao").notNull(),
    slug: text("slug").notNull(),
    nome: text("nome").notNull(),
    curto: text("curto").notNull(),
    semanas: text("semanas").notNull(),
    inicio: date("inicio").notNull(),
    fim: date("fim").notNull(),
    /** Cores da fase (marca, texto e fundo suave). O modo escuro deriva destas três no CSS. */
    cor: text("cor").notNull(),
    corTexto: text("cor_texto").notNull(),
    corSuave: text("cor_suave").notNull(),
    portao: text("portao").notNull(),
    portaoNome: text("portao_nome").notNull(),
    portaoData: date("portao_data").notNull(),
    portaoFormato: text("portao_formato").notNull(),
    portaoTipo: portaoEnum("portao_tipo").notNull(),
    custo: text("custo"),
    dica: text("dica"),
    dominiosTitulo: text("dominios_titulo").notNull(),
  },
  (t) => [uniqueIndex("roadmap_phases_trail_posicao_uq").on(t.trailId, t.posicao)],
);

const daFase = () =>
  uuid("phase_id")
    .notNull()
    .references(() => roadmapPhases.id, { onDelete: "cascade" });

export const roadmapDomains = pgTable(
  "roadmap_domains",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    phaseId: daFase(),
    posicao: smallint("posicao").notNull(),
    rotulo: text("rotulo").notNull(),
    /** Peso oficial na prova (%). Nulo quando a prova não publica pesos. */
    peso: smallint("peso"),
  },
  (t) => [uniqueIndex("roadmap_domains_phase_posicao_uq").on(t.phaseId, t.posicao)],
);

export const roadmapRequirements = pgTable(
  "roadmap_requirements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    phaseId: daFase(),
    posicao: smallint("posicao").notNull(),
    rotulo: text("rotulo").notNull(),
  },
  (t) => [uniqueIndex("roadmap_requirements_phase_posicao_uq").on(t.phaseId, t.posicao)],
);

export const roadmapResources = pgTable(
  "roadmap_resources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    phaseId: daFase(),
    posicao: smallint("posicao").notNull(),
    titulo: text("titulo").notNull(),
    fornecedor: text("fornecedor").notNull(),
    preco: precoRecursoEnum("preco").notNull(),
    precoTexto: text("preco_texto").notNull(),
    idioma: text("idioma").notNull(),
    nota: text("nota").notNull(),
    url: text("url").notNull(),
  },
  (t) => [uniqueIndex("roadmap_resources_phase_posicao_uq").on(t.phaseId, t.posicao)],
);

export const roadmapAssessments = pgTable(
  "roadmap_assessments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    phaseId: daFase(),
    posicao: smallint("posicao").notNull(),
    /** Nula quando a prova é opcional e ainda sem data. */
    data: date("data"),
    tipo: avaliacaoRoadmapEnum("tipo").notNull(),
    titulo: text("titulo").notNull(),
    formato: text("formato").notNull(),
    precoTexto: text("preco_texto").notNull(),
    nota: text("nota").notNull(),
    opcional: boolean("opcional").notNull().default(false),
  },
  (t) => [uniqueIndex("roadmap_assessments_phase_posicao_uq").on(t.phaseId, t.posicao)],
);

export const roadmapPractice = pgTable(
  "roadmap_practice",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    phaseId: daFase(),
    posicao: smallint("posicao").notNull(),
    titulo: text("titulo").notNull(),
    cadencia: text("cadencia").notNull(),
    meta: smallint("meta").notNull(),
    /** De onde o contador soma sozinho (FontePratica em lib/roadmap). Nulo: só o "+". */
    fonte: text("fonte"),
  },
  (t) => [uniqueIndex("roadmap_practice_phase_posicao_uq").on(t.phaseId, t.posicao)],
);

export const roadmapRequirementProgress = pgTable(
  "roadmap_requirement_progress",
  {
    userId: dono(),
    requirementId: uuid("requirement_id")
      .notNull()
      .references(() => roadmapRequirements.id, { onDelete: "cascade" }),
    feito: boolean("feito").notNull().default(false),
    feitoEm: timestamp("feito_em", tz),
  },
  (t) => [primaryKey({ columns: [t.userId, t.requirementId] })],
);

export const roadmapPracticeProgress = pgTable(
  "roadmap_practice_progress",
  {
    userId: dono(),
    practiceId: uuid("practice_id")
      .notNull()
      .references(() => roadmapPractice.id, { onDelete: "cascade" }),
    /** Só o que foi marcado no "+"; o automático é contado na hora da leitura. */
    contagem: integer("contagem").notNull().default(0),
    updatedAt: atualizadoEm(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.practiceId] })],
);

// ---------------------------------------------------------------- Lembretes e avisos

export const repeatEnum = pgEnum("reminder_repeat", repeticoes);

export const reminders = pgTable(
  "reminders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    texto: text("texto").notNull(),
    quando: timestamp("quando", tz).notNull(),
    repetir: repeatEnum("repetir").notNull().default("nunca"),
    areaId: areaEnum("area_id"),
    concluido: boolean("concluido").notNull().default(false),
    concluidoEm: timestamp("concluido_em", tz),
    createdAt: criadoEm(),
    updatedAt: atualizadoEm(),
  },
  (t) => [index("reminders_user_quando_idx").on(t.userId, t.quando)],
);

export const notificationTargetEnum = pgEnum("notification_target", [
  "evento",
  "avaliacao",
  "sessao",
  "lembrete",
  "bloco",
  "folga",
  "meta",
]);
export const notificationStatusEnum = pgEnum("notification_status", [
  "agendada",
  "enviada",
  "cancelada",
  "falhou",
]);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    alvoTipo: notificationTargetEnum("alvo_tipo").notNull(),
    alvoId: text("alvo_id").notNull(),
    ocorrencia: date("ocorrencia"),
    enviarEm: timestamp("enviar_em", tz).notNull(),
    titulo: text("titulo").notNull(),
    corpo: text("corpo"),
    qstashMessageId: text("qstash_message_id"),
    status: notificationStatusEnum("status").notNull().default("agendada"),
    createdAt: criadoEm(),
    updatedAt: atualizadoEm(),
  },
  (t) => [
    index("notifications_status_enviar_idx").on(t.status, t.enviarEm),
    uniqueIndex("notifications_alvo_uq").on(t.userId, t.alvoTipo, t.alvoId, t.enviarEm),
  ],
);

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: dono(),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  aparelho: text("aparelho"),
  createdAt: criadoEm(),
});

// ---------------------------------------------------------------- Ajustes

export const settings = pgTable(
  "settings",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    fuso: text("fuso").notNull().default("America/Sao_Paulo"),
    avisoMin: integer("aviso_min").notNull().default(10),
    periodoInicio: date("periodo_inicio"),
    periodoFim: date("periodo_fim"),
    horariosEstudo: jsonb("horarios_estudo").$type<HorariosEstudo>(),
    /** Quantos cards a sessão do dia mostra. */
    limiteCards: smallint("limite_cards").notNull().default(20),
    /** Quando o seed da rotina pessoal rodou: evita recriar o que o usuário apagou. */
    rotinaSemeadaEm: timestamp("rotina_semeada_em", tz),
    /** Fim da primeira abertura do plano AI Engineer; nulo até lá. */
    planoIniciadoEm: timestamp("plano_iniciado_em", tz),
    /** Quando a migração de dados do plano rodou (uma vez por usuário). */
    planoMigradoEm: timestamp("plano_migrado_em", tz),
    /** Horários e durações dos blocos de estudo; nulo usa os padrões do app. */
    blocosPlano: jsonb("blocos_plano").$type<BlocosPlanoAjustes>(),
    /** Hora (HH:MM) da pergunta "Hoje tem folga no estágio?". */
    perguntaFolga: text("pergunta_folga").notNull().default("07:40"),
    /** Minutos de antecedência do aviso de cada bloco. */
    avisoBlocosMin: integer("aviso_blocos_min").notNull().default(5),
    areasNoFeed: areaEnum("areas_no_feed")
      .array()
      .notNull()
      .default(sql`ARRAY['aulas','provas','estudos','estagio','pessoal']::area_id[]`),
    tema: text("tema").notNull().default("auto"),
    /** Sem uso desde o Pentagon Glass; a coluna sai do banco no plano 2 (migrations rodam antes do código novo). */
    movimentoFundo: boolean("movimento_fundo").notNull().default(true),
    corDestaque: text("cor_destaque").notNull().default("azul"),
    /** Minutos de estudo que fecham o eixo Estudos do pentágono no dia. */
    metaEstudoMin: smallint("meta_estudo_min").notNull().default(120),
    notifMeta: boolean("notif_meta").notNull().default(true),
    notifProvas3d: boolean("notif_provas_3d").notNull().default(true),
    silencioAula: boolean("silencio_aula").notNull().default(false),
    assistenteAtalho: boolean("assistente_atalho").notNull().default(true),
    assistenteMostrarFeito: boolean("assistente_mostrar_feito").notNull().default(true),
    /** Quando o seed da Meta rodou (uma vez por usuário que recebe o conteúdo pessoal). */
    metaSemeadaEm: timestamp("meta_semeada_em", tz),
    /** Aviso único da Meta Hoje: a Academia antiga foi mantida porque o usuário a tinha alterado. */
    metaAvisoAcademia: text("meta_aviso_academia"),
    updatedAt: atualizadoEm(),
  },
  (t) => [
    check("settings_tema", noConjunto(t.tema, temas)),
    check("settings_cor_destaque", noConjunto(t.corDestaque, coresDestaque)),
    check("settings_meta_estudo_min", sql`${t.metaEstudoMin} BETWEEN 15 AND 600`),
  ],
);

/** Feriado: cancela as ocorrências das áreas escolhidas naquele dia (por padrão, aulas e estágio). */
export const holidays = pgTable(
  "holidays",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    data: date("data").notNull(),
    nome: text("nome").notNull(),
    areasCanceladas: areaEnum("areas_canceladas")
      .array()
      .notNull()
      .default(sql`ARRAY['aulas','estagio']::area_id[]`),
    createdAt: criadoEm(),
  },
  (t) => [uniqueIndex("holidays_user_data_uq").on(t.userId, t.data)],
);

export const calendarTokens = pgTable("calendar_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: dono(),
  token: text("token").notNull().unique(),
  createdAt: criadoEm(),
  revogadoEm: timestamp("revogado_em", tz),
});

// ---------------------------------------------------------------- Assistente de voz

export const tiposDeResposta = ["pendente", "acoes", "consulta", "fora_do_escopo", "erro"] as const;
export const assistantReplyEnum = pgEnum("assistant_reply", tiposDeResposta);

/** Janela que a IA escolheu para uma consulta; a resposta é montada pelo app a partir dela. */
export type JanelaConsulta = {
  de: string;
  ate: string;
  horaInicio: string | null;
  horaFim: string | null;
  areas: AreaIdDominio[] | null;
};

/** Consulta ao plano de estudos: o texto já montado pelo app, uma resposta por pergunta feita. */
export type ConsultaDoPlano = { plano: string[] };

/** Ferramenta que falhou (a mensagem é a do próprio app: validação, item não encontrado...). */
export type FalhaDoAssistente = { ferramenta: string; mensagem: string };

/** Uma execução do assistente: o pedido, o tipo de resposta e o custo em tokens. */
export const assistantRuns = pgTable(
  "assistant_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    texto: text("texto").notNull(),
    tipo: assistantReplyEnum("tipo").notNull().default("pendente"),
    /** Resumo curto da IA. Fica só no registro: a tela nunca o mostra. */
    resumo: text("resumo"),
    /** O pedido tinha uma parte fora do escopo, que foi ignorada. */
    ignorouParte: boolean("ignorou_parte").notNull().default(false),
    consulta: jsonb("consulta").$type<JanelaConsulta | ConsultaDoPlano>(),
    falhas: jsonb("falhas").$type<FalhaDoAssistente[]>().notNull().default([]),
    modelo: text("modelo").notNull(),
    tokensEntrada: integer("tokens_entrada").notNull().default(0),
    tokensSaida: integer("tokens_saida").notNull().default(0),
    tokensCacheEscrita: integer("tokens_cache_escrita").notNull().default(0),
    tokensCacheLeitura: integer("tokens_cache_leitura").notNull().default(0),
    createdAt: criadoEm(),
  },
  (t) => [index("assistant_runs_user_criado_idx").on(t.userId, t.createdAt)],
);

export const assistantActionKindEnum = pgEnum("assistant_action_kind", [
  "alterado",
  "criado",
  "concluido",
  "apagado",
]);
export const assistantActionStatusEnum = pgEnum("assistant_action_status", [
  "feita",
  "proposta",
  "desfeita",
  "descartada",
]);

/** Item que a ação tocou (cada um sabe se desfazer). */
export const entidadesDoAssistente = [
  "evento",
  "excecao",
  "lembrete",
  "sessao",
  "avaliacao",
  "falta",
  "item_plano",
  // Meta: cada ferramenta de voz grava a linha que mexeu (o desfazer volta a ela).
  "meta_refeicao_log",
  "meta_dia",
  "meta_serie",
  "meta_pesagem",
  "meta_sessao",
] as const;
export const assistantEntityEnum = pgEnum("assistant_entity", entidadesDoAssistente);

/** Como o cartão descreve a mudança (montado pelo app a partir do banco, nunca do texto da IA). */
export type DescricaoDaAcao = {
  areaId: AreaIdDominio | null;
  titulo: string;
  campos: { rotulo: string; antes: string | null; depois: string | null }[];
  /** Só nas ações da Meta: dá o tile, o resumo e o link do painel. */
  meta?: AcaoMeta;
};

export type ConflitoDaAcao = {
  titulo: string;
  horario: string;
  origem: "evento" | "sessao" | "bloco" | "marco" | "feriado";
  id: string;
  /** Data original da ocorrência (a que a exceção usa) e o dia em que ela acontece de fato. */
  data: string;
  dia: string;
  /** Sugestão de correção (hora local HH:MM). Só acontece se o usuário tocar no botão. */
  sugestao: string | null;
};

export const assistantActions = pgTable(
  "assistant_actions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    runId: uuid("run_id")
      .notNull()
      .references(() => assistantRuns.id, { onDelete: "cascade" }),
    userId: dono(),
    ordem: smallint("ordem").notNull(),
    tipo: assistantActionKindEnum("tipo").notNull(),
    status: assistantActionStatusEnum("status").notNull().default("feita"),
    entidade: assistantEntityEnum("entidade").notNull(),
    entidadeId: text("entidade_id").notNull(),
    antes: jsonb("antes").$type<Record<string, unknown> | null>(),
    depois: jsonb("depois").$type<Record<string, unknown> | null>(),
    descricao: jsonb("descricao").$type<DescricaoDaAcao>().notNull(),
    conflitos: jsonb("conflitos").$type<ConflitoDaAcao[]>().notNull().default([]),
    /** O que o usuário decidiu sobre os conflitos: manter como está ou aplicar a sugestão. */
    conflitoDecisao: text("conflito_decisao"),
    createdAt: criadoEm(),
    atualizadaEm: timestamp("atualizada_em", tz),
  },
  (t) => [index("assistant_actions_run_idx").on(t.runId, t.ordem)],
);

// ---------------------------------------------------------------- Plano AI Engineer

export const acoesDoPlano = ["concluido", "desfeito", "inicio_marcado"] as const;
export const origensDoPlano = ["tela", "voz", "inicio"] as const;
export const gruposDeCheck = ["etapas", "antes", "entrega", "recrutamento"] as const;
export const tiposDeArquivamento = [
  "trilha_estudo",
  "roadmap",
  "cards",
  "evento",
  "erros",
] as const;

export const planoAcaoEnum = pgEnum("plano_acao", acoesDoPlano);
export const planoOrigemEnum = pgEnum("plano_origem", origensDoPlano);
export const planoGrupoCheckEnum = pgEnum("plano_grupo_check", gruposDeCheck);
export const arquivamentoTipoEnum = pgEnum("arquivamento_tipo", tiposDeArquivamento);

// Catálogo global, regravado a cada deploy por semearCatalogoPlano. Nunca apaga: o item que sai do
// seed fica com `ativo = false` e o progresso dele continua guardado.

export const planoTrilhas = pgTable("plano_trilhas", {
  slug: text("slug").primaryKey(),
  nome: text("nome").notNull(),
  bloco: text("bloco").notNull(),
  posicao: smallint("posicao").notNull(),
});

export const planoFases = pgTable("plano_fases", {
  numero: smallint("numero").primaryKey(),
  nome: text("nome").notNull(),
  /** Ordem de exibição (não segue o número). */
  posicao: smallint("posicao").notNull(),
});

export const planoItens = pgTable("plano_itens", {
  codigo: text("codigo").primaryKey(),
  trilha: text("trilha").notNull(),
  fase: smallint("fase"),
  /** Ordem dentro da trilha. */
  posicao: smallint("posicao").notNull(),
  titulo: text("titulo").notNull(),
  estudar: text("estudar"),
  recurso: text("recurso"),
  criterio: text("criterio").notNull(),
  horas: numeric("horas", { precision: 4, scale: 1, mode: "number" }).notNull(),
  requisitos: text("requisitos")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  avaliacao: jsonb("avaliacao").$type<Avaliacao>(),
  antesDeComecar: text("antes_de_comecar")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  etapas: text("etapas")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  entrega: boolean("entrega").notNull().default(false),
  opcional: boolean("opcional").notNull().default(false),
  ativo: boolean("ativo").notNull().default(true),
});

/** Linha única (id 1): versão do seed, padrão de entrega e recrutamento, sempre lidos inteiros. */
export const planoCatalogo = pgTable(
  "plano_catalogo",
  {
    id: smallint("id").primaryKey().default(1),
    versao: integer("versao").notNull(),
    padraoEntrega: jsonb("padrao_entrega").$type<string[]>().notNull(),
    recrutamento: jsonb("recrutamento").$type<Recrutamento>().notNull(),
    updatedAt: atualizadoEm(),
  },
  (t) => [check("plano_catalogo_linha_unica", sql`${t.id} = 1`)],
);

// Progresso por usuário, sempre pelo `codigo` (texto) e sem chave estrangeira para o catálogo.

export const planoProgresso = pgTable(
  "plano_progresso",
  {
    userId: dono(),
    codigo: text("codigo").notNull(),
    concluidoEm: timestamp("concluido_em", tz).notNull(),
    notaFinal: smallint("nota_final"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.codigo] })],
);

export const planoHistorico = pgTable(
  "plano_historico",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    codigo: text("codigo").notNull(),
    acao: planoAcaoEnum("acao").notNull(),
    em: timestamp("em", tz).notNull().defaultNow(),
    origem: planoOrigemEnum("origem").notNull(),
  },
  (t) => [index("plano_historico_user_em_idx").on(t.userId, t.em)],
);

export const planoTentativas = pgTable(
  "plano_tentativas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    codigo: text("codigo").notNull(),
    nota: smallint("nota").notNull(),
    aprovada: boolean("aprovada").notNull(),
    feitaEm: timestamp("feita_em", tz).notNull().defaultNow(),
  },
  (t) => [
    index("plano_tentativas_user_codigo_idx").on(t.userId, t.codigo),
    check("plano_tentativas_nota", sql`${t.nota} BETWEEN 0 AND 100`),
  ],
);

export const planoChecks = pgTable(
  "plano_checks",
  {
    userId: dono(),
    /** Código do item, ou "recrutamento" no grupo recrutamento. */
    codigo: text("codigo").notNull(),
    grupo: planoGrupoCheckEnum("grupo").notNull(),
    indice: smallint("indice").notNull(),
    feito: boolean("feito").notNull().default(false),
    feitoEm: timestamp("feito_em", tz),
  },
  (t) => [primaryKey({ columns: [t.userId, t.codigo, t.grupo, t.indice] })],
);

export const planoContagens = pgTable(
  "plano_contagens",
  {
    userId: dono(),
    chave: text("chave").notNull(),
    /** Segunda da semana, só para agrupar. */
    semana: date("semana").notNull(),
    contagem: integer("contagem").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.chave, t.semana] })],
);

/** "Fiz este bloco" e a troca manual do dia. */
export const planoBlocos = pgTable(
  "plano_blocos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    data: date("data").notNull(),
    bloco: text("bloco").notNull(),
    /** `item:<codigo>` ou `cards`; nulo segue a regra do bloco. */
    escolha: text("escolha"),
    codigoEstudado: text("codigo_estudado"),
    minutos: smallint("minutos").notNull().default(0),
    feitoEm: timestamp("feito_em", tz),
  },
  (t) => [
    uniqueIndex("plano_blocos_user_data_bloco_uq").on(t.userId, t.data, t.bloco),
    check("plano_blocos_bloco", sql`${t.bloco} IN ('manha', 'teoria', 'projeto')`),
  ],
);

export const planoFolgas = pgTable(
  "plano_folgas",
  {
    userId: dono(),
    data: date("data").notNull(),
    minutos: smallint("minutos").notNull(),
    respondidaEm: timestamp("respondida_em", tz).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.data] }),
    check("plano_folgas_minutos", sql`${t.minutos} IN (0, 60, 120, 180)`),
  ],
);

/** O que o usuário tirou de circulação sem apagar (usada na etapa de arquivamento). */
export const arquivamentos = pgTable(
  "arquivamentos",
  {
    userId: dono(),
    tipo: arquivamentoTipoEnum("tipo").notNull(),
    chave: text("chave").notNull(),
    arquivadoEm: timestamp("arquivado_em", tz).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.tipo, t.chave] })],
);

// ---------------------------------------------------------------- Meta (dieta, treino e peso)

/** Perfil e metas (uma linha por usuário). Os ajustes aplicados somam às metas do plano. */
export const metaPerfil = pgTable(
  "meta_perfil",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    alturaCm: smallint("altura_cm").notNull(),
    pesoInicialKg: numeric("peso_inicial_kg", { precision: 5, scale: 2 }).notNull(),
    dataInicial: date("data_inicial").notNull(),
    meta1Kg: numeric("meta1_kg", { precision: 5, scale: 2 }).notNull(),
    meta1Data: date("meta1_data").notNull(),
    meta2Kg: numeric("meta2_kg", { precision: 5, scale: 2 }).notNull(),
    ritmo2Min: numeric("ritmo2_min", { precision: 3, scale: 2 }).notNull(),
    ritmo2Max: numeric("ritmo2_max", { precision: 3, scale: 2 }).notNull(),
    kcalDia: integer("kcal_dia").notNull(),
    proteinaG: integer("proteina_g").notNull(),
    carboG: integer("carbo_g").notNull(),
    gorduraG: integer("gordura_g").notNull(),
    aguaMl: integer("agua_ml").notNull(),
    creatinaG: smallint("creatina_g").notNull(),
    ajusteKcalAplicado: integer("ajuste_kcal_aplicado").notNull().default(0),
    ajusteCarboAplicado: integer("ajuste_carbo_aplicado").notNull().default(0),
    limiarBaixo: numeric("limiar_baixo", { precision: 3, scale: 2 }).notNull().default("0.25"),
    limiarAlto: numeric("limiar_alto", { precision: 3, scale: 2 }).notNull().default("0.60"),
    kcalSomar: integer("kcal_somar").notNull().default(250),
    kcalTirar: integer("kcal_tirar").notNull().default(200),
    lembretePesagemAtivo: boolean("lembrete_pesagem_ativo").notNull().default(true),
    lembretePesagemHorario: time("lembrete_pesagem_horario").notNull().default("06:30"),
    lembreteCreatinaAtivo: boolean("lembrete_creatina_ativo").notNull().default(true),
    lembreteCreatinaHorario: time("lembrete_creatina_horario").notNull().default("12:30"),
    createdAt: criadoEm(),
    updatedAt: atualizadoEm(),
  },
  (t) => [
    // O total aplicado nunca foge da faixa: um ajuste errado não leva a meta para um valor absurdo.
    check(
      "meta_perfil_ajuste_kcal",
      sql`${t.ajusteKcalAplicado} BETWEEN -${sql.raw(String(LIMITES_AJUSTE.acumuladoKcal))} AND ${sql.raw(String(LIMITES_AJUSTE.acumuladoKcal))}`,
    ),
    check(
      "meta_perfil_ajuste_carbo",
      sql`${t.ajusteCarboAplicado} BETWEEN -${sql.raw(String(LIMITES_AJUSTE.acumuladoCarboG))} AND ${sql.raw(String(LIMITES_AJUSTE.acumuladoCarboG))}`,
    ),
  ],
);

/** Macros por refeição ficam em décimos (kcal inclusive), para o total do dia fechar com a soma. */
export const metaRefeicoes = pgTable(
  "meta_refeicoes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    chave: text("chave").notNull(),
    ordem: smallint("ordem").notNull(),
    nome: text("nome").notNull(),
    horario: time("horario").notNull(),
    itens: jsonb("itens").$type<ItemRefeicao[]>().notNull().default([]),
    kcal: numeric("kcal", { precision: 6, scale: 1 }).notNull(),
    proteinaG: numeric("proteina_g", { precision: 6, scale: 1 }).notNull(),
    carboG: numeric("carbo_g", { precision: 6, scale: 1 }).notNull(),
    gorduraG: numeric("gordura_g", { precision: 6, scale: 1 }).notNull(),
    substituicoes: jsonb("substituicoes").$type<string[]>().notNull().default([]),
    ativo: boolean("ativo").notNull().default(true),
    lembreteAtivo: boolean("lembrete_ativo").notNull().default(true),
    lembreteHorario: time("lembrete_horario"),
    createdAt: criadoEm(),
  },
  (t) => [
    uniqueIndex("meta_refeicoes_user_chave_uq").on(t.userId, t.chave),
    check("meta_refeicoes_chave", noConjunto(t.chave, chavesRefeicao)),
  ],
);

export const metaRefeicaoLog = pgTable(
  "meta_refeicao_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    data: date("data").notNull(),
    refeicaoId: uuid("refeicao_id")
      .notNull()
      .references(() => metaRefeicoes.id, { onDelete: "cascade" }),
    feito: boolean("feito").notNull().default(true),
    marcadoEm: timestamp("marcado_em", tz),
    createdAt: criadoEm(),
  },
  (t) => [
    uniqueIndex("meta_refeicao_log_user_data_refeicao_uq").on(t.userId, t.data, t.refeicaoId),
  ],
);

/** Água, suplementos e peso opcional de um dia. `aguaHistorico` guarda as variações, para desfazer. */
export const metaDia = pgTable(
  "meta_dia",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    data: date("data").notNull(),
    aguaMl: integer("agua_ml").notNull().default(0),
    aguaHistorico: jsonb("agua_historico").$type<number[]>().notNull().default([]),
    creatina: boolean("creatina").notNull().default(false),
    whey: boolean("whey").notNull().default(false),
    pesoOpcionalKg: numeric("peso_opcional_kg", { precision: 5, scale: 2 }),
    createdAt: criadoEm(),
    updatedAt: atualizadoEm(),
  },
  (t) => [
    uniqueIndex("meta_dia_user_data_uq").on(t.userId, t.data),
    check("meta_dia_agua", sql`${t.aguaMl} BETWEEN 0 AND 10000`),
  ],
);

export const metaTreinos = pgTable(
  "meta_treinos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    letra: text("letra").notNull(),
    nome: text("nome").notNull(),
    /** 0 = domingo ... 6 = sábado. */
    diaSemana: smallint("dia_semana").notNull(),
    horarioInicio: time("horario_inicio").notNull(),
    horarioFim: time("horario_fim").notNull(),
    lembreteAtivo: boolean("lembrete_ativo").notNull().default(true),
    createdAt: criadoEm(),
  },
  (t) => [
    uniqueIndex("meta_treinos_user_letra_uq").on(t.userId, t.letra),
    check("meta_treinos_letra", noConjunto(t.letra, letrasTreino)),
    check("meta_treinos_dia", sql`${t.diaSemana} BETWEEN 0 AND 6`),
  ],
);

export const metaExercicios = pgTable(
  "meta_exercicios",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    treinoId: uuid("treino_id")
      .notNull()
      .references(() => metaTreinos.id, { onDelete: "cascade" }),
    ordem: smallint("ordem").notNull(),
    nome: text("nome").notNull(),
    series: smallint("series").notNull(),
    repsMin: smallint("reps_min").notNull(),
    repsMax: smallint("reps_max").notNull(),
    porPerna: boolean("por_perna").notNull().default(false),
    descansoS: smallint("descanso_s").notNull(),
    incrementoKg: numeric("incremento_kg", { precision: 4, scale: 2 }).notNull(),
    variantes: text("variantes")
      .array()
      .notNull()
      .default(sql`ARRAY[]::text[]`),
    /** Outros nomes que a voz entende (ex.: "agacha"). */
    apelidos: text("apelidos")
      .array()
      .notNull()
      .default(sql`ARRAY[]::text[]`),
    /** Inativo: saiu do plano importado, mas tem séries registradas, então fica só no histórico. */
    ativo: boolean("ativo").notNull().default(true),
    createdAt: criadoEm(),
  },
  (t) => [uniqueIndex("meta_exercicios_user_treino_ordem_uq").on(t.userId, t.treinoId, t.ordem)],
);

/** Uma ida à academia. No máximo uma sessão aberta por treino e dia; concluir é um ato explícito. */
export const metaSessoes = pgTable(
  "meta_sessoes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    data: date("data").notNull(),
    // Sem cascade: apagar um treino com sessões tem de falhar (o histórico é do usuário). `no action`
    // confere ao fim do comando, então apagar o usuário inteiro continua levando tudo junto.
    treinoId: uuid("treino_id")
      .notNull()
      .references(() => metaTreinos.id, { onDelete: "no action" }),
    iniciadoEm: timestamp("iniciado_em", tz).notNull().defaultNow(),
    concluidoEm: timestamp("concluido_em", tz),
  },
  (t) => [
    index("meta_sessoes_user_treino_idx").on(t.userId, t.treinoId, t.concluidoEm),
    uniqueIndex("meta_sessoes_aberta_uq")
      .on(t.userId, t.treinoId, t.data)
      .where(sql`${t.concluidoEm} IS NULL`),
  ],
);

/** Uma série. `chaveIdem` vem do cliente: reenviar a mesma chave (fila offline) não duplica. */
export const metaSeriesLog = pgTable(
  "meta_series_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    sessaoId: uuid("sessao_id")
      .notNull()
      .references(() => metaSessoes.id, { onDelete: "cascade" }),
    // Sem cascade, como em `meta_sessoes.treino_id`: exercício com série registrada não se apaga.
    exercicioId: uuid("exercicio_id")
      .notNull()
      .references(() => metaExercicios.id, { onDelete: "no action" }),
    numero: smallint("numero").notNull(),
    cargaKg: numeric("carga_kg", { precision: 6, scale: 2 }).notNull(),
    reps: smallint("reps").notNull(),
    concluida: boolean("concluida").notNull().default(true),
    variante: text("variante"),
    registradoEm: timestamp("registrado_em", tz).notNull().defaultNow(),
    chaveIdem: text("chave_idem").notNull(),
  },
  (t) => [
    uniqueIndex("meta_series_log_user_chave_uq").on(t.userId, t.chaveIdem),
    uniqueIndex("meta_series_log_serie_uq").on(t.userId, t.sessaoId, t.exercicioId, t.numero),
    index("meta_series_log_exercicio_idx").on(t.userId, t.exercicioId),
  ],
);

/** Pesagem. Uma oficial por semana (segunda a domingo) é regra do serviço; o índice só barra duas no mesmo dia. */
export const metaPesagens = pgTable(
  "meta_pesagens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    data: date("data").notNull(),
    pesoKg: numeric("peso_kg", { precision: 5, scale: 2 }).notNull(),
    oficial: boolean("oficial").notNull().default(false),
    origem: text("origem").notNull().default("app"),
    createdAt: criadoEm(),
  },
  (t) => [
    index("meta_pesagens_user_data_idx").on(t.userId, t.data),
    uniqueIndex("meta_pesagens_oficial_dia_uq")
      .on(t.userId, t.data)
      .where(sql`${t.oficial}`),
    // A pesagem opcional da tela Hoje é uma por dia e nunca oficial.
    uniqueIndex("meta_pesagens_hoje_dia_uq")
      .on(t.userId, t.data)
      .where(sql`${t.origem} = 'hoje'`),
    check("meta_pesagens_origem", noConjunto(t.origem, origensPesagem)),
    check("meta_pesagens_hoje_nao_oficial", sql`NOT (${t.origem} = 'hoje' AND ${t.oficial})`),
  ],
);

export const metaMedidas = pgTable(
  "meta_medidas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    data: date("data").notNull(),
    bracoCm: numeric("braco_cm", { precision: 4, scale: 1 }),
    peitoCm: numeric("peito_cm", { precision: 4, scale: 1 }),
    cinturaCm: numeric("cintura_cm", { precision: 4, scale: 1 }),
    coxaCm: numeric("coxa_cm", { precision: 4, scale: 1 }),
    createdAt: criadoEm(),
  },
  (t) => [uniqueIndex("meta_medidas_user_data_uq").on(t.userId, t.data)],
);

/** Sugestão de ajuste de calorias. `kcal` e `carboG` são sempre positivos; o `tipo` dá o sinal. */
export const metaAjustes = pgTable(
  "meta_ajustes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: dono(),
    data: date("data").notNull(),
    tipo: text("tipo").notNull(),
    kcal: integer("kcal").notNull(),
    carboG: integer("carbo_g").notNull(),
    status: text("status").notNull().default("pendente"),
    decididoEm: timestamp("decidido_em", tz),
    pesagemBaseId: uuid("pesagem_base_id").references(() => metaPesagens.id, {
      onDelete: "set null",
    }),
    createdAt: criadoEm(),
  },
  (t) => [
    index("meta_ajustes_user_data_idx").on(t.userId, t.data),
    // Nunca duas sugestões pendentes ao mesmo tempo.
    uniqueIndex("meta_ajustes_pendente_uq")
      .on(t.userId)
      .where(sql`${t.status} = 'pendente'`),
    check("meta_ajustes_tipo", noConjunto(t.tipo, tiposAjuste)),
    check("meta_ajustes_status", noConjunto(t.status, statusAjuste)),
    check(
      "meta_ajustes_valores",
      sql`${t.kcal} BETWEEN ${sql.raw(String(LIMITES_AJUSTE.kcal.min))} AND ${sql.raw(String(LIMITES_AJUSTE.kcal.max))} AND ${t.carboG} BETWEEN ${sql.raw(String(LIMITES_AJUSTE.carboG.min))} AND ${sql.raw(String(LIMITES_AJUSTE.carboG.max))}`,
    ),
  ],
);
