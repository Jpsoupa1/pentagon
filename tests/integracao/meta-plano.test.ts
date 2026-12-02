import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addDias, hojeLocal } from "@/lib/tempo";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import {
  events,
  metaAjustes,
  metaExercicios,
  metaMedidas,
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
import { AVISO_ACADEMIA, importarPlano } from "@/server/meta/importar";
import { validarPlano } from "@/server/meta/plano-schema";
import { macrosParaBanco, type ChaveAlimento } from "@/server/meta/taco";
import { semearAcademiaAntiga } from "../academia-antiga";
import { copiaDoPlanoExemplo } from "../plano-exemplo";

// A rota real, com a sessão simulada: o que se testa aqui é o que o cliente enxerga.
vi.mock("@/server/auth", () => ({ auth: vi.fn() }));
// Fora de uma requisição real `after` não existe; a importação reagenda os avisos nele.
vi.mock("next/server", async (original) => ({ ...(await original<object>()), after: () => {} }));

const DONO = "meta-plano-dono@pentagon.local";
const FORA = "meta-plano-fora@pentagon.local";

let dono: string;
let fora: string;

const comoUsuario = (id: string | null) =>
  vi
    .mocked(auth as unknown as () => Promise<unknown>)
    .mockResolvedValue(id ? { user: { id }, expires: "2999-01-01" } : null);

async function importar(corpo: unknown, bruto?: string) {
  const { POST } = await import("@/app/api/meta/plano/route");
  const req = new NextRequest("http://localhost/api/meta/plano", {
    method: "POST",
    body: bruto ?? JSON.stringify(corpo),
    headers: { "content-type": "application/json" },
  });
  const res = await POST(req, { params: Promise.resolve({} as never) });
  return { status: res.status, json: await res.json() };
}

async function criarUsuario(email: string) {
  await db().delete(users).where(eq(users.email, email));
  const [u] = await db().insert(users).values({ email }).returning();
  return u.id;
}

/** O plano do banco, direto, para conferir o que a importação gravou. */
async function planoDe(userId: string) {
  const [refeicoes, treinos, exercicios] = await Promise.all([
    db().select().from(metaRefeicoes).where(eq(metaRefeicoes.userId, userId)),
    db().select().from(metaTreinos).where(eq(metaTreinos.userId, userId)),
    db().select().from(metaExercicios).where(eq(metaExercicios.userId, userId)),
  ]);
  return {
    refeicoes,
    treinos,
    exercicios,
    refeicao: (chave: string) => refeicoes.find((r) => r.chave === chave)!,
    treino: (letra: string) => treinos.find((t) => t.letra === letra)!,
    exercicio: (nome: string) => exercicios.find((e) => e.nome === nome)!,
    exerciciosDe: (letra: string) => {
      const id = treinos.find((t) => t.letra === letra)?.id;
      return exercicios.filter((e) => e.treinoId === id).sort((x, y) => x.ordem - y.ordem);
    },
  };
}

/** Uma sessão com uma série no exercício, como se a pessoa tivesse treinado. */
async function registrarSerie(userId: string, treinoId: string, exercicioId: string, dia: string) {
  const [sessao] = await db()
    .insert(metaSessoes)
    .values({ userId, treinoId, data: dia, concluidoEm: new Date() })
    .returning();
  await db()
    .insert(metaSeriesLog)
    .values({
      userId,
      sessaoId: sessao.id,
      exercicioId,
      numero: 1,
      cargaKg: "40.00",
      reps: 10,
      chaveIdem: `plano-${exercicioId}-${dia}`,
    });
  return sessao.id;
}

beforeAll(async () => {
  process.env.OWNER_EMAILS = DONO;
});

afterAll(async () => {
  for (const e of [DONO, FORA]) await db().delete(users).where(eq(users.email, e));
  delete process.env.OWNER_EMAILS;
});

beforeEach(async () => {
  process.env.OWNER_EMAILS = DONO;
  [dono, fora] = [await criarUsuario(DONO), await criarUsuario(FORA)];
  comoUsuario(dono);
});

describe("importar o plano da Meta", () => {
  it("grava perfil, refeições, treinos, exercícios e a pesagem inicial oficial", async () => {
    const exemplo = copiaDoPlanoExemplo();
    const r = await importar(exemplo);
    expect(r).toEqual({ status: 201, json: { substituiu: false } });

    const [perfil] = await db().select().from(metaPerfil).where(eq(metaPerfil.userId, dono));
    expect(perfil).toMatchObject({
      alturaCm: exemplo.perfil.alturaCm,
      pesoInicialKg: "64.50",
      dataInicial: exemplo.perfil.dataInicial,
      kcalDia: exemplo.perfil.kcalDia,
      ajusteKcalAplicado: 0,
      kcalSomar: 250,
      kcalTirar: 200,
    });

    const plano = await planoDe(dono);
    expect(plano.refeicoes.map((x) => x.chave).sort()).toEqual(
      exemplo.refeicoes.map((x) => x.chave).sort(),
    );
    // Os macros vêm da tabela TACO no servidor, nunca do arquivo.
    for (const ref of exemplo.refeicoes) {
      const esperado = macrosParaBanco({
        itens: ref.itens.map((i) => ({ taco: i.taco as ChaveAlimento, gramas: i.gramas })),
      });
      expect(plano.refeicao(ref.chave)).toMatchObject({ ...esperado, ativo: true });
    }
    expect(plano.treinos.map((t) => t.letra).sort()).toEqual(["A", "B", "C"]);
    expect(plano.treino("A")).toMatchObject({ horarioInicio: "18:00:00", horarioFim: "19:15:00" });
    expect(plano.exerciciosDe("B").map((e) => e.nome)).toEqual(
      exemplo.treinos[1].exercicios.map((e) => e.nome),
    );
    expect(plano.exercicio("Agachamento livre")).toMatchObject({
      descansoS: 120,
      incrementoKg: "2.50",
      ativo: true,
    });
    expect(plano.exercicio("Leg press")).toMatchObject({ descansoS: 60 });
    expect(plano.exercicio("Tríceps pulley").incrementoKg).toBe("1.25");
    expect(plano.exercicio("Passada ou avanço")).toMatchObject({
      porPerna: true,
      variantes: ["Passada", "Avanço"],
    });

    const pesagens = await db().select().from(metaPesagens).where(eq(metaPesagens.userId, dono));
    expect(pesagens).toHaveLength(1);
    expect(pesagens[0]).toMatchObject({
      data: exemplo.perfil.dataInicial,
      pesoKg: "64.50",
      oficial: true,
    });
    const [ajuste] = await db().select().from(settings).where(eq(settings.userId, dono));
    expect(ajuste.metaSemeadaEm).toBeInstanceOf(Date);
  });

  it("com plano, responde 409 sem substituir e não muda nada", async () => {
    await importar(copiaDoPlanoExemplo());
    const outro = copiaDoPlanoExemplo();
    outro.perfil.alturaCm = 180;
    outro.refeicoes[0].nome = "Outro nome";
    const r = await importar(outro);
    expect(r.status).toBe(409);
    expect(r.json.motivo).toBe("plano_existente");
    expect(r.json.erro).toMatch(/Confirme a substituição/);

    const [perfil] = await db().select().from(metaPerfil).where(eq(metaPerfil.userId, dono));
    expect(perfil.alturaCm).toBe(172);
    expect((await planoDe(dono)).refeicao("cafe_da_manha").nome).toBe("Café da manhã");
    // `substituir: false` explícito é o mesmo que omitir.
    expect((await importar({ ...outro, substituir: false })).status).toBe(409);
  });

  it("duas importações ao mesmo tempo: uma entra e a outra recebe 409", async () => {
    const [x, y] = await Promise.all([
      importar(copiaDoPlanoExemplo()),
      importar(copiaDoPlanoExemplo()),
    ]);
    expect([x.status, y.status].sort()).toEqual([201, 409]);
    expect((await planoDe(dono)).treinos).toHaveLength(3);
  });

  it("substituir troca o plano e preserva logs, sessões, séries, pesagens, medidas e ajustes", async () => {
    await importar(copiaDoPlanoExemplo());
    const antes = await planoDe(dono);

    // O que a pessoa registrou usando o plano antigo.
    const supino = antes.exercicio("Supino reto");
    const inclinado = antes.exercicio("Supino inclinado");
    const panturrilha = antes.exercicio("Panturrilha sentado");
    const sessaoA = await registrarSerie(dono, antes.treino("A").id, supino.id, "2026-11-30");
    await registrarSerie(dono, antes.treino("A").id, inclinado.id, "2026-12-02");
    await registrarSerie(
      dono,
      antes.treino("B").id,
      antes.exercicio("Agachamento livre").id,
      "2026-12-03",
    );
    await db()
      .insert(metaRefeicaoLog)
      .values({
        userId: dono,
        data: "2026-12-02",
        refeicaoId: antes.refeicao("jantar").id,
        feito: true,
        marcadoEm: new Date(),
      });
    await db()
      .insert(metaPesagens)
      .values({ userId: dono, data: "2026-12-01", pesoKg: "65.10", oficial: true, origem: "app" });
    await db().insert(metaMedidas).values({ userId: dono, data: "2026-12-01", bracoCm: "30.5" });
    await db().insert(metaAjustes).values({
      userId: dono,
      data: "2026-12-01",
      tipo: "somar",
      kcal: 250,
      carboG: 60,
      status: "aplicado",
    });
    await db()
      .update(metaPerfil)
      .set({ ajusteKcalAplicado: 250, lembretePesagemHorario: "07:10" })
      .where(eq(metaPerfil.userId, dono));
    await db()
      .update(metaRefeicoes)
      .set({ lembreteAtivo: false })
      .where(eq(metaRefeicoes.id, antes.refeicao("almoco").id));

    // O plano novo: outro perfil; sem a refeição "jantar", sem o treino C, sem o Supino inclinado
    // (com série), sem a Panturrilha (sem série); com um exercício novo e o Supino em outra posição.
    const novo = copiaDoPlanoExemplo();
    novo.perfil.alturaCm = 175;
    novo.perfil.pesoInicialKg = "66.00";
    novo.perfil.dataInicial = "2026-12-07";
    novo.perfil.meta1Data = "2027-03-31";
    novo.refeicoes = novo.refeicoes.filter((r) => r.chave !== "jantar");
    novo.refeicoes[0].nome = "Primeira refeição";
    novo.treinos = novo.treinos.filter((t) => t.letra !== "C");
    novo.treinos[0].nome = "Peito e ombros";
    novo.treinos[0].exercicios = [
      novo.treinos[0].exercicios[1],
      { nome: "Supino reto", series: 5, repsMin: 4, repsMax: 6, apelidos: ["supino"] },
      novo.treinos[0].exercicios[3],
      { nome: "Paralelas", series: 3, repsMin: 8, repsMax: 10 },
    ] as (typeof novo.treinos)[number]["exercicios"];
    novo.treinos[1].exercicios = novo.treinos[1].exercicios.filter(
      (e) => e.nome !== "Panturrilha sentado",
    );

    const r = await importar({ ...novo, substituir: true });
    expect(r).toEqual({ status: 201, json: { substituiu: true } });

    // Trocou o plano.
    const [perfil] = await db().select().from(metaPerfil).where(eq(metaPerfil.userId, dono));
    expect(perfil).toMatchObject({ alturaCm: 175, pesoInicialKg: "66.00" });
    const depois = await planoDe(dono);
    expect(depois.refeicao("cafe_da_manha").nome).toBe("Primeira refeição");
    expect(depois.treino("A").nome).toBe("Peito e ombros");
    expect(depois.treino("A").id).toBe(antes.treino("A").id);
    expect(depois.treinos.map((t) => t.letra).sort()).toEqual(["A", "B"]);
    expect(
      depois
        .exerciciosDe("A")
        .filter((e) => e.ativo)
        .map((e) => [e.nome, e.ordem]),
    ).toEqual([
      ["Desenvolvimento com halteres", 1],
      ["Supino reto", 2],
      ["Tríceps pulley", 3],
      ["Paralelas", 4],
    ]);
    expect(depois.exercicio("Supino reto")).toMatchObject({
      id: supino.id,
      series: 5,
      repsMin: 4,
      repsMax: 6,
      descansoS: 120,
    });

    // Exercício com série: fica no banco, inativo. Sem série: sai.
    expect(depois.exercicio("Supino inclinado")).toMatchObject({ id: inclinado.id, ativo: false });
    expect(depois.exercicios.some((e) => e.id === panturrilha.id)).toBe(false);
    // Refeição fora do plano: inativa, com o registro das refeições feitas.
    expect(depois.refeicao("jantar")).toMatchObject({
      id: antes.refeicao("jantar").id,
      ativo: false,
    });
    // O que a pessoa configurou nas refeições que continuam não muda.
    expect(depois.refeicao("almoco").lembreteAtivo).toBe(false);

    // Preservado.
    expect(perfil).toMatchObject({ ajusteKcalAplicado: 250, lembretePesagemHorario: "07:10:00" });
    expect(
      await db().select().from(metaRefeicaoLog).where(eq(metaRefeicaoLog.userId, dono)),
    ).toHaveLength(1);
    expect(await db().select().from(metaSessoes).where(eq(metaSessoes.userId, dono))).toHaveLength(
      3,
    );
    expect(
      await db().select().from(metaSeriesLog).where(eq(metaSeriesLog.userId, dono)),
    ).toHaveLength(3);
    expect(
      (await db().select().from(metaSeriesLog).where(eq(metaSeriesLog.sessaoId, sessaoA)))[0],
    ).toMatchObject({ exercicioId: supino.id, cargaKg: "40.00" });
    expect(await db().select().from(metaMedidas).where(eq(metaMedidas.userId, dono))).toHaveLength(
      1,
    );
    expect(await db().select().from(metaAjustes).where(eq(metaAjustes.userId, dono))).toHaveLength(
      1,
    );
    // As duas pesagens oficiais de antes continuam, e a data inicial nova ganhou a sua.
    const pesagens = await db().select().from(metaPesagens).where(eq(metaPesagens.userId, dono));
    expect(pesagens.map((p) => [p.data, p.pesoKg]).sort()).toEqual([
      ["2026-11-23", "64.50"],
      ["2026-12-01", "65.10"],
      ["2026-12-07", "66.00"],
    ]);
  });

  it("um exercício que volta ao plano é reativado, com o mesmo id e o histórico", async () => {
    await importar(copiaDoPlanoExemplo());
    const inclinado = (await planoDe(dono)).exercicio("Supino inclinado");
    await registrarSerie(dono, (await planoDe(dono)).treino("A").id, inclinado.id, "2026-11-30");

    const sem = copiaDoPlanoExemplo();
    sem.treinos[0].exercicios = sem.treinos[0].exercicios.filter(
      (e) => e.nome !== "Supino inclinado",
    );
    await importar({ ...sem, substituir: true });
    expect((await planoDe(dono)).exercicio("Supino inclinado").ativo).toBe(false);

    await importar({ ...copiaDoPlanoExemplo(), substituir: true });
    const volta = (await planoDe(dono)).exercicio("Supino inclinado");
    expect(volta).toMatchObject({ id: inclinado.id, ativo: true, ordem: 3 });
  });

  it("não deixa tirar do plano um treino que já tem sessões, e não troca nada", async () => {
    await importar(copiaDoPlanoExemplo());
    const antes = await planoDe(dono);
    await registrarSerie(
      dono,
      antes.treino("C").id,
      antes.exercicio("Puxada aberta").id,
      "2026-12-04",
    );

    const novo = copiaDoPlanoExemplo();
    novo.perfil.alturaCm = 190;
    novo.treinos = novo.treinos.filter((t) => t.letra !== "C");
    const r = await importar({ ...novo, substituir: true });
    expect(r.status).toBe(409);
    expect(r.json.motivo).toBe("treino_com_historico");
    expect(r.json.erro).toMatch(/treino C/);

    const [perfil] = await db().select().from(metaPerfil).where(eq(metaPerfil.userId, dono));
    expect(perfil.alturaCm).toBe(172);
    expect((await planoDe(dono)).treinos).toHaveLength(3);
  });

  it("um plano que o banco não aceita desfaz tudo (transação)", async () => {
    const lido = validarPlano(copiaDoPlanoExemplo());
    if (!lido.ok) throw new Error("o exemplo precisa ser válido");
    // Estoura a coluna smallint só na segunda refeição, depois de o perfil já ter sido gravado.
    lido.plano.refeicoes[1].ordem = 70_000;
    await expect(importarPlano(db(), dono, lido.plano)).rejects.toThrow();
    expect((await planoDe(dono)).refeicoes).toEqual([]);
    expect(await db().select().from(metaPesagens).where(eq(metaPesagens.userId, dono))).toEqual([]);
  });
});

describe("o histórico não some por cascade", () => {
  it("apagar exercício com série ou treino com sessão falha e a transação desfaz", async () => {
    await importar(copiaDoPlanoExemplo());
    const plano = await planoDe(dono);
    const treino = plano.treino("A");
    const supino = plano.exercicio("Supino reto");
    await registrarSerie(dono, treino.id, supino.id, "2026-11-30");

    await expect(
      db().transaction(async (tx) => {
        await tx.delete(metaExercicios).where(eq(metaExercicios.id, supino.id));
      }),
    ).rejects.toThrow();
    await expect(
      db().transaction(async (tx) => {
        await tx.delete(metaTreinos).where(eq(metaTreinos.id, treino.id));
      }),
    ).rejects.toThrow();

    const depois = await planoDe(dono);
    expect(depois.treinos).toHaveLength(3);
    expect(depois.exercicio("Supino reto").id).toBe(supino.id);
    expect(
      await db().select().from(metaSeriesLog).where(eq(metaSeriesLog.userId, dono)),
    ).toHaveLength(1);
  });

  it("sem histórico, apagar treino e exercício passa (os exercícios saem com o treino)", async () => {
    await importar(copiaDoPlanoExemplo());
    const plano = await planoDe(dono);
    await db()
      .delete(metaTreinos)
      .where(eq(metaTreinos.id, plano.treino("B").id));
    const depois = await planoDe(dono);
    expect(depois.treinos.map((t) => t.letra)).toEqual(["A", "C"]);
    expect(depois.exercicios.some((e) => e.nome === "Agachamento livre")).toBe(false);
  });

  it("apagar o usuário continua levando o plano e o histórico junto", async () => {
    const id = await criarUsuario("meta-plano-apagar@pentagon.local");
    const lido = validarPlano(copiaDoPlanoExemplo());
    if (!lido.ok) throw new Error("o exemplo precisa ser válido");
    await importarPlano(db(), id, lido.plano);
    const plano = await planoDe(id);
    await registrarSerie(id, plano.treino("A").id, plano.exercicio("Supino reto").id, "2026-11-30");
    await db().delete(users).where(eq(users.id, id));
    expect((await planoDe(id)).treinos).toEqual([]);
  });
});

describe("importar o plano: o que é negado", () => {
  const nada = async () => {
    const plano = await planoDe(dono);
    return [plano.refeicoes, plano.treinos, plano.exercicios].map((l) => l.length);
  };

  it("alimento fora da TACO: 400 com campo e motivo, e nada é gravado", async () => {
    const plano = copiaDoPlanoExemplo();
    plano.refeicoes[1].itens[0].taco = "picanha_na_brasa";
    const r = await importar(plano);
    expect(r.status).toBe(400);
    expect(r.json.detalhes).toEqual([
      {
        campo: "refeicoes[2].itens[1].taco",
        motivo: expect.stringMatching(/Alimento fora da tabela TACO/),
      },
    ]);
    expect(await nada()).toEqual([0, 0, 0]);
    expect(await db().select().from(metaPerfil).where(eq(metaPerfil.userId, dono))).toEqual([]);
  });

  it("horário inválido e número fora da faixa: 400 com todos os problemas", async () => {
    const plano = copiaDoPlanoExemplo();
    plano.refeicoes[0].horario = "25:61";
    plano.treinos[0].exercicios[0].series = 11;
    plano.treinos[0].exercicios[0].repsMax = 51;
    plano.perfil.alturaCm = 2;
    const r = await importar(plano);
    expect(r.status).toBe(400);
    expect(r.json.detalhes.map((p: { campo: string }) => p.campo).sort()).toEqual([
      "perfil.alturaCm",
      "refeicoes[1].horario",
      "treinos[1].exercicios[1].repsMax",
      "treinos[1].exercicios[1].series",
    ]);
    expect(await nada()).toEqual([0, 0, 0]);
  });

  it("validar vem antes de substituir: plano inválido não toca o plano que existe", async () => {
    await importar(copiaDoPlanoExemplo());
    const ruim = copiaDoPlanoExemplo();
    ruim.treinos[0].exercicios[0].series = 0;
    const r = await importar({ ...ruim, substituir: true });
    expect(r.status).toBe(400);
    expect((await planoDe(dono)).exercicio("Supino reto").series).toBe(3);
  });

  it("JSON quebrado e arquivo grande demais: 400", async () => {
    expect((await importar(null, "{ isso não é json")).json.erro).toBe(
      "O arquivo não é um JSON válido.",
    );
    const grande = JSON.stringify({ ...copiaDoPlanoExemplo(), lixo: "x".repeat(250_000) });
    const r = await importar(null, grande);
    expect([r.status, r.json.erro]).toEqual([413, "O plano é grande demais para importar."]);
  });

  it("corpo em pedaços (sem content-length) acima do teto: 413, e nada é gravado", async () => {
    const pedaco = new TextEncoder().encode("x".repeat(50_000));
    let enviados = 0;
    const corpo = new ReadableStream<Uint8Array>({
      pull(c) {
        // Cinco pedaços de 50 KB passam dos 200 KB; o servidor para de ler antes do fim.
        if (enviados++ < 100) c.enqueue(pedaco);
        else c.close();
      },
    });
    const { POST } = await import("@/app/api/meta/plano/route");
    const req = new NextRequest("http://localhost/api/meta/plano", {
      method: "POST",
      body: corpo,
      headers: { "content-type": "application/json" },
      duplex: "half", // exigido para corpo em stream
    });
    const res = await POST(req, { params: Promise.resolve({} as never) });
    expect(res.status).toBe(413);
    expect(enviados).toBeLessThan(20);
    expect(await nada()).toEqual([0, 0, 0]);
  });

  it("porções que somam mais do que cabe no banco: 400 em refeicoes[i].itens, nada gravado", async () => {
    const plano = copiaDoPlanoExemplo();
    const azeite = {
      alimento: "Azeite",
      taco: "azeite" as const,
      quantidade: 1000,
      unidade: "g",
      gramas: 1000,
    };
    plano.refeicoes[0].itens = Array.from({ length: 12 }, () => ({ ...azeite }));
    const r = await importar(plano);
    expect(r.status).toBe(400);
    expect(r.json.detalhes).toEqual([
      { campo: "refeicoes[1].itens", motivo: expect.stringMatching(/somam mais de 10000/) },
    ]);
    expect(await nada()).toEqual([0, 0, 0]);
  });

  it("o plano normal continua entrando (201) com os macros dentro do teto", async () => {
    expect((await importar(copiaDoPlanoExemplo())).status).toBe(201);
  });

  it("quem não é dono recebe 404, e nada é gravado", async () => {
    comoUsuario(fora);
    const r = await importar(copiaDoPlanoExemplo());
    expect(r.status).toBe(404);
    expect(await db().select().from(metaPerfil).where(eq(metaPerfil.userId, fora))).toEqual([]);
    expect((await planoDe(fora)).refeicoes).toEqual([]);
  });

  it("o 404 vem antes da validação: o não dono não descobre o formato", async () => {
    comoUsuario(fora);
    const r = await importar({ qualquer: "coisa" });
    expect(r.status).toBe(404);
    expect(Object.keys(r.json)).toEqual(["erro"]);
  });

  it("OWNER_EMAILS vazio: ninguém importa, nem o dono de antes", async () => {
    process.env.OWNER_EMAILS = "";
    const r = await importar(copiaDoPlanoExemplo());
    expect(r.status).toBe(404);
    expect(await nada()).toEqual([0, 0, 0]);
  });

  it("sem sessão: 401", async () => {
    comoUsuario(null);
    expect((await importar(copiaDoPlanoExemplo())).status).toBe(401);
  });
});

describe("importar o plano: a Academia antiga", () => {
  const AGORA = new Date("2026-12-02T15:00:00Z");

  async function importarDireto(userId: string) {
    const lido = validarPlano(copiaDoPlanoExemplo());
    if (!lido.ok) throw new Error("o exemplo precisa ser válido");
    return importarPlano(db(), userId, lido.plano, { agora: AGORA });
  }

  it("encerra a Academia que continua igual ao original, sem apagar nada", async () => {
    await semearAcademiaAntiga(db(), dono, AGORA);
    const r = await importarDireto(dono);
    expect(r.academiaEncerrada).toBe(true);
    const [academia] = await db().select().from(events).where(eq(events.userId, dono));
    expect(academia.repeteAte).toBe(addDias(hojeLocal(AGORA), -1));
    const [ajuste] = await db().select().from(settings).where(eq(settings.userId, dono));
    expect(ajuste.metaAvisoAcademia).toBeNull();
  });

  it("deixa a Academia que a pessoa alterou e avisa uma vez só", async () => {
    await semearAcademiaAntiga(db(), dono, AGORA);
    await db().update(events).set({ duracaoMin: 45 }).where(eq(events.userId, dono));
    await importarDireto(dono);
    const academia = () => db().select().from(events).where(eq(events.userId, dono));
    expect((await academia())[0].repeteAte).toBeNull();
    const ajuste = () => db().select().from(settings).where(eq(settings.userId, dono));
    expect((await ajuste())[0].metaAvisoAcademia).toBe(AVISO_ACADEMIA);

    // Dispensado o aviso, reimportar não o traz de volta.
    await db().update(settings).set({ metaAvisoAcademia: null }).where(eq(settings.userId, dono));
    const lido = validarPlano({ ...copiaDoPlanoExemplo(), substituir: true });
    if (!lido.ok) throw new Error("o exemplo precisa ser válido");
    await importarPlano(db(), dono, lido.plano, { substituir: true, agora: AGORA });
    expect((await ajuste())[0].metaAvisoAcademia).toBeNull();
  });

  it("não mexe nos eventos de outro usuário", async () => {
    await semearAcademiaAntiga(db(), fora, AGORA);
    await importarDireto(dono);
    const [deFora] = await db()
      .select()
      .from(events)
      .where(and(eq(events.userId, fora), eq(events.titulo, "Academia")));
    expect(deFora.repeteAte).toBeNull();
  });
});
