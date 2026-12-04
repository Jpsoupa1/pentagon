import { readdirSync, readFileSync } from "node:fs";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ajustesSchema } from "@/lib/validacao";
import { db } from "@/server/db";
import { ehBancoLocal, recusarBancoDeProducao } from "@/server/db/url";
import { respostaDeErro } from "@/server/api";
import { settings, users } from "@/server/db/schema";
import { atualizarAjustes, obterAjustes } from "@/server/servicos/ajustes";

// A rota real exige sessão e `after`; aqui só importa o tratamento de erro de `respostaDeErro`.
vi.mock("@/server/auth", () => ({ auth: vi.fn() }));
vi.mock("next/server", async (original) => ({ ...(await original<object>()), after: () => {} }));

const EMAIL_A = "ajustes-a@pentagon.local";
const EMAIL_B = "ajustes-b@pentagon.local";

let idA: string;
let idB: string;

async function criar(email: string) {
  await db().delete(users).where(eq(users.email, email));
  const [u] = await db().insert(users).values({ name: "Teste de ajustes", email }).returning();
  return u.id;
}

/** Como a rota PATCH: valida o corpo e só então chama o serviço. */
async function patch(userId: string, corpo: unknown) {
  const lido = ajustesSchema.safeParse(corpo);
  if (!lido.success) return { status: 400 as const };
  return { status: 200 as const, ajustes: await atualizarAjustes(userId, lido.data) };
}

beforeEach(async () => {
  recusarBancoDeProducao(process.env.DATABASE_URL ?? "");
  idA = await criar(EMAIL_A);
  idB = await criar(EMAIL_B);
});

afterAll(async () => {
  await db().delete(users).where(eq(users.email, EMAIL_A));
  await db().delete(users).where(eq(users.email, EMAIL_B));
});

describe("ajustes: meta de estudo e destaque", () => {
  it("começa com meta de 120 min e destaque azul", async () => {
    const a = await obterAjustes(idA);
    expect([a.metaEstudoMin, a.corDestaque]).toEqual([120, "azul"]);
  });

  it("salva Grafite e 90 min", async () => {
    const r = await patch(idA, { corDestaque: "grafite", metaEstudoMin: 90 });
    expect(r.status).toBe(200);
    const a = await obterAjustes(idA);
    expect([a.corDestaque, a.metaEstudoMin]).toEqual(["grafite", 90]);
  });

  it.each([
    { metaEstudoMin: 5 },
    { metaEstudoMin: 14 },
    { metaEstudoMin: 601 },
    { metaEstudoMin: 900 },
    { corDestaque: "roxo" },
    { corDestaque: "rosa" },
    { corDestaque: "grafite", metaEstudoMin: 900 },
  ])("recusa %j com 400 e não muda nada", async (corpo) => {
    await patch(idA, { corDestaque: "verde", metaEstudoMin: 45 });
    expect((await patch(idA, corpo)).status).toBe(400);
    const a = await obterAjustes(idA);
    expect([a.corDestaque, a.metaEstudoMin]).toEqual(["verde", 45]);
  });

  it("o banco também recusa roxo e meta fora de 15 a 600", async () => {
    await obterAjustes(idA);
    const gravar = (v: Partial<typeof settings.$inferInsert>) =>
      db().update(settings).set(v).where(eq(settings.userId, idA));
    await expect(gravar({ corDestaque: "roxo" })).rejects.toThrow();
    await expect(gravar({ metaEstudoMin: 14 })).rejects.toThrow();
    await expect(gravar({ metaEstudoMin: 601 })).rejects.toThrow();
  });
});

describe("ajustes: cada usuário só lê e muda o seu", () => {
  it("o PATCH de B não altera o settings de A", async () => {
    await patch(idA, { corDestaque: "laranja", metaEstudoMin: 200 });
    await patch(idB, { corDestaque: "grafite", metaEstudoMin: 30 });
    const a = await obterAjustes(idA);
    const b = await obterAjustes(idB);
    expect([a.userId, a.corDestaque, a.metaEstudoMin]).toEqual([idA, "laranja", 200]);
    expect([b.userId, b.corDestaque, b.metaEstudoMin]).toEqual([idB, "grafite", 30]);
  });

  it("o corpo não escolhe o dono: userId vindo do cliente é descartado", async () => {
    await obterAjustes(idA);
    const r = await patch(idB, { userId: idA, metaEstudoMin: 20 });
    expect(r.status).toBe(200);
    expect((await obterAjustes(idA)).metaEstudoMin).toBe(120);
    expect((await obterAjustes(idB)).metaEstudoMin).toBe(20);
  });
});

