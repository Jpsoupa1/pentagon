import "server-only";
import { and, asc, between, desc, eq, sql } from "drizzle-orm";
import type { z } from "zod";
import { LIMITES_AJUSTE, type TipoAjuste } from "@/lib/dominio";
import type {
  AjusteApi,
  CriarPesagemApi,
  MedidaApi,
  PerfilApi,
  ProgressoApi,
  decisaoAjusteSchema,
  medidasSchema,
  pesagemSchema,
} from "@/lib/meta-api";
import { ajusteDaApi, perfilDaApi, pesagemDaApi } from "@/lib/meta/adaptadores";
import { avaliarRegraSemanal } from "@/lib/meta/peso";
import { addDias, hojeLocal, segundaDe } from "@/lib/tempo";
import { db, naTransacao } from "../db";
import { metaAjustes, metaMedidas, metaPerfil, metaPesagens } from "../db/schema";
import { Conflito, EntradaInvalida, NaoEncontrado } from "../erros";
import { dataDoPedido, exigirMeta, metaAtivaDoUsuario, obterPerfil } from "./meta";
import { ajusteApi, medidaApi, perfilApi, pesagemApi } from "./meta-mapas";

type Pesagem = typeof metaPesagens.$inferSelect;

const AJUSTES_NO_HISTORICO = 50;

/** Pesagens, medidas e ajustes para a tela Progresso. */
export async function obterProgresso(userId: string, agora = new Date()): Promise<ProgressoApi> {
  await exigirMeta(userId);
  const [perfil, pesagens, medidas, ajustes] = await Promise.all([
    obterPerfil(userId),
    db()
      .select()
      .from(metaPesagens)
      .where(eq(metaPesagens.userId, userId))
      .orderBy(asc(metaPesagens.data), asc(metaPesagens.createdAt)),
    db()
      .select()
      .from(metaMedidas)
      .where(eq(metaMedidas.userId, userId))
      .orderBy(asc(metaMedidas.data)),
    db()
      .select()
      .from(metaAjustes)
      .where(eq(metaAjustes.userId, userId))
      .orderBy(desc(metaAjustes.data), desc(metaAjustes.createdAt))
      .limit(AJUSTES_NO_HISTORICO),
  ]);
  return {
    perfil,
    meta_ativa: await metaAtivaDoUsuario(userId, perfil, hojeLocal(agora)),
    pesagens: pesagens.map(pesagemApi),
    medidas: medidas.map(medidaApi),
    ajustes: ajustes.map(ajusteApi),
  };
}

// ---------------------------------------------------------------- Pesagens

/**
 * Depois de gravar uma pesagem oficial, a regra semanal do peso (`avaliarRegraSemanal`, T-003) diz
 * se há sugestão de ajuste de calorias. Se houver, ela fica pendente até a pessoa aplicar ou
 * dispensar. Só as oficiais contam: o peso opcional da Hoje nunca chega aqui.
 */
export async function avaliarAjusteDepoisDaPesagem(
  userId: string,
  pesagem: Pesagem,
  agora = new Date(),
): Promise<AjusteApi | null> {
  if (!pesagem.oficial) return null;
  const hoje = hojeLocal(agora);
  const [perfil, oficiais, ajustes] = await Promise.all([
    obterPerfil(userId),
    db()
      .select()
      .from(metaPesagens)
      .where(and(eq(metaPesagens.userId, userId), eq(metaPesagens.oficial, true)))
      .orderBy(asc(metaPesagens.data)),
    ajustesDoUsuario(userId),
  ]);
  const sugestao = avaliarRegraSemanal({
    oficiais: oficiais.map((p) => pesagemDaApi(pesagemApi(p))),
    perfil: perfilDaApi(perfil),
    ajustes: ajustes.map(ajusteDaApi),
    hoje,
  });
  if (!sugestao) return null;
  return criarAjuste(userId, {
    data: hoje,
    tipo: sugestao.tipo,
    kcal: sugestao.kcal,
    carboG: sugestao.carboG,
    pesagemBaseId: sugestao.pesagemBaseId,
  });
}

/**
 * Grava uma pesagem. Oficial é uma por semana (segunda a domingo): se já existe, responde 409 com a
 * pesagem existente, a menos que `substituir` venha ligado, e então ela é trocada pela nova.
 */
