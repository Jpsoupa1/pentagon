import { and, eq, gt } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { metaAjustes, metaPerfil, metaPesagens, settings, users } from "@/server/db/schema";
import { Conflito } from "@/server/erros";
import { obterHoje, resumoDaMetaParaHome } from "@/server/servicos/meta";
import { addDias, hojeLocal } from "@/lib/tempo";
import { criarPesagem, decidirAjuste, obterProgresso } from "@/server/servicos/meta-progresso";
import { PLANO_EXEMPLO } from "../plano-exemplo";
import { importarPlanoDeExemplo } from "./apoio";

// O que as telas Hoje e Progresso da Meta pedem ao servidor: a regra semanal ligada à pesagem
// oficial, a meta ativa e o aviso da Academia que aparece uma vez.
vi.mock("@/server/auth", () => ({ auth: vi.fn() }));

// A regra semanal roda de verdade, salvo quando um teste manda ela falhar.
const regra = vi.hoisted(() => ({ falhar: false }));
vi.mock("@/lib/meta/peso", async (original) => {
  const real = await original<typeof import("@/lib/meta/peso")>();
  return {
    ...real,
    avaliarRegraSemanal: (...args: Parameters<typeof real.avaliarRegraSemanal>) => {
      if (regra.falhar) throw new Error("regra falhou (peso 64.7, kcal 2243)");
      return real.avaliarRegraSemanal(...args);
    },
  };
});

const DONO = "meta-telas-dono@pentagon.local";
const FORA = "meta-telas-fora@pentagon.local";

/** Quarta, 30/12/2026: depois das pesagens que os testes inserem (a inicial do plano de exemplo é 24/11). */
const AGORA = new Date("2026-12-30T15:00:00Z");
const HOJE = "2026-12-30";
const { dataInicial, meta1Kg, meta1Data, meta2Kg } = PLANO_EXEMPLO.perfil;

let dono: string;
let fora: string;

async function criarUsuario(email: string) {
  await db().delete(users).where(eq(users.email, email));
  const [u] = await db().insert(users).values({ email }).returning();
  return u.id;
}

const comoUsuario = (id: string | null) =>
  vi
    .mocked(auth as unknown as () => Promise<unknown>)
    .mockResolvedValue(id ? { user: { id }, expires: "2999-01-01" } : null);

/** Pesagem oficial feita por `criarPesagem`, que é por onde a regra semanal entra. */
const oficial = (data: string, peso_kg: number, agora = AGORA) =>
  criarPesagem(dono, { data, peso_kg, oficial: true, origem: "app" }, agora);

const ajustes = () => db().select().from(metaAjustes).where(eq(metaAjustes.userId, dono));

beforeAll(async () => {
  process.env.OWNER_EMAILS = DONO;
  [dono, fora] = [await criarUsuario(DONO), await criarUsuario(FORA)];
  await importarPlanoDeExemplo(dono, AGORA);
});

afterAll(async () => {
  for (const e of [DONO, FORA]) await db().delete(users).where(eq(users.email, e));
  delete process.env.OWNER_EMAILS;
});

beforeEach(async () => {
  comoUsuario(dono);
  // Só a pesagem inicial do plano de exemplo e nenhum ajuste.
  await db().delete(metaAjustes).where(eq(metaAjustes.userId, dono));
  await db()
    .delete(metaPesagens)
    .where(and(eq(metaPesagens.userId, dono), gt(metaPesagens.data, dataInicial)));
});