// Transição do DROP de movimento_fundo (spec glass-outras-telas, Suposição 1): o esquema do código já
// não tem a coluna, mas o banco ainda tem. O PR do DROP apaga este bloco.
describe("ajustes: a coluna movimento_fundo ainda existe no banco", () => {
  const coluna = async (id: string) =>
    (await db().execute(sql`SELECT movimento_fundo FROM settings WHERE user_id = ${id}`)).rows;

  it("o código novo lê e grava settings com a coluna presente", async () => {
    await obterAjustes(idA);
    await db().execute(sql`UPDATE settings SET movimento_fundo = false WHERE user_id = ${idA}`);
    const lido = await obterAjustes(idA);
    expect("movimentoFundo" in lido).toBe(false);
    expect((await patch(idA, { corDestaque: "verde", metaEstudoMin: 60 })).status).toBe(200);
    expect((await obterAjustes(idA)).metaEstudoMin).toBe(60);
    // O código novo não toca na coluna: o valor do banco fica como estava.
    expect(await coluna(idA)).toEqual([{ movimento_fundo: false }]);
  });

  it("a coluna fica com o padrão do banco em quem nasce com o código novo", async () => {
    await obterAjustes(idB);
    expect(await coluna(idB)).toEqual([{ movimento_fundo: true }]);
  });

  it("o PATCH de B não toca a linha de A, nem na coluna fora do esquema", async () => {
    await obterAjustes(idA);
    await obterAjustes(idB);
    await patch(idA, { corDestaque: "laranja", metaEstudoMin: 75 });
    await db().execute(sql`UPDATE settings SET movimento_fundo = false WHERE user_id = ${idA}`);
    expect((await patch(idB, { corDestaque: "grafite", metaEstudoMin: 30 })).status).toBe(200);
    const a = await obterAjustes(idA);
    expect([a.corDestaque, a.metaEstudoMin]).toEqual(["laranja", 75]);
    expect(await coluna(idA)).toEqual([{ movimento_fundo: false }]);
    const b = await obterAjustes(idB);
    expect([b.corDestaque, b.metaEstudoMin]).toEqual(["grafite", 30]);
    expect(await coluna(idB)).toEqual([{ movimento_fundo: true }]);
  });
});

describe("migration do destaque", () => {
  it("o update da migration converte roxo em azul e mantém as outras cores", async () => {
    // Faz DDL: só em banco local ou no CI, e dentro de uma transação desfeita no fim.
    const url = process.env.DATABASE_URL ?? "";
    if (!ehBancoLocal(url) && !process.env.CI) throw new Error("Recusado: DDL só em banco local.");
    const arquivo = readdirSync("drizzle")
      .filter((f) => f.endsWith(".sql"))
      .map((f) => readFileSync(`drizzle/${f}`, "utf8"))
      .find((texto) => texto.includes("meta_estudo_min"));
    expect(arquivo).toBeDefined();
    const update = arquivo!
      .split("--> statement-breakpoint")
      .find((parte) => /UPDATE\s+"settings"/i.test(parte));
    expect(update).toBeDefined();
    await obterAjustes(idA);
    await obterAjustes(idB);

    const desfazer = new Error("desfazer");
    const lido = { a: "", b: "" };
    await db()
      .transaction(async (tx) => {
        // O check novo já vale no banco de teste: sai de cena para gravar o dado do tempo do roxo.
        await tx.execute(sql`ALTER TABLE settings DROP CONSTRAINT settings_cor_destaque`);
        await tx.update(settings).set({ corDestaque: "roxo" }).where(eq(settings.userId, idA));
        await tx.update(settings).set({ corDestaque: "verde" }).where(eq(settings.userId, idB));
        await tx.execute(sql.raw(update!.trim()));
        const cor = async (id: string) =>
          (await tx.select().from(settings).where(eq(settings.userId, id)))[0].corDestaque;
        lido.a = await cor(idA);
        lido.b = await cor(idB);
        throw desfazer;
      })
      .catch((e) => {
        if (e !== desfazer) throw e;
      });
    expect(lido).toEqual({ a: "azul", b: "verde" });

    const { rows } = await db().execute(
      sql`SELECT 1 FROM pg_constraint WHERE conname = 'settings_cor_destaque'`,
    );
    expect(rows).toHaveLength(1);
  });
});

describe("ajustes: violação de check que chega ao banco", () => {
  /** Como a rota, mas sem o schema do zod na frente: simula o que escapa da validação. */
  const gravar = async (corDestaque: string) => {
    try {
      await db().update(settings).set({ corDestaque }).where(eq(settings.userId, idA));
      return new Response(null, { status: 200 });
    } catch (e) {
      return respostaDeErro(e);
    }
  };

  it("cor fora do conjunto dá 400 sem vazar a linha", async () => {
    await obterAjustes(idA);
    const r = await gravar("roxo");
    expect(r.status).toBe(400);
    const texto = await r.text();
    expect(texto).toContain("Valor não aceito.");
    expect(texto).not.toContain("Failing row");
    expect(texto).not.toContain(idA);
  });

  it("grafite continua 200", async () => {
    await obterAjustes(idA);
    expect((await gravar("grafite")).status).toBe(200);
  });
});
