// Formato do plano que o dono importa na Meta: perfil, refeições e fichas de treino.
// Só validação, sem I/O. O plano de verdade nunca fica no repositório: vem de um arquivo do dono.

import { z } from "zod";
import { chavesRefeicao, letrasTreino } from "@/lib/dominio";
import { dataMetaSchema } from "@/lib/meta-api";
import { normalizarNome } from "@/lib/meta/exercicios";
import { horaSchema } from "@/lib/validacao";
import { ALIMENTOS, macrosDaRefeicao, paraDecimos, type ChaveAlimento } from "./taco";

export const VERSAO_DO_PLANO = 1;

/** Os limites ficam aqui, juntos: a tela e os testes citam estes números. */
export const LIMITES_DO_PLANO = {
  refeicoes: 10,
  itensPorRefeicao: 20,
  treinos: 7,
  exercicios: 15,
  tamanhoDoArquivo: 200_000,
} as const;

// ---------------------------------------------------------------- Peças

/** Mensagem de tipo: "Campo obrigatório." quando falta, "Esperado ..." quando vem do tipo errado. */
const tipo = (esperado: string) => (iss: { input?: unknown }) =>
  iss.input === undefined ? "Campo obrigatório." : `Esperado ${esperado}.`;

const faixa = (min: number, max: number) => `Use um valor entre ${min} e ${max}.`;

const inteiro = (min: number, max: number) =>
  z
    .number({ error: tipo("um número") })
    .int("Use um número inteiro.")
    .min(min, faixa(min, max))
    .max(max, faixa(min, max));

const numero = (min: number, max: number) =>
  z
    .number({ error: tipo("um número") })
    .min(min, faixa(min, max))
    .max(max, faixa(min, max));

/** Aceita número ou texto numérico ("64.50") e grava com casas fixas, como o banco guarda. */
const decimal = (min: number, max: number, casas: number) =>
  z
    .union([z.number(), z.string().regex(/^\d{1,4}(\.\d{1,3})?$/, "Use um número com ponto.")], {
      error: tipo("um número"),
    })
    .transform(Number)
    .pipe(numero(min, max))
    .transform((n) => n.toFixed(casas));

const texto = (max: number) =>
  z
    .string({ error: tipo("um texto") })
    .trim()
    .min(1, "Não pode ficar vazio.")
    .max(max, `Use no máximo ${max} caracteres.`);

const hora = z.string({ error: tipo("uma hora HH:MM") }).pipe(horaSchema);

/** De 2020 a 2100: pega erro de digitação sem barrar nenhum plano real. */
const data = z
  .string({ error: tipo("uma data AAAA-MM-DD") })
  .pipe(dataMetaSchema)
  .refine((d) => d >= "2020-01-01" && d <= "2100-12-31", "Use uma data entre 2020 e 2100.");

/** Objeto que recusa campo desconhecido: um erro de digitação não some em silêncio. */
const objeto = <S extends z.ZodRawShape>(forma: S) =>
  z.strictObject(forma, {
    error: (iss) =>
      iss.code === "unrecognized_keys"
        ? `Campo desconhecido: ${iss.keys.join(", ")}.`
        : tipo("um objeto")(iss),
  });

const lista = <T extends z.ZodType>(item: T, min: number, max: number) =>
  z
    .array(item, { error: tipo("uma lista") })
    .min(min, `Informe pelo menos ${min}.`)
    .max(max, `Use no máximo ${max}.`);

const chavesDosAlimentos = Object.keys(ALIMENTOS) as [ChaveAlimento, ...ChaveAlimento[]];

// ---------------------------------------------------------------- Perfil

