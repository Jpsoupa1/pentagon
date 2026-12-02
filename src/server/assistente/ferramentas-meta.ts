import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import type { AcaoMeta, CategoriaMeta } from "@/lib/assistente";
import { chavesRefeicao, letrasTreino } from "@/lib/dominio";
import { normalizarNome, resolverExercicio } from "@/lib/meta/exercicios";
import { formatarKg, formatarLitros, formatarMacros } from "@/lib/meta/formato";
import { ehTercaDeManha } from "@/lib/meta/tempo";
import { treinoDoDia } from "@/lib/meta/treinos";
import { dataCurta } from "@/lib/tempo";
import { db } from "../db";
import {
  metaDia,
  metaExercicios,
  metaRefeicaoLog,
  metaRefeicoes,
  metaSeriesLog,
} from "../db/schema";
import { Conflito, NaoEncontrado } from "../erros";
import {
  atualizarDia,
  dataDoPedido,
  exigirMeta,
  listarTreinos,
  marcarRefeicao,
  pesoAtual,
} from "../servicos/meta";
import { criarPesagem } from "../servicos/meta-progresso";
import { abrirSessao, concluirSessao, gravarSerie } from "../servicos/meta-treino";
import type { Execucao } from "./ferramentas";
import { descricao, fotoAtual, fotografar, gravarAcao, type Entidade } from "./registro";

// As cinco ferramentas da Meta no assistente de voz. O modelo só escolhe a ferramenta e os valores
// falados; faixas, dia, oficial ou não e a escolha do exercício são decididos aqui, no servidor.
// Cada uma grava a ação (com antes e depois da linha tocada) para o Desfazer.

export const LIMITE_AGUA_ML = 2_000;

export const esquemasMeta = {
  registrar_peso: z.object({
    peso_kg: z.number().min(40).max(200).describe("Peso em kg, de 40 a 200 (ex.: 64.5)"),
    oficial: z
      .boolean()
      .optional()
      .describe(
        "true só se o usuário disse que é a pesagem oficial. Na terça de manhã o servidor já trata como oficial.",
      ),
  }),
  marcar_refeicao: z.object({
    refeicao: z.enum(chavesRefeicao).describe("Refeição do plano de hoje"),
    feito: z.boolean().optional().describe("false para desmarcar. Padrão: true"),
  }),
  marcar_treino: z.object({
    treino: z
      .enum(letrasTreino)
      .optional()
      .describe("Letra do treino. Sem letra vale o treino de hoje"),
  }),
  registrar_carga: z.object({
    exercicio: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .describe("Nome ou apelido do exercício, como o usuário falou"),
    carga_kg: z.number().min(0).max(500),
    reps: z.number().int().min(1).max(50),
    serie: z
      .number()
      .int()
      .min(1)
      .max(20)
      .optional()
      .describe("Número da série. Sem número vale a próxima série pendente de hoje"),
    treino: z
      .enum(letrasTreino)
      .optional()
      .describe("Letra do treino, se o usuário citou. Sem letra vale o treino de hoje"),
    variante: z.string().trim().min(1).max(60).optional(),
  }),
  adicionar_agua: z.object({
    quantidade_ml: z
      .number()
      .int()
      .min(1)
      .max(LIMITE_AGUA_ML)
      .describe("Mililitros a somar, de 1 a 2000 por chamada (1 copo = 250, 1 litro = 1000)"),
  }),
} as const;

export type NomeFerramentaMeta = keyof typeof esquemasMeta;

export const ehFerramentaMeta = (nome: string): nome is NomeFerramentaMeta =>
  Object.hasOwn(esquemasMeta, nome);

export const DESCRICOES_META: Record<NomeFerramentaMeta, string> = {
  registrar_peso:
    "Registra o peso de hoje na Meta. Na terça de manhã vale como pesagem oficial; nos outros horários é não oficial, a menos que o usuário diga que é a oficial.",
  marcar_refeicao:
    "Marca (ou desmarca) uma refeição do plano de hoje: cafe_da_manha, almoco, pre_treino, lanche ou jantar.",
  marcar_treino:
    "Conclui o treino de hoje (ou o da letra citada). Um treino concluído no dia não abre de novo.",
  registrar_carga:
    "Registra uma série concluída (carga e repetições) de um exercício do treino de hoje ou do treino citado. Se o nome combinar com mais de um exercício, a ferramenta devolve as opções e nada é gravado: não escolha por conta própria.",
  adicionar_agua: "Soma água ao total de hoje, de 1 a 2000 ml por chamada.",
};

