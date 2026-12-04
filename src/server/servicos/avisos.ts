import "server-only";
import { and, eq, gt, inArray, isNull, lt, sql } from "drizzle-orm";
import { addDias, hojeLocal, horaLocal } from "@/lib/tempo";
import { TIPO_AVALIACAO_NOME } from "@/lib/dominio";
import { ehDiaUtil } from "@/lib/plano";
import {
  avisosDaFolga,
  avisosDeAvaliacoes,
  avisosDeBlocos,
  avisosDeCompromissos,
  avisosDeLembretes,
  avisosDeSessoes,
  diferencaAvisos,
  JANELA_MS,
  semAvisosEmAula,
  textoDaPerguntaDaFolga,
  textoDoAvisoDeBloco,
  type AlvoAviso,
} from "../avisos/planejar";
import { avisosDaMeta } from "../avisos/planejar-meta";
import { criarAgendador, type Agendador } from "../avisos/agendador";
import { enviarPush, type MensagemPush } from "../avisos/push";
import { db } from "../db";
import {
  assessments,
  metaDia,
  metaPerfil,
  metaRefeicaoLog,
  metaRefeicoes,
  metaTreinos,
  notifications,
  pushSubscriptions,
  reminders,
  settings,
  subjects,
} from "../db/schema";
import { obterAjustes } from "./ajustes";
import { compromissos } from "./agenda";
import { planoParaAvisos } from "./blocos";
import { ocorrenciasDeEstudo } from "./estudos";
import { entradaDeAvisosDaMeta, usaMeta } from "./meta-lembretes";

const URL_DO_ALVO: Record<AlvoAviso, string> = {
  sessao: "/estudos",
  evento: "/agenda",
  avaliacao: "/provas",
  lembrete: "/lembretes",
  bloco: "/",
  folga: "/",
  meta: "/meta",
};

export async function listarInscricoes(userId: string) {
  return db().select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
}

/** Todos os avisos que deveriam existir nas próximas 48 h, respeitando as áreas escolhidas em Ajustes. */
async function avisosDesejados(userId: string, agora: Date) {
  const ajustes = await obterAjustes(userId);
  const areas = new Set(ajustes.areasNoFeed);
  const hora = (d: Date) => horaLocal(d, ajustes.fuso);
  const hoje = hojeLocal(agora, ajustes.fuso);
  const intervalo = { de: hoje, ate: addDias(hoje, 3) };
  const fimJanela = new Date(agora.getTime() + JANELA_MS);

  const datasDaMeta = Array.from({ length: 3 }, (_, i) => addDias(hoje, i));
  const [c, estudo, avaliacoes, lembretes, plano, meta] = await Promise.all([
    compromissos(userId, intervalo),
    areas.has("estudos") ? ocorrenciasDeEstudo(userId, intervalo) : Promise.resolve([]),
    areas.has("provas")
      ? db()
          .select({
            id: assessments.id,
            titulo: assessments.titulo,
            tipo: assessments.tipo,
            sigla: subjects.sigla,
            entregaEm: assessments.entregaEm,
            lembrarMin: assessments.lembrarMin,
          })
          .from(assessments)
          .leftJoin(subjects, eq(subjects.id, assessments.subjectId))
          .where(
            and(
              eq(assessments.userId, userId),
              isNull(assessments.concluidaEm),
              gt(assessments.entregaEm, agora),
              // Até 3 dias além da janela: a véspera e o aviso de 3 dias antes da prova.
              lt(assessments.entregaEm, new Date(fimJanela.getTime() + 72 * 60 * 60_000)),
            ),
          )
      : Promise.resolve([]),
    db()
      .select({ id: reminders.id, texto: reminders.texto, quando: reminders.quando })
      .from(reminders)
      .where(
        and(
          eq(reminders.userId, userId),
          eq(reminders.concluido, false),
          gt(reminders.quando, agora),
          lt(reminders.quando, fimJanela),
        ),
      ),
    planoParaAvisos(userId, intervalo, agora),
    ajustes.notifMeta ? entradaDeAvisosDaMeta(userId, datasDaMeta) : Promise.resolve(null),
  ]);

  const datas = Array.from({ length: 4 }, (_, i) => addDias(hoje, i));
  const avisos = [
    ...(plano
      ? [
          ...avisosDeBlocos(plano.blocos, ajustes.avisoBlocosMin, agora, ajustes.fuso),
          ...avisosDaFolga(
            datas,
            plano.folgas,
            ajustes.perguntaFolga,
            plano.textosDaManha,
            agora,
            ajustes.fuso,
          ),
        ]
      : []),
    ...avisosDeSessoes(estudo, ajustes.avisoMin, agora, hora),
    ...avisosDeCompromissos(
      c.ocorrencias.filter((o) => areas.has(o.areaId)),
      new Map(c.eventos.map((e) => [e.id, e.lembrarMin])),
      agora,
      hora,
    ),
    ...avisosDeAvaliacoes(
      avaliacoes.map((a) => ({ ...a, tipo: TIPO_AVALIACAO_NOME[a.tipo] })),
      agora,
      hora,
      ajustes.notifProvas3d,
    ),
    ...avisosDeLembretes(lembretes, agora),
    ...(meta ? avisosDaMeta(meta, hoje, agora, ajustes.fuso) : []),
  ];
  if (!ajustes.silencioAula) return avisos;
  const aulas = c.ocorrencias.filter(
    (o) => o.origem === "evento" && o.areaId === "aulas" && !o.diaInteiro,
  );
  return semAvisosEmAula(avisos, aulas);
}