describe("regra semanal ligada à pesagem oficial", () => {
  it("dois ritmos abaixo de 0,25 kg por semana deixam um ajuste de somar pendente", async () => {
    await oficial("2026-12-01", 64.7); // +0,2 por semana
    expect(await ajustes()).toEqual([]);
    const ultima = await oficial("2026-12-08", 64.8); // +0,1 por semana
    const [pendente] = await ajustes();
    expect(pendente).toMatchObject({
      tipo: "somar",
      kcal: 250,
      carboG: 62,
      status: "pendente",
      decididoEm: null,
      data: HOJE,
      pesagemBaseId: ultima.pesagem.id,
    });
  });

  it("uma sugestão pendente impede outra, e a Hoje e o Progresso a mostram", async () => {
    await oficial("2026-12-01", 64.7);
    await oficial("2026-12-08", 64.8);
    await oficial("2026-12-15", 64.9);
    expect(await ajustes()).toHaveLength(1);
    const hoje = await obterHoje(dono, HOJE, AGORA);
    expect(hoje.ajuste_pendente).toMatchObject({ tipo: "somar", kcal: 250, carbo_g: 62 });
    const progresso = await obterProgresso(dono, AGORA);
    expect(progresso.ajustes[0]).toMatchObject({ id: hoje.ajuste_pendente!.id });
  });

  it("ganhar mais de 0,6 kg por semana sugere tirar 200 kcal e 50 g de carboidrato", async () => {
    await oficial("2026-12-01", 65.3); // +0,8 por semana
    expect(await ajustes()).toMatchObject([{ tipo: "tirar", kcal: 200, carboG: 50 }]);
  });

  it("o peso opcional da Hoje e a pesagem não oficial não contam", async () => {
    await oficial("2026-12-01", 64.7);
    await criarPesagem(
      dono,
      { data: "2026-12-08", peso_kg: 64.8, oficial: false, origem: "app" },
      AGORA,
    );
    expect(await ajustes()).toEqual([]);
  });

  it("aplicar e dispensar gravam decidido_em, e a próxima só vem 14 dias e pesagens depois", async () => {
    await oficial("2026-12-01", 64.7);
    await oficial("2026-12-08", 64.8);
    const [pendente] = await ajustes();
    const decidiuEm = new Date("2026-12-09T12:00:00Z");
    const { ajuste } = await decidirAjuste(dono, pendente.id, { acao: "dispensar" }, decidiuEm);
    expect(ajuste).toMatchObject({ status: "dispensado", decidido_em: decidiuEm.toISOString() });

    // Mesmo com três pesagens fracas depois, antes de 14 dias da decisão nada é sugerido.
    await oficial("2026-12-15", 64.9, new Date("2026-12-16T15:00:00Z"));
    await oficial("2026-12-22", 65, new Date("2026-12-22T15:00:00Z"));
    expect(await ajustes()).toHaveLength(1);
    // Passados os 14 dias, só pesagens posteriores à decisão contam: 22/12 e 29/12 e a de 05/01.
    await oficial("2026-12-29", 65.1, new Date("2026-12-30T15:00:00Z"));
    expect((await ajustes()).filter((a) => a.status === "pendente")).toHaveLength(1);
  });

  it("aplicar muda a meta e também grava decidido_em", async () => {
    await oficial("2026-12-01", 64.7);
    await oficial("2026-12-08", 64.8);
    const [pendente] = await ajustes();
    const { ajuste, perfil } = await decidirAjuste(dono, pendente.id, { acao: "aplicar" }, AGORA);
    expect(ajuste.decidido_em).toBe(AGORA.toISOString());
    expect([
      perfil.kcal_dia + perfil.ajuste_kcal_aplicado,
      perfil.carbo_g + perfil.ajuste_carbo_aplicado,
    ]).toEqual([PLANO_EXEMPLO.perfil.kcalDia + 250, PLANO_EXEMPLO.perfil.carboG + 62]);
    await expect(
      decidirAjuste(dono, pendente.id, { acao: "aplicar" }, AGORA),
    ).rejects.toBeInstanceOf(Conflito);
  });
});

describe("meta ativa", () => {
  it("a Meta 1 vale enquanto nenhuma pesagem oficial chegou nela e o prazo não passou", async () => {
    const hoje = await obterHoje(dono, HOJE, AGORA);
    expect(hoje.meta_ativa).toEqual({
      meta: 1,
      alvo_kg: Number(meta1Kg),
      data_alvo: meta1Data,
    });
  });

  it("qualquer oficial na Meta 1 passa para a Meta 2, mesmo que o peso caia depois", async () => {
    await oficial("2026-12-01", Number(meta1Kg));
    await oficial("2026-12-08", Number(meta1Kg) - 1.5);
    const progresso = await obterProgresso(dono, AGORA);
    expect(progresso.meta_ativa).toEqual({ meta: 2, alvo_kg: Number(meta2Kg), data_alvo: null });
    expect((await obterHoje(dono, HOJE, AGORA)).meta_ativa.meta).toBe(2);
  });

  it("o peso da Hoje (não oficial) não troca de meta", async () => {
    await criarPesagem(
      dono,
      { data: "2026-12-08", peso_kg: Number(meta1Kg) + 1, oficial: false, origem: "app" },
      AGORA,
    );
    expect((await obterHoje(dono, HOJE, AGORA)).meta_ativa.meta).toBe(1);
  });

  it("depois da data da Meta 1 vale a Meta 2, sem precisar bater o peso", async () => {
    const depois = new Date(addDias(meta1Data, 1) + "T15:00:00Z");
    expect((await obterProgresso(dono, depois)).meta_ativa).toMatchObject({
      meta: 2,
      alvo_kg: Number(meta2Kg),
    });
    const noDia = new Date(meta1Data + "T15:00:00Z");
    expect((await obterProgresso(dono, noDia)).meta_ativa).toMatchObject({ meta: 1 });
  });
});

