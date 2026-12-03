import "server-only";
import { and, asc, eq, gte, lt, sql } from "drizzle-orm";
import { chaveTurno, horariosComPadrao } from "@/lib/estudos";
import type { HojeApi } from "@/lib/meta-api";
import { DIAS_DE_PROVA, type EntradaPentagono } from "@/lib/pentagono-dia";
import { addDias, difDias, diaDaSemana, paraUtc, partesLocais } from "@/lib/tempo";
import type { Ocorrencia } from "../agenda/recorrencia";
import { db } from "../db";
import { checklistItems, planoBlocos, studySessions } from "../db/schema";
import { resumoDoErroParaLog } from "../log-erro";
import { obterAjustes, type Ajustes } from "./ajustes";
import { proximosPrazos } from "./avaliacoes";
import { feriadosEntre } from "./feriados";
import { sessaoConcluidaNoDia } from "./meta-treino";

// Os dados do dia para o pentágono (src/lib/pentagono-dia.ts faz as contas). Toda leitura abaixo
// filtra por `userId`. `doDia` e `meta` vêm de quem já os carregou para a Home (a agenda do dia e
// o resumo da Meta, ambos já filtrados pelo dono), para a página não buscar a mesma coisa duas vezes.
// Pelo mesmo motivo, `ajustesLidos` traz os ajustes que a Home já leu.

const DIA_EM_MIN = 24 * 60;

/** Início e fim da ocorrência como minutos do dia `hoje`: o que passa da meia-noite é cortado. */
function minutosNoDia(o: Ocorrencia, hoje: string, fuso: string) {
  const ini = partesLocais(o.inicio, fuso);
  const fim = partesLocais(o.fim, fuso);
  return {
    inicioMin: ini.data === hoje ? ini.minutos : 0,
    fimMin: fim.data === hoje ? fim.minutos : DIA_EM_MIN,
  };
}

const minutosDe = (o: Ocorrencia) => Math.round((o.fim.getTime() - o.inicio.getTime()) / 60_000);

/** Minutos de estudo feitos no dia: sessões da trilha e blocos do plano com `feita_em` no dia civil. */
async function estudoFeitoNoDia(
  userId: string,
  de: Date,
  ate: Date,
  horariosEstudo: Parameters<typeof horariosComPadrao>[0],
) {
  const [sessoes, blocos] = await Promise.all([
    db()
      .select({ data: studySessions.data, turno: studySessions.turno })
      .from(studySessions)
      .where(
        and(
          eq(studySessions.userId, userId),
          gte(studySessions.feitaEm, de),
          lt(studySessions.feitaEm, ate),
        ),
      ),
    db()
      .select({ minutos: sql<number>`coalesce(sum(${planoBlocos.minutos}), 0)::int` })
      .from(planoBlocos)
      .where(
        and(
          eq(planoBlocos.userId, userId),
          gte(planoBlocos.feitoEm, de),
          lt(planoBlocos.feitoEm, ate),
        ),
      ),
  ]);
  const horarios = horariosComPadrao(horariosEstudo);
  // A duração da sessão é a do turno em Ajustes; turno desligado não tem horário e vale 0.
  const daTrilha = sessoes.reduce(
    (soma, s) => soma + (horarios[chaveTurno(diaDaSemana(s.data), s.turno)]?.minutos ?? 0),
    0,
  );
  return daTrilha + (blocos[0]?.minutos ?? 0);
}

/** A prova aberta mais próxima, se cair nos próximos `DIAS_DE_PROVA` dias, com o checklist dela. */
async function provaMaisProxima(userId: string, hoje: string, fuso: string) {
  const [prova] = await proximosPrazos(userId, paraUtc(hoje, "00:00", fuso), 1);
  if (!prova) return null;
  const dias = difDias(hoje, partesLocais(prova.entregaEm, fuso).data);
  if (dias > DIAS_DE_PROVA) return null;
  const itens = await db()
    .select({ feito: checklistItems.feito })
    .from(checklistItems)
    .where(and(eq(checklistItems.userId, userId), eq(checklistItems.assessmentId, prova.id)))
    .orderBy(asc(checklistItems.posicao));
  return {
    titulo: prova.titulo,
    dias,
    itens: itens.length,
    feitos: itens.filter((i) => i.feito).length,
  };
}

async function metaDoPentagono(
  userId: string,
  hoje: string,
  meta: HojeApi | null,
): Promise<EntradaPentagono["meta"]> {
  if (!meta) return null;
  const treino = meta.treino_do_dia;
  const concluido = treino ? await sessaoConcluidaNoDia(userId, treino.id, hoje) : null;
  return {
    refeicoesFeitas: meta.refeicoes.filter((r) => r.feito).length,
    refeicoesTotal: meta.refeicoes.length,
    aguaMl: meta.dia.agua_ml,
    aguaMetaMl: meta.perfil.agua_ml,
    creatina: meta.dia.creatina,
    treinoDoDia: treino !== null,
    treinoConcluido: concluido !== null,
  };
}

export async function entradaDoPentagono(
  userId: string,
  {
    agora,
    doDia,
    meta,
    ajustesLidos,
  }: {
    agora: Date;
    doDia: readonly Ocorrencia[];
    meta: HojeApi | null;
    ajustesLidos?: Ajustes;
  },
): Promise<EntradaPentagono> {
  // Os ajustes lidos só valem se forem do mesmo usuário: defesa contra o chamador errar de dono.
  const ajustes = ajustesLidos?.userId === userId ? ajustesLidos : await obterAjustes(userId);
  const { fuso } = ajustes;
  const local = partesLocais(agora, fuso);
  const hoje = local.data;
  const [feriados, feitoMin, prova, metaDoDia] = await Promise.all([
    feriadosEntre(userId, hoje, hoje),
    estudoFeitoNoDia(
      userId,
      paraUtc(hoje, "00:00", fuso),
      paraUtc(addDias(hoje, 1), "00:00", fuso),
      ajustes.horariosEstudo,
    ),
    provaMaisProxima(userId, hoje, fuso),
    metaDoPentagono(userId, hoje, meta),
  ]);
  const sessoesEBlocos = doDia.filter(
    (o) => o.areaId === "estudos" && (o.origem === "sessao" || o.origem === "bloco"),
  );
  return {
    minutosAgora: local.minutos,
    diaSemana: local.diaSemana,
    aulas: doDia
      .filter((o) => o.areaId === "aulas" && o.origem === "evento" && !o.diaInteiro)
      .map((o) => minutosNoDia(o, hoje, fuso)),
    feriadoDeEstagio: feriados.some((f) => f.areasCanceladas.includes("estagio")),
    meta: metaDoDia,
    estudos: {
      planejadoMin: sessoesEBlocos.reduce((soma, o) => soma + minutosDe(o), 0),
      feitoMin,
      metaMin: ajustes.metaEstudoMin,
    },
    prova,
  };
}

/**
 * O pentágono para a Home. Devolve `null` se algo falhar: a Home continua de pé sem o cartão
 * (o erro vai para o log).
 */
export async function entradaDoPentagonoParaHome(
  userId: string,
  opcoes: Parameters<typeof entradaDoPentagono>[1],
): Promise<EntradaPentagono | null> {
  try {
    return await entradaDoPentagono(userId, opcoes);
  } catch (erro) {
    console.error("Pentágono na Home falhou", ...resumoDoErroParaLog(erro));
    return null;
  }
}
