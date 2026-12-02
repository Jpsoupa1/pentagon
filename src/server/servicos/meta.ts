import "server-only";
import { and, asc, count, desc, eq, max, sql } from "drizzle-orm";
import type { z } from "zod";
import type {
  DiaApi,
  DietaApi,
  HojeApi,
  MetaAtivaApi,
  PerfilApi,
  PesagemApi,
  TreinoApi,
  diaSchema,
  logRefeicaoSchema,
} from "@/lib/meta-api";
import { perfilDaApi } from "@/lib/meta/adaptadores";
import { AGUA_MAXIMA_ML, HISTORICO_DE_AGUA } from "@/lib/meta/estado-do-dia";
import { metaAtiva } from "@/lib/meta/peso";
import { addDias, diaDaSemana, hojeLocal } from "@/lib/tempo";
import { db, naTransacao } from "../db";
import {
  metaAjustes,
  metaDia,
  metaExercicios,
  metaPerfil,
  metaPesagens,
  metaRefeicaoLog,
  metaRefeicoes,
  metaTreinos,
  settings,
  users,
} from "../db/schema";
import { Conflito, EntradaInvalida, NaoEncontrado } from "../erros";
import { recebeConteudoPessoal } from "../permissao";
import { temDonosDefinidos } from "../plano/migracao";
import { ajusteApi, diaApi, pesagemApi, perfilApi, refeicaoApi, treinoApi } from "./meta-mapas";

// A Meta é conteúdo pessoal. Todo serviço da Meta começa por `exigirMeta`: sem permissão responde
// "não encontrado" (404) e no primeiro acesso do dono semeia o plano.

/** Quantos dias para trás e para frente a Meta aceita registrar (o dia civil vem do servidor). */
const DIAS_PARA_TRAS = 730;
const DIAS_PARA_FRENTE = 1;

/** O usuário pode usar a Meta? Só consulta: não semeia nada (o assistente decide as ferramentas por aqui). */
export async function podeUsarMeta(userId: string): Promise<boolean> {
  const [u] = await db().select({ email: users.email }).from(users).where(eq(users.id, userId));
  return temDonosDefinidos() && !!u && recebeConteudoPessoal(u.email);
}

/**
 * Garante que o usuário pode usar a Meta. Quem não recebe conteúdo pessoal não vê nem descobre
 * que a Meta existe (404). Não cria plano: ele entra por `POST /api/meta/plano`, importado pelo dono.
 */
export async function exigirMeta(userId: string) {
  if (!(await podeUsarMeta(userId))) throw new NaoEncontrado("Página");
}

/** O dono já importou o plano? Sem plano, a Meta mostra só o estado de importar. */
export async function temPlanoMeta(userId: string): Promise<boolean> {
  const [p] = await db()
    .select({ userId: metaPerfil.userId })
    .from(metaPerfil)
    .where(eq(metaPerfil.userId, userId));
  return !!p;
}

/** A data do pedido, ou hoje (em São Paulo). Recusa datas longe demais do dia atual. */
export function dataDoPedido(data: string | undefined, agora = new Date()) {
  const hoje = hojeLocal(agora);
  if (data === undefined) return hoje;
  if (data < addDias(hoje, -DIAS_PARA_TRAS) || data > addDias(hoje, DIAS_PARA_FRENTE)) {
    throw new EntradaInvalida("Data fora do intervalo aceito.");
  }
  return data;
}

export async function obterPerfil(userId: string): Promise<PerfilApi> {
  const [p] = await db().select().from(metaPerfil).where(eq(metaPerfil.userId, userId));
  if (!p) throw new NaoEncontrado("Perfil");
  return perfilApi(p);
}

/** As fichas do usuário, com a quantidade de exercícios de cada uma. */
export async function listarTreinos(userId: string): Promise<TreinoApi[]> {
  const linhas = await db()
    .select({ t: metaTreinos, n: count(metaExercicios.id) })
    .from(metaTreinos)
    .leftJoin(
      metaExercicios,
      and(eq(metaExercicios.treinoId, metaTreinos.id), eq(metaExercicios.ativo, true)),
    )
    .where(eq(metaTreinos.userId, userId))
    .groupBy(metaTreinos.id)
    .orderBy(asc(metaTreinos.letra));
  return linhas.map((l) => treinoApi(l.t, l.n));
}

export async function pesoAtual(userId: string): Promise<PesagemApi | null> {
  const [p] = await db()
    .select()
    .from(metaPesagens)
    .where(eq(metaPesagens.userId, userId))
    .orderBy(desc(metaPesagens.data), desc(metaPesagens.createdAt))
    .limit(1);
  return p ? pesagemApi(p) : null;
}

/**
 * A meta que vale hoje. A Meta 1 conta como atingida quando qualquer pesagem oficial chegou nela
 * (o maior peso oficial, não o último: o peso cair depois não a desfaz) ou quando o prazo passou.
 */
