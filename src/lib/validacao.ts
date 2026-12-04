import { z } from "zod";
import {
  areaIds,
  assessmentKinds,
  coresDestaque,
  modosCard,
  origensCard,
  repeticoes,
  resultadosCard,
  temas,
} from "./dominio";
import { CHAVES_TURNO } from "./estudos";
import { blocosPlano } from "./plano";

// Esquemas compartilhados entre formulários (cliente) e API (servidor).

const texto = (max: number) => z.string().trim().min(1, "Obrigatório").max(max);
const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

export const dataSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (AAAA-MM-DD)");
export const horaSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida (HH:MM)");
export const areaSchema = z.enum(areaIds);
/** Área de um evento ou lembrete criado pelo usuário: a Meta vem do treino e das refeições, nunca daqui. */
export const areaDoItemSchema = areaSchema.exclude(["meta"]);
const minutosAntes = z
  .number()
  .int()
  .min(0)
  .max(10_080)
  .nullish()
  .transform((v) => v ?? null);

export const eventoSchema = z
  .object({
    titulo: texto(120),
    areaId: areaDoItemSchema,
    subjectId: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    local: textoOpcional(120),
    notas: textoOpcional(2000),
    data: dataSchema,
    hora: horaSchema.default("00:00"),
    duracaoMin: z.number().int().min(5).max(10_080),
    diaInteiro: z.boolean().default(false),
    diasSemana: z
      .array(z.number().int().min(0).max(6))
      .max(7)
      .nullish()
      .transform((v) => (v && v.length ? [...new Set(v)].sort() : null)),
    repeteAte: dataSchema.nullish().transform((v) => v ?? null),
    lembrarMin: minutosAntes,
    ignorarConflito: z.boolean().default(false),
  })
  .refine((e) => !e.repeteAte || e.repeteAte >= e.data, {
    message: "O fim da repetição precisa ser depois do início",
    path: ["repeteAte"],
  });
export type EventoEntrada = z.input<typeof eventoSchema>;

export const excecaoSchema = z
  .object({
    data: dataSchema,
    tipo: z.enum(["cancelada", "movida"]),
    novaData: dataSchema.optional(),
    novaHora: horaSchema.optional(),
    novaDuracaoMin: z.number().int().min(5).max(1440).optional(),
    motivo: textoOpcional(200),
    ignorarConflito: z.boolean().default(false),
  })
  .refine((x) => x.tipo === "cancelada" || (x.novaData && x.novaHora), {
    message: "Informe a nova data e hora",
    path: ["novaHora"],
  });

export const disciplinaSchema = z.object({
  nome: texto(120),
  sigla: texto(12),
  professor: textoOpcional(120),
  sala: textoOpcional(60),
  limiteFaltas: z.number().int().min(0).max(200).default(0),
});

export const faltaSchema = z.object({
  data: dataSchema,
  quantidade: z.number().int().min(1).max(10).default(1),
  nota: textoOpcional(200),
});

export const avaliacaoSchema = z.object({
  tipo: z.enum(assessmentKinds),
  titulo: texto(120),
  subjectId: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  data: dataSchema,
  hora: horaSchema.default("23:59"),
  peso: z
    .number()
    .min(0)
    .max(100)
    .nullish()
    .transform((v) => v ?? null),
  nota: z
    .number()
    .min(0)
    .max(100)
    .nullish()
    .transform((v) => v ?? null),
  anotacoes: textoOpcional(5000),
  concluida: z.boolean().optional(),
  lembrarMin: minutosAntes,
});

export const checklistSchema = z.object({
  texto: texto(200),
  feito: z.boolean().optional(),
  posicao: z.number().int().min(0).optional(),
});

export const lembreteSchema = z.object({
  texto: texto(200),
  data: dataSchema,
  hora: horaSchema,
  repetir: z.enum(repeticoes).default("nunca"),
  areaId: areaDoItemSchema.nullish().transform((v) => v ?? null),
  concluido: z.boolean().optional(),
});

