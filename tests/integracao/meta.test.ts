import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addDias, hojeLocal } from "@/lib/tempo";
import { ajustesSchema } from "@/lib/validacao";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import {
  eventExceptions,
  events,
  metaAjustes,
  metaDia,
  metaExercicios,
  metaPerfil,
  metaPesagens,
  metaRefeicaoLog,
  metaRefeicoes,
  metaSeriesLog,
  metaSessoes,
  metaTreinos,
  settings,
  users,
} from "@/server/db/schema";
import { NaoEncontrado } from "@/server/erros";
import { AVISO_ACADEMIA } from "@/server/meta/importar";
import { validarPlano } from "@/server/meta/plano-schema";
import { semearRotina } from "@/server/rotina/seed";
import { atualizarAjustes, obterAjustes } from "@/server/servicos/ajustes";
import { obterHoje, temPlanoMeta } from "@/server/servicos/meta";
import { criarAjuste } from "@/server/servicos/meta-progresso";
import { importarPlanoParaDonos } from "../../scripts/seed-meta";
import { expandirOcorrencias } from "@/server/agenda/recorrencia";
import { semearAcademiaAntiga } from "../academia-antiga";
import { PLANO_EXEMPLO } from "../plano-exemplo";
import { importarPlanoDeExemplo } from "./apoio";

// As rotas reais, com a sessão simulada: o que se testa aqui é o que o cliente enxerga.
vi.mock("@/server/auth", () => ({ auth: vi.fn() }));
// Fora de uma requisição real `after` não existe; marcar refeição e dia reagenda os avisos nele.
vi.mock("next/server", async (original) => ({ ...(await original<object>()), after: () => {} }));

const DONO_A = "meta-dono-a@pentagon.local";
const DONO_B = "meta-dono-b@pentagon.local";
const FORA = "meta-fora@pentagon.local";
const EMAILS = [DONO_A, DONO_B, FORA];

const HOJE = hojeLocal();
/** Semanas bem no passado: nunca cruzam com a pesagem inicial do plano de exemplo (23/11/2026). */
const BASE = addDias(HOJE, -400);
const SEG_BASE = addDias(BASE, (8 - new Date(`${BASE}T12:00:00Z`).getUTCDay()) % 7);

type Rota = (req: NextRequest, ctx: { params: Promise<never> }) => Promise<Response>;
type Chamada = { url?: string; corpo?: unknown; params?: Record<string, string> };

async function chamar(rota: Rota, metodo: string, c: Chamada = {}) {
  const req = new NextRequest(`http://localhost${c.url ?? "/"}`, {
    method: metodo,
    body: c.corpo === undefined ? undefined : JSON.stringify(c.corpo),
    headers: { "content-type": "application/json" },
  });
  const res = await rota(req, { params: Promise.resolve((c.params ?? {}) as never) });
  return { status: res.status, json: res.status === 204 ? null : await res.json() };
}

const comoUsuario = (id: string | null) =>
  vi
    .mocked(auth as unknown as () => Promise<unknown>)
    .mockResolvedValue(id ? { user: { id }, expires: "2999-01-01" } : null);

const rotas = {
  hoje: () => import("@/app/api/meta/hoje/route"),
  dieta: () => import("@/app/api/meta/dieta/route"),
  progresso: () => import("@/app/api/meta/progresso/route"),
  refeicaoLog: () => import("@/app/api/meta/refeicoes/[id]/log/route"),
  dia: () => import("@/app/api/meta/dia/route"),
  ficha: () => import("@/app/api/meta/treinos/[letra]/route"),
  sessoes: () => import("@/app/api/meta/sessoes/route"),
  concluir: () => import("@/app/api/meta/sessoes/[id]/concluir/route"),
  series: () => import("@/app/api/meta/series/route"),
  historico: () => import("@/app/api/meta/exercicios/[id]/historico/route"),
  pesagens: () => import("@/app/api/meta/pesagens/route"),
  pesagem: () => import("@/app/api/meta/pesagens/[id]/route"),
  medidas: () => import("@/app/api/meta/medidas/route"),
  ajuste: () => import("@/app/api/meta/ajustes/[id]/route"),
};

let a: string;
let b: string;
let fora: string;

async function criarUsuario(email: string) {
  await db().delete(users).where(eq(users.email, email));
  const [u] = await db().insert(users).values({ email }).returning();
  return u.id;
}

beforeAll(async () => {
  process.env.OWNER_EMAILS = `${DONO_A},${DONO_B}`;
  [a, b, fora] = [await criarUsuario(DONO_A), await criarUsuario(DONO_B), await criarUsuario(FORA)];
  // O dono importa o plano pela tela; aqui o plano de exemplo entra pelo mesmo caminho.
  await importarPlanoDeExemplo(a);
  await importarPlanoDeExemplo(b);
});

afterAll(async () => {
  for (const e of EMAILS) await db().delete(users).where(eq(users.email, e));
  delete process.env.OWNER_EMAILS;
});

beforeEach(() => {
  comoUsuario(a);
});

/** Ids do plano semeado de um usuário, direto do banco. */
async function planoDe(userId: string) {
  const [refeicoes, treinos, exercicios] = await Promise.all([
    db().select().from(metaRefeicoes).where(eq(metaRefeicoes.userId, userId)),
    db().select().from(metaTreinos).where(eq(metaTreinos.userId, userId)),
    db().select().from(metaExercicios).where(eq(metaExercicios.userId, userId)),
  ]);
  const treino = (letra: string) => treinos.find((t) => t.letra === letra)!;
  return {
    refeicoes,
    treinos,
    exercicios,
    refeicao: (chave: string) => refeicoes.find((r) => r.chave === chave)!,
    treino,
    exerciciosDe: (letra: string) =>
      exercicios.filter((e) => e.treinoId === treino(letra).id).sort((x, y) => x.ordem - y.ordem),
  };
}