/**
 * Garante que o QStash tenha exatamente os avisos das próximas 48 h:
 * agenda os que faltam e cancela os que não valem mais. Sem aparelho inscrito, cancela tudo.
 */
export async function reconciliarAvisos(
  userId: string,
  agora = new Date(),
  agendador: Agendador = criarAgendador(),
) {
  const temAparelho = (await listarInscricoes(userId)).length > 0;
  const desejados = temAparelho ? await avisosDesejados(userId, agora) : [];
  const existentes = await db()
    .select()
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.status, "agendada"),
        gt(notifications.enviarEm, agora),
      ),
    );
  const { criar, cancelar } = diferencaAvisos(existentes, desejados);

  for (const c of cancelar) {
    if (c.qstashMessageId) await agendador.cancelar(c.qstashMessageId);
  }
  if (cancelar.length) {
    await db()
      .update(notifications)
      .set({ status: "cancelada" })
      .where(
        inArray(
          notifications.id,
          cancelar.map((c) => c.id),
        ),
      );
  }

  for (const d of criar) {
    const [linha] = await db()
      .insert(notifications)
      .values({
        userId,
        alvoTipo: d.alvoTipo,
        alvoId: d.alvoId,
        ocorrencia: d.ocorrencia,
        enviarEm: d.enviarEm,
        titulo: d.titulo,
        corpo: d.corpo,
      })
      // Um aviso cancelado antes pode voltar (ex.: sessão desmarcada como feita).
      .onConflictDoUpdate({
        target: [
          notifications.userId,
          notifications.alvoTipo,
          notifications.alvoId,
          notifications.enviarEm,
        ],
        setWhere: eq(notifications.userId, userId),
        set: { status: "agendada", titulo: d.titulo, corpo: d.corpo, qstashMessageId: null },
      })
      .returning({ id: notifications.id });
    const messageId = await agendador.agendar(linha.id, d.enviarEm);
    if (messageId)
      await db()
        .update(notifications)
        .set({ qstashMessageId: messageId })
        .where(eq(notifications.id, linha.id));
  }
  return { agendados: criar.length, cancelados: cancelar.length, qstash: agendador.ativo };
}

async function enviarParaAparelhos(userId: string, m: MensagemPush) {
  const inscricoes = await listarInscricoes(userId);
  let entregues = 0;
  for (const i of inscricoes) {
    const r = await enviarPush(i, m);
    if (r === "ok") entregues++;
    if (r === "expirada")
      await db().delete(pushSubscriptions).where(eq(pushSubscriptions.id, i.id));
  }
  return { aparelhos: inscricoes.length, entregues };
}

/**
 * Aviso da Meta no instante do envio: não toca se a Meta ou as notificações dela foram desligadas,
 * se o lembrete (relido do próprio usuário) foi desligado, se a refeição já foi marcada ou se a
 * creatina já foi tomada. É a segunda barreira: ao marcar, a
 * reconciliação já cancela o envio no QStash, e isto cobre a mensagem que já estava em trânsito.
 */
async function aindaVale(aviso: typeof notifications.$inferSelect) {
  const [tipo, ...resto] = aviso.alvoId.split(":");
  const data = resto[resto.length - 1];
  const [pref] = await db()
    .select({ notifMeta: settings.notifMeta })
    .from(settings)
    .where(eq(settings.userId, aviso.userId));
  if (!pref?.notifMeta || !(await usaMeta(aviso.userId))) return false;
  const [perfil] = await db().select().from(metaPerfil).where(eq(metaPerfil.userId, aviso.userId));
  if (!perfil) return false;
  if (tipo === "pesagem") return perfil.lembretePesagemAtivo;
  if (tipo === "treino") {
    const [t] = await db()
      .select({ ativo: metaTreinos.lembreteAtivo })
      .from(metaTreinos)
      .where(and(eq(metaTreinos.id, resto[0]), eq(metaTreinos.userId, aviso.userId)));
    return !!t?.ativo;
  }
  if (tipo === "refeicao") {
    const [r] = await db()
      .select({ ativo: metaRefeicoes.ativo, lembrete: metaRefeicoes.lembreteAtivo })
      .from(metaRefeicoes)
      .where(and(eq(metaRefeicoes.id, resto[0]), eq(metaRefeicoes.userId, aviso.userId)));
    if (!r?.ativo || !r.lembrete) return false;
    const [feita] = await db()
      .select({ id: metaRefeicaoLog.id })
      .from(metaRefeicaoLog)
      .where(
        and(
          eq(metaRefeicaoLog.userId, aviso.userId),
          eq(metaRefeicaoLog.refeicaoId, resto[0]),
          eq(metaRefeicaoLog.data, data),
          eq(metaRefeicaoLog.feito, true),
        ),
      );
    return !feita;
  }
  if (tipo === "creatina") {
    if (!perfil.lembreteCreatinaAtivo) return false;
    const [tomada] = await db()
      .select({ id: metaDia.id })
      .from(metaDia)
      .where(
        and(eq(metaDia.userId, aviso.userId), eq(metaDia.data, data), eq(metaDia.creatina, true)),
      );
    return !tomada;
  }
  return true;
}

