import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addDias, hojeLocal, paraUtc } from "@/lib/tempo";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import {
  assessments,
  events,
  metaDia,
  metaRefeicaoLog,
  metaRefeicoes,
  metaTreinos,
  notifications,
  settings,
  users,
} from "@/server/db/schema";
import { NaoEncontrado } from "@/server/erros";
import { dispararAviso, reconciliarAvisos, salvarInscricao } from "@/server/servicos/avisos";
import { marcarRefeicao } from "@/server/servicos/meta";
import {
  atualizarLembreteDaMeta,
  listarLembretesDaMeta,
  usaMeta,
} from "@/server/servicos/meta-lembretes";
import { importarPlanoDeExemplo } from "./apoio";

// Sem push nem QStash de verdade: o envio e o agendador são dublês.
const agendamento = vi.hoisted(() => {
  const dobre = {
    contador: 0,
    agendamentos: new Map<string, string>(),
    cancelados: [] as string[],
    agendador: {
      ativo: true,
      agendar: async (avisoId: string) => {
        const mensagem = `msg-${++dobre.contador}`;
        dobre.agendamentos.set(avisoId, mensagem);
        return mensagem;
      },
      cancelar: async (mensagem: string) => {
        dobre.cancelados.push(mensagem);
      },
    },
  };
  return dobre;
});
vi.mock("@/server/avisos/agendador", () => ({ criarAgendador: () => agendamento.agendador }));
const { agendamentos, cancelados, agendador } = agendamento;

// `after` só existe numa requisição real: guarda os callbacks para o teste executá-los.
const depois = vi.hoisted(() => ({ callbacks: [] as (() => Promise<void> | void)[] }));
vi.mock("next/server", async (original) => ({
  ...(await original<object>()),
  after: (fn: () => Promise<void> | void) => depois.callbacks.push(fn),
}));
vi.mock("@/server/auth", () => ({ auth: vi.fn() }));
const comoUsuario = (id: string) =>
  vi
    .mocked(auth as unknown as () => Promise<unknown>)
    .mockResolvedValue({ user: { id }, expires: "2999-01-01" });
const executarDepois = async () => {
  for (const fn of depois.callbacks.splice(0)) await fn();
};
const chamar = async (
  rota: (req: NextRequest, ctx: { params: Promise<never> }) => Promise<Response>,
  metodo: string,
  corpo: unknown,
  params: Record<string, string> = {},
) => {
  const req = new NextRequest("http://localhost/", {
    method: metodo,
    body: JSON.stringify(corpo),
    headers: { "content-type": "application/json" },
  });
  const res = await rota(req, { params: Promise.resolve(params as never) });
  return { status: res.status, json: res.status === 204 ? null : await res.json() };
};

const push = vi.hoisted(() => ({ enviar: vi.fn(async () => "ok" as const) }));
vi.mock("@/server/avisos/push", () => ({ enviarPush: push.enviar }));

const DONO = "avisos-meta-dono@pentagon.local";
const FORA = "avisos-meta-fora@pentagon.local";
const DONO_B = "avisos-meta-dono-b@pentagon.local";
const fuso = "America/Sao_Paulo";
const SEGUNDA = "2026-12-07";
/** Segunda 05:00 em São Paulo: ainda vem o dia todo. */
const AGORA = paraUtc(SEGUNDA, "05:00", fuso);

let donoId: string;
let foraId: string;
const reconciliar = (id = donoId) => reconciliarAvisos(id, AGORA, agendador);
const inscrever = (id: string) =>
  salvarInscricao(id, {
    endpoint: `https://push.exemplo/${id}`,
    p256dh: "p",
    auth: "a",
    aparelho: "t",
  });
const agendadasDaMeta = async (id = donoId) =>
  (await db().select().from(notifications).where(eq(notifications.userId, id)))
    .filter((n) => n.alvoTipo === "meta" && n.status === "agendada")
    .sort((a, b) => a.enviarEm.getTime() - b.enviarEm.getTime());