// ---------------------------------------------------------------- Apoio

/** Mensagem para quando a faixa do campo é violada. A recusa é do servidor e nada é gravado. */
const MENSAGEM_DE_FAIXA: Record<string, string> = {
  peso_kg: "O peso precisa estar entre 40 e 200 kg.",
  quantidade_ml: `A água por vez vai de 1 a ${LIMITE_AGUA_ML.toLocaleString("pt-BR")} ml.`,
  carga_kg: "A carga vai de 0 a 500 kg.",
  reps: "As repetições vão de 1 a 50.",
  serie: "O número da série vai de 1 a 20.",
};

function lerEntrada<S extends z.ZodType>(esquema: S, entrada: unknown): z.output<S> {
  const lido = esquema.safeParse(entrada);
  if (lido.success) return lido.data;
  const campo = String(lido.error.issues[0]?.path[0] ?? "");
  throw new Conflito(
    `${MENSAGEM_DE_FAIXA[campo] ?? "Dados inválidos para essa ação."} Nada foi registrado.`,
  );
}

/** Quem não recebe a Meta não descobre que ela existe: a ferramenta responde como fora do escopo. */
async function exigirMetaNaVoz(ex: Execucao) {
  try {
    await exigirMeta(ex.userId);
  } catch (e) {
    if (e instanceof NaoEncontrado) {
      throw new Conflito("Isso fica fora do que o assistente faz nesta conta.");
    }
    throw e;
  }
}

const num = (valor: string) => Number(valor);

function acaoMeta(
  ferramenta: NomeFerramentaMeta,
  categoria: CategoriaMeta,
  resumo: string,
  href: string,
): AcaoMeta {
  return { categoria, ferramenta, resumo, href };
}

const hrefDoTreino = (letra: string) => `/meta/treino?treino=${letra}`;

/** Afirmações positivas e explícitas de que a pesagem é a oficial. */
const AFIRMA_OFICIAL =
  /\b(?:e|essa e|esta e|isso e|vale como|conta como|pesagem|peso) (?:a |o )?oficial\b/;
/** Negação, dúvida ou futuro: qualquer um desses derruba a confirmação. */
const DUVIDA_OU_FUTURO =
  /\b(?:nao|nem|nunca|sem|sei|acho|talvez|duvida|depois|amanha|semana que vem|proxima|faco|fazer|farei|vou|terca|quarta|quinta|sexta|sabado|domingo|segunda)\b/;

/**
 * O pedido falado confirma que a pesagem é a oficial? Só afirmação positiva explícita vale;
 * negação, dúvida ou data futura ("a oficial eu faço terça") não confirma. Na dúvida, não oficial.
 */
export function pedidoConfirmaOficial(texto: string | undefined): boolean {
  const t = normalizarNome(texto ?? "");
  return AFIRMA_OFICIAL.test(t) && !DUVIDA_OU_FUTURO.test(t);
}

// ---------------------------------------------------------------- Ferramentas

async function registrarPeso(ex: Execucao, entrada: unknown) {
  await exigirMetaNaVoz(ex);
  const { peso_kg, oficial: pedida } = lerEntrada(esquemasMeta.registrar_peso, entrada);
  const data = dataDoPedido(undefined, ex.agora);
  const naTerca = ehTercaDeManha(ex.agora);
  // Fora da terça de manhã só é oficial se o usuário disse isso no pedido (o modelo não decide).
  const oficial = naTerca || (pedida === true && pedidoConfirmaOficial(ex.texto));
  const anterior = await pesoAtual(ex.userId);

  let criada;
  try {
    criada = (await criarPesagem(ex.userId, { data, peso_kg, oficial, origem: "voz" }, ex.agora))
      .pesagem;
  } catch (e) {
    if (e instanceof Conflito && e.motivo === "oficial_na_semana") {
      const existente = e.detalhes as { data: string; peso_kg: number };
      throw new Conflito(
        `Já existe uma pesagem oficial nesta semana: ${formatarKg(existente.peso_kg)} kg em ${dataCurta(existente.data)}. Nada foi registrado. Para trocar, use o Progresso.`,
      );
    }
    throw e;
  }

  const kg = formatarKg(criada.peso_kg);
  const resumo = `Peso: ${kg} kg (${oficial ? "oficial" : "não oficial"})`;
  await gravarAcao({
    runId: ex.runId,
    userId: ex.userId,
    tipo: "criado",
    entidade: "meta_pesagem",
    entidadeId: criada.id,
    antes: null,
    depois: await fotoAtual(ex.userId, "meta_pesagem", criada.id),
    descricao: descricao(
      "meta",
      "Peso",
      [
        {
          rotulo: "Peso",
          antes: anterior ? `${formatarKg(anterior.peso_kg)} kg` : null,
          depois: `${kg} kg`,
        },
        { rotulo: "Pesagem", antes: null, depois: oficial ? "Oficial" : "Não oficial" },
      ],
      acaoMeta("registrar_peso", "peso", resumo, "/meta/progresso"),
    ),
  });
  return {
    texto: oficial
      ? `${resumo}.`
      : `${resumo}. A pesagem oficial é na terça de manhã, ou quando o usuário diz que é a oficial.`,
  };
}