const perfilSchema = objeto({
  alturaCm: inteiro(100, 250),
  pesoInicialKg: decimal(30, 300, 2),
  dataInicial: data,
  meta1Kg: decimal(30, 300, 2),
  meta1Data: data,
  meta2Kg: decimal(30, 300, 2),
  ritmo2Min: decimal(0.05, 2, 2),
  ritmo2Max: decimal(0.05, 2, 2),
  kcalDia: inteiro(500, 10_000),
  proteinaG: inteiro(20, 600),
  carboG: inteiro(20, 1_500),
  gorduraG: inteiro(10, 500),
  aguaMl: inteiro(500, 10_000),
  creatinaG: inteiro(0, 30),
})
  .refine((p) => p.meta1Data > p.dataInicial, {
    path: ["meta1Data"],
    message: "A data da meta 1 precisa ser depois da data inicial.",
  })
  .refine((p) => Number(p.ritmo2Min) <= Number(p.ritmo2Max), {
    path: ["ritmo2Max"],
    message: "O ritmo máximo não pode ser menor que o mínimo.",
  });

const horarioTreinoSchema = objeto({ inicio: hora, fim: hora }).refine((h) => h.fim > h.inicio, {
  path: ["fim"],
  message: "O fim precisa ser depois do início.",
});

// ---------------------------------------------------------------- Refeições

const itemSchema = objeto({
  alimento: texto(80),
  taco: z.enum(chavesDosAlimentos, {
    error: (iss) =>
      iss.input === undefined
        ? "Campo obrigatório."
        : "Alimento fora da tabela TACO do app. Use uma das chaves de src/server/meta/taco.ts.",
  }),
  quantidade: z
    .number({ error: tipo("um número") })
    .positive("Use um valor maior que zero.")
    .max(5_000, "Use no máximo 5000."),
  unidade: texto(20),
  /** Gramas da porção inteira (ml nos líquidos). Inteiro: a conta dos macros é toda em inteiros. */
  gramas: inteiro(1, 5_000),
});

/** Teto, em kcal ou gramas, de cada total de uma refeição (cabe em `numeric(6,1)` com folga). */
const MACRO_MAXIMO = 10_000;

const refeicaoSchema = objeto({
  chave: z.enum(chavesRefeicao, {
    error: (iss) =>
      iss.input === undefined
        ? "Campo obrigatório."
        : `Use uma destas chaves: ${chavesRefeicao.join(", ")}.`,
  }),
  ordem: inteiro(1, LIMITES_DO_PLANO.refeicoes),
  nome: texto(60),
  horario: hora,
  itens: lista(itemSchema, 1, LIMITES_DO_PLANO.itensPorRefeicao),
  substituicoes: lista(texto(200), 0, 10).default([]),
}).refine(
  (r) => {
    // Os macros calculados vão para colunas `numeric(6,1)`: acima disto o banco recusaria o insert.
    const m = paraDecimos(macrosDaRefeicao(r));
    return [m.kcal, m.proteinaG, m.carboG, m.gorduraG].every(
      (decimos) => decimos < MACRO_MAXIMO * 10,
    );
  },
  {
    path: ["itens"],
    message: `As porções somam mais de ${MACRO_MAXIMO} kcal ou gramas de um macro. Confira as quantidades.`,
  },
);

// ---------------------------------------------------------------- Treinos

const exercicioSchema = objeto({
  nome: texto(60),
  series: inteiro(1, 10),
  repsMin: inteiro(1, 50),
  repsMax: inteiro(1, 50),
  porPerna: z.boolean({ error: tipo("verdadeiro ou falso") }).default(false),
  /** Só os que fogem do padrão de 2,5 kg. */
  incrementoKg: numero(0, 10).optional(),
  apelidos: lista(texto(40), 0, 10).default([]),
  variantes: lista(texto(40), 0, 10).default([]),
}).refine((e) => e.repsMax >= e.repsMin, {
  path: ["repsMax"],
  message: "O máximo de repetições não pode ser menor que o mínimo.",
});