const preferencias = (p: Partial<typeof settings.$inferInsert>) =>
  db().update(settings).set(p).where(eq(settings.userId, donoId));
const refeicao = async (chave: string) => {
  const [r] = await db()
    .select()
    .from(metaRefeicoes)
    .where(and(eq(metaRefeicoes.userId, donoId), eq(metaRefeicoes.chave, chave)));
  return r;
};

async function criarUsuario(email: string) {
  await db().delete(users).where(eq(users.email, email));
  const [u] = await db().insert(users).values({ email }).returning();
  return u.id;
}

beforeAll(async () => {
  process.env.OWNER_EMAILS = DONO;
});

beforeEach(async () => {
  push.enviar.mockClear();
  cancelados.length = 0;
  depois.callbacks.length = 0;
  process.env.OWNER_EMAILS = DONO;
  agendamentos.clear();
  donoId = await criarUsuario(DONO);
  foraId = await criarUsuario(FORA);
  await importarPlanoDeExemplo(donoId, AGORA);
  await inscrever(donoId);
  await inscrever(foraId);
});

afterAll(async () => {
  for (const e of [DONO, FORA, DONO_B]) await db().delete(users).where(eq(users.email, e));
  delete process.env.OWNER_EMAILS;
});

describe("avisos da Meta", () => {
  it("agenda pesagem, refeições, creatina e treino nos horários do dado, sem água", async () => {
    await reconciliar();
    const avisos = await agendadasDaMeta();
    const lanche = avisos.find(
      (n) => n.alvoId.startsWith("refeicao:") && n.titulo.startsWith("Lanche da tarde"),
    );
    expect(lanche?.titulo).toBe("Lanche da tarde agora: iogurte natural, aveia em flocos e maçã");
    expect(lanche?.enviarEm.toISOString()).toBe("2026-12-07T19:30:00.000Z");
    const tipos = new Set(avisos.map((n) => n.alvoId.split(":")[0]));
    expect([...tipos].sort()).toEqual(["creatina", "pesagem", "refeicao", "treino"]);
    expect(avisos.some((n) => /água|agua/i.test(`${n.titulo} ${n.corpo}`))).toBe(false);
    const treino = avisos.find((n) => n.alvoId.startsWith("treino:") && n.ocorrencia === SEGUNDA);
    expect(treino?.enviarEm.toISOString()).toBe("2026-12-07T21:00:00.000Z");
    expect(avisos.find((n) => n.alvoId.startsWith("pesagem:"))?.enviarEm.toISOString()).toBe(
      "2026-12-08T09:30:00.000Z",
    );
  });

  it("marcar a refeição cancela o envio agendado no QStash", async () => {
    await reconciliar();
    const r = await refeicao("lanche");
    const alvo = `refeicao:${r.id}:${SEGUNDA}`;
    const antes = (await agendadasDaMeta()).find((n) => n.alvoId === alvo)!;

    await marcarRefeicao(donoId, r.id, { data: SEGUNDA, feito: true }, AGORA);
    await reconciliar();

    expect((await agendadasDaMeta()).some((n) => n.alvoId === alvo)).toBe(false);
    expect(cancelados).toEqual([agendamentos.get(antes.id)]);
  });

  it("refeição marcada antes de planejar nem chega a ser agendada", async () => {
    const r = await refeicao("almoco");
    await marcarRefeicao(donoId, r.id, { data: SEGUNDA, feito: true }, AGORA);
    await reconciliar();
    const alvos = (await agendadasDaMeta()).map((n) => n.alvoId);
    expect(alvos).not.toContain(`refeicao:${r.id}:${SEGUNDA}`);
    expect(alvos).toContain(`refeicao:${r.id}:2026-12-08`);
  });

  it("o disparo confere o log: refeição marcada depois do agendamento não envia", async () => {
    await reconciliar();
    const r = await refeicao("jantar");
    const [aviso] = (await agendadasDaMeta()).filter(
      (n) => n.alvoId === `refeicao:${r.id}:${SEGUNDA}`,
    );
    // Marcada por fora da reconciliação: só a checagem do disparo segura o envio.
    await db()
      .insert(metaRefeicaoLog)
      .values({ userId: donoId, data: SEGUNDA, refeicaoId: r.id, feito: true, marcadoEm: AGORA });
    expect(await dispararAviso(aviso.id, AGORA)).toMatchObject({ enviado: false });
    expect(push.enviar).not.toHaveBeenCalled();
    const [depois] = await db().select().from(notifications).where(eq(notifications.id, aviso.id));
    expect(depois.status).toBe("cancelada");
  });

  it("o disparo envia a refeição que continua pendente", async () => {
    await reconciliar();
    const r = await refeicao("jantar");
    const [aviso] = (await agendadasDaMeta()).filter(
      (n) => n.alvoId === `refeicao:${r.id}:${SEGUNDA}`,
    );
    expect(await dispararAviso(aviso.id, AGORA)).toMatchObject({ enviado: true });
    expect(push.enviar).toHaveBeenCalledOnce();
  });

  it("creatina tomada no dia não toca", async () => {
    await db().insert(metaDia).values({ userId: donoId, data: SEGUNDA, creatina: true });
    await reconciliar();
    const alvos = (await agendadasDaMeta()).map((n) => n.alvoId);
    expect(alvos).not.toContain(`creatina:${SEGUNDA}`);
    expect(alvos).toContain("creatina:2026-12-08");
  });

  it("notif_meta desligada: não agenda, e o que estava agendado é cancelado", async () => {
    await reconciliar();
    expect((await agendadasDaMeta()).length).toBeGreaterThan(0);
    await preferencias({ notifMeta: false });
    await reconciliar();
    expect(await agendadasDaMeta()).toEqual([]);
  });

  it("notif_meta desligada depois do agendamento: o disparo não envia", async () => {
    await reconciliar();
    const [aviso] = await agendadasDaMeta();
    await preferencias({ notifMeta: false });
    expect(await dispararAviso(aviso.id, AGORA)).toMatchObject({ enviado: false });
    expect(push.enviar).not.toHaveBeenCalled();
  });

  it("lembrete desligado ou com horário novo muda o que é agendado", async () => {
    const r = await refeicao("almoco");
    await atualizarLembreteDaMeta(donoId, { alvo: "refeicao", id: r.id, horario: "13:00" });
    await atualizarLembreteDaMeta(donoId, { alvo: "creatina", ativo: false });
    await atualizarLembreteDaMeta(donoId, { alvo: "pesagem", ativo: false });
    const [t] = await db().select().from(metaTreinos).where(eq(metaTreinos.userId, donoId));
    await atualizarLembreteDaMeta(donoId, { alvo: "treino", letra: t.letra as "A", ativo: false });
    await reconciliar();
    const avisos = await agendadasDaMeta();
    const almoco = avisos.find((n) => n.alvoId === `refeicao:${r.id}:${SEGUNDA}`);
    expect(almoco?.enviarEm.toISOString()).toBe("2026-12-07T16:00:00.000Z");
    const tipos = new Set(avisos.map((n) => n.alvoId.split(":")[0]));
    expect(tipos.has("creatina") || tipos.has("pesagem")).toBe(false);
    expect(avisos.some((n) => n.alvoId.startsWith(`treino:${t.id}`))).toBe(false);
  });

  it("silêncio na aula tira os avisos que cairiam durante a aula", async () => {
    // Aula das 17:50 às 18:50: pega o treino das 18:00.
    await db()
      .insert(events)
      .values({
        userId: donoId,
        titulo: "Aula de Cálculo",
        areaId: "aulas",
        inicio: paraUtc(SEGUNDA, "17:50", fuso),
        duracaoMin: 60,
      });
    const as18 = async () =>
      (await agendadasDaMeta()).filter(
        (n) => n.enviarEm.toISOString() === "2026-12-07T21:00:00.000Z",
      );
    await reconciliar();
    expect((await as18()).length).toBeGreaterThan(0);

    await preferencias({ silencioAula: true });
    await reconciliar();
    expect(await as18()).toEqual([]);
    expect((await agendadasDaMeta()).length).toBeGreaterThan(0);
  });

  it("notif_provas_3d liga e desliga o aviso de prova 3 dias antes", async () => {
    // Prova na quinta 10/12 às 19:10: o aviso de 3 dias cai na segunda 07/12 às 19:10.
    await db()
      .insert(assessments)
      .values({
        userId: donoId,
        tipo: "prova",
        titulo: "Prova 1",
        entregaEm: paraUtc("2026-12-10", "19:10", fuso),
      });
    const avisosDaProva = async () =>
      (await db().select().from(notifications).where(eq(notifications.userId, donoId))).filter(
        (n) => n.alvoTipo === "avaliacao" && n.status === "agendada",
      );
    await reconciliar();
    expect((await avisosDaProva()).map((n) => n.titulo)).toEqual([
      expect.stringContaining("Em 3 dias: Prova"),
    ]);
    await preferencias({ notifProvas3d: false });
    await reconciliar();
    expect(await avisosDaProva()).toEqual([]);
  });
});

