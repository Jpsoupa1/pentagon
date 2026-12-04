import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, isNull, lt, ne, sql } from "drizzle-orm";
import type { z } from "zod";
import type { LetraTreino } from "@/lib/dominio";
import type {
  AbrirSessaoApi,
  FichaApi,
  HistoricoExercicioApi,
  ResumoSessaoApi,
  SerieApi,
  SerieFeitaApi,
  UltimaSessaoApi,
  abrirSessaoSchema,
  serieSchema,
} from "@/lib/meta-api";
import { db } from "../db";
import { metaExercicios, metaSeriesLog, metaSessoes, metaTreinos } from "../db/schema";
import { Conflito, EntradaInvalida, NaoEncontrado } from "../erros";
import { dataDoPedido, exigirMeta, listarTreinos } from "./meta";
import { exercicioApi, serieApi, sessaoApi } from "./meta-mapas";

const aoFim = (s: typeof metaSeriesLog.$inferSelect): SerieFeitaApi => ({
  numero: s.numero,
  carga_kg: Number(s.cargaKg),
  reps: s.reps,
  variante: s.variante,
});

const volumeDe = (series: { carga_kg: number; reps: number }[]) =>
  Math.round(series.reduce((t, s) => t + s.carga_kg * s.reps, 0) * 100) / 100;

async function exercicioDoUsuario(userId: string, id: string) {
  const [e] = await db()
    .select()
    .from(metaExercicios)
    .where(and(eq(metaExercicios.id, id), eq(metaExercicios.userId, userId)));
  if (!e) throw new NaoEncontrado("Exercício");
  return e;
}

async function sessaoDoUsuario(userId: string, id: string) {
  const [s] = await db()
    .select()
    .from(metaSessoes)
    .where(and(eq(metaSessoes.id, id), eq(metaSessoes.userId, userId)));
  if (!s) throw new NaoEncontrado("Sessão");
  return s;
}

const seriesDaSessao = (userId: string, sessaoId: string) =>
  db()
    .select()
    .from(metaSeriesLog)
    .where(and(eq(metaSeriesLog.userId, userId), eq(metaSeriesLog.sessaoId, sessaoId)))
    .orderBy(asc(metaSeriesLog.exercicioId), asc(metaSeriesLog.numero));

// ---------------------------------------------------------------- Ficha

/**
 * Ficha do treino: exercícios, a sessão aberta de hoje e, por exercício, a última sessão concluída.
 * Só dados crus: a sugestão de carga é calculada pela regra pura de `src/lib/meta/`.
 */
export async function obterFicha(
  userId: string,
  letra: LetraTreino,
  agora = new Date(),
): Promise<FichaApi> {
  await exigirMeta(userId);
  const hoje = dataDoPedido(undefined, agora);
  const treinos = await listarTreinos(userId);
  const treino = treinos.find((t) => t.letra === letra);
  if (!treino) throw new NaoEncontrado("Treino");

  const exercicios = await db()
    .select()
    .from(metaExercicios)
    .where(
      and(
        eq(metaExercicios.userId, userId),
        eq(metaExercicios.treinoId, treino.id),
        eq(metaExercicios.ativo, true),
      ),
    )
    .orderBy(asc(metaExercicios.ordem));
  const ultimas = await ultimasSessoes(
    userId,
    exercicios.map((e) => e.id),
  );

  const [aberta] = await db()
    .select()
    .from(metaSessoes)
    .where(
      and(
        eq(metaSessoes.userId, userId),
        eq(metaSessoes.treinoId, treino.id),
        eq(metaSessoes.data, hoje),
        isNull(metaSessoes.concluidoEm),
      ),
    );
  const seriesAbertas = aberta ? await seriesDaSessao(userId, aberta.id) : [];
  const concluida = aberta ? null : await sessaoConcluidaNoDia(userId, treino.id, hoje);

  return {
    treino,
    treinos,
    sessao_aberta: aberta ? { ...sessaoApi(aberta), series: seriesAbertas.map(serieApi) } : null,
    sessao_concluida_hoje: concluida
      ? {
          ...sessaoApi(concluida),
          series: (await seriesDaSessao(userId, concluida.id)).map(serieApi),
          resumo: await resumoDaSessao(userId, concluida),
        }
      : null,
    exercicios: exercicios.map((e) => ({
      ...exercicioApi(e),
      ultima_sessao: ultimas.get(e.id) ?? null,
    })),
  };
}