const treinoSchema = objeto({
  letra: z.enum(letrasTreino, {
    error: (iss) =>
      iss.input === undefined
        ? "Campo obrigatório."
        : `Use uma destas letras: ${letrasTreino.join(", ")}.`,
  }),
  nome: texto(60),
  /** 0 = domingo ... 6 = sábado. */
  diaSemana: inteiro(0, 6),
  exercicios: lista(exercicioSchema, 1, LIMITES_DO_PLANO.exercicios).superRefine((itens, ctx) => {
    repetidos(itens.map((e) => normalizarNome(e.nome))).forEach((i) =>
      ctx.addIssue({
        code: "custom",
        path: [i, "nome"],
        message: "Já existe um exercício com este nome neste treino.",
      }),
    );
  }),
});

/** Posições (a partir da segunda ocorrência) dos valores que já apareceram antes. */
function repetidos(valores: string[]): number[] {
  const vistos = new Set<string>();
  const posicoes: number[] = [];
  valores.forEach((v, i) => {
    if (vistos.has(v)) posicoes.push(i);
    vistos.add(v);
  });
  return posicoes;
}

// ---------------------------------------------------------------- Plano

export const planoSchema = objeto({
  versao: z.literal(VERSAO_DO_PLANO, {
    error: (iss) =>
      iss.input === undefined
        ? "Campo obrigatório."
        : `Versão do plano não suportada. Use ${VERSAO_DO_PLANO}.`,
  }),
  perfil: perfilSchema,
  horario_treino: horarioTreinoSchema,
  refeicoes: lista(refeicaoSchema, 1, LIMITES_DO_PLANO.refeicoes).superRefine((itens, ctx) => {
    for (const campo of ["chave", "ordem"] as const) {
      repetidos(itens.map((r) => String(r[campo]))).forEach((i) =>
        ctx.addIssue({
          code: "custom",
          path: [i, campo],
          message: `Já existe uma refeição com este valor de ${campo}.`,
        }),
      );
    }
  }),
  treinos: lista(treinoSchema, 1, LIMITES_DO_PLANO.treinos).superRefine((itens, ctx) => {
    repetidos(itens.map((t) => t.letra)).forEach((i) =>
      ctx.addIssue({
        code: "custom",
        path: [i, "letra"],
        message: "Já existe um treino com esta letra.",
      }),
    );
  }),
});

/** O pedido de importação: o plano mais a escolha de trocar o que já existe. */
export const importacaoSchema = planoSchema.extend({
  substituir: z.boolean({ error: tipo("verdadeiro ou falso") }).default(false),
});

/** O plano validado, já com os decimais em texto (`"64.50"`) como o banco guarda. */
export type PlanoImportado = z.output<typeof planoSchema>;
export type ImportacaoDePlano = z.output<typeof importacaoSchema>;

/** Um erro de validação para a tela: onde (`refeicoes[1].itens[3].taco`) e por quê. */
export type ProblemaDoPlano = { campo: string; motivo: string };

const MAXIMO_DE_PROBLEMAS = 20;

/** Caminho legível: as posições começam em 1, como a pessoa conta, e não em 0. */
export const caminhoLegivel = (caminho: PropertyKey[]) =>
  caminho
    .map((p, i) => (typeof p === "number" ? `[${p + 1}]` : i === 0 ? String(p) : `.${String(p)}`))
    .join("") || "(arquivo)";

/** Valida o JSON e devolve o plano ou a lista (limitada) de problemas, na ordem em que aparecem. */
export function validarPlano(
  entrada: unknown,
): { ok: true; plano: ImportacaoDePlano } | { ok: false; problemas: ProblemaDoPlano[] } {
  const lido = importacaoSchema.safeParse(entrada);
  if (lido.success) return { ok: true, plano: lido.data };
  return {
    ok: false,
    problemas: lido.error.issues
      .slice(0, MAXIMO_DE_PROBLEMAS)
      .map((i) => ({ campo: caminhoLegivel(i.path), motivo: i.message })),
  };
}
