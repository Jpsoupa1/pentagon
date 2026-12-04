import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { addDias, hojeLocal, horaLocal } from "../../lib/tempo";
import { normalizarNome } from "../../lib/meta/exercicios";
import {
  events,
  metaExercicios,
  metaPerfil,
  metaPesagens,
  metaRefeicoes,
  metaSeriesLog,
  metaSessoes,
  metaTreinos,
  settings,
} from "../db/schema";
import { Conflito } from "../erros";
import { ACADEMIA_ORIGINAL } from "../rotina/seed";
import type { PlanoImportado } from "./plano-schema";
import { macrosParaBanco } from "./taco";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type QualquerDb = NodePgDatabase<any>;

export const AVISO_ACADEMIA =
  "A Academia antiga continua na sua Agenda porque você a alterou. O treino agora vem da Meta, que é outro compromisso. Apague a Academia antiga se não precisar mais dela.";

/** Descanso longo para os exercícios pesados (até 8 reps), curto para os demais. */
export const descansoDe = (repsMin: number) => (repsMin <= 8 ? 120 : 60);

export const INCREMENTO_PADRAO_KG = 2.5;

export type ResultadoDaImportacao = {
  /** Havia plano e ele foi trocado (`substituir`). */
  substituiu: boolean;
  academiaEncerrada: boolean;
};

/**
 * Grava o plano da Meta de um usuário numa única transação: perfil, refeições, treinos,
 * exercícios e a pesagem inicial oficial. Quem chama já validou o plano e a permissão.
 *
 * Já existe plano: recusa (409, motivo `plano_existente`), a menos que `substituir`. Substituir
 * troca o plano e nunca apaga o que a pessoa registrou:
 * * perfil: troca só as metas e os dados do plano; ajustes aplicados, limiares e lembretes ficam;
 * * refeições: casam pela chave. As que o plano novo não traz ficam inativas (o registro das refeições feitas fica);
 * * treinos: casam pela letra. Um treino com sessões que o plano novo não traz bloqueia a troca
 *   (409, motivo `treino_com_historico`): inclua a letra no plano. Sem sessões, ele sai;
 * * exercícios: casam pelo nome dentro do treino. Os que o plano novo não traz saem se nunca
 *   tiveram série registrada, e ficam inativos (só no histórico) se tiveram;
 * * pesagens, medidas, ajustes, sessões, séries e logs: intocados. A pesagem inicial nova só entra
 *   se a data inicial ainda não tiver uma oficial.
 */
export async function importarPlano(
  db: QualquerDb,
  userId: string,
  plano: PlanoImportado,
  { substituir = false, agora = new Date() }: { substituir?: boolean; agora?: Date } = {},
): Promise<ResultadoDaImportacao> {
  await db.insert(settings).values({ userId }).onConflictDoNothing();

  return db.transaction(async (tx) => {
    // Trava a linha do usuário: duas importações ao mesmo tempo não passam juntas pela checagem.
    const [ajuste] = await tx
      .select()
      .from(settings)
      .where(eq(settings.userId, userId))
      .for("update");
    const [perfilAtual] = await tx
      .select({ userId: metaPerfil.userId })
      .from(metaPerfil)
      .where(eq(metaPerfil.userId, userId));
    const jaTinha = !!ajuste.metaSemeadaEm || !!perfilAtual;
    if (jaTinha && !substituir) {
      throw new Conflito(
        "Você já tem um plano na Meta. Confirme a substituição para trocar o plano. Registros, pesagens e medidas continuam.",
        undefined,
        "plano_existente",
      );
    }

    await gravarPerfil(tx, userId, plano.perfil);
    await gravarRefeicoes(tx, userId, plano);
    await gravarTreinos(tx, userId, plano);

    // Pesagem inicial oficial: o índice de uma oficial por dia barra a repetição.
    await tx
      .insert(metaPesagens)
      .values({
        userId,
        data: plano.perfil.dataInicial,
        pesoKg: plano.perfil.pesoInicialKg,
        oficial: true,
        origem: "app",
      })
      .onConflictDoNothing();

    const academia = await tratarAcademiaAntiga(tx, userId, agora);
    await tx
      .update(settings)
      .set({
        metaSemeadaEm: ajuste.metaSemeadaEm ?? agora,
        // O aviso aparece na primeira importação; reimportar não o traz de volta depois de dispensado.
        ...(!jaTinha && academia.mantida ? { metaAvisoAcademia: AVISO_ACADEMIA } : {}),
      })
      .where(eq(settings.userId, userId));
    return { substituiu: jaTinha, academiaEncerrada: academia.encerrada };
  });
}