async function marcarRefeicaoDoDia(ex: Execucao, entrada: unknown) {
  await exigirMetaNaVoz(ex);
  const { refeicao: chave, feito = true } = lerEntrada(esquemasMeta.marcar_refeicao, entrada);
  const data = dataDoPedido(undefined, ex.agora);
  const [refeicao] = await db()
    .select()
    .from(metaRefeicoes)
    .where(and(eq(metaRefeicoes.userId, ex.userId), eq(metaRefeicoes.chave, chave)));
  if (!refeicao) throw new NaoEncontrado("Refeição");
  if (!refeicao.ativo) throw new Conflito(`${refeicao.nome} está desativada no plano.`);

  const logDe = async () => {
    const [l] = await db()
      .select()
      .from(metaRefeicaoLog)
      .where(
        and(
          eq(metaRefeicaoLog.userId, ex.userId),
          eq(metaRefeicaoLog.data, data),
          eq(metaRefeicaoLog.refeicaoId, refeicao.id),
        ),
      );
    return l ?? null;
  };
  const antes = await logDe();
  if ((antes?.feito ?? false) === feito) {
    return { texto: `${refeicao.nome} já estava ${feito ? "feita" : "desmarcada"}. Nada mudou.` };
  }
  await marcarRefeicao(ex.userId, refeicao.id, { data, feito }, ex.agora);
  const depois = (await logDe())!;

  const macros = formatarMacros({
    kcal: num(refeicao.kcal),
    proteinaG: num(refeicao.proteinaG),
    carboG: num(refeicao.carboG),
    gorduraG: num(refeicao.gorduraG),
  });
  const resumo = feito ? `${refeicao.nome}: feito (${macros})` : `${refeicao.nome}: desmarcado`;
  await gravarAcao({
    runId: ex.runId,
    userId: ex.userId,
    tipo: feito ? "concluido" : "alterado",
    entidade: "meta_refeicao_log",
    entidadeId: depois.id,
    antes: fotografar(antes),
    depois: fotografar(depois),
    descricao: descricao(
      "meta",
      refeicao.nome,
      [
        {
          rotulo: "Refeição",
          antes: antes?.feito ? "Feita" : "Pendente",
          depois: feito ? "Feita" : "Pendente",
        },
        ...(feito ? [{ rotulo: "Macros", antes: null, depois: macros }] : []),
      ],
      acaoMeta("marcar_refeicao", "refeicao", resumo, "/meta"),
    ),
  });
  return { texto: `${resumo}.` };
}

async function adicionarAgua(ex: Execucao, entrada: unknown) {
  await exigirMetaNaVoz(ex);
  const { quantidade_ml } = lerEntrada(esquemasMeta.adicionar_agua, entrada);
  const data = dataDoPedido(undefined, ex.agora);
  const linhaDe = async () => {
    const [l] = await db()
      .select()
      .from(metaDia)
      .where(and(eq(metaDia.userId, ex.userId), eq(metaDia.data, data)));
    return l ?? null;
  };
  const antes = await linhaDe();
  await atualizarDia(ex.userId, { data, agua_delta: quantidade_ml }, ex.agora);
  const depois = (await linhaDe())!;

  const de = formatarLitros(antes?.aguaMl ?? 0);
  const para = formatarLitros(depois.aguaMl);
  const resumo = `Água: ${de} para ${para} L`;
  await gravarAcao({
    runId: ex.runId,
    userId: ex.userId,
    tipo: "alterado",
    entidade: "meta_dia",
    entidadeId: depois.id,
    antes: fotografar(antes),
    depois: fotografar(depois),
    descricao: descricao(
      "meta",
      "Água",
      [{ rotulo: "Água do dia", antes: `${de} L`, depois: `${para} L` }],
      acaoMeta("adicionar_agua", "agua", resumo, "/meta"),
    ),
  });
  return { texto: `${resumo}.` };
}