describe("o plano importado", () => {
  it("o Hoje mostra o perfil, as refeições e os treinos do plano de exemplo", async () => {
    const exemplo = PLANO_EXEMPLO;
    const hoje = await obterHoje(a, undefined, new Date("2026-12-02T15:00:00Z"));
    expect(hoje.perfil).toMatchObject({
      altura_cm: exemplo.perfil.alturaCm,
      peso_inicial_kg: 64.5,
      kcal_dia: exemplo.perfil.kcalDia,
      proteina_g: exemplo.perfil.proteinaG,
      carbo_g: exemplo.perfil.carboG,
      gordura_g: exemplo.perfil.gorduraG,
      agua_ml: exemplo.perfil.aguaMl,
      ajuste_kcal_aplicado: 0,
      limiar_baixo: 0.25,
      limiar_alto: 0.6,
      kcal_somar: 250,
      kcal_tirar: 200,
    });
    expect(hoje.refeicoes.map((r) => r.chave)).toEqual(exemplo.refeicoes.map((r) => r.chave));
    // Os macros da primeira refeição vêm da TACO: 554 kcal, 28 P, 73 C, 19 G.
    const [cafe] = hoje.refeicoes;
    expect([cafe.kcal, cafe.proteina_g, cafe.carbo_g, cafe.gordura_g].map(Math.round)).toEqual([
      554, 28, 73, 19,
    ]);
    expect(hoje.treinos.map((t) => [t.letra, t.dia_semana, t.exercicios])).toEqual([
      ["A", 1, 4],
      ["B", 2, 5],
      ["C", 5, 4],
    ]);
    expect(hoje.peso_atual).toMatchObject({
      peso_kg: 64.5,
      data: exemplo.perfil.dataInicial,
      oficial: true,
    });
    // 02/12/2026 é quarta: descanso. A terça tem a ficha B.
    expect(hoje.treino_do_dia).toBeNull();
    const terca = await obterHoje(a, "2026-12-01", new Date("2026-12-02T15:00:00Z"));
    expect(terca.treino_do_dia).toMatchObject({
      letra: "B",
      horario_inicio: "18:00",
      horario_fim: "19:15",
    });
  });

  it("os exercícios têm descanso por faixa e incremento do plano, sem carga inicial", async () => {
    const plano = await planoDe(a);
    expect(["A", "B", "C"].map((l) => plano.exerciciosDe(l).length)).toEqual([4, 5, 4]);
    for (const e of plano.exercicios) {
      expect(e.descansoS).toBe(e.repsMin <= 8 ? 120 : 60);
      expect(Number(e.incrementoKg)).toBe(
        {
          "Desenvolvimento com halteres": 2,
          "Tríceps pulley": 1.25,
          "Rosca alternada": 1,
          "Face pull": 1.25,
        }[e.nome] ?? 2.5,
      );
    }
    expect(await db().select().from(metaSeriesLog).where(eq(metaSeriesLog.userId, a))).toEqual([]);
  });

  it("cada usuário tem o seu plano: as chaves únicas incluem o dono", async () => {
    const [pa, pb] = [await planoDe(a), await planoDe(b)];
    expect(pb.refeicoes).toHaveLength(4);
    expect(pb.treinos).toHaveLength(3);
    const idsDeA = new Set([...pa.refeicoes, ...pa.treinos, ...pa.exercicios].map((x) => x.id));
    for (const x of [...pb.refeicoes, ...pb.treinos, ...pb.exercicios]) {
      expect(idsDeA.has(x.id)).toBe(false);
    }
  });

  it("a rotina de um usuário novo já nasce sem a Academia", async () => {
    const id = await criarUsuario("meta-rotina@pentagon.local");
    try {
      await semearRotina(db(), id);
      const titulos = (await db().select().from(events).where(eq(events.userId, id))).map(
        (e) => e.titulo,
      );
      expect(titulos).toContain("Estágio na Codevasf");
      expect(titulos).not.toContain("Academia");
    } finally {
      await db().delete(users).where(eq(users.id, id));
    }
  });
});

describe("dono sem plano importado", () => {
  it("as rotas da Meta respondem 404 e nada é criado sozinho", async () => {
    const email = "meta-sem-plano@pentagon.local";
    const id = await criarUsuario(email);
    process.env.OWNER_EMAILS += `,${email}`;
    try {
      comoUsuario(id);
      expect(await temPlanoMeta(id)).toBe(false);
      for (const nome of ["hoje", "dieta", "progresso"] as const) {
        const { GET } = (await rotas[nome]()) as unknown as Record<string, Rota>;
        expect((await chamar(GET, "GET")).status, nome).toBe(404);
      }
      // Entrar na Meta não semeia nada: o plano só chega pela importação.
      expect(await db().select().from(metaPerfil).where(eq(metaPerfil.userId, id))).toEqual([]);
      expect((await planoDe(id)).refeicoes).toEqual([]);
      const [s] = await db().select().from(settings).where(eq(settings.userId, id));
      expect(s?.metaSemeadaEm ?? null).toBeNull();
    } finally {
      process.env.OWNER_EMAILS = `${DONO_A},${DONO_B}`;
      await db().delete(users).where(eq(users.id, id));
    }
  });
});

describe("Academia antiga da Agenda", () => {
  const academias = (userId: string) =>
    db()
      .select()
      .from(events)
      .where(and(eq(events.userId, userId), eq(events.titulo, "Academia")));
  const novoDono = async (email: string) => {
    const id = await criarUsuario(email);
    await semearRotina(db(), id);
    await semearAcademiaAntiga(db(), id);
    return id;
  };
  const aviso = async (id: string) =>
    (await db().select().from(settings).where(eq(settings.userId, id)))[0].metaAvisoAcademia;

  // Quarta 21/10/2026: a série foi criada na segunda 19/10 e "ontem" é terça 20/10.
  const QUARTA = new Date("2026-10-21T13:00:00Z");

  it("sai da Agenda a partir de hoje quando está igual ao original, nas duas durações, sem apagar nada", async () => {
    for (const minutos of [80, 90]) {
      const id = await criarUsuario(`meta-academia-${minutos}@pentagon.local`);
      try {
        await semearRotina(db(), id, QUARTA);
        await semearAcademiaAntiga(db(), id, QUARTA);
        const [antes] = await academias(id);
        await db().update(events).set({ duracaoMin: minutos }).where(eq(events.id, antes.id));
        // Uma exceção da semana passada (a academia foi movida) tem de sobreviver.
        await db()
          .insert(eventExceptions)
          .values({ userId: id, eventId: antes.id, data: "2026-10-19", tipo: "cancelada" });

        await importarPlanoDeExemplo(id, QUARTA);

        const [depois] = await academias(id);
        expect(depois).toMatchObject({ id: antes.id, repeteAte: "2026-10-20", notas: antes.notas });
        expect(
          await db().select().from(eventExceptions).where(eq(eventExceptions.eventId, antes.id)),
        ).toHaveLength(1);
        const excecoes = await db()
          .select()
          .from(eventExceptions)
          .where(eq(eventExceptions.eventId, antes.id));
        const datas = (de: string, ate: string) =>
          expandirOcorrencias([depois], excecoes, { de, ate }).map((o) => o.dataOriginal);
        // O passado continua (terça 20; a segunda 19 foi cancelada pela exceção)...
        expect(datas("2026-10-19", "2026-10-20")).toEqual(["2026-10-20"]);
        // ...e de hoje em diante a série não aparece mais.
        expect(datas("2026-10-21", "2026-11-30")).toEqual([]);
        expect(await aviso(id)).toBeNull();
        // O resto da rotina não é tocado.
        expect(
          (await db().select().from(events).where(eq(events.userId, id))).map((e) => e.titulo),
        ).toContain("Estágio na Codevasf");
      } finally {
        await db().delete(users).where(eq(users.id, id));
      }
    }
  });

  it.each([
    ["horário", { inicio: new Date("2026-10-19T20:00:00Z") }],
    ["duração", { duracaoMin: 60 }],
    ["dias", { diasSemana: [1, 3, 5] }],
    ["título", { titulo: "Academia do bairro" }],
  ])("fica quando o usuário mudou o %s, e a Meta mostra o aviso", async (campo, mudanca) => {
    const id = await novoDono(`meta-academia-${campo}@pentagon.local`);
    try {
      await db()
        .update(events)
        .set(mudanca)
        .where(and(eq(events.userId, id), eq(events.titulo, "Academia")));
      await importarPlanoDeExemplo(id);
      const total = (await db().select().from(events).where(eq(events.userId, id))).filter((e) =>
        e.titulo.startsWith("Academia"),
      );
      expect(total).toHaveLength(1);
      expect(total[0].repeteAte).toBeNull(); // não foi encerrada
      if (campo !== "título") expect(await aviso(id)).toBe(AVISO_ACADEMIA);
      else expect(await aviso(id)).toBeNull(); // sem nenhuma "Academia" por perto, nada a avisar
    } finally {
      await db().delete(users).where(eq(users.id, id));
    }
  });

  it("o aviso aparece em /api/meta/hoje", async () => {
    const id = await novoDono("meta-academia-aviso@pentagon.local");
    process.env.OWNER_EMAILS += ",meta-academia-aviso@pentagon.local";
    try {
      await db()
        .update(events)
        .set({ duracaoMin: 60 })
        .where(and(eq(events.userId, id), eq(events.titulo, "Academia")));
      await importarPlanoDeExemplo(id);
      comoUsuario(id);
      const { GET } = await rotas.hoje();
      const r = await chamar(GET as Rota, "GET");
      expect(r.status).toBe(200);
      expect(r.json.aviso_academia).toBe(AVISO_ACADEMIA);
    } finally {
      process.env.OWNER_EMAILS = `${DONO_A},${DONO_B}`;
      await db().delete(users).where(eq(users.id, id));
    }
  });
});