/** A sessão já concluída do treino no dia (a mais recente), se houver. */
export async function sessaoConcluidaNoDia(userId: string, treinoId: string, data: string) {
  const [concluida] = await db()
    .select()
    .from(metaSessoes)
    .where(
      and(
        eq(metaSessoes.userId, userId),
        eq(metaSessoes.treinoId, treinoId),
        eq(metaSessoes.data, data),
        isNotNull(metaSessoes.concluidoEm),
      ),
    )
    .orderBy(desc(metaSessoes.concluidoEm))
    .limit(1);
  return concluida ?? null;
}

/** Para cada exercício, a sessão concluída mais recente em que ele teve série concluída. */
async function ultimasSessoes(userId: string, exercicioIds: string[]) {
  const saida = new Map<string, UltimaSessaoApi>();
  if (!exercicioIds.length) return saida;
  const recentes = await db()
    .selectDistinctOn([metaSeriesLog.exercicioId], {
      exercicioId: metaSeriesLog.exercicioId,
      sessaoId: metaSessoes.id,
      data: metaSessoes.data,
      concluidoEm: metaSessoes.concluidoEm,
    })
    .from(metaSeriesLog)
    .innerJoin(metaSessoes, eq(metaSessoes.id, metaSeriesLog.sessaoId))
    .where(
      and(
        eq(metaSeriesLog.userId, userId),
        eq(metaSessoes.userId, userId),
        inArray(metaSeriesLog.exercicioId, exercicioIds),
        eq(metaSeriesLog.concluida, true),
        isNotNull(metaSessoes.concluidoEm),
      ),
    )
    .orderBy(metaSeriesLog.exercicioId, desc(metaSessoes.concluidoEm));
  if (!recentes.length) return saida;

  const series = await db()
    .select()
    .from(metaSeriesLog)
    .where(
      and(
        eq(metaSeriesLog.userId, userId),
        eq(metaSeriesLog.concluida, true),
        inArray(
          metaSeriesLog.sessaoId,
          recentes.map((r) => r.sessaoId),
        ),
        inArray(
          metaSeriesLog.exercicioId,
          recentes.map((r) => r.exercicioId),
        ),
      ),
    )
    .orderBy(asc(metaSeriesLog.numero));
  for (const r of recentes) {
    saida.set(r.exercicioId, {
      sessao_id: r.sessaoId,
      data: r.data,
      concluido_em: r.concluidoEm!.toISOString(),
      series: series
        .filter((s) => s.sessaoId === r.sessaoId && s.exercicioId === r.exercicioId)
        .map(aoFim),
    });
  }
  return saida;
}

// ---------------------------------------------------------------- Sessão

/**
 * Abre a sessão do treino no dia ou devolve a que já estava aberta (no máximo uma por treino e dia).
 * Treino já concluído no dia não abre outra: responde 409 `treino_concluido_hoje`. Outro treino
 * (outra letra) no mesmo dia abre normalmente.
 */
export async function abrirSessao(
  userId: string,
  entrada: z.output<typeof abrirSessaoSchema>,
  agora = new Date(),
): Promise<AbrirSessaoApi> {
  await exigirMeta(userId);
  const data = dataDoPedido(entrada.data, agora);
  const [treino] = await db()
    .select({ id: metaTreinos.id })
    .from(metaTreinos)
    .where(and(eq(metaTreinos.id, entrada.treino_id), eq(metaTreinos.userId, userId)));
  if (!treino) throw new NaoEncontrado("Treino");

  const aberta = () =>
    db()
      .select()
      .from(metaSessoes)
      .where(
        and(
          eq(metaSessoes.userId, userId),
          eq(metaSessoes.treinoId, treino.id),
          eq(metaSessoes.data, data),
          isNull(metaSessoes.concluidoEm),
        ),
      );
  let [sessao] = await aberta();
  const reaproveitada = !!sessao;
  if (!sessao) {
    if (await sessaoConcluidaNoDia(userId, treino.id, data)) {
      throw new Conflito("Este treino já foi concluído hoje.", undefined, "treino_concluido_hoje");
    }
    [sessao] = await db()
      .insert(metaSessoes)
      .values({ userId, treinoId: treino.id, data, iniciadoEm: agora })
      .onConflictDoNothing()
      .returning();
    // Outra chamada abriu no mesmo instante: o índice barrou a segunda, ficamos com a primeira.
    sessao ??= (await aberta())[0];
  }
  const series = await seriesDaSessao(userId, sessao.id);
  return { ...sessaoApi(sessao), reaproveitada, series: series.map(serieApi) };
}