const horarioEstudo = z.object({
  ativo: z.boolean(),
  inicio: horaSchema,
  minutos: z.number().int().min(15).max(600),
});

const blocoDeAjuste = z.strictObject({
  inicio: horaSchema,
  minutos: z
    .number()
    .int()
    .min(15, "No mínimo 15 minutos")
    .max(480, "No máximo 8 horas")
    .optional(),
  ligado: z.boolean().optional(),
});

const blocosDeUmDia = z.strictObject({
  manha: blocoDeAjuste.optional(),
  teoria: blocoDeAjuste.optional(),
  projeto: blocoDeAjuste.optional(),
});

/** Formato de `settings.blocos_plano`: início, duração e chave de cada bloco por tipo de dia. */
export const blocosPlanoSchema = z.strictObject({
  dias_uteis: blocosDeUmDia.optional(),
  sabado: blocosDeUmDia.optional(),
  domingo: blocosDeUmDia.optional(),
});

export const ajustesSchema = z
  .object({
    avisoMin: z.number().int().min(0).max(1440),
    periodoInicio: dataSchema.nullable(),
    periodoFim: dataSchema.nullable(),
    horariosEstudo: z.record(z.enum(CHAVES_TURNO), horarioEstudo).nullable(),
    blocosPlano: blocosPlanoSchema.nullable(),
    perguntaFolga: horaSchema,
    avisoBlocosMin: z.number().int().min(0).max(1440),
    areasNoFeed: z.array(areaSchema),
    limiteCards: z.number().int().min(1, "No mínimo 1 card").max(500, "No máximo 500 cards"),
    tema: z.enum(temas),
    corDestaque: z.enum(coresDestaque),
    metaEstudoMin: z
      .number()
      .int()
      .min(15, "No mínimo 15 minutos")
      .max(600, "No máximo 600 minutos"),
    notifMeta: z.boolean(),
    notifProvas3d: z.boolean(),
    silencioAula: z.boolean(),
    assistenteAtalho: z.boolean(),
    assistenteMostrarFeito: z.boolean(),
  })
  .partial()
  .refine((a) => !a.periodoInicio || !a.periodoFim || a.periodoFim >= a.periodoInicio, {
    message: "O fim do período precisa ser depois do início",
    path: ["periodoFim"],
  });

/** Revisão de sexta: etapas do roteiro feitas, nota de 0 a 10 e os 2 ou 3 pontos mais fracos. */
export const revisaoSchema = z
  .object({
    etapas: z.array(z.boolean()).length(4),
    nota: z.number().int().min(0, "Nota de 0 a 10").max(10, "Nota de 0 a 10").nullable(),
    pontosFracos: textoOpcional(500),
  })
  .partial();

/** Uma linha do caderno de erros. Sem `revisarEm`, a revisão fica para 21 dias depois. */
export const erroSchema = z.object({
  data: dataSchema,
  tema: texto(120),
  errei: texto(500),
  correto: texto(500),
  revisarEm: dataSchema.optional(),
  origem: z.enum(["revisao_semanal", "pratica"]).optional(),
  sessaoId: z.uuid().optional(),
});

export const revisarErroSchema = z.object({
  resultado: z.enum(["acertei", "errei"]),
});

export const intervaloSchema = z
  .object({ de: dataSchema, ate: dataSchema })
  .refine((i) => i.ate >= i.de, { message: "Intervalo inválido" })
  .refine((i) => (Date.parse(i.ate) - Date.parse(i.de)) / 86_400_000 <= 92, {
    message: "Intervalo máximo de 3 meses",
  });

export const feriadoSchema = z.object({
  data: dataSchema,
  nome: texto(80),
  areasCanceladas: z.array(areaSchema).max(areaIds.length).default(["aulas", "estagio"]),
});

export const feriadosNacionaisSchema = z.object({ ano: z.number().int().min(2024).max(2100) });

// ---------------------------------------------------------------- Flashcards