describe("quem não recebe conteúdo pessoal", () => {
  it("não vê a Meta: o serviço e as rotas respondem 404 e nada é semeado", async () => {
    await expect(obterHoje(fora)).rejects.toBeInstanceOf(NaoEncontrado);
    comoUsuario(fora);
    for (const [nome, metodo, c] of [
      ["hoje", "GET", {}],
      ["dieta", "GET", {}],
      ["progresso", "GET", {}],
      ["dia", "PUT", { corpo: { data: HOJE, creatina: true } }],
      ["sessoes", "POST", { corpo: { treino_id: crypto.randomUUID() } }],
      ["pesagens", "POST", { corpo: { data: HOJE, peso_kg: 80, oficial: false } }],
    ] as const) {
      const modulo = (await rotas[nome]()) as unknown as Record<string, Rota>;
      const r = await chamar(modulo[metodo], metodo, c);
      expect(r.status, nome).toBe(404);
    }
    expect(await db().select().from(metaPerfil).where(eq(metaPerfil.userId, fora))).toEqual([]);
    expect(await db().select().from(metaDia).where(eq(metaDia.userId, fora))).toEqual([]);
    const [s] = await db().select().from(settings).where(eq(settings.userId, fora));
    expect(s?.metaSemeadaEm ?? null).toBeNull();
  });
});

describe("a validação não revela a Meta para quem não a recebe", () => {
  it("corpo, query e parâmetros inválidos também respondem 404 para o usuário fora", async () => {
    comoUsuario(fora);
    const casos: [keyof typeof rotas, string, Chamada][] = [
      ["hoje", "GET", { url: "/?data=lixo" }],
      ["dia", "PUT", { corpo: { agua_delta: 99_999 } }],
      ["series", "PUT", { corpo: { carga_kg: 9_999 } }],
      ["pesagens", "POST", { corpo: { peso_kg: 1 } }],
      ["medidas", "POST", { corpo: {} }],
      ["sessoes", "POST", { corpo: { treino_id: "nada" } }],
      ["refeicaoLog", "PUT", { params: { id: "nada" }, corpo: {} }],
      ["ficha", "GET", { params: { letra: "Z" } }],
      ["ajuste", "POST", { params: { id: "nada" }, corpo: { acao: "x" } }],
      ["pesagem", "DELETE", { params: { id: "nada" } }],
    ];
    for (const [nome, metodo, c] of casos) {
      const modulo = (await rotas[nome]()) as unknown as Record<string, Rota>;
      expect((await chamar(modulo[metodo], metodo, c)).status, nome).toBe(404);
    }
    // Para o dono, os mesmos pedidos inválidos seguem dando 400.
    comoUsuario(a);
    const { PUT } = await rotas.dia();
    expect((await chamar(PUT as Rota, "PUT", { corpo: { agua_delta: 99_999 } })).status).toBe(400);
  });
});

describe("a área Meta não é escolha do usuário", () => {
  it("evento e lembrete com área meta dão 400 e nada é criado", async () => {
    const eventos = await import("@/app/api/eventos/route");
    const lembretes = await import("@/app/api/lembretes/route");
    const corpoEvento = {
      titulo: "Treino por fora",
      areaId: "meta",
      data: HOJE,
      hora: "16:00",
      duracaoMin: 60,
    };
    const r = await chamar(eventos.POST as unknown as Rota, "POST", { corpo: corpoEvento });
    expect(r.status).toBe(400);
    expect(
      await db()
        .select()
        .from(events)
        .where(and(eq(events.userId, a), eq(events.titulo, "Treino por fora"))),
    ).toEqual([]);
    const l = await chamar(lembretes.POST as unknown as Rota, "POST", {
      corpo: { texto: "x", data: HOJE, hora: "10:00", areaId: "meta" },
    });
    expect(l.status).toBe(400);
  });
});

describe("sem sessão", () => {
  it("toda rota da Meta responde 401", async () => {
    comoUsuario(null);
    const id = crypto.randomUUID();
    const casos: [keyof typeof rotas, string, Chamada][] = [
      ["hoje", "GET", {}],
      ["dieta", "GET", {}],
      ["progresso", "GET", {}],
      ["refeicaoLog", "PUT", { params: { id }, corpo: { data: HOJE, feito: true } }],
      ["dia", "PUT", { corpo: { data: HOJE, creatina: true } }],
      ["ficha", "GET", { params: { letra: "A" } }],
      ["sessoes", "POST", { corpo: { treino_id: id } }],
      ["concluir", "POST", { params: { id } }],
      ["series", "PUT", { corpo: {} }],
      ["historico", "GET", { params: { id } }],
      ["pesagens", "POST", { corpo: {} }],
      ["pesagem", "DELETE", { params: { id } }],
      ["medidas", "POST", { corpo: {} }],
      ["ajuste", "POST", { params: { id }, corpo: { acao: "aplicar" } }],
    ];
    for (const [nome, metodo, c] of casos) {
      const modulo = (await rotas[nome]()) as unknown as Record<string, Rota>;
      expect((await chamar(modulo[metodo], metodo, c)).status, nome).toBe(401);
    }
  });
});