// ---------------------------------------------------------------- Séries

const VIOLACAO_UNICA = "23505";

function violouChaveUnica(erro: unknown) {
  const e = erro as { code?: string; cause?: { code?: string } };
  return e?.code === VIOLACAO_UNICA || e?.cause?.code === VIOLACAO_UNICA;
}

/**
 * Grava (ou corrige) uma série. A `chave_idem` vem do cliente: o mesmo pedido repetido pela fila
 * offline devolve a série já gravada, sem duplicar nem sobrescrever uma correção mais nova.
 */
export async function gravarSerie(
  userId: string,
  entrada: z.output<typeof serieSchema>,
  agora = new Date(),
): Promise<SerieApi> {
  await exigirMeta(userId);
  const porChave = () =>
    db()
      .select()
      .from(metaSeriesLog)
      .where(
        and(eq(metaSeriesLog.userId, userId), eq(metaSeriesLog.chaveIdem, entrada.chave_idem)),
      );
  const [repetida] = await porChave();
  if (repetida) return serieApi(repetida);

  const sessao = await sessaoDoUsuario(userId, entrada.sessao_id);
  const exercicio = await exercicioDoUsuario(userId, entrada.exercicio_id);
  if (exercicio.treinoId !== sessao.treinoId) throw new NaoEncontrado("Exercício");
  if (sessao.concluidoEm) {
    throw new Conflito("A sessão já foi concluída.", undefined, "sessao_concluida");
  }
  const variante = entrada.variante ?? null;
  if (variante !== null && !exercicio.variantes.includes(variante)) {
    throw new EntradaInvalida("Variante desconhecida para este exercício.");
  }

  const valores = {
    cargaKg: entrada.carga_kg.toFixed(2),
    reps: entrada.reps,
    concluida: entrada.concluida,
    variante,
    registradoEm: agora,
    chaveIdem: entrada.chave_idem,
  };
  try {
    const [salva] = await db()
      .insert(metaSeriesLog)
      .values({
        userId,
        sessaoId: sessao.id,
        exercicioId: exercicio.id,
        numero: entrada.numero,
        ...valores,
      })
      .onConflictDoUpdate({
        target: [
          metaSeriesLog.userId,
          metaSeriesLog.sessaoId,
          metaSeriesLog.exercicioId,
          metaSeriesLog.numero,
        ],
        set: valores,
      })
      .returning();
    return serieApi(salva);
  } catch (erro) {
    // Duas entregas da mesma chave ao mesmo tempo: a segunda cai aqui e devolve a primeira.
    if (!violouChaveUnica(erro)) throw erro;
    const [existente] = await porChave();
    if (!existente) throw erro;
    return serieApi(existente);
  }
}

/**
 * Conclui a sessão e devolve o resumo. Concluir de novo devolve o mesmo resumo, sem mudar o horário.
 * Recorde de carga: mais pesado do que tudo o que o exercício já teve em sessões concluídas antes.
 */
export async function concluirSessao(
  userId: string,
  sessaoId: string,
  agora = new Date(),
): Promise<ResumoSessaoApi> {
  await exigirMeta(userId);
  let sessao = await sessaoDoUsuario(userId, sessaoId);
  if (!sessao.concluidoEm) {
    const [concluida] = await db()
      .update(metaSessoes)
      .set({ concluidoEm: agora })
      .where(
        and(
          eq(metaSessoes.id, sessao.id),
          eq(metaSessoes.userId, userId),
          isNull(metaSessoes.concluidoEm),
        ),
      )
      .returning();
    sessao = concluida ?? (await sessaoDoUsuario(userId, sessaoId));
  }
  return resumoDaSessao(userId, sessao);
}