async function gravarPerfil(tx: QualquerDb, userId: string, perfil: PlanoImportado["perfil"]) {
  const dados = {
    alturaCm: perfil.alturaCm,
    pesoInicialKg: perfil.pesoInicialKg,
    dataInicial: perfil.dataInicial,
    meta1Kg: perfil.meta1Kg,
    meta1Data: perfil.meta1Data,
    meta2Kg: perfil.meta2Kg,
    ritmo2Min: perfil.ritmo2Min,
    ritmo2Max: perfil.ritmo2Max,
    kcalDia: perfil.kcalDia,
    proteinaG: perfil.proteinaG,
    carboG: perfil.carboG,
    gorduraG: perfil.gorduraG,
    aguaMl: perfil.aguaMl,
    creatinaG: perfil.creatinaG,
  };
  await tx
    .insert(metaPerfil)
    .values({ userId, ...dados })
    .onConflictDoUpdate({ target: metaPerfil.userId, set: { ...dados, updatedAt: sql`now()` } });
}

async function gravarRefeicoes(tx: QualquerDb, userId: string, plano: PlanoImportado) {
  for (const r of plano.refeicoes) {
    const dados = {
      ordem: r.ordem,
      nome: r.nome,
      horario: r.horario,
      itens: r.itens,
      substituicoes: r.substituicoes,
      ativo: true,
      ...macrosParaBanco(r),
    };
    await tx
      .insert(metaRefeicoes)
      .values({ userId, chave: r.chave, ...dados })
      .onConflictDoUpdate({ target: [metaRefeicoes.userId, metaRefeicoes.chave], set: dados });
  }
  // Fora do plano novo: inativa em vez de apagar, para o registro das refeições feitas continuar.
  await tx
    .update(metaRefeicoes)
    .set({ ativo: false })
    .where(
      and(
        eq(metaRefeicoes.userId, userId),
        notInArray(
          metaRefeicoes.chave,
          plano.refeicoes.map((r) => r.chave),
        ),
      ),
    );
}

async function gravarTreinos(tx: QualquerDb, userId: string, plano: PlanoImportado) {
  const letras = plano.treinos.map((t) => t.letra);
  await removerTreinosForaDoPlano(tx, userId, letras);

  for (const t of plano.treinos) {
    const dados = {
      nome: t.nome,
      diaSemana: t.diaSemana,
      horarioInicio: plano.horario_treino.inicio,
      horarioFim: plano.horario_treino.fim,
    };
    const [treino] = await tx
      .insert(metaTreinos)
      .values({ userId, letra: t.letra, ...dados })
      .onConflictDoUpdate({ target: [metaTreinos.userId, metaTreinos.letra], set: dados })
      .returning({ id: metaTreinos.id });
    await gravarExercicios(tx, userId, treino.id, t.exercicios);
  }
}

async function removerTreinosForaDoPlano(tx: QualquerDb, userId: string, letras: string[]) {
  const fora = await tx
    .select({ id: metaTreinos.id, letra: metaTreinos.letra })
    .from(metaTreinos)
    .where(and(eq(metaTreinos.userId, userId), notInArray(metaTreinos.letra, letras)));
  if (!fora.length) return;

  const comSessao = await tx
    .selectDistinct({ treinoId: metaSessoes.treinoId })
    .from(metaSessoes)
    .where(
      and(
        eq(metaSessoes.userId, userId),
        inArray(
          metaSessoes.treinoId,
          fora.map((t) => t.id),
        ),
      ),
    );
  if (comSessao.length) {
    const bloqueados = fora.filter((t) => comSessao.some((s) => s.treinoId === t.id));
    throw new Conflito(
      `O treino ${bloqueados.map((t) => t.letra).join(", ")} tem sessões registradas e não pode sair do plano. Inclua essa letra no plano novo. Nada foi trocado.`,
      undefined,
      "treino_com_historico",
    );
  }
  await tx.delete(metaTreinos).where(
    and(
      eq(metaTreinos.userId, userId),
      inArray(
        metaTreinos.id,
        fora.map((t) => t.id),
      ),
    ),
  );
}