describe("Hoje: refeições, água, suplementos e peso opcional", () => {
  it("marcar café e almoço soma as refeições feitas nas metas do plano, e o dia seguinte começa zerado", async () => {
    const plano = await planoDe(a);
    const { PUT } = await rotas.refeicaoLog();
    for (const chave of ["cafe_da_manha", "almoco"]) {
      const r = await chamar(PUT as Rota, "PUT", {
        params: { id: plano.refeicao(chave).id },
        corpo: { data: HOJE, feito: true },
      });
      expect(r).toMatchObject({ status: 200, json: { feito: true, data: HOJE } });
    }
    const { GET } = await rotas.hoje();
    const hoje = (await chamar(GET as Rota, "GET", { url: `/?data=${HOJE}` })).json;
    const feitas = hoje.refeicoes.filter((r: { feito: boolean }) => r.feito);
    const soma = (campo: string) =>
      feitas.reduce((t: number, r: Record<string, number>) => t + r[campo], 0);
    expect(feitas).toHaveLength(2);
    expect([Math.round(soma("kcal")), Math.round(soma("proteina_g"))]).toEqual([1392, 94]);
    expect(hoje.perfil.kcal_dia).toBe(PLANO_EXEMPLO.perfil.kcalDia);

    const amanha = (await chamar(GET as Rota, "GET", { url: `/?data=${addDias(HOJE, 1)}` })).json;
    expect(amanha.refeicoes.every((r: { feito: boolean }) => !r.feito)).toBe(true);

    // Desmarcar volta o estado e não duplica a linha do log.
    const r = await chamar(PUT as Rota, "PUT", {
      params: { id: plano.refeicao("almoco").id },
      corpo: { data: HOJE, feito: false },
    });
    expect(r.json).toMatchObject({ feito: false, marcado_em: null });
    expect(
      await db()
        .select()
        .from(metaRefeicaoLog)
        .where(
          and(
            eq(metaRefeicaoLog.userId, a),
            eq(metaRefeicaoLog.refeicaoId, plano.refeicao("almoco").id),
          ),
        ),
    ).toHaveLength(1);
  });

  it("água: soma, corrige, desfaz e respeita os limites", async () => {
    const { PUT } = await rotas.dia();
    const dia = (corpo: object) => chamar(PUT as Rota, "PUT", { corpo: { data: BASE, ...corpo } });
    expect((await dia({ agua_delta: 250 })).json).toMatchObject({ agua_ml: 250 });
    expect((await dia({ agua_delta: 500 })).json).toMatchObject({
      agua_ml: 750,
      agua_historico: [250, 500],
    });
    expect((await dia({ agua_ml: 1000 })).json).toMatchObject({ agua_ml: 1000 });
    expect((await dia({ desfazer_agua: true })).json).toMatchObject({ agua_ml: 750 });
    expect((await dia({ desfazer_agua: true })).json).toMatchObject({ agua_ml: 250 });
    expect((await dia({ desfazer_agua: true })).json).toMatchObject({ agua_ml: 0 });
    // Nada mais para desfazer.
    expect(await dia({ desfazer_agua: true })).toMatchObject({
      status: 409,
      json: { motivo: "sem_historico" },
    });
    // Negados: variação acima de 2.000, total acima de 10.000, abaixo de zero, pedidos ambíguos.
    for (const corpo of [
      { agua_delta: 2500 },
      { agua_delta: -2500 },
      { agua_ml: 10_001 },
      { agua_ml: -1 },
      { agua_ml: 100, agua_delta: 100 },
      { agua_delta: -100 },
      {},
    ]) {
      expect((await dia(corpo)).status, JSON.stringify(corpo)).toBe(400);
    }
    expect((await dia({ agua_ml: 9_000 })).status).toBe(200);
    expect((await dia({ agua_delta: 2_000 })).status).toBe(400); // 11.000 no total
    const [linha] = await db()
      .select()
      .from(metaDia)
      .where(and(eq(metaDia.userId, a), eq(metaDia.data, BASE)));
    expect(linha.aguaMl).toBe(9_000);
  });

  it("suplementos e peso opcional: o peso vira pesagem não oficial `hoje`, uma por dia", async () => {
    const { PUT } = await rotas.dia();
    const data = addDias(BASE, 1);
    const dia = (corpo: object) => chamar(PUT as Rota, "PUT", { corpo: { data, ...corpo } });
    expect((await dia({ creatina: true, whey: true })).json).toMatchObject({
      creatina: true,
      whey: true,
    });
    const pesagensDoDia = () =>
      db()
        .select()
        .from(metaPesagens)
        .where(and(eq(metaPesagens.userId, a), eq(metaPesagens.data, data)));
    expect((await dia({ peso_opcional_kg: 77.3 })).json.peso_opcional_kg).toBe(77.3);
    expect(await pesagensDoDia()).toMatchObject([
      { oficial: false, origem: "hoje", pesoKg: "77.30" },
    ]);
    await dia({ peso_opcional_kg: 77.1 });
    expect(await pesagensDoDia()).toMatchObject([{ pesoKg: "77.10" }]);
    // Os suplementos continuam marcados quando só o peso muda.
    expect((await dia({ peso_opcional_kg: 77.1 })).json).toMatchObject({ creatina: true });
    await dia({ peso_opcional_kg: null });
    expect(await pesagensDoDia()).toEqual([]);
    for (const peso of [39.9, 200.1])
      expect((await dia({ peso_opcional_kg: peso })).status).toBe(400);
  });
});

describe("validação de entrada", () => {
  it("recusa datas impossíveis, fora do intervalo, ids ruins e letras desconhecidas", async () => {
    const hoje = await rotas.hoje();
    for (const data of ["2026-02-31", "ontem", addDias(HOJE, 5), addDias(HOJE, -800)]) {
      const r = await chamar(hoje.GET as Rota, "GET", { url: `/?data=${data}` });
      expect(r.status, data).toBe(400);
    }
    const { PUT } = await rotas.refeicaoLog();
    expect(
      (
        await chamar(PUT as Rota, "PUT", {
          params: { id: "x" },
          corpo: { data: HOJE, feito: true },
        })
      ).status,
    ).toBe(400);
    const { GET } = await rotas.ficha();
    expect((await chamar(GET as Rota, "GET", { params: { letra: "E" } })).status).toBe(400);
    const { POST } = await rotas.sessoes();
    expect((await chamar(POST as Rota, "POST", { corpo: { treino_id: "nada" } })).status).toBe(400);
  });

  it("pesagem, medidas e ajuste recusam valores fora da faixa", async () => {
    const pes = await rotas.pesagens();
    for (const peso of [39.99, 200.01, 0, -5]) {
      const r = await chamar(pes.POST as Rota, "POST", {
        corpo: { data: BASE, peso_kg: peso, oficial: false },
      });
      expect(r.status, String(peso)).toBe(400);
    }
    // `hoje` é a origem da pesagem opcional da tela Hoje: não vem do cliente.
    expect(
      (
        await chamar(pes.POST as Rota, "POST", {
          corpo: { data: BASE, peso_kg: 80, oficial: false, origem: "hoje" },
        })
      ).status,
    ).toBe(400);
    const med = await rotas.medidas();
    for (const corpo of [
      { data: BASE },
      { data: BASE, braco_cm: 5 },
      { data: BASE, coxa_cm: 301 },
    ]) {
      expect((await chamar(med.POST as Rota, "POST", { corpo })).status).toBe(400);
    }
    const aj = await rotas.ajuste();
    expect(
      (
        await chamar(aj.POST as Rota, "POST", {
          params: { id: crypto.randomUUID() },
          corpo: { acao: "apagar" },
        })
      ).status,
    ).toBe(400);
  });
});