/**
 * Texto de `bloco` e `folga` no instante do envio, ou nulo se o aviso não vale mais (bloco feito
 * ou fora do dia, folga respondida, plano não iniciado, conta sem plano, área estudos fora).
 * Os demais tipos seguem com o texto gravado.
 */
async function textoAtual(aviso: typeof notifications.$inferSelect, agora: Date) {
  const gravado = { titulo: aviso.titulo, corpo: aviso.corpo ?? "" };
  if (aviso.alvoTipo === "meta") return (await aindaVale(aviso)) ? gravado : null;
  if (aviso.alvoTipo !== "bloco" && aviso.alvoTipo !== "folga") return gravado;
  const [data, bloco] = aviso.alvoId.split(":");
  const plano = await planoParaAvisos(aviso.userId, { de: data, ate: data }, agora);
  if (!plano) return null;
  if (aviso.alvoTipo === "folga") {
    return ehDiaUtil(data) && !plano.folgas.has(data)
      ? textoDaPerguntaDaFolga(plano.textosDaManha.get(data) ?? "")
      : null;
  }
  const b = plano.blocos.find((x) => x.bloco === bloco);
  return b && b.bloco !== "manha" && !b.feito ? textoDoAvisoDeBloco(b) : null;
}

/** Chamado pelo QStash no horário: envia o aviso, se ainda estiver valendo. */
export async function dispararAviso(id: string, agora = new Date()) {
  const [aviso] = await db().select().from(notifications).where(eq(notifications.id, id));
  if (!aviso || aviso.status !== "agendada")
    return { enviado: false, motivo: "não está mais agendado" };
  const texto = await textoAtual(aviso, agora);
  if (!texto) {
    await db().update(notifications).set({ status: "cancelada" }).where(eq(notifications.id, id));
    return { enviado: false, motivo: "não vale mais" };
  }
  const r = await enviarParaAparelhos(aviso.userId, {
    ...texto,
    url: URL_DO_ALVO[aviso.alvoTipo],
    tag: `${aviso.alvoTipo}-${aviso.alvoId}`,
  });
  await db()
    .update(notifications)
    .set({ status: r.entregues > 0 ? "enviada" : "falhou" })
    .where(eq(notifications.id, id));
  return { enviado: r.entregues > 0, ...r };
}

export async function enviarTeste(userId: string) {
  return enviarParaAparelhos(userId, {
    titulo: "Pentagon",
    corpo: "Avisos ativos neste aparelho.",
    url: "/ajustes",
    tag: "teste",
  });
}

export async function salvarInscricao(
  userId: string,
  i: { endpoint: string; p256dh: string; auth: string; aparelho: string | null },
) {
  await db()
    .insert(pushSubscriptions)
    .values({ userId, ...i })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { userId, p256dh: i.p256dh, auth: i.auth, aparelho: i.aparelho },
    });
}

export async function removerInscricao(userId: string, endpoint: string) {
  await db()
    .delete(pushSubscriptions)
    .where(and(eq(pushSubscriptions.userId, userId), eq(pushSubscriptions.endpoint, endpoint)));
}

/** Cron diário: reconcilia todos os usuários com aparelho inscrito e limpa avisos órfãos. */
export async function reconciliarTodos(agora = new Date()) {
  const usuarios = await db()
    .selectDistinct({ userId: pushSubscriptions.userId })
    .from(pushSubscriptions);
  const agendador = criarAgendador();
  let agendados = 0;
  let cancelados = 0;
  for (const u of usuarios) {
    // Um usuário com erro não pode deixar os seguintes sem reconciliar.
    try {
      const r = await reconciliarAvisos(u.userId, agora, agendador);
      agendados += r.agendados;
      cancelados += r.cancelados;
    } catch (erro) {
      console.error("Reconciliar avisos falhou para o usuário", u.userId, erro);
    }
  }
  // Agendados há mais de 1 h que nunca dispararam: a mensagem se perdeu.
  const orfaos = await db()
    .update(notifications)
    .set({ status: "falhou" })
    .where(
      and(
        eq(notifications.status, "agendada"),
        lt(notifications.enviarEm, sql`now() - interval '1 hour'`),
      ),
    )
    .returning({ id: notifications.id });
  return { usuarios: usuarios.length, agendados, cancelados, orfaos: orfaos.length };
}