describe("quem não usa a Meta", () => {
  it("não recebe avisos da Meta nem lista lembretes dela", async () => {
    await preferencias({ notifMeta: true });
    await reconciliar(foraId);
    expect(await agendadasDaMeta(foraId)).toEqual([]);
    await expect(listarLembretesDaMeta(foraId)).rejects.toBeInstanceOf(NaoEncontrado);
    await expect(
      atualizarLembreteDaMeta(foraId, { alvo: "creatina", ativo: false }),
    ).rejects.toBeInstanceOf(NaoEncontrado);
  });

  it("refeição de outro usuário responde 404 sem alterar nada", async () => {
    const r = await refeicao("almoco");
    await expect(
      atualizarLembreteDaMeta(foraId, { alvo: "refeicao", id: r.id, ativo: false }),
    ).rejects.toBeInstanceOf(NaoEncontrado);
    const depois = await refeicao("almoco");
    expect(depois.lembreteAtivo).toBe(true);
  });
});

describe("rotas reconciliam os avisos (reconciliar: true)", () => {
  /** Primeiro aviso de refeição agendado que ainda aceita marcação (hoje ou amanhã). */
  async function refeicaoAgendada() {
    await reconciliarAvisos(donoId, new Date(), agendador);
    const aviso = (await agendadasDaMeta()).find(
      (n) => n.alvoId.startsWith("refeicao:") && n.ocorrencia! <= amanha(),
    )!;
    expect(aviso).toBeDefined();
    return aviso;
  }
  const amanha = () => addDias(hojeLocal(), 1);

  it("PUT de marcar refeição cancela o envio no QStash ao rodar o callback do after", async () => {
    const aviso = await refeicaoAgendada();
    const mensagem = agendamentos.get(aviso.id)!;
    const refeicaoId = aviso.alvoId.split(":")[1];
    comoUsuario(donoId);
    const { PUT } = await import("@/app/api/meta/refeicoes/[id]/log/route");
    const r = await chamar(PUT, "PUT", { data: aviso.ocorrencia, feito: true }, { id: refeicaoId });
    expect(r.status).toBe(200);
    expect(depois.callbacks).toHaveLength(1);
    await executarDepois();
    expect(cancelados).toContain(mensagem);
    const [linha] = await db().select().from(notifications).where(eq(notifications.id, aviso.id));
    expect(linha.status).toBe("cancelada");
  });

  it("PUT do dia (creatina) registra a reconciliação", async () => {
    comoUsuario(donoId);
    const { PUT } = await import("@/app/api/meta/dia/route");
    const r = await chamar(PUT, "PUT", { data: hojeLocal(), creatina: true });
    expect(r.status).toBe(200);
    expect(depois.callbacks).toHaveLength(1);
  });

  it("PATCH de lembretes reagenda: desligar a refeição cancela o envio no QStash", async () => {
    const aviso = await refeicaoAgendada();
    const mensagem = agendamentos.get(aviso.id)!;
    comoUsuario(donoId);
    const { PATCH } = await import("@/app/api/meta/lembretes/route");
    const r = await chamar(PATCH, "PATCH", {
      alvo: "refeicao",
      id: aviso.alvoId.split(":")[1],
      ativo: false,
    });
    expect(r.status).toBe(200);
    await executarDepois();
    expect(cancelados).toContain(mensagem);
  });

  it("dono B não altera o lembrete da refeição do dono A: 404 e nada muda", async () => {
    process.env.OWNER_EMAILS = `${DONO},${DONO_B}`;
    const b = await criarUsuario(DONO_B);
    await importarPlanoDeExemplo(b, AGORA);
    const r = await refeicao("almoco");
    comoUsuario(b);
    const { PATCH } = await import("@/app/api/meta/lembretes/route");
    const resposta = await chamar(PATCH, "PATCH", { alvo: "refeicao", id: r.id, ativo: false });
    expect(resposta.status).toBe(404);
    expect(depois.callbacks).toHaveLength(0);
    expect((await refeicao("almoco")).lembreteAtivo).toBe(true);
  });
});