describe("treino: sessão, séries e histórico", () => {
  const serie = (c: object) => ({
    numero: 1,
    carga_kg: 60,
    reps: 10,
    concluida: true,
    ...c,
  });

  it("abre ou reaproveita a sessão e a série é idempotente pela chave", async () => {
    const plano = await planoDe(a);
    const treino = plano.treino("B");
    const [agachamento, , flexora] = plano.exerciciosDe("B");
    const sessoes = await rotas.sessoes();
    const series = await rotas.series();

    const aberta = (await chamar(sessoes.POST as Rota, "POST", { corpo: { treino_id: treino.id } }))
      .json;
    expect(aberta).toMatchObject({ reaproveitada: false, concluido_em: null, series: [] });
    const outra = (await chamar(sessoes.POST as Rota, "POST", { corpo: { treino_id: treino.id } }))
      .json;
    expect(outra).toMatchObject({ id: aberta.id, reaproveitada: true });

    const base = { sessao_id: aberta.id, exercicio_id: agachamento.id };
    const unica = serie({ ...base, chave_idem: "chave-serie-0001" });
    const primeira = await chamar(series.PUT as Rota, "PUT", { corpo: unica });
    expect(primeira).toMatchObject({ status: 200, json: { carga_kg: 60, reps: 10, numero: 1 } });
    // A fila offline reenvia (e a rede pode entregar o mesmo pedido em paralelo): uma só linha.
    const repetidas = await Promise.all(
      Array.from({ length: 5 }, () => chamar(series.PUT as Rota, "PUT", { corpo: unica })),
    );
    for (const r of repetidas) expect(r.json.id).toBe(primeira.json.id);
    const contar = () =>
      db().select().from(metaSeriesLog).where(eq(metaSeriesLog.sessaoId, aberta.id));
    expect(await contar()).toHaveLength(1);

    // Corrigir a série (chave nova, mesmo número) atualiza a linha, não cria outra.
    const corrigida = await chamar(series.PUT as Rota, "PUT", {
      corpo: serie({ ...base, reps: 8, chave_idem: "chave-serie-0002" }),
    });
    expect(corrigida.json).toMatchObject({ id: primeira.json.id, reps: 8 });
    expect(await contar()).toHaveLength(1);

    await chamar(series.PUT as Rota, "PUT", {
      corpo: serie({ ...base, numero: 2, chave_idem: "chave-serie-0003" }),
    });
    await chamar(series.PUT as Rota, "PUT", {
      corpo: serie({
        sessao_id: aberta.id,
        exercicio_id: flexora.id,
        carga_kg: 50,
        chave_idem: "chave-serie-0004",
      }),
    });
    expect(await contar()).toHaveLength(3);

    // A ficha traz a sessão aberta com as séries, e ainda não há "última sessão".
    const ficha = (
      await chamar((await rotas.ficha()).GET as Rota, "GET", { params: { letra: "b" } })
    ).json;
    expect(ficha.sessao_aberta).toMatchObject({ id: aberta.id });
    expect(ficha.sessao_aberta.series).toHaveLength(3);
    expect(
      ficha.exercicios.every((e: { ultima_sessao: unknown }) => e.ultima_sessao === null),
    ).toBe(true);
    expect(ficha.exercicios).toHaveLength(5);
    expect(ficha.treinos).toHaveLength(3);
  });

  it("recusa série fora da faixa, de exercício de outra ficha, com variante desconhecida ou em sessão concluída", async () => {
    const plano = await planoDe(a);
    const [agachamento] = plano.exerciciosDe("B");
    const [supino] = plano.exerciciosDe("A");
    const sessoes = await rotas.sessoes();
    const series = await rotas.series();
    const { json: sessao } = await chamar(sessoes.POST as Rota, "POST", {
      corpo: { treino_id: plano.treino("B").id },
    });
    const base = { sessao_id: sessao.id, exercicio_id: agachamento.id };
    const enviar = (c: object, chave: string) =>
      chamar(series.PUT as Rota, "PUT", { corpo: serie({ ...base, chave_idem: chave, ...c }) });

    // Faixas: carga 0 a 500, reps 1 a 50.
    expect((await enviar({ carga_kg: 501 }, "chave-faixa-001")).status).toBe(400);
    expect((await enviar({ carga_kg: -1 }, "chave-faixa-002")).status).toBe(400);
    expect((await enviar({ reps: 60 }, "chave-faixa-003")).status).toBe(400);
    expect((await enviar({ reps: 0 }, "chave-faixa-004")).status).toBe(400);
    expect((await enviar({ numero: 0 }, "chave-faixa-005")).status).toBe(400);
    expect((await enviar({}, "curta")).status).toBe(400);
    expect((await enviar({ variante: "com cinto" }, "chave-faixa-006")).status).toBe(400);
    expect((await enviar({ exercicio_id: supino.id }, "chave-faixa-007")).status).toBe(404);
    expect((await enviar({ carga_kg: 500, reps: 50 }, "chave-faixa-008")).status).toBe(200);
    expect((await enviar({ carga_kg: 0, reps: 1, numero: 2 }, "chave-faixa-009")).status).toBe(200);
    const [dono] = await db()
      .select()
      .from(metaSeriesLog)
      .where(eq(metaSeriesLog.chaveIdem, "chave-faixa-008"));
    expect(dono.userId).toBe(a);

    // Concluída a sessão, séries novas voltam 409 (a repetida de uma chave já gravada continua ok).
    await chamar((await rotas.concluir()).POST as Rota, "POST", { params: { id: sessao.id } });
    expect(await enviar({ numero: 3 }, "chave-faixa-010")).toMatchObject({
      status: 409,
      json: { motivo: "sessao_concluida" },
    });
    expect((await enviar({ carga_kg: 500, reps: 50 }, "chave-faixa-008")).status).toBe(200);
  });

  it("concluir devolve o resumo com séries, volume e recorde, e a próxima ficha traz a última sessão", async () => {
    const plano = await planoDe(a);
    const legPress = plano.exerciciosDe("B")[1];
    const sessoes = await rotas.sessoes();
    const series = await rotas.series();
    const concluir = (await rotas.concluir()).POST as Rota;
    const dataAntiga = addDias(BASE, 30);

    // Sessão 1 (antiga): leg press 3 x 8 com 50 kg.
    const s1 = (
      await chamar(sessoes.POST as Rota, "POST", {
        corpo: { treino_id: plano.treino("B").id, data: dataAntiga },
      })
    ).json;
    for (const n of [1, 2, 3]) {
      await chamar(series.PUT as Rota, "PUT", {
        corpo: serie({
          sessao_id: s1.id,
          exercicio_id: legPress.id,
          numero: n,
          carga_kg: 50,
          reps: 8,
          chave_idem: `s1-leg-${n}-aaaa`,
        }),
      });
    }
    // Uma série marcada e depois desmarcada não conta.
    await chamar(series.PUT as Rota, "PUT", {
      corpo: serie({
        sessao_id: s1.id,
        exercicio_id: legPress.id,
        numero: 4,
        carga_kg: 90,
        concluida: false,
        chave_idem: "s1-leg-4-aaaa",
      }),
    });
    const r1 = (await chamar(concluir, "POST", { params: { id: s1.id } })).json;
    expect(r1).toMatchObject({
      series_feitas: 3,
      volume_kg: 1200,
      recordes: [],
      treino: { letra: "B", nome: "Pernas" },
    });
    expect(r1.series_previstas).toBe(17); // 4 + 3 + 3 + 3 + 4 séries da ficha B

    // Concluir de novo devolve o mesmo resumo e não muda o horário.
    const r1b = (await chamar(concluir, "POST", { params: { id: s1.id } })).json;
    expect(r1b.concluido_em).toBe(r1.concluido_em);
    expect(r1b.series_feitas).toBe(3);

    // Sessão 2 (depois): leg press com 55 kg, mais pesado que antes: recorde. Em outro dia, porque
    // o C de hoje já foi concluído pelo teste anterior.
    const s2 = (
      await chamar(sessoes.POST as Rota, "POST", {
        corpo: { treino_id: plano.treino("B").id, data: addDias(BASE, 60) },
      })
    ).json;
    await chamar(series.PUT as Rota, "PUT", {
      corpo: serie({
        sessao_id: s2.id,
        exercicio_id: legPress.id,
        carga_kg: 55,
        reps: 8,
        chave_idem: "s2-leg-1-aaaa",
      }),
    });
    const r2 = (await chamar(concluir, "POST", { params: { id: s2.id } })).json;
    expect(r2.recordes).toEqual([
      { exercicio_id: legPress.id, nome: "Leg press", carga_kg: 55, anterior_kg: 50 },
    ]);
    expect(r2.volume_kg).toBe(440);

    // Ficha: a última sessão concluída do leg press é a 2; só séries concluídas aparecem.
    const ficha = (
      await chamar((await rotas.ficha()).GET as Rota, "GET", { params: { letra: "B" } })
    ).json;
    const ex = ficha.exercicios.find((e: { id: string }) => e.id === legPress.id);
    expect(ex.ultima_sessao).toMatchObject({
      sessao_id: s2.id,
      series: [{ numero: 1, carga_kg: 55, reps: 8, variante: null }],
    });
    expect(ficha.sessao_aberta).toBeNull();

    // Histórico: da mais recente para a mais antiga.
    const h = (
      await chamar((await rotas.historico()).GET as Rota, "GET", { params: { id: legPress.id } })
    ).json;
    expect(h.exercicio).toMatchObject({ nome: "Leg press", incremento_kg: 2.5, descanso_s: 60 });
    expect(h.sessoes.map((s: { sessao_id: string }) => s.sessao_id)).toEqual([s2.id, s1.id]);
    expect(h.sessoes[1]).toMatchObject({ melhor_carga_kg: 50, volume_kg: 1200 });
    expect(h.sessoes[1].series).toHaveLength(3);
  });

  it("treino concluído no dia: a ficha traz a sessão com séries e resumo, e uma segunda abertura dá 409", async () => {
    const plano = await planoDe(a);
    const treino = plano.treino("A");
    const [supino] = plano.exerciciosDe("A");
    const sessoes = (await rotas.sessoes()).POST as Rota;
    const abrir = (treinoId: string, data?: string) =>
      chamar(sessoes, "POST", { corpo: { treino_id: treinoId, data } });
    const fichaDe = async (letra: string) =>
      (await chamar((await rotas.ficha()).GET as Rota, "GET", { params: { letra } })).json;

    const { json: aberta } = await abrir(treino.id);
    await chamar((await rotas.series()).PUT as Rota, "PUT", {
      corpo: serie({
        sessao_id: aberta.id,
        exercicio_id: supino.id,
        carga_kg: 30,
        reps: 10,
        chave_idem: "concluido-dia-0001",
      }),
    });
    // Antes de concluir não há sessão concluída hoje.
    expect((await fichaDe("A")).sessao_concluida_hoje).toBeNull();
    const resumo = (
      await chamar((await rotas.concluir()).POST as Rota, "POST", { params: { id: aberta.id } })
    ).json;

    // Depois de concluir (e recarregar): a sessão aberta some e a concluída vem com tudo.
    const ficha = await fichaDe("A");
    expect(ficha.sessao_aberta).toBeNull();
    expect(ficha.sessao_concluida_hoje).toMatchObject({
      id: aberta.id,
      concluido_em: resumo.concluido_em,
      series: [{ exercicio_id: supino.id, carga_kg: 30, reps: 10, concluida: true }],
      resumo: { series_feitas: 1, volume_kg: 300, treino: { letra: "A" } },
    });
    // O resumo é o mesmo do Concluir, sem mudar o horário.
    expect(ficha.sessao_concluida_hoje.resumo.concluido_em).toBe(resumo.concluido_em);

    // Tocar num campo de novo não abre uma segunda sessão no mesmo dia.
    const segunda = await abrir(treino.id);
    expect(segunda).toMatchObject({
      status: 409,
      json: { motivo: "treino_concluido_hoje", erro: "Este treino já foi concluído hoje." },
    });
    const doDia = await db()
      .select()
      .from(metaSessoes)
      .where(
        and(
          eq(metaSessoes.userId, a),
          eq(metaSessoes.treinoId, treino.id),
          eq(metaSessoes.data, HOJE),
        ),
      );
    expect(doDia).toHaveLength(1);
    // A ficha dos outros treinos não herda a sessão concluída.
    expect((await fichaDe("C")).sessao_concluida_hoje).toBeNull();

    // Outra letra no mesmo dia abre normalmente.
    const outra = await abrir(plano.treino("C").id);
    expect(outra).toMatchObject({ status: 200, json: { reaproveitada: false } });
    // Em outro dia o mesmo treino abre de novo (a trava é por dia).
    expect((await abrir(treino.id, addDias(HOJE, -1))).status).toBe(200);
    // O treino do outro usuário não é afetado nem visível.
    comoUsuario(b);
    expect((await abrir(plano.treino("A").id)).status).toBe(404);
    comoUsuario(a);
  });
});