export async function metaAtivaDoUsuario(
  userId: string,
  perfil: PerfilApi,
  hoje: string,
): Promise<MetaAtivaApi> {
  const [{ maior }] = await db()
    .select({ maior: max(metaPesagens.pesoKg) })
    .from(metaPesagens)
    .where(and(eq(metaPesagens.userId, userId), eq(metaPesagens.oficial, true)));
  const ativa = metaAtiva(perfilDaApi(perfil), maior === null ? null : Number(maior), hoje);
  return { meta: ativa.meta, alvo_kg: ativa.alvoKg, data_alvo: ativa.dataAlvo };
}

/** O aviso da Academia aparece uma vez: depois que a pessoa o dispensa ele não volta. */
export async function dispensarAvisoAcademia(userId: string) {
  await exigirMeta(userId);
  await db().update(settings).set({ metaAvisoAcademia: null }).where(eq(settings.userId, userId));
}

/** Resumo do dia para a tela Hoje: dados crus, as telas e as regras puras fazem as contas. */
export async function obterHoje(
  userId: string,
  data?: string,
  agora = new Date(),
): Promise<HojeApi> {
  await exigirMeta(userId);
  const dia = dataDoPedido(data, agora);
  const [perfil, refeicoes, [linhaDia], treinos, peso, [config], [pendente]] = await Promise.all([
    obterPerfil(userId),
    db()
      .select({
        r: metaRefeicoes,
        feito: metaRefeicaoLog.feito,
        marcadoEm: metaRefeicaoLog.marcadoEm,
      })
      .from(metaRefeicoes)
      .leftJoin(
        metaRefeicaoLog,
        and(
          eq(metaRefeicaoLog.refeicaoId, metaRefeicoes.id),
          eq(metaRefeicaoLog.userId, userId),
          eq(metaRefeicaoLog.data, dia),
        ),
      )
      .where(and(eq(metaRefeicoes.userId, userId), eq(metaRefeicoes.ativo, true)))
      .orderBy(asc(metaRefeicoes.ordem)),
    db()
      .select()
      .from(metaDia)
      .where(and(eq(metaDia.userId, userId), eq(metaDia.data, dia))),
    listarTreinos(userId),
    pesoAtual(userId),
    db()
      .select({ aviso: settings.metaAvisoAcademia })
      .from(settings)
      .where(eq(settings.userId, userId)),
    db()
      .select()
      .from(metaAjustes)
      .where(and(eq(metaAjustes.userId, userId), eq(metaAjustes.status, "pendente")))
      .limit(1),
  ]);
  const diaSemana = diaDaSemana(dia);
  return {
    data: dia,
    dia_semana: diaSemana,
    perfil,
    refeicoes: refeicoes.map((l) => ({
      ...refeicaoApi(l.r),
      feito: l.feito ?? false,
      marcado_em: l.marcadoEm?.toISOString() ?? null,
    })),
    dia: diaApi(dia, linhaDia),
    treino_do_dia: treinos.find((t) => t.dia_semana === diaSemana) ?? null,
    treinos,
    peso_atual: peso,
    meta_ativa: await metaAtivaDoUsuario(userId, perfil, dia),
    ajuste_pendente: pendente ? ajusteApi(pendente) : null,
    aviso_academia: config?.aviso ?? null,
  };
}

/**
 * O dia da Meta para a Home. Devolve `null` quando a pessoa não recebe a Meta e também se algo
 * falhar: a Home continua de pé sem o card (o erro vai para o log).
 */
export async function resumoDaMetaParaHome(
  userId: string,
  agora = new Date(),
): Promise<HojeApi | null> {
  try {
    return await obterHoje(userId, undefined, agora);
  } catch (erro) {
    if (!(erro instanceof NaoEncontrado)) {
      // Só `name` e `message`: o erro do Drizzle carrega os parâmetros da consulta (peso, kcal).
      console.error(
        "Meta na Home falhou",
        erro instanceof Error ? erro.name : "Erro",
        erro instanceof Error ? erro.message : "",
      );
    }
    return null;
  }
}

/** Plano alimentar completo (inclusive refeições desativadas) e os ajustes de calorias já aplicados. */
export async function obterDieta(userId: string): Promise<DietaApi> {
  await exigirMeta(userId);
  const [perfil, refeicoes, aplicados] = await Promise.all([
    obterPerfil(userId),
    db()
      .select()
      .from(metaRefeicoes)
      .where(eq(metaRefeicoes.userId, userId))
      .orderBy(asc(metaRefeicoes.ordem)),
    db()
      .select()
      .from(metaAjustes)
      .where(and(eq(metaAjustes.userId, userId), eq(metaAjustes.status, "aplicado")))
      .orderBy(desc(metaAjustes.decididoEm)),
  ]);
  return {
    perfil,
    refeicoes: refeicoes.map(refeicaoApi),
    ajustes_aplicados: aplicados.map(ajusteApi),
  };
}

