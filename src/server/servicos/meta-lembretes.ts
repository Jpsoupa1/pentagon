import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import type { z } from "zod";
import type { LembreteMetaApi, lembreteMetaSchema } from "@/lib/meta-api";
import { db } from "../db";
import {
  metaDia,
  metaPerfil,
  metaRefeicaoLog,
  metaRefeicoes,
  metaTreinos,
  users,
} from "../db/schema";
import type { EntradaMeta } from "../avisos/planejar-meta";
import { NaoEncontrado } from "../erros";
import { recebeConteudoPessoal } from "../permissao";
import { temDonosDefinidos } from "../plano/migracao";
import { exigirMeta } from "./meta";

const hm = (v: string) => v.slice(0, 5);
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** Mesma regra de `exigirMeta`, mas sem semear nem lançar: o disparo e o planejamento só consultam. */
export async function usaMeta(userId: string) {
  if (!temDonosDefinidos()) return false;
  const [u] = await db().select({ email: users.email }).from(users).where(eq(users.id, userId));
  return !!u && recebeConteudoPessoal(u.email);
}

/** Lista dos lembretes da Meta para a tela Lembretes: um por pesagem, creatina, refeição e treino. */
export async function listarLembretesDaMeta(userId: string): Promise<LembreteMetaApi[]> {
  await exigirMeta(userId);
  const [[perfil], refeicoes, treinos] = await Promise.all([
    db().select().from(metaPerfil).where(eq(metaPerfil.userId, userId)),
    db()
      .select()
      .from(metaRefeicoes)
      .where(and(eq(metaRefeicoes.userId, userId), eq(metaRefeicoes.ativo, true)))
      .orderBy(asc(metaRefeicoes.ordem)),
    db()
      .select()
      .from(metaTreinos)
      .where(eq(metaTreinos.userId, userId))
      .orderBy(asc(metaTreinos.diaSemana)),
  ]);
  if (!perfil) return [];

  const saida: LembreteMetaApi[] = [
    {
      alvo: "pesagem",
      id: null,
      rotulo: "Pesagem",
      quando: "terça",
      ativo: perfil.lembretePesagemAtivo,
      horario: hm(perfil.lembretePesagemHorario),
      horario_editavel: true,
    },
    ...refeicoes.map((r) => ({
      alvo: "refeicao" as const,
      id: r.id,
      rotulo: r.nome,
      quando: "todo dia",
      ativo: r.lembreteAtivo,
      horario: hm(r.lembreteHorario ?? r.horario),
      horario_editavel: true,
    })),
    {
      alvo: "creatina",
      id: null,
      rotulo: "Creatina",
      quando: "todo dia",
      ativo: perfil.lembreteCreatinaAtivo,
      horario: hm(perfil.lembreteCreatinaHorario),
      horario_editavel: true,
    },
    ...treinos.map((t) => ({
      alvo: "treino" as const,
      id: t.letra,
      rotulo: `Treino ${t.letra} · ${t.nome}`,
      quando: DIAS[t.diaSemana],
      ativo: t.lembreteAtivo,
      horario: hm(t.horarioInicio),
      horario_editavel: false,
    })),
  ];
  return saida;
}

/** Liga, desliga ou muda o horário de um lembrete da Meta; sempre do usuário da sessão. */
export async function atualizarLembreteDaMeta(
  userId: string,
  e: z.output<typeof lembreteMetaSchema>,
) {
  await exigirMeta(userId);
  if (e.alvo === "pesagem" || e.alvo === "creatina") {
    const mudanca =
      e.alvo === "pesagem"
        ? {
            ...(e.ativo !== undefined && { lembretePesagemAtivo: e.ativo }),
            ...(e.horario !== undefined && { lembretePesagemHorario: e.horario }),
          }
        : {
            ...(e.ativo !== undefined && { lembreteCreatinaAtivo: e.ativo }),
            ...(e.horario !== undefined && { lembreteCreatinaHorario: e.horario }),
          };
    await db().update(metaPerfil).set(mudanca).where(eq(metaPerfil.userId, userId));
  } else if (e.alvo === "refeicao") {
    const linhas = await db()
      .update(metaRefeicoes)
      .set({
        ...(e.ativo !== undefined && { lembreteAtivo: e.ativo }),
        ...(e.horario !== undefined && { lembreteHorario: e.horario }),
      })
      .where(and(eq(metaRefeicoes.id, e.id), eq(metaRefeicoes.userId, userId)))
      .returning({ id: metaRefeicoes.id });
    if (!linhas.length) throw new NaoEncontrado("Refeição");
  } else if (e.alvo === "treino") {
    const linhas = await db()
      .update(metaTreinos)
      .set({ lembreteAtivo: e.ativo })
      .where(and(eq(metaTreinos.letra, e.letra), eq(metaTreinos.userId, userId)))
      .returning({ id: metaTreinos.id });
    if (!linhas.length) throw new NaoEncontrado("Treino");
  }
  return listarLembretesDaMeta(userId);
}

/**
 * Dados do planejamento dos avisos da Meta para as `datas`, ou nulo se o usuário não usa a Meta
 * (ou ainda não tem o plano semeado).
 */
export async function entradaDeAvisosDaMeta(
  userId: string,
  datas: string[],
): Promise<EntradaMeta | null> {
  if (!(await usaMeta(userId))) return null;
  const [[perfil], refeicoes, treinos, feitas, dias] = await Promise.all([
    db().select().from(metaPerfil).where(eq(metaPerfil.userId, userId)),
    db().select().from(metaRefeicoes).where(eq(metaRefeicoes.userId, userId)),
    db().select().from(metaTreinos).where(eq(metaTreinos.userId, userId)),
    db()
      .select({ data: metaRefeicaoLog.data, refeicaoId: metaRefeicaoLog.refeicaoId })
      .from(metaRefeicaoLog)
      .where(
        and(
          eq(metaRefeicaoLog.userId, userId),
          eq(metaRefeicaoLog.feito, true),
          inArray(metaRefeicaoLog.data, datas),
        ),
      ),
    db()
      .select({ data: metaDia.data })
      .from(metaDia)
      .where(
        and(eq(metaDia.userId, userId), eq(metaDia.creatina, true), inArray(metaDia.data, datas)),
      ),
  ]);
  if (!perfil) return null;
  return {
    pesagem: { ativo: perfil.lembretePesagemAtivo, horario: hm(perfil.lembretePesagemHorario) },
    creatina: { ativo: perfil.lembreteCreatinaAtivo, horario: hm(perfil.lembreteCreatinaHorario) },
    refeicoes: refeicoes.map((r) => ({
      id: r.id,
      nome: r.nome,
      horario: hm(r.lembreteHorario ?? r.horario),
      itens: r.itens.map((i) => i.alimento),
      ativo: r.ativo && r.lembreteAtivo,
    })),
    treinos: treinos.map((t) => ({
      id: t.id,
      nome: t.nome,
      diaSemana: t.diaSemana,
      horario: hm(t.horarioInicio),
      ativo: t.lembreteAtivo,
    })),
    refeicoesFeitas: new Set(feitas.map((f) => `${f.data}:${f.refeicaoId}`)),
    creatinaTomada: new Set(dias.map((d) => d.data)),
  };
}