describe("pesagens, medidas e ajustes", () => {
  it("uma oficial por semana: a segunda dá 409 com a existente, e `substituir` troca", async () => {
    const { POST } = await rotas.pesagens();
    const enviar = (corpo: object) =>
      chamar(POST as Rota, "POST", { corpo: { oficial: true, ...corpo } });
    const terca = addDias(SEG_BASE, 1);
    const sexta = addDias(SEG_BASE, 4);
    const domingo = addDias(SEG_BASE, 6);

    const primeira = await enviar({ data: terca, peso_kg: 76.8 });
    expect(primeira).toMatchObject({
      status: 201,
      json: { pesagem: { peso_kg: 76.8, oficial: true }, substituida: null },
    });

    const conflito = await enviar({ data: sexta, peso_kg: 77 });
    expect(conflito.status).toBe(409);
    expect(conflito.json).toMatchObject({
      motivo: "oficial_na_semana",
      detalhes: { id: primeira.json.pesagem.id, peso_kg: 76.8 },
    });
    expect(
      await db()
        .select()
        .from(metaPesagens)
        .where(and(eq(metaPesagens.userId, a), eq(metaPesagens.data, sexta))),
    ).toEqual([]);

    // Domingo ainda é a mesma semana (segunda a domingo); a segunda seguinte não.
    expect((await enviar({ data: domingo, peso_kg: 77 })).status).toBe(409);
    expect((await enviar({ data: addDias(SEG_BASE, 7), peso_kg: 77.2 })).status).toBe(201);

    const trocada = await enviar({ data: sexta, peso_kg: 77, substituir: true });
    expect(trocada).toMatchObject({
      status: 201,
      json: { pesagem: { peso_kg: 77 }, substituida: { id: primeira.json.pesagem.id } },
    });
    const oficiais = await db()
      .select()
      .from(metaPesagens)
      .where(
        and(
          eq(metaPesagens.userId, a),
          eq(metaPesagens.oficial, true),
          eq(metaPesagens.origem, "app"),
        ),
      );
    expect(oficiais.filter((p) => p.data >= SEG_BASE && p.data <= domingo)).toHaveLength(1);

    // Não oficiais não competem com a oficial da semana, e a da voz também é aceita.
    expect((await enviar({ data: sexta, peso_kg: 78, oficial: false })).status).toBe(201);
    expect(
      (await enviar({ data: sexta, peso_kg: 78.4, oficial: false, origem: "voz" })).status,
    ).toBe(201);
  });

  it("apagar pesagem: só a própria, e o histórico do Progresso a reflete", async () => {
    const { POST } = await rotas.pesagens();
    const criada = (
      await chamar(POST as Rota, "POST", {
        corpo: { data: addDias(BASE, 100), peso_kg: 79, oficial: false },
      })
    ).json.pesagem;
    const { DELETE } = await rotas.pesagem();
    expect((await chamar(DELETE as Rota, "DELETE", { params: { id: criada.id } })).status).toBe(
      204,
    );
    expect((await chamar(DELETE as Rota, "DELETE", { params: { id: criada.id } })).status).toBe(
      404,
    );
    const progresso = (await chamar((await rotas.progresso()).GET as Rota, "GET")).json;
    expect(progresso.pesagens.map((p: { id: string }) => p.id)).not.toContain(criada.id);
    expect(progresso.pesagens[0]).toMatchObject({ data: expect.any(String) });
  });

  it("medidas: uma linha por dia, medir de novo completa o que faltava", async () => {
    const { POST } = await rotas.medidas();
    const data = addDias(BASE, 50);
    const r1 = await chamar(POST as Rota, "POST", {
      corpo: { data, braco_cm: 35.5, cintura_cm: 80 },
    });
    expect(r1).toMatchObject({
      status: 201,
      json: { braco_cm: 35.5, cintura_cm: 80, peito_cm: null },
    });
    const r2 = await chamar(POST as Rota, "POST", { corpo: { data, peito_cm: 100, braco_cm: 36 } });
    expect(r2.json).toMatchObject({ id: r1.json.id, braco_cm: 36, cintura_cm: 80, peito_cm: 100 });
  });

  it("aplicar soma na meta e dispensar não muda nada; só uma pendente por vez", async () => {
    const { POST } = await rotas.ajuste();
    const decidir = (id: string, acao: string) =>
      chamar(POST as Rota, "POST", { params: { id }, corpo: { acao } });
    const perfil = async () =>
      (await db().select().from(metaPerfil).where(eq(metaPerfil.userId, a)))[0];
    await db()
      .update(metaPerfil)
      .set({ ajusteKcalAplicado: 0, ajusteCarboAplicado: 0 })
      .where(eq(metaPerfil.userId, a));
    await db().delete(metaAjustes).where(eq(metaAjustes.userId, a));

    const somar = (await criarAjuste(a, { data: BASE, tipo: "somar", kcal: 250, carboG: 62 }))!;
    // Nunca duas pendentes.
    expect(await criarAjuste(a, { data: BASE, tipo: "tirar", kcal: 200, carboG: 50 })).toBeNull();

    const aplicado = await decidir(somar.id, "aplicar");
    expect(aplicado.json.ajuste).toMatchObject({ status: "aplicado" });
    expect(aplicado.json.perfil).toMatchObject({
      ajuste_kcal_aplicado: 250,
      ajuste_carbo_aplicado: 62,
    });
    // Meta do dia: a do plano mais o ajuste aplicado (+250 kcal, +62 g de carboidrato).
    const p = await perfil();
    expect([p.kcalDia + p.ajusteKcalAplicado, p.carboG + p.ajusteCarboAplicado]).toEqual([
      PLANO_EXEMPLO.perfil.kcalDia + 250,
      PLANO_EXEMPLO.perfil.carboG + 62,
    ]);
    // Decidir de novo: 409 e a meta não mexe.
    expect((await decidir(somar.id, "aplicar")).status).toBe(409);
    expect((await perfil()).ajusteKcalAplicado).toBe(250);

    const tirar = (await criarAjuste(a, { data: BASE, tipo: "tirar", kcal: 200, carboG: 50 }))!;
    const dispensado = await decidir(tirar.id, "dispensar");
    expect(dispensado.json.ajuste).toMatchObject({ status: "dispensado" });
    expect((await perfil()).ajusteKcalAplicado).toBe(250);

    const tirar2 = (await criarAjuste(a, { data: BASE, tipo: "tirar", kcal: 200, carboG: 50 }))!;
    await decidir(tirar2.id, "aplicar");
    expect(await perfil()).toMatchObject({ ajusteKcalAplicado: 50, ajusteCarboAplicado: 12 });

    const dieta = (await chamar((await rotas.dieta()).GET as Rota, "GET")).json;
    expect(dieta.ajustes_aplicados).toHaveLength(2);
    expect(dieta.refeicoes).toHaveLength(4);
  });
});