// ---------------------------------------------------------------- Refeições

/** Marca ou desmarca a refeição de um dia. Refeição de outro usuário responde 404 sem gravar. */
export async function marcarRefeicao(
  userId: string,
  refeicaoId: string,
  entrada: z.output<typeof logRefeicaoSchema>,
  agora = new Date(),
) {
  await exigirMeta(userId);
  const data = dataDoPedido(entrada.data, agora);
  const [refeicao] = await db()
    .select({ id: metaRefeicoes.id })
    .from(metaRefeicoes)
    .where(and(eq(metaRefeicoes.id, refeicaoId), eq(metaRefeicoes.userId, userId)));
  if (!refeicao) throw new NaoEncontrado("Refeição");

  const marcadoEm = entrada.feito ? agora : null;
  await db()
    .insert(metaRefeicaoLog)
    .values({ userId, data, refeicaoId, feito: entrada.feito, marcadoEm })
    .onConflictDoUpdate({
      target: [metaRefeicaoLog.userId, metaRefeicaoLog.data, metaRefeicaoLog.refeicaoId],
      set: { feito: entrada.feito, marcadoEm },
    });
  return {
    refeicao_id: refeicaoId,
    data,
    feito: entrada.feito,
    marcado_em: marcadoEm?.toISOString() ?? null,
  };
}

// ---------------------------------------------------------------- Água, suplementos e peso opcional

/**
 * Água (total, variação ou desfazer), suplementos e peso opcional do dia.
 * A pesagem opcional vira uma pesagem não oficial com origem `hoje` (uma por dia).
 */
export async function atualizarDia(
  userId: string,
  entrada: z.output<typeof diaSchema>,
  agora = new Date(),
): Promise<DiaApi> {
  await exigirMeta(userId);
  const data = dataDoPedido(entrada.data, agora);

  return naTransacao(async () => {
    await db().insert(metaDia).values({ userId, data }).onConflictDoNothing();
    const [atual] = await db()
      .select()
      .from(metaDia)
      .where(and(eq(metaDia.userId, userId), eq(metaDia.data, data)))
      .for("update");

    let aguaMl = atual.aguaMl;
    let historico = atual.aguaHistorico;
    if (entrada.agua_ml !== undefined || entrada.agua_delta !== undefined) {
      aguaMl = entrada.agua_ml ?? atual.aguaMl + (entrada.agua_delta ?? 0);
      if (aguaMl < 0 || aguaMl > AGUA_MAXIMA_ML) {
        throw new EntradaInvalida("A água do dia vai de 0 a 10.000 ml.");
      }
      historico = [...historico, aguaMl - atual.aguaMl].slice(-HISTORICO_DE_AGUA);
    } else if (entrada.desfazer_agua) {
      const ultima = historico.at(-1);
      if (ultima === undefined) {
        throw new Conflito("Não há nada para desfazer.", undefined, "sem_historico");
      }
      aguaMl = atual.aguaMl - ultima;
      historico = historico.slice(0, -1);
    }

    const mudancas: Partial<typeof metaDia.$inferInsert> = { aguaMl, aguaHistorico: historico };
    if (entrada.creatina !== undefined) mudancas.creatina = entrada.creatina;
    if (entrada.whey !== undefined) mudancas.whey = entrada.whey;
    if (entrada.peso_opcional_kg !== undefined) {
      mudancas.pesoOpcionalKg =
        entrada.peso_opcional_kg === null ? null : entrada.peso_opcional_kg.toFixed(2);
      await gravarPesagemDoDia(userId, data, mudancas.pesoOpcionalKg);
    }

    const [salvo] = await db()
      .update(metaDia)
      .set(mudancas)
      .where(and(eq(metaDia.id, atual.id), eq(metaDia.userId, userId)))
      .returning();
    return diaApi(data, salvo);
  });
}

/** Mantém a pesagem `hoje` do dia em sincronia com o peso opcional (apaga quando o peso sai). */
async function gravarPesagemDoDia(userId: string, data: string, pesoKg: string | null) {
  if (pesoKg === null) {
    await db()
      .delete(metaPesagens)
      .where(
        and(
          eq(metaPesagens.userId, userId),
          eq(metaPesagens.data, data),
          eq(metaPesagens.origem, "hoje"),
        ),
      );
    return;
  }
  await db()
    .insert(metaPesagens)
    .values({ userId, data, pesoKg, oficial: false, origem: "hoje" })
    .onConflictDoUpdate({
      target: [metaPesagens.userId, metaPesagens.data],
      targetWhere: sql`${metaPesagens.origem} = 'hoje'`,
      set: { pesoKg },
    });
}