/** Resumo de uma sessão já concluída: o mesmo que o Concluir devolve, sem mudar nada. */
export async function resumoDaSessao(
  userId: string,
  sessao: typeof metaSessoes.$inferSelect,
): Promise<ResumoSessaoApi> {
  const concluidoEm = sessao.concluidoEm!;

  const [[treino], exercicios, series] = await Promise.all([
    db()
      .select({ letra: metaTreinos.letra, nome: metaTreinos.nome })
      .from(metaTreinos)
      .where(and(eq(metaTreinos.id, sessao.treinoId), eq(metaTreinos.userId, userId))),
    db()
      .select()
      .from(metaExercicios)
      .where(and(eq(metaExercicios.userId, userId), eq(metaExercicios.treinoId, sessao.treinoId))),
    seriesDaSessao(userId, sessao.id),
  ]);
  const feitas = series.filter((s) => s.concluida).map((s) => ({ ...serieApi(s) }));

  const recordes: ResumoSessaoApi["recordes"] = [];
  for (const e of exercicios) {
    const dele = feitas.filter((s) => s.exercicio_id === e.id);
    if (!dele.length) continue;
    const atual = Math.max(...dele.map((s) => s.carga_kg));
    const [anterior] = await db()
      .select({ maxima: sql<string | null>`max(${metaSeriesLog.cargaKg})` })
      .from(metaSeriesLog)
      .innerJoin(metaSessoes, eq(metaSessoes.id, metaSeriesLog.sessaoId))
      .where(
        and(
          eq(metaSeriesLog.userId, userId),
          eq(metaSessoes.userId, userId),
          eq(metaSeriesLog.exercicioId, e.id),
          eq(metaSeriesLog.concluida, true),
          ne(metaSessoes.id, sessao.id),
          lt(metaSessoes.concluidoEm, concluidoEm),
        ),
      );
    if (anterior?.maxima != null && atual > Number(anterior.maxima)) {
      recordes.push({
        exercicio_id: e.id,
        nome: e.nome,
        carga_kg: atual,
        anterior_kg: Number(anterior.maxima),
      });
    }
  }

  return {
    sessao_id: sessao.id,
    treino: treino ?? { letra: "", nome: "" },
    concluido_em: concluidoEm.toISOString(),
    duracao_min: Math.max(
      0,
      Math.round((concluidoEm.getTime() - sessao.iniciadoEm.getTime()) / 60_000),
    ),
    series_feitas: feitas.length,
    series_previstas: exercicios.reduce((t, e) => t + e.series, 0),
    volume_kg: volumeDe(feitas),
    recordes,
  };
}

// ---------------------------------------------------------------- Histórico

const SESSOES_NO_HISTORICO = 30;

/** Séries concluídas do exercício nas últimas sessões concluídas, da mais recente para a mais antiga. */
export async function historicoDoExercicio(
  userId: string,
  exercicioId: string,
): Promise<HistoricoExercicioApi> {
  await exigirMeta(userId);
  const exercicio = await exercicioDoUsuario(userId, exercicioId);
  const sessoes = await db()
    .select({ id: metaSessoes.id, data: metaSessoes.data, concluidoEm: metaSessoes.concluidoEm })
    .from(metaSessoes)
    .where(
      and(
        eq(metaSessoes.userId, userId),
        isNotNull(metaSessoes.concluidoEm),
        sql`exists (select 1 from ${metaSeriesLog} where ${metaSeriesLog.sessaoId} = ${metaSessoes.id} and ${metaSeriesLog.userId} = ${userId} and ${metaSeriesLog.exercicioId} = ${exercicio.id} and ${metaSeriesLog.concluida})`,
      ),
    )
    .orderBy(desc(metaSessoes.concluidoEm))
    .limit(SESSOES_NO_HISTORICO);
  const series = sessoes.length
    ? await db()
        .select()
        .from(metaSeriesLog)
        .where(
          and(
            eq(metaSeriesLog.userId, userId),
            eq(metaSeriesLog.exercicioId, exercicio.id),
            eq(metaSeriesLog.concluida, true),
            inArray(
              metaSeriesLog.sessaoId,
              sessoes.map((s) => s.id),
            ),
          ),
        )
        .orderBy(asc(metaSeriesLog.numero))
    : [];

  return {
    exercicio: exercicioApi(exercicio),
    sessoes: sessoes.map((s) => {
      const dela = series.filter((x) => x.sessaoId === s.id).map(aoFim);
      return {
        sessao_id: s.id,
        data: s.data,
        series: dela,
        melhor_carga_kg: Math.max(...dela.map((x) => x.carga_kg)),
        volume_kg: volumeDe(dela),
      };
    }),
  };
}