async function gravarExercicios(
  tx: QualquerDb,
  userId: string,
  treinoId: string,
  novos: PlanoImportado["treinos"][number]["exercicios"],
) {
  const atuais = await tx
    .select()
    .from(metaExercicios)
    .where(and(eq(metaExercicios.userId, userId), eq(metaExercicios.treinoId, treinoId)));
  // O índice (treino, ordem) é único: tira todos do caminho antes de reordenar.
  await tx
    .update(metaExercicios)
    .set({ ordem: sql`${metaExercicios.ordem} + 1000` })
    .where(and(eq(metaExercicios.userId, userId), eq(metaExercicios.treinoId, treinoId)));

  const casados = new Set<string>();
  for (const [i, e] of novos.entries()) {
    const dados = {
      ordem: i + 1,
      nome: e.nome,
      series: e.series,
      repsMin: e.repsMin,
      repsMax: e.repsMax,
      porPerna: e.porPerna,
      descansoS: descansoDe(e.repsMin),
      incrementoKg: (e.incrementoKg ?? INCREMENTO_PADRAO_KG).toFixed(2),
      variantes: e.variantes,
      apelidos: e.apelidos,
      ativo: true,
    };
    const igual = atuais.find(
      (a) => !casados.has(a.id) && normalizarNome(a.nome) === normalizarNome(e.nome),
    );
    if (igual) {
      casados.add(igual.id);
      await tx
        .update(metaExercicios)
        .set(dados)
        .where(and(eq(metaExercicios.id, igual.id), eq(metaExercicios.userId, userId)));
    } else {
      await tx.insert(metaExercicios).values({ userId, treinoId, ...dados });
    }
  }

  // Os que o plano novo não traz: apagados se nunca tiveram série, inativos se tiveram.
  const sobras = atuais.filter((a) => !casados.has(a.id));
  if (!sobras.length) return;
  const comSerie = await tx
    .selectDistinct({ id: metaSeriesLog.exercicioId })
    .from(metaSeriesLog)
    .where(
      and(
        eq(metaSeriesLog.userId, userId),
        inArray(
          metaSeriesLog.exercicioId,
          sobras.map((e) => e.id),
        ),
      ),
    );
  const guardar = new Set(comSerie.map((s) => s.id));
  let ordem = novos.length;
  for (const e of sobras) {
    const alvo = and(eq(metaExercicios.id, e.id), eq(metaExercicios.userId, userId));
    if (guardar.has(e.id)) {
      await tx.update(metaExercicios).set({ ativo: false, ordem: ++ordem }).where(alvo);
    } else {
      await tx.delete(metaExercicios).where(alvo);
    }
  }
}

/**
 * A Academia do seed antigo sai da Agenda, mas só se continuar igual ao original (título, segunda
 * a sexta, 16:00 e duração). Nada é apagado: a série é encerrada ontem (`repete_ate`), então
 * as ocorrências passadas, as exceções e as notas continuam. Se o usuário a mexeu, ela fica e
 * ganha um aviso.
 */
async function tratarAcademiaAntiga(tx: QualquerDb, userId: string, agora: Date) {
  const candidatas = await tx
    .select()
    .from(events)
    .where(and(eq(events.userId, userId), eq(events.titulo, ACADEMIA_ORIGINAL.titulo)));
  const originais = candidatas.filter(
    (e) =>
      !e.diaInteiro &&
      horaLocal(e.inicio, e.fuso) === ACADEMIA_ORIGINAL.hora &&
      (ACADEMIA_ORIGINAL.minutos as readonly number[]).includes(e.duracaoMin) &&
      mesmosDias(e.diasSemana, ACADEMIA_ORIGINAL.dias),
  );
  let encerrada = false;
  for (const e of originais) {
    const ontem = addDias(hojeLocal(agora, e.fuso), -1);
    if (e.repeteAte && e.repeteAte <= ontem) continue; // já terminava antes
    await tx
      .update(events)
      .set({ repeteAte: ontem })
      .where(and(eq(events.id, e.id), eq(events.userId, userId)));
    encerrada = true;
  }
  return { encerrada, mantida: candidatas.length > originais.length };
}

const mesmosDias = (a: number[] | null, b: readonly number[]) =>
  !!a &&
  a.length === b.length &&
  [...a].sort((x, y) => x - y).join() === [...b].sort((x, y) => x - y).join();