describe("aviso da Academia", () => {
  const rota = () => import("@/app/api/meta/aviso-academia/route");
  const apagar = async () => {
    const { DELETE } = await rota();
    const req = new NextRequest("http://localhost/api/meta/aviso-academia", { method: "DELETE" });
    return DELETE(req, { params: Promise.resolve({}) as never });
  };
  const aviso = async () =>
    (
      await db()
        .select({ a: settings.metaAvisoAcademia })
        .from(settings)
        .where(eq(settings.userId, dono))
    )[0].a;

  beforeEach(async () => {
    await db()
      .update(settings)
      .set({ metaAvisoAcademia: "Sua Academia foi mantida." })
      .where(eq(settings.userId, dono));
  });

  it("aparece na Hoje e some depois de dispensado, de vez", async () => {
    expect((await obterHoje(dono, HOJE, AGORA)).aviso_academia).toBe("Sua Academia foi mantida.");
    expect((await apagar()).status).toBe(204);
    expect((await obterHoje(dono, HOJE, AGORA)).aviso_academia).toBeNull();
    expect(await aviso()).toBeNull();
    // Dispensar de novo não dá erro.
    expect((await apagar()).status).toBe(204);
  });

  it("sem sessão é 401 e quem não recebe a Meta recebe 404, sem mexer em nada", async () => {
    comoUsuario(null);
    expect((await apagar()).status).toBe(401);
    comoUsuario(fora);
    expect((await apagar()).status).toBe(404);
    expect(await aviso()).toBe("Sua Academia foi mantida.");
  });
});

describe("guarda das páginas /meta", () => {
  it("o dono entra e quem não recebe a Meta cai no 404 da página", async () => {
    const { exigirMetaNaPagina } = await import("@/server/meta/pagina");
    await expect(exigirMetaNaPagina(dono)).resolves.toBeUndefined();
    await expect(exigirMetaNaPagina(fora)).rejects.toMatchObject({
      digest: expect.stringContaining("404"),
    });
  });
});

const postar = async (
  caminho: string,
  rotaImport: () => Promise<{
    POST: (req: NextRequest, ctx: never) => Promise<Response>;
  }>,
  corpo: unknown,
  params = {},
) => {
  const { POST } = await rotaImport();
  const req = new NextRequest(`http://localhost${caminho}`, {
    method: "POST",
    body: JSON.stringify(corpo),
    headers: { "content-type": "application/json", origin: "http://localhost" },
  });
  return POST(req, { params: Promise.resolve(params) } as never);
};

describe("falha da regra semanal depois da pesagem", () => {
  it("o POST responde 201 com a pesagem gravada e o log não leva o objeto do erro", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    // Uma semana antes de hoje, com a pesagem inicial fora do caminho: sem isso, dependendo do dia
    // em que o teste roda, ela cairia na mesma semana e a rota daria 409.
    const semanaPassada = hojeLocal(new Date(Date.now() - 7 * 86_400_000));
    const [inicial] = await db()
      .select()
      .from(metaPesagens)
      .where(and(eq(metaPesagens.userId, dono), eq(metaPesagens.data, dataInicial)));
    await db().delete(metaPesagens).where(eq(metaPesagens.id, inicial.id));
    regra.falhar = true;
    try {
      const r = await postar("/api/meta/pesagens", () => import("@/app/api/meta/pesagens/route"), {
        data: semanaPassada,
        peso_kg: 65,
        oficial: true,
      });
      expect(r.status, await r.clone().text()).toBe(201);
      const gravadas = await db().select().from(metaPesagens).where(eq(metaPesagens.userId, dono));
      expect(gravadas.some((p) => p.data === semanaPassada && p.pesoKg === "65.00")).toBe(true);
      const chamada = log.mock.calls.find((c) => c[0] === "Regra semanal do peso falhou");
      expect(chamada).toEqual(["Regra semanal do peso falhou", "Error", expect.any(String)]);
    } finally {
      regra.falhar = false;
      log.mockRestore();
      await db()
        .delete(metaPesagens)
        .where(and(eq(metaPesagens.userId, dono), eq(metaPesagens.data, semanaPassada)));
      await db().insert(metaPesagens).values(inicial);
    }
  });
});