export async function criarPesagem(
  userId: string,
  entrada: z.output<typeof pesagemSchema>,
  agora = new Date(),
): Promise<CriarPesagemApi> {
  await exigirMeta(userId);
  const data = dataDoPedido(entrada.data, agora);

  const resultado = await naTransacao(async () => {
    let substituida: Pesagem | null = null;
    if (entrada.oficial) {
      // Serializa as pesagens oficiais do usuário: a regra da semana não é um índice.
      await db().execute(sql`select pg_advisory_xact_lock(hashtext(${"meta_pesagem:" + userId}))`);
      const segunda = segundaDe(data);
      const [existente] = await db()
        .select()
        .from(metaPesagens)
        .where(
          and(
            eq(metaPesagens.userId, userId),
            eq(metaPesagens.oficial, true),
            between(metaPesagens.data, segunda, addDias(segunda, 6)),
          ),
        );
      if (existente && !entrada.substituir) {
        throw new Conflito(
          "Já existe uma pesagem oficial nesta semana.",
          pesagemApi(existente),
          "oficial_na_semana",
        );
      }
      if (existente) {
        await db()
          .delete(metaPesagens)
          .where(and(eq(metaPesagens.id, existente.id), eq(metaPesagens.userId, userId)));
        substituida = existente;
      }
    }
    const [criada] = await db()
      .insert(metaPesagens)
      .values({
        userId,
        data,
        pesoKg: entrada.peso_kg.toFixed(2),
        oficial: entrada.oficial,
        origem: entrada.origem,
      })
      .returning();
    return { criada, substituida };
  });

  // A pesagem já está gravada: se a regra semanal falhar, a pessoa não pode ver erro nem repetir o
  // POST. Só `name` e `message` vão para o log, porque o erro do Drizzle carrega os parâmetros (peso, kcal).
  await avaliarAjusteDepoisDaPesagem(userId, resultado.criada, agora).catch((erro) =>
    console.error(
      "Regra semanal do peso falhou",
      erro instanceof Error ? erro.name : "Erro",
      erro instanceof Error ? erro.message : "",
    ),
  );
  return {
    pesagem: pesagemApi(resultado.criada),
    substituida: resultado.substituida ? pesagemApi(resultado.substituida) : null,
  };
}

export async function excluirPesagem(userId: string, id: string) {
  await exigirMeta(userId);
  const [apagada] = await db()
    .delete(metaPesagens)
    .where(and(eq(metaPesagens.id, id), eq(metaPesagens.userId, userId)))
    .returning({ id: metaPesagens.id });
  if (!apagada) throw new NaoEncontrado("Pesagem");
}

// ---------------------------------------------------------------- Medidas

/** Uma linha de medidas por dia: medir de novo no mesmo dia completa ou corrige só o que veio. */
export async function registrarMedidas(
  userId: string,
  entrada: z.output<typeof medidasSchema>,
  agora = new Date(),
): Promise<MedidaApi> {
  await exigirMeta(userId);
  const data = dataDoPedido(entrada.data, agora);
  const texto = (v: number | null | undefined) =>
    v === undefined || v === null ? undefined : v.toFixed(1);
  const valores = {
    bracoCm: texto(entrada.braco_cm),
    peitoCm: texto(entrada.peito_cm),
    cinturaCm: texto(entrada.cintura_cm),
    coxaCm: texto(entrada.coxa_cm),
  };
  const [salva] = await db()
    .insert(metaMedidas)
    .values({ userId, data, ...valores })
    .onConflictDoUpdate({
      target: [metaMedidas.userId, metaMedidas.data],
      set: valores,
    })
    .returning();
  return medidaApi(salva);
}

// ---------------------------------------------------------------- Ajustes de calorias

/** Os ajustes mais recentes do usuário, do mais novo para o mais antigo. */
async function ajustesDoUsuario(userId: string): Promise<AjusteApi[]> {
  const linhas = await db()
    .select()
    .from(metaAjustes)
    .where(eq(metaAjustes.userId, userId))
    .orderBy(desc(metaAjustes.data), desc(metaAjustes.createdAt))
    .limit(AJUSTES_NO_HISTORICO);
  return linhas.map(ajusteApi);
}

export async function listarAjustes(userId: string): Promise<AjusteApi[]> {
  await exigirMeta(userId);
  return ajustesDoUsuario(userId);
}