describe("limites dos ajustes de calorias", () => {
  const perfil = async () =>
    (await db().select().from(metaPerfil).where(eq(metaPerfil.userId, a)))[0];

  it("recusa valores que não são inteiros finitos dentro das faixas, sem criar nada", async () => {
    await db().delete(metaAjustes).where(eq(metaAjustes.userId, a));
    const base = { data: BASE, tipo: "somar" as const, kcal: 250, carboG: 62 };
    for (const mudanca of [
      { kcal: NaN },
      { kcal: Infinity },
      { kcal: 250.5 },
      { kcal: 0 },
      { kcal: -250 },
      { kcal: 1001 },
      { kcal: 1e12 },
      { carboG: NaN },
      { carboG: 62.5 },
      { carboG: -1 },
      { carboG: 251 },
      { carboG: Number.MAX_SAFE_INTEGER },
    ]) {
      await expect(
        criarAjuste(a, { ...base, ...mudanca }),
        JSON.stringify(mudanca),
      ).rejects.toThrow();
    }
    expect(await db().select().from(metaAjustes).where(eq(metaAjustes.userId, a))).toEqual([]);
    // Os extremos da faixa passam.
    expect(await criarAjuste(a, { ...base, kcal: 1000, carboG: 250 })).not.toBeNull();
    await db().delete(metaAjustes).where(eq(metaAjustes.userId, a));
    expect(await criarAjuste(a, { ...base, kcal: 1, carboG: 0 })).not.toBeNull();
  });

  it("o banco também recusa: valores fora da faixa e total aplicado acima do limite", async () => {
    await db().delete(metaAjustes).where(eq(metaAjustes.userId, a));
    const linha = { userId: a, data: BASE, tipo: "somar", kcal: 250, carboG: 62 };
    for (const mudanca of [{ kcal: 5000 }, { kcal: 0 }, { carboG: 251 }, { carboG: -1 }]) {
      await expect(
        db()
          .insert(metaAjustes)
          .values({ ...linha, ...mudanca }),
      ).rejects.toThrow();
    }
    await expect(
      db().update(metaPerfil).set({ ajusteKcalAplicado: 2001 }).where(eq(metaPerfil.userId, a)),
    ).rejects.toThrow();
    await expect(
      db().update(metaPerfil).set({ ajusteCarboAplicado: -501 }).where(eq(metaPerfil.userId, a)),
    ).rejects.toThrow();
  });

  it("aplicar não passa de 2.000 kcal e 500 g acumulados: 409 e o ajuste continua pendente", async () => {
    await db().delete(metaAjustes).where(eq(metaAjustes.userId, a));
    await db()
      .update(metaPerfil)
      .set({ ajusteKcalAplicado: 0, ajusteCarboAplicado: 0 })
      .where(eq(metaPerfil.userId, a));
    const { POST } = await rotas.ajuste();
    const aplicar = (id: string) =>
      chamar(POST as Rota, "POST", { params: { id }, corpo: { acao: "aplicar" } });

    for (let i = 0; i < 2; i++) {
      const a1 = (await criarAjuste(a, { data: BASE, tipo: "somar", kcal: 1000, carboG: 250 }))!;
      expect((await aplicar(a1.id)).status).toBe(200);
    }
    expect(await perfil()).toMatchObject({ ajusteKcalAplicado: 2000, ajusteCarboAplicado: 500 });

    const demais = (await criarAjuste(a, { data: BASE, tipo: "somar", kcal: 1, carboG: 0 }))!;
    const r = await aplicar(demais.id);
    expect(r).toMatchObject({ status: 409, json: { motivo: "limite_do_ajuste" } });
    expect(await perfil()).toMatchObject({ ajusteKcalAplicado: 2000, ajusteCarboAplicado: 500 });
    expect(
      (await db().select().from(metaAjustes).where(eq(metaAjustes.id, demais.id)))[0],
    ).toMatchObject({ status: "pendente", decididoEm: null });

    // Tirar volta para dentro da faixa e dispensar sempre pode.
    const dispensar = await chamar(POST as Rota, "POST", {
      params: { id: demais.id },
      corpo: { acao: "dispensar" },
    });
    expect(dispensar.status).toBe(200);
    const tirar = (await criarAjuste(a, { data: BASE, tipo: "tirar", kcal: 1000, carboG: 250 }))!;
    expect((await aplicar(tirar.id)).status).toBe(200);
    expect(await perfil()).toMatchObject({ ajusteKcalAplicado: 1000, ajusteCarboAplicado: 250 });
    await db()
      .update(metaPerfil)
      .set({ ajusteKcalAplicado: 0, ajusteCarboAplicado: 0 })
      .where(eq(metaPerfil.userId, a));
  });
});