describe("falha do resumo da Meta na Home", () => {
  it("devolve null e loga só strings, sem o id do usuário, com o SQLSTATE da causa", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      // Um id com byte nulo faz o Postgres recusar a consulta, e o erro do Drizzle carrega a
      // consulta e os parâmetros (o id do usuário entre eles).
      const idInvalido = "usuario-com-byte-nulo\u0000";
      expect(await resumoDaMetaParaHome(idInvalido, AGORA)).toBeNull();
      expect(log).toHaveBeenCalledTimes(1);
      const argumentos = log.mock.calls[0];
      expect(argumentos[0]).toBe("Meta na Home falhou");
      expect(argumentos.every((a) => typeof a === "string")).toBe(true);
      expect(argumentos.join(" ")).not.toContain("usuario-com-byte-nulo");
      expect(argumentos.some((a) => /^SQLSTATE \w{5}$/.test(a as string))).toBe(true);
    } finally {
      log.mockRestore();
    }
  });
});

describe("resumo da Meta na Home para quem não recebe", () => {
  it("não dono e OWNER_EMAILS vazio recebem null e nada é semeado", async () => {
    const [vazio] = await db()
      .insert(users)
      .values({ email: "meta-telas-vazio@pentagon.local" })
      .returning();
    try {
      expect(await resumoDaMetaParaHome(fora, AGORA)).toBeNull();
      process.env.OWNER_EMAILS = "";
      expect(await resumoDaMetaParaHome(vazio.id, AGORA)).toBeNull();
      expect(await resumoDaMetaParaHome(dono, AGORA)).toBeNull();
      for (const id of [fora, vazio.id]) {
        expect(await db().select().from(metaPerfil).where(eq(metaPerfil.userId, id))).toEqual([]);
        const [s] = await db().select().from(settings).where(eq(settings.userId, id));
        expect(s?.metaSemeadaEm ?? null).toBeNull();
      }
    } finally {
      process.env.OWNER_EMAILS = DONO;
      await db().delete(users).where(eq(users.id, vazio.id));
    }
  });
});

describe("decidir ajuste", () => {
  const decidir = (id: string, acao: "aplicar" | "dispensar") =>
    postar(
      `/api/meta/ajustes/${id}`,
      () => import("@/app/api/meta/ajustes/[id]/route"),
      { acao },
      { id },
    );
  const perfilDe = async (id: string) =>
    (await db().select().from(metaPerfil).where(eq(metaPerfil.userId, id)))[0];

  it("ajuste de outro dono dá 404 e os dois perfis ficam intactos", async () => {
    const OUTRO = "meta-telas-outro@pentagon.local";
    const outro = await criarUsuario(OUTRO);
    process.env.OWNER_EMAILS = `${DONO},${OUTRO}`;
    try {
      await importarPlanoDeExemplo(outro, AGORA);
      await oficial("2026-12-01", 64.7);
      await oficial("2026-12-08", 64.8);
      const [pendente] = await ajustes();
      const antes = [await perfilDe(dono), await perfilDe(outro)];

      comoUsuario(outro);
      expect((await decidir(pendente.id, "aplicar")).status).toBe(404);

      expect([await perfilDe(dono), await perfilDe(outro)]).toEqual(antes);
      expect((await ajustes())[0].status).toBe("pendente");
    } finally {
      process.env.OWNER_EMAILS = DONO;
      await db().delete(users).where(eq(users.email, OUTRO));
    }
  });

  it("dois aplicar em paralelo dão um 200 e um 409, e o acumulado soma uma vez", async () => {
    await oficial("2026-12-01", 64.7);
    await oficial("2026-12-08", 64.8);
    const [pendente] = await ajustes();
    const antes = await perfilDe(dono);

    const respostas = await Promise.all([
      decidir(pendente.id, "aplicar"),
      decidir(pendente.id, "aplicar"),
    ]);

    expect(respostas.map((r) => r.status).sort()).toEqual([200, 409]);
    const depois = await perfilDe(dono);
    expect(depois.ajusteKcalAplicado - antes.ajusteKcalAplicado).toBe(pendente.kcal);
    expect(depois.ajusteCarboAplicado - antes.ajusteCarboAplicado).toBe(pendente.carboG);
  });
});

describe("virada do dia em São Paulo", () => {
  it("02:30Z ainda é o dia 2 e 03:05Z já é o dia 3", async () => {
    expect((await obterHoje(dono, undefined, new Date("2026-12-03T02:30:00Z"))).data).toBe(
      "2026-12-02",
    );
    expect((await resumoDaMetaParaHome(dono, new Date("2026-12-03T02:30:00Z")))?.data).toBe(
      "2026-12-02",
    );
    expect((await obterHoje(dono, undefined, new Date("2026-12-03T03:05:00Z"))).data).toBe(
      "2026-12-03",
    );
    expect((await resumoDaMetaParaHome(dono, new Date("2026-12-03T03:05:00Z")))?.data).toBe(
      "2026-12-03",
    );
  });
});