/** Inteiros finitos dentro das faixas da sugestão (NaN, decimal e valor enorme são recusados). */
function validarValoresDoAjuste(kcal: number, carboG: number) {
  const { kcal: fk, carboG: fc } = LIMITES_AJUSTE;
  if (!Number.isInteger(kcal) || kcal < fk.min || kcal > fk.max) {
    throw new EntradaInvalida(`As calorias do ajuste vão de ${fk.min} a ${fk.max}.`);
  }
  if (!Number.isInteger(carboG) || carboG < fc.min || carboG > fc.max) {
    throw new EntradaInvalida(`O carboidrato do ajuste vai de ${fc.min} a ${fc.max} g.`);
  }
}

/**
 * Registra uma sugestão pendente (a regra do peso chama isto). Devolve `null` se já há uma pendente:
 * nunca duas ao mesmo tempo. Valores sempre positivos; o tipo dá o sinal.
 */
export async function criarAjuste(
  userId: string,
  entrada: {
    data: string;
    tipo: TipoAjuste;
    kcal: number;
    carboG: number;
    pesagemBaseId?: string | null;
  },
): Promise<AjusteApi | null> {
  validarValoresDoAjuste(entrada.kcal, entrada.carboG);
  const [criado] = await db()
    .insert(metaAjustes)
    .values({
      userId,
      data: entrada.data,
      tipo: entrada.tipo,
      kcal: entrada.kcal,
      carboG: entrada.carboG,
      pesagemBaseId: entrada.pesagemBaseId ?? null,
    })
    .onConflictDoNothing()
    .returning();
  return criado ? ajusteApi(criado) : null;
}

/**
 * Aplica ou dispensa uma sugestão pendente. Aplicar soma (ou tira) as calorias e o carboidrato em
 * `meta_perfil`. Sugestão de outro usuário: 404. Já decidida: 409.
 */
export async function decidirAjuste(
  userId: string,
  id: string,
  entrada: z.output<typeof decisaoAjusteSchema>,
  agora = new Date(),
): Promise<{ ajuste: AjusteApi; perfil: PerfilApi }> {
  await exigirMeta(userId);
  return naTransacao(async () => {
    const [decidido] = await db()
      .update(metaAjustes)
      .set({
        status: entrada.acao === "aplicar" ? "aplicado" : "dispensado",
        decididoEm: agora,
      })
      .where(
        and(
          eq(metaAjustes.id, id),
          eq(metaAjustes.userId, userId),
          eq(metaAjustes.status, "pendente"),
        ),
      )
      .returning();
    if (!decidido) {
      const [existe] = await db()
        .select({ status: metaAjustes.status })
        .from(metaAjustes)
        .where(and(eq(metaAjustes.id, id), eq(metaAjustes.userId, userId)));
      if (!existe) throw new NaoEncontrado("Ajuste");
      throw new Conflito("Este ajuste já foi decidido.", undefined, "ja_decidido");
    }

    if (entrada.acao === "aplicar") {
      validarValoresDoAjuste(decidido.kcal, decidido.carboG);
      const sinal = decidido.tipo === "tirar" ? -1 : 1;
      const [atual] = await db()
        .select()
        .from(metaPerfil)
        .where(eq(metaPerfil.userId, userId))
        .for("update");
      const kcal = atual.ajusteKcalAplicado + sinal * decidido.kcal;
      const carbo = atual.ajusteCarboAplicado + sinal * decidido.carboG;
      // Acima do limite acumulado nada é aplicado: a transação desfaz também a decisão.
      if (
        Math.abs(kcal) > LIMITES_AJUSTE.acumuladoKcal ||
        Math.abs(carbo) > LIMITES_AJUSTE.acumuladoCarboG
      ) {
        throw new Conflito(
          "Os ajustes aplicados passariam do limite da meta.",
          undefined,
          "limite_do_ajuste",
        );
      }
      await db()
        .update(metaPerfil)
        .set({ ajusteKcalAplicado: kcal, ajusteCarboAplicado: carbo })
        .where(eq(metaPerfil.userId, userId));
    }
    const [perfil] = await db().select().from(metaPerfil).where(eq(metaPerfil.userId, userId));
    return { ajuste: ajusteApi(decidido), perfil: perfilApi(perfil) };
  });
}
