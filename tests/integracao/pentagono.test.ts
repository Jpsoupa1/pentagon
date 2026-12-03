import { and, eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { recusarBancoDeProducao } from "@/server/db/url";
import {
  assessments,
  checklistItems,
  holidays,
  metaSessoes,
  planoBlocos,
  settings,
  studySessions,
  studyTracks,
  studyWeeks,
  users,
} from "@/server/db/schema";
import type { Ocorrencia } from "@/server/agenda/recorrencia";
import { obterAjustes } from "@/server/servicos/ajustes";
import { obterHoje } from "@/server/servicos/meta";
import { entradaDoPentagono, entradaDoPentagonoParaHome } from "@/server/servicos/pentagono";
import { AGORA, HOJE, importarPlanoDeExemplo, usuarioDeTeste } from "./apoio";

// O carregador do pentágono lê feriado, prova, estudo feito e treino concluído do dia. Tudo sai
// filtrado pelo dono: o usuário B, com o mesmo dia e a mesma hora, não enxerga nada do A.

const EMAIL_B = "pentagono-b@pentagon.local";
const DONO_META = "pentagono-dono@pentagon.local";
const FORA_META = "pentagono-fora@pentagon.local";

/** Segunda, 28/12/2026, 10:00 em São Paulo: dia de treino no plano de exemplo. */
const AGORA_META = new Date("2026-12-28T13:00:00Z");

const ocorrencia = (parcial: Partial<Ocorrencia>): Ocorrencia => ({
  chave: "x",
  origem: "evento",
  eventId: "x",
  dataOriginal: HOJE,
  titulo: "x",
  areaId: "aulas",
  subjectId: null,
  local: null,
  inicio: new Date("2026-10-21T22:10:00Z"),
  fim: new Date("2026-10-22T00:10:00Z"),
  diaInteiro: false,
  movida: false,
  recorrente: false,
  ...parcial,
});

async function criar(email: string) {
  await db().delete(users).where(eq(users.email, email));
  const [u] = await db().insert(users).values({ email }).returning();
  return u.id;
}

describe("estudos, provas e feriado", () => {
  let a: string;
  let b: string;

  beforeEach(async () => {
    recusarBancoDeProducao(process.env.DATABASE_URL ?? "");
    a = await usuarioDeTeste();
    b = await criar(EMAIL_B);
    // Feriado de hoje que cancela o estágio, só do A.
    await db()
      .insert(holidays)
      .values({ userId: a, data: HOJE, nome: "Feriado", areasCanceladas: ["estagio"] });
    // Prova do A em 3 dias com 2 itens (1 feito) e outra a 30 dias.
    const [prova] = await db()
      .insert(assessments)
      .values([
        { userId: a, tipo: "prova", titulo: "Redes", entregaEm: new Date("2026-10-24T15:00:00Z") },
        {
          userId: a,
          tipo: "prova",
          titulo: "Cálculo",
          entregaEm: new Date("2026-11-20T15:00:00Z"),
        },
      ])
      .returning();
    await db()
      .insert(checklistItems)
      .values([
        { userId: a, assessmentId: prova.id, texto: "Resumo", feito: true },
        { userId: a, assessmentId: prova.id, texto: "Lista", feito: false },
      ]);
    // Sessão da tarde (90 min) feita agora e bloco do plano de 45 min feito às 23h59 de hoje.
    await db()
      .update(studySessions)
      .set({ status: "feita", feitaEm: AGORA })
      .where(
        and(
          eq(studySessions.userId, a),
          eq(studySessions.data, HOJE),
          eq(studySessions.turno, "tarde"),
        ),
      );
    await db()
      .insert(planoBlocos)
      .values({
        userId: a,
        data: HOJE,
        bloco: "manha",
        minutos: 45,
        feitoEm: new Date("2026-10-22T02:59:00Z"),
      });
    // O inverso: o B tem estudo feito hoje e um item de checklist apontando para a prova do A.
    // Nada disso pode somar no A nem fazer o B enxergar a prova do A.
    const [trilhaB] = await db()
      .insert(studyTracks)
      .values({ userId: b, slug: "trilha-b", nome: "Trilha B", inicio: HOJE })
      .returning();
    const [semanaB] = await db()
      .insert(studyWeeks)
      .values({ trackId: trilhaB.id, numero: 1, inicio: HOJE, fase: 1, tema: "Tema" })
      .returning();
    await db().insert(studySessions).values({
      userId: b,
      trackId: trilhaB.id,
      weekId: semanaB.id,
      data: HOJE,
      turno: "tarde",
      tipo: "Estudo",
      conteudo: "Conteúdo",
      status: "feita",
      feitaEm: AGORA,
    });
    await db()
      .insert(planoBlocos)
      .values({
        userId: b,
        data: HOJE,
        bloco: "manha",
        minutos: 60,
        feitoEm: new Date("2026-10-22T02:59:00Z"),
      });
    await db()
      .insert(checklistItems)
      .values({ userId: b, assessmentId: prova.id, texto: "Item do B", feito: true });
  });

  afterAll(async () => {
    await db().delete(users).where(eq(users.email, EMAIL_B));
  });

  it("o dono vê feriado, prova mais próxima com o checklist e o estudo feito hoje", async () => {
    // Os 135 min e os 2 itens são só do A: o estudo e o item do B não entram na conta.
    const entrada = await entradaDoPentagono(a, { agora: AGORA, doDia: [], meta: null });
    expect(entrada.feriadoDeEstagio).toBe(true);
    expect(entrada.prova).toEqual({ titulo: "Redes", dias: 3, itens: 2, feitos: 1 });
    expect(entrada.estudos).toEqual({ planejadoMin: 0, feitoMin: 90 + 45, metaMin: 120 });
    expect(entrada.minutosAgora).toBe(10 * 60);
    expect(entrada.diaSemana).toBe(3);
  });

  it("caso negado: o usuário B, no mesmo dia, não enxerga nada do A", async () => {
    const entrada = await entradaDoPentagono(b, { agora: AGORA, doDia: [], meta: null });
    expect(entrada.feriadoDeEstagio).toBe(false);
    // O item do B aponta para a prova do A, mas a prova não é do B: não aparece.
    expect(entrada.prova).toBeNull();
    // Só o estudo do próprio B: sessão da tarde (90 min) e bloco de 60 min.
    expect(entrada.estudos.feitoMin).toBe(90 + 60);
  });

  it("o dia civil é o de São Paulo: feito à 00h30 do dia seguinte não conta", async () => {
    await db()
      .update(planoBlocos)
      .set({ feitoEm: new Date("2026-10-22T03:30:00Z") })
      .where(eq(planoBlocos.userId, a));
    const entrada = await entradaDoPentagono(a, { agora: AGORA, doDia: [], meta: null });
    expect(entrada.estudos.feitoMin).toBe(90);
  });

  it("usa a meta de estudo dos ajustes", async () => {
    await obterAjustes(a);
    await db().update(settings).set({ metaEstudoMin: 90 }).where(eq(settings.userId, a));
    const entrada = await entradaDoPentagono(a, { agora: AGORA, doDia: [], meta: null });
    expect(entrada.estudos.metaMin).toBe(90);
  });

  it("com os ajustes já lidos pela Home, usa esses e o resultado é o mesmo", async () => {
    const lidos = await obterAjustes(a);
    const opcoes = { agora: AGORA, doDia: [], meta: null };
    expect(await entradaDoPentagono(a, { ...opcoes, ajustesLidos: lidos })).toEqual(
      await entradaDoPentagono(a, opcoes),
    );
    // Prova de que não relê: ajustes diferentes dos do banco mandam na conta.
    const outros = { ...lidos, metaEstudoMin: 45 };
    const entrada = await entradaDoPentagono(a, { ...opcoes, ajustesLidos: outros });
    expect(entrada.estudos.metaMin).toBe(45);
  });

  it("ajustes lidos de outro usuário são ignorados: vale a meta de quem pediu", async () => {
    await obterAjustes(a);
    await db().update(settings).set({ metaEstudoMin: 80 }).where(eq(settings.userId, a));
    const deB = { ...(await obterAjustes(b)), metaEstudoMin: 45 };
    const entrada = await entradaDoPentagono(a, {
      agora: AGORA,
      doDia: [],
      meta: null,
      ajustesLidos: deB,
    });
    expect(entrada.estudos.metaMin).toBe(80);
  });

  it("prova concluída ou fora dos 14 dias não entra", async () => {
    await db()
      .update(assessments)
      .set({ concluidaEm: AGORA })
      .where(and(eq(assessments.userId, a), eq(assessments.titulo, "Redes")));
    // A de Cálculo está a 30 dias.
    const entrada = await entradaDoPentagono(a, { agora: AGORA, doDia: [], meta: null });
    expect(entrada.prova).toBeNull();
  });

  it("aulas e estudo planejado vêm das ocorrências do dia, no fuso do usuário", async () => {
    const entrada = await entradaDoPentagono(a, {
      agora: AGORA,
      doDia: [
        ocorrencia({}),
        ocorrencia({
          areaId: "estudos",
          origem: "sessao",
          inicio: new Date("2026-10-21T17:00:00Z"),
          fim: new Date("2026-10-21T18:30:00Z"),
        }),
        ocorrencia({ areaId: "estagio" }),
        ocorrencia({ areaId: "aulas", diaInteiro: true }),
      ],
      meta: null,
    });
    // 19h10 às 21h10 em São Paulo.
    expect(entrada.aulas).toEqual([{ inicioMin: 19 * 60 + 10, fimMin: 21 * 60 + 10 }]);
    expect(entrada.estudos.planejadoMin).toBe(90);
  });
});

describe("Meta e treino concluído", () => {
  let dono: string;
  let fora: string;

  beforeAll(async () => {
    recusarBancoDeProducao(process.env.DATABASE_URL ?? "");
    process.env.OWNER_EMAILS = DONO_META;
    dono = await criar(DONO_META);
    fora = await criar(FORA_META);
    await importarPlanoDeExemplo(dono, AGORA_META);
  });

  afterAll(async () => {
    for (const e of [DONO_META, FORA_META]) await db().delete(users).where(eq(users.email, e));
    delete process.env.OWNER_EMAILS;
  });

  it("sem a Meta, o eixo vem nulo", async () => {
    const entrada = await entradaDoPentagono(fora, { agora: AGORA_META, doDia: [], meta: null });
    expect(entrada.meta).toBeNull();
  });

  it("dia de treino sem sessão concluída: treino pendente", async () => {
    const meta = await obterHoje(dono, undefined, AGORA_META);
    expect(meta.treino_do_dia).not.toBeNull();
    const entrada = await entradaDoPentagono(dono, { agora: AGORA_META, doDia: [], meta });
    expect(entrada.meta).toMatchObject({
      treinoDoDia: true,
      treinoConcluido: false,
      refeicoesFeitas: 0,
      aguaMl: 0,
    });
    expect(entrada.meta!.refeicoesTotal).toBe(meta.refeicoes.length);
    expect(entrada.meta!.aguaMetaMl).toBe(meta.perfil.agua_ml);
  });

  it("sessão concluída hoje marca o treino; a de outro dia ou de outro usuário não", async () => {
    const meta = await obterHoje(dono, undefined, AGORA_META);
    const treinoId = meta.treino_do_dia!.id;
    await db()
      .insert(metaSessoes)
      .values({
        userId: dono,
        data: "2026-12-21",
        treinoId,
        concluidoEm: new Date("2026-12-21T20:00:00Z"),
      });
    const antes = await entradaDoPentagono(dono, { agora: AGORA_META, doDia: [], meta });
    expect(antes.meta!.treinoConcluido).toBe(false);

    await db()
      .insert(metaSessoes)
      .values({
        userId: dono,
        data: "2026-12-28",
        treinoId,
        concluidoEm: new Date("2026-12-28T14:00:00Z"),
      });
    const hoje = await entradaDoPentagono(dono, { agora: AGORA_META, doDia: [], meta });
    expect(hoje.meta!.treinoConcluido).toBe(true);

    // Caso negado: o outro usuário, mesmo recebendo a Meta do dono por engano, não herda o treino.
    const intruso = await entradaDoPentagono(fora, { agora: AGORA_META, doDia: [], meta });
    expect(intruso.meta!.treinoConcluido).toBe(false);
  });
});

describe("falha do carregador na Home", () => {
  afterEach(() => vi.restoreAllMocks());

  it("devolve null e não loga o objeto do erro nem o id do usuário", async () => {
    const usuario = await usuarioDeTeste();
    const espiao = vi.spyOn(console, "error").mockImplementation(() => {});
    // Um treino com id que não é uuid faz o Postgres recusar a consulta, e o erro do Drizzle
    // carrega a consulta e os parâmetros (o id do usuário entre eles).
    const meta = {
      treino_do_dia: { id: "nao-e-uuid" },
      refeicoes: [],
      dia: { agua_ml: 0, creatina: false },
      perfil: { agua_ml: 0 },
    } as unknown as Awaited<ReturnType<typeof obterHoje>>;

    const entrada = await entradaDoPentagonoParaHome(usuario, { agora: AGORA, doDia: [], meta });

    expect(entrada).toBeNull();
    expect(espiao).toHaveBeenCalledTimes(1);
    const argumentos = espiao.mock.calls[0];
    expect(argumentos[0]).toBe("Pentágono na Home falhou");
    expect(argumentos.every((a) => typeof a === "string")).toBe(true);
    expect(argumentos.join(" ")).not.toContain(usuario);
    expect(argumentos).toContain("SQLSTATE 22P02");
  });

  it("sem falha, devolve a mesma entrada do carregador", async () => {
    const usuario = await usuarioDeTeste();
    const opcoes = { agora: AGORA, doDia: [], meta: null };
    expect(await entradaDoPentagonoParaHome(usuario, opcoes)).toEqual(
      await entradaDoPentagono(usuario, opcoes),
    );
  });
});