describe("isolamento entre usuários (IDOR)", () => {
  it("ids do usuário A usados pelo usuário B respondem 404 e não alteram nada", async () => {
    const plano = await planoDe(a);
    const [agachamento] = plano.exerciciosDe("B");
    comoUsuario(a);
    const sessaoA = (
      await chamar((await rotas.sessoes()).POST as Rota, "POST", {
        corpo: { treino_id: plano.treino("B").id, data: addDias(BASE, 200) },
      })
    ).json;
    const pesagemA = (
      await chamar((await rotas.pesagens()).POST as Rota, "POST", {
        corpo: { data: addDias(BASE, 210), peso_kg: 80, oficial: false },
      })
    ).json.pesagem;
    await db().delete(metaAjustes).where(eq(metaAjustes.userId, a));
    const ajusteA = (await criarAjuste(a, { data: BASE, tipo: "somar", kcal: 250, carboG: 62 }))!;
    const perfilAntes = (await db().select().from(metaPerfil).where(eq(metaPerfil.userId, a)))[0];

    comoUsuario(b);
    const chamadas: [keyof typeof rotas, string, Chamada][] = [
      [
        "refeicaoLog",
        "PUT",
        { params: { id: plano.refeicao("almoco").id }, corpo: { data: HOJE, feito: true } },
      ],
      ["sessoes", "POST", { corpo: { treino_id: plano.treino("B").id } }],
      [
        "series",
        "PUT",
        {
          corpo: {
            sessao_id: sessaoA.id,
            exercicio_id: agachamento.id,
            numero: 1,
            carga_kg: 60,
            reps: 10,
            concluida: true,
            chave_idem: "idor-serie-0001",
          },
        },
      ],
      ["concluir", "POST", { params: { id: sessaoA.id } }],
      ["historico", "GET", { params: { id: agachamento.id } }],
      ["pesagem", "DELETE", { params: { id: pesagemA.id } }],
      ["ajuste", "POST", { params: { id: ajusteA.id }, corpo: { acao: "aplicar" } }],
    ];
    for (const [nome, metodo, c] of chamadas) {
      const modulo = (await rotas[nome]()) as unknown as Record<string, Rota>;
      expect((await chamar(modulo[metodo], metodo, c)).status, nome).toBe(404);
    }

    // Nada mudou para o dono dos dados.
    expect(
      await db()
        .select()
        .from(metaRefeicaoLog)
        .where(eq(metaRefeicaoLog.refeicaoId, plano.refeicao("almoco").id)),
    ).toHaveLength(1);
    expect(
      (await db().select().from(metaSessoes).where(eq(metaSessoes.id, sessaoA.id)))[0].concluidoEm,
    ).toBeNull();
    expect(
      await db().select().from(metaSeriesLog).where(eq(metaSeriesLog.chaveIdem, "idor-serie-0001")),
    ).toEqual([]);
    expect(
      await db().select().from(metaPesagens).where(eq(metaPesagens.id, pesagemA.id)),
    ).toHaveLength(1);
    expect(
      (await db().select().from(metaAjustes).where(eq(metaAjustes.id, ajusteA.id)))[0].status,
    ).toBe("pendente");
    const perfilDepois = (await db().select().from(metaPerfil).where(eq(metaPerfil.userId, a)))[0];
    expect(perfilDepois.ajusteKcalAplicado).toBe(perfilAntes.ajusteKcalAplicado);
    // E o B não ganhou sessões nem registros por causa disso.
    expect(await db().select().from(metaSessoes).where(eq(metaSessoes.userId, b))).toEqual([]);

    // O corpo nunca escolhe o dono: um `user_id` a mais é ignorado.
    const { PUT } = await rotas.dia();
    const r = await chamar(PUT as Rota, "PUT", {
      corpo: { data: HOJE, creatina: true, user_id: a },
    });
    expect(r.status).toBe(200);
    expect(
      (
        await db()
          .select()
          .from(metaDia)
          .where(and(eq(metaDia.userId, b), eq(metaDia.data, HOJE)))
      ).length,
    ).toBe(1);
  });

  it("o Hoje de cada usuário só mostra o que é dele", async () => {
    comoUsuario(a);
    const { GET } = await rotas.hoje();
    const deA = (await chamar(GET as Rota, "GET")).json;
    comoUsuario(b);
    const deB = (await chamar(GET as Rota, "GET")).json;
    const idsA = new Set(deA.refeicoes.map((r: { id: string }) => r.id));
    for (const r of deB.refeicoes) expect(idsA.has(r.id)).toBe(false);
    expect(deB.refeicoes.some((r: { feito: boolean }) => r.feito)).toBe(false);
    expect(deB.dia.creatina).toBe(true); // B marcou a própria creatina no teste anterior
    expect(deA.dia.creatina).toBe(false);
  });
});

describe("ajustes da conta (settings)", () => {
  it("grava tema, destaque e notificações novas e recusa valores fora do conjunto", async () => {
    expect(ajustesSchema.safeParse({ tema: "roxo" }).success).toBe(false);
    expect(ajustesSchema.safeParse({ corDestaque: "rosa" }).success).toBe(false);
    expect(ajustesSchema.safeParse({ movimentoFundo: "sim" }).success).toBe(false);
    const entrada = ajustesSchema.parse({
      tema: "escuro",
      movimentoFundo: false,
      corDestaque: "roxo",
      notifMeta: false,
      notifProvas3d: false,
      silencioAula: true,
      assistenteAtalho: false,
      assistenteMostrarFeito: false,
    });
    expect(await atualizarAjustes(a, entrada)).toMatchObject({
      tema: "escuro",
      movimentoFundo: false,
      corDestaque: "roxo",
      silencioAula: true,
    });
    await atualizarAjustes(a, ajustesSchema.parse({ tema: "auto", corDestaque: "azul" }));
    expect(await obterAjustes(a)).toMatchObject({
      tema: "auto",
      corDestaque: "azul",
      movimentoFundo: false,
    });
    // Os padrões de quem nunca mexeu.
    expect(await obterAjustes(fora)).toMatchObject({
      tema: "auto",
      movimentoFundo: true,
      corDestaque: "azul",
      notifMeta: true,
      notifProvas3d: true,
      silencioAula: false,
      assistenteAtalho: true,
      assistenteMostrarFeito: true,
    });
  });
});

describe("sem OWNER_EMAILS", () => {
  it("a Meta não abre para ninguém e nada é semeado", async () => {
    const id = await criarUsuario("meta-sem-donos@pentagon.local");
    const antes = process.env.OWNER_EMAILS;
    delete process.env.OWNER_EMAILS;
    try {
      comoUsuario(id);
      const { GET } = await rotas.hoje();
      expect((await chamar(GET as Rota, "GET")).status).toBe(404);
      await expect(obterHoje(id)).rejects.toBeInstanceOf(NaoEncontrado);
      // O script de seed também ignora todo mundo.
      const lido = validarPlano(PLANO_EXEMPLO);
      if (!lido.ok) throw new Error("o exemplo precisa ser válido");
      await importarPlanoParaDonos(
        db() as unknown as Parameters<typeof importarPlanoParaDonos>[0],
        lido.plano,
      );
      expect(await db().select().from(metaPerfil).where(eq(metaPerfil.userId, id))).toEqual([]);
      const [s] = await db().select().from(settings).where(eq(settings.userId, id));
      expect(s?.metaSemeadaEm ?? null).toBeNull();
    } finally {
      process.env.OWNER_EMAILS = antes;
      await db().delete(users).where(eq(users.id, id));
    }
  });
});