describe("o disparo relê o estado do próprio usuário", () => {
  async function agendarJantar() {
    await reconciliar();
    const r = await refeicao("jantar");
    const [aviso] = (await agendadasDaMeta()).filter(
      (n) => n.alvoId === `refeicao:${r.id}:${SEGUNDA}`,
    );
    return { r, aviso };
  }

  it("lembrete da refeição desligado pelo serviço, sem reconciliar: não envia", async () => {
    const { r, aviso } = await agendarJantar();
    await atualizarLembreteDaMeta(donoId, { alvo: "refeicao", id: r.id, ativo: false });
    expect(await dispararAviso(aviso.id, AGORA)).toMatchObject({ enviado: false });
    expect(push.enviar).not.toHaveBeenCalled();
  });

  it("refeição desativada: não envia", async () => {
    const { r, aviso } = await agendarJantar();
    await db().update(metaRefeicoes).set({ ativo: false }).where(eq(metaRefeicoes.id, r.id));
    expect(await dispararAviso(aviso.id, AGORA)).toMatchObject({ enviado: false });
    expect(push.enviar).not.toHaveBeenCalled();
  });

  it("treino, pesagem e creatina desligados pelo serviço: não enviam", async () => {
    await reconciliar();
    const avisos = await agendadasDaMeta();
    const de = (tipo: string) => avisos.find((n) => n.alvoId.startsWith(`${tipo}:`))!;
    const treino = de("treino");
    const [t] = await db()
      .select()
      .from(metaTreinos)
      .where(eq(metaTreinos.id, treino.alvoId.split(":")[1]));
    await atualizarLembreteDaMeta(donoId, { alvo: "treino", letra: t.letra as "A", ativo: false });
    await atualizarLembreteDaMeta(donoId, { alvo: "pesagem", ativo: false });
    await atualizarLembreteDaMeta(donoId, { alvo: "creatina", ativo: false });
    for (const a of [treino, de("pesagem"), de("creatina")]) {
      expect(await dispararAviso(a.id, AGORA)).toMatchObject({ enviado: false });
    }
    expect(push.enviar).not.toHaveBeenCalled();
  });

  it("sem OWNER_EMAILS a Meta não vale: o disparo cancela o aviso", async () => {
    const { aviso } = await agendarJantar();
    delete process.env.OWNER_EMAILS;
    expect(await usaMeta(donoId)).toBe(false);
    expect(await dispararAviso(aviso.id, AGORA)).toMatchObject({ enviado: false });
    expect(push.enviar).not.toHaveBeenCalled();
    const [depoisDoDisparo] = await db()
      .select()
      .from(notifications)
      .where(eq(notifications.id, aviso.id));
    expect(depoisDoDisparo.status).toBe("cancelada");
  });
});