/** Código (YAML, comandos): mantém a indentação; só tira linhas em branco do começo e espaços do fim. */
const codigoCard = z
  .string()
  .max(8000, "Código longo demais (máximo de 8000 caracteres)")
  .nullish()
  .transform((v) => {
    const limpo = (v ?? "").replace(/^(?:[ \t]*\r?\n)+/, "").trimEnd();
    return limpo ? limpo : null;
  });

const camposCard = {
  trilha: texto(60),
  tema: texto(120),
  frente: texto(2000),
  verso: texto(4000),
  codigo: codigoCard,
  origem: z.enum(origensCard, { message: 'Use "aula" ou "erro"' }),
};

/** Um card no formato de importação (o JSON colado). */
export const cardImportadoSchema = z.object({
  id: z
    .string({ message: "Obrigatório" })
    .trim()
    .min(1, "Obrigatório")
    .max(80, "Id longo demais (máximo de 80 caracteres)"),
  ...camposCard,
  criado_em: dataSchema,
});
export type CardImportado = z.output<typeof cardImportadoSchema>;

/** Editar um card ou suspendê-lo. */
export const cardEdicaoSchema = z.object({ ...camposCard, suspenso: z.boolean() }).partial();

/** Uma resposta dada no aparelho. O id nasce lá, para a fila offline não gravar duas vezes. */
export const respostaCardSchema = z.object({
  id: z.uuid(),
  cardId: z.uuid(),
  resultado: z.enum(resultadosCard),
  modo: z.enum(modosCard),
  data: dataSchema,
  respondidaEm: z.iso.datetime({ offset: true }),
});

// ---------------------------------------------------------------- Plano AI Engineer
// Nenhum esquema aceita `userId` (o servidor usa o da sessão): são todos estritos, e o que vem
// fora da lista é recusado com 400.

export const codigoPlanoSchema = z.string().regex(/^[A-Z]\d{1,3}[a-z]?$/, "Código inválido");
export const blocoPlanoSchema = z.enum(blocosPlano);
const notaPlano = z.number().int().min(0).max(100);

export const planoInicioSchema = z.strictObject({
  marcados: z.array(codigoPlanoSchema).max(200),
  /** Marca junto os requisitos que faltarem, em vez de recusar. */
  incluirRequisitos: z.boolean().default(false),
});

export const conclusaoPlanoSchema = z.strictObject({
  nota: notaPlano.optional(),
  aprovado: z.boolean().optional(),
});

/** O que o cartão de conclusão do assistente manda ao confirmar: o conteúdo escolhido e a nota digitada. */
export const confirmacaoAssistenteSchema = z.strictObject({
  codigo: codigoPlanoSchema.optional(),
  nota: notaPlano.optional(),
  aprovado: z.boolean().optional(),
});

export const tentativaPlanoSchema = z.strictObject({ nota: notaPlano });

export const checkPlanoSchema = z.discriminatedUnion("grupo", [
  z.strictObject({
    grupo: z.enum(["antes", "etapas", "entrega"]),
    codigo: codigoPlanoSchema,
    indice: z.number().int().min(0).max(50),
    feito: z.boolean(),
  }),
  z.strictObject({
    grupo: z.literal("recrutamento"),
    indice: z.number().int().min(0).max(50),
    feito: z.boolean(),
  }),
]);

export const folgaPlanoSchema = z.strictObject({
  minutos: z.union([z.literal(0), z.literal(60), z.literal(120), z.literal(180)]),
});

export const blocoFeitoPlanoSchema = z.strictObject({
  feito: z.boolean(),
  /** Minutos estudados; sem eles vale a duração padrão do bloco. */
  minutos: z.number().int().min(1).max(240).optional(),
});

/** `item:<código>`, `cards` ou nulo (volta à regra do bloco). */
export const trocaPlanoSchema = z.strictObject({
  escolha: z
    .string()
    .regex(/^(cards|item:[A-Z]\d{1,3}[a-z]?)$/, "Escolha inválida")
    .nullable(),
});