/** Treino citado ou, sem citar, o de hoje. */
async function treinoDaFala(ex: Execucao, data: string, letra: string | undefined) {
  const treinos = await listarTreinos(ex.userId);
  if (letra) {
    const t = treinos.find((x) => x.letra === letra);
    if (!t) throw new NaoEncontrado("Treino");
    return t;
  }
  const doDia = treinoDoDia(
    treinos.map((t) => ({ ...t, diaSemana: t.dia_semana })),
    data,
  );
  if (!doDia) {
    throw new Conflito(
      "Hoje não é dia de treino. Diga qual treino (A, B, C ou D). Nada foi registrado.",
    );
  }
  return doDia;
}

async function marcarTreino(ex: Execucao, entrada: unknown) {
  await exigirMetaNaVoz(ex);
  const { treino: letra } = lerEntrada(esquemasMeta.marcar_treino, entrada);
  const data = dataDoPedido(undefined, ex.agora);
  const treino = await treinoDaFala(ex, data, letra);

  // Abre a do dia se ainda não existe; treino já concluído hoje responde 409 `treino_concluido_hoje`.
  const sessao = await abrirSessao(ex.userId, { treino_id: treino.id, data }, ex.agora);
  const antes = sessao.reaproveitada ? await fotoAtual(ex.userId, "meta_sessao", sessao.id) : null;
  const resumoApi = await concluirSessao(ex.userId, sessao.id, ex.agora);

  const nome = `Treino ${treino.letra} · ${treino.nome}`;
  const volume = `${formatarKg(resumoApi.volume_kg)} kg`;
  const series = `${resumoApi.series_feitas} de ${resumoApi.series_previstas}`;
  const resumo = `${nome} concluído: ${series} séries, ${volume}`;
  await gravarAcao({
    runId: ex.runId,
    userId: ex.userId,
    tipo: "concluido",
    entidade: "meta_sessao",
    entidadeId: sessao.id,
    antes,
    depois: await fotoAtual(ex.userId, "meta_sessao", sessao.id),
    descricao: descricao(
      "meta",
      nome,
      [
        { rotulo: "Treino", antes: antes ? "Em andamento" : "Não iniciado", depois: "Concluído" },
        { rotulo: "Séries", antes: null, depois: series },
        { rotulo: "Volume", antes: null, depois: volume },
      ],
      acaoMeta("marcar_treino", "treino", resumo, hrefDoTreino(treino.letra)),
    ),
  });
  return { texto: `${resumo}.` };
}

async function registrarCarga(ex: Execucao, entrada: unknown) {
  await exigirMetaNaVoz(ex);
  const pedido = lerEntrada(esquemasMeta.registrar_carga, entrada);
  const data = dataDoPedido(undefined, ex.agora);
  const treino = await treinoDaFala(ex, data, pedido.treino);

  const exercicios = await db()
    .select()
    .from(metaExercicios)
    .where(
      and(
        eq(metaExercicios.userId, ex.userId),
        eq(metaExercicios.treinoId, treino.id),
        eq(metaExercicios.ativo, true),
      ),
    )
    .orderBy(asc(metaExercicios.ordem));
  const achado = resolverExercicio(pedido.exercicio, exercicios);
  if (achado.tipo === "nenhum") {
    throw new Conflito(
      `Não achei "${pedido.exercicio}" no treino ${treino.letra}. Exercícios: ${exercicios.map((e) => e.nome).join("; ")}. Nada foi registrado.`,
    );
  }
  if (achado.tipo === "varios") {
    throw new Conflito(
      `"${pedido.exercicio}" combina com mais de um exercício do treino ${treino.letra}: ${achado.opcoes.map((e) => e.nome).join("; ")}. Nada foi registrado: o usuário precisa dizer qual.`,
    );
  }
  const exercicio = achado.exercicio;
  if (pedido.serie !== undefined && pedido.serie > exercicio.series) {
    throw new Conflito(`${exercicio.nome} tem ${exercicio.series} séries. Nada foi registrado.`);
  }

  // Abre a sessão do dia se preciso; treino já concluído hoje responde 409 `treino_concluido_hoje`.
  const sessao = await abrirSessao(ex.userId, { treino_id: treino.id, data }, ex.agora);
  const daSessao = await db()
    .select()
    .from(metaSeriesLog)
    .where(
      and(
        eq(metaSeriesLog.userId, ex.userId),
        eq(metaSeriesLog.sessaoId, sessao.id),
        eq(metaSeriesLog.exercicioId, exercicio.id),
      ),
    );

  const feitas = new Set(daSessao.filter((s) => s.concluida).map((s) => s.numero));
  const numero =
    pedido.serie ??
    Array.from({ length: exercicio.series }, (_, i) => i + 1).find((n) => !feitas.has(n));
  if (numero === undefined) {
    throw new Conflito(
      `As ${exercicio.series} séries de ${exercicio.nome} já estão registradas hoje. Diga o número da série para corrigir uma. Nada foi registrado.`,
    );
  }
  const variante = escolherVariante(exercicio, pedido, daSessao[0]?.variante ?? null);

  const antes = daSessao.find((s) => s.numero === numero) ?? null;
  const gravada = await gravarSerie(
    ex.userId,
    {
      sessao_id: sessao.id,
      exercicio_id: exercicio.id,
      numero,
      carga_kg: pedido.carga_kg,
      reps: pedido.reps,
      concluida: true,
      variante,
      chave_idem: `voz-${randomUUID()}`,
    },
    ex.agora,
  );

  const sufixo = `${exercicio.porPerna ? " por perna" : ""}${variante ? ` (${variante})` : ""}`;
  const valor = (carga: string | number, reps: number) =>
    `${formatarKg(Number(carga))} kg × ${reps}${sufixo}`;
  const novo = valor(gravada.carga_kg, gravada.reps);
  const anterior = antes?.concluida ? valor(antes.cargaKg, antes.reps) : null;
  const resumo = `${exercicio.nome}, série ${numero}: ${anterior ? `${anterior} para ` : ""}${novo}`;

  const depois = await fotoAtual(ex.userId, "meta_serie", gravada.id);
  await gravarAcao({
    runId: ex.runId,
    userId: ex.userId,
    tipo: anterior ? "alterado" : "criado",
    entidade: "meta_serie",
    entidadeId: gravada.id,
    antes: fotografar(antes),
    // `_sessaoCriada` não entra na comparação: só diz ao Desfazer que a sessão do dia nasceu aqui.
    depois: depois && !sessao.reaproveitada ? { ...depois, _sessaoCriada: sessao.id } : depois,
    descricao: descricao(
      "meta",
      exercicio.nome,
      [{ rotulo: `Série ${numero}`, antes: anterior, depois: novo }],
      acaoMeta("registrar_carga", "carga", resumo, hrefDoTreino(treino.letra)),
    ),
  });
  return { texto: `${resumo}.` };
}

/** A variante dita, a que aparece no texto do exercício, a já usada hoje ou a primeira da lista. */
function escolherVariante(
  exercicio: { nome: string; variantes: string[] },
  pedido: { exercicio: string; variante?: string },
  jaUsada: string | null,
): string | null {
  const { variantes } = exercicio;
  if (!variantes.length) {
    if (pedido.variante) throw new Conflito(`${exercicio.nome} não tem variantes.`);
    return null;
  }
  const dita = pedido.variante ?? pedido.exercicio;
  const falada = variantes.find((v) => normalizarNome(dita).split(" ").includes(normalizarNome(v)));
  if (pedido.variante && !falada) {
    throw new Conflito(
      `${exercicio.nome} tem as variantes: ${variantes.join("; ")}. Nada foi registrado.`,
    );
  }
  return falada ?? (jaUsada && variantes.includes(jaUsada) ? jaUsada : variantes[0]);
}

// ---------------------------------------------------------------- Entrada única

export async function executarFerramentaMeta(
  ex: Execucao,
  nome: NomeFerramentaMeta,
  entrada: unknown,
): Promise<{ texto: string }> {
  switch (nome) {
    case "registrar_peso":
      return registrarPeso(ex, entrada);
    case "marcar_refeicao":
      return marcarRefeicaoDoDia(ex, entrada);
    case "marcar_treino":
      return marcarTreino(ex, entrada);
    case "registrar_carga":
      return registrarCarga(ex, entrada);
    case "adicionar_agua":
      return adicionarAgua(ex, entrada);
    default:
      throw new NaoEncontrado("Ferramenta");
  }
}

export type { Entidade };
