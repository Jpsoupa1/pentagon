import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import {
  assistantActions,
  events,
  metaDia,
  metaExercicios,
  metaPesagens,
  metaRefeicaoLog,
  metaRefeicoes,
  metaSeriesLog,
  metaSessoes,
  metaTreinos,
  reminders,
  users,
} from "@/server/db/schema";
import { desfazerAcao, desfazerExecucao, executarAssistente } from "@/server/assistente/executar";
import { ehFerramentaMeta, pedidoConfirmaOficial } from "@/server/assistente/ferramentas-meta";
import { FERRAMENTAS, INSTRUCOES } from "@/server/assistente/instrucoes";
import { Conflito, NaoEncontrado } from "@/server/erros";
import { visaoDaExecucao } from "@/server/assistente/visao";
import { atualizarDia } from "@/server/servicos/meta";
import { obterFicha } from "@/server/servicos/meta-treino";
import {
  EMAIL,
  apagarUsuarioDeTeste,
  ferramenta,
  mensagem,
  importarPlanoDeExemplo,
  roteiro,
  usuarioDeTeste,
} from "./apoio";

// A API do Claude é sempre simulada (`roteiro`): o modelo "escolhe" as ferramentas e o servidor
// valida, grava e desfaz. No plano de exemplo, 07/12/2026 é segunda (treino A), 08 é terça (B),
// 09 é quarta (descanso) e 11 é sexta (C).
const SEGUNDA = new Date("2026-12-07T21:00:00Z"); // 18h00 em São Paulo
const TERCA_MANHA = new Date("2026-12-08T13:00:00Z"); // 10h00
const TERCA_TARDE = new Date("2026-12-08T21:00:00Z"); // 18h00
const QUARTA = new Date("2026-12-09T18:00:00Z"); // 15h00
const SEXTA = new Date("2026-12-11T21:00:00Z"); // 18h00, treino C
const DIA = { seg: "2026-12-07", ter: "2026-12-08", qua: "2026-12-09" };

let userId: string;

beforeAll(() => {
  process.env.OWNER_EMAILS = EMAIL;
});
beforeEach(async () => {
  userId = await usuarioDeTeste();
  // O dono importa o plano pela tela; aqui o plano de exemplo entra pelo mesmo caminho.
  await importarPlanoDeExemplo(userId, TERCA_MANHA);
});
afterAll(async () => {
  await apagarUsuarioDeTeste();
  await db().delete(users).where(eq(users.email, "fora-da-meta@pentagon.local"));
  delete process.env.OWNER_EMAILS;
});

type Chamada = [nome: string, entrada: Record<string, unknown>];

/** Um pedido em que o modelo chama estas ferramentas, em ordem, e termina com `responder`. */
async function pedir(texto: string, agora: Date, ...chamadas: Chamada[]) {
  const { cliente } = roteiro(
    () => mensagem(chamadas.map(([nome, entrada]) => ferramenta(nome, entrada))),
    () => mensagem([ferramenta("responder", { tipo: "acoes", resumo: "ok" })]),
  );
  const run = await executarAssistente(userId, texto, { cliente, agora });
  return { run, visao: await visaoDaExecucao(userId, run.id) };
}

const pesagens = () => db().select().from(metaPesagens).where(eq(metaPesagens.userId, userId));
const pesagensDeVoz = async () => (await pesagens()).filter((p) => p.origem === "voz");
const diaDe = async (data: string) =>
  (
    await db()
      .select()
      .from(metaDia)
      .where(and(eq(metaDia.userId, userId), eq(metaDia.data, data)))
  )[0];
const series = () => db().select().from(metaSeriesLog).where(eq(metaSeriesLog.userId, userId));
const sessoes = () => db().select().from(metaSessoes).where(eq(metaSessoes.userId, userId));
const logsDeRefeicao = () =>
  db().select().from(metaRefeicaoLog).where(eq(metaRefeicaoLog.userId, userId));

/** O exercício do plano de exemplo, para o teste poder alterá-lo. */
async function exercicio(letra: string, nome: string) {
  const [treino] = await db()
    .select()
    .from(metaTreinos)
    .where(and(eq(metaTreinos.userId, userId), eq(metaTreinos.letra, letra)));
  const [e] = await db()
    .select()
    .from(metaExercicios)
    .where(and(eq(metaExercicios.treinoId, treino.id), eq(metaExercicios.nome, nome)));
  return { treino, exercicio: e };
}

describe("ferramentas da Meta no assistente", () => {
  it("as cinco ferramentas chegam ao modelo com faixas no esquema e entram nas instruções", () => {
    const porNome = Object.fromEntries(FERRAMENTAS.map((f) => [f.name, f]));
    for (const nome of [
      "registrar_peso",
      "marcar_refeicao",
      "marcar_treino",
      "registrar_carga",
      "adicionar_agua",
    ]) {
      expect(porNome[nome], nome).toBeDefined();
      expect(INSTRUCOES).toContain(nome);
    }
    const props = (nome: string) =>
      (porNome[nome].input_schema as { properties: Record<string, Record<string, number>> })
        .properties;
    expect(props("registrar_peso").peso_kg).toMatchObject({ minimum: 40, maximum: 200 });
    expect(props("adicionar_agua").quantidade_ml).toMatchObject({ minimum: 1, maximum: 2000 });
    expect(props("registrar_carga").carga_kg).toMatchObject({ minimum: 0, maximum: 500 });
    expect(props("registrar_carga").reps).toMatchObject({ minimum: 1, maximum: 50 });
  });
});

describe("adicionar_agua", () => {
  it("soma ao total do dia, mostra os valores exatos e o Desfazer devolve o total anterior", async () => {
    await pedir("Bebi um copo e meio", TERCA_MANHA, ["adicionar_agua", { quantidade_ml: 1250 }]);
    const { run, visao } = await pedir("Mais meio litro", TERCA_MANHA, [
      "adicionar_agua",
      { quantidade_ml: 500 },
    ]);

    expect((await diaDe(DIA.ter)).aguaMl).toBe(1750);
    expect(visao.acoes).toHaveLength(1);
    expect(visao.acoes[0]).toMatchObject({
      tipo: "alterado",
      status: "feita",
      areaId: "meta",
      categoria: "agua",
      ferramenta: "adicionar_agua",
      resumo: "Água: 1,25 para 1,75 L",
      href: "/meta",
      titulo: "Água",
      campos: [{ rotulo: "Água do dia", antes: "1,25 L", depois: "1,75 L" }],
    });

    expect((await desfazerExecucao(userId, run.id)).avisos).toEqual([]);
    const dia = await diaDe(DIA.ter);
    expect(dia.aguaMl).toBe(1250);
    expect(dia.aguaHistorico).toEqual([1250]);
  });

  it("desfazer a primeira água do dia remove a linha do dia", async () => {
    const { run } = await pedir("Bebi água", TERCA_MANHA, [
      "adicionar_agua",
      { quantidade_ml: 300 },
    ]);
    expect(await diaDe(DIA.ter)).toBeDefined();
    await desfazerExecucao(userId, run.id);
    expect(await diaDe(DIA.ter)).toBeUndefined();
  });

  it("dois desfazer ao mesmo tempo: um passa e o outro recebe Conflito; o total volta uma vez só", async () => {
    await pedir("Bebi 500", TERCA_MANHA, ["adicionar_agua", { quantidade_ml: 500 }]);
    const { visao } = await pedir("Bebi mais 250", TERCA_MANHA, [
      "adicionar_agua",
      { quantidade_ml: 250 },
    ]);
    const id = visao.acoes[0].id;
    const resultados = await Promise.allSettled([
      desfazerAcao(userId, id),
      desfazerAcao(userId, id),
    ]);
    expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const recusado = resultados.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(recusado.reason).toBeInstanceOf(Conflito);
    expect((await diaDe(DIA.ter)).aguaMl).toBe(500);
  });

  it("desfazer a ação de outro usuário dá 404 e não mexe no total", async () => {
    const { visao } = await pedir("Bebi 500", TERCA_MANHA, [
      "adicionar_agua",
      { quantidade_ml: 500 },
    ]);
    const [outro] = await db()
      .insert(users)
      .values({ name: "Outro", email: "outro-desfazer@pentagon.local" })
      .onConflictDoNothing()
      .returning();
    const outroId =
      outro?.id ??
      (await db().select().from(users).where(eq(users.email, "outro-desfazer@pentagon.local")))[0]
        .id;
    await expect(desfazerAcao(outroId, visao.acoes[0].id)).rejects.toBeInstanceOf(NaoEncontrado);
    expect((await diaDe(DIA.ter)).aguaMl).toBe(500);
    await db().delete(users).where(eq(users.email, "outro-desfazer@pentagon.local"));
  });

  it("sem acesso atual à Meta, desfazer a ação dá 404 e não mexe no total", async () => {
    const { visao } = await pedir("Bebi 500", TERCA_MANHA, [
      "adicionar_agua",
      { quantidade_ml: 500 },
    ]);
    process.env.OWNER_EMAILS = "outro-dono@pentagon.local";
    try {
      await expect(desfazerAcao(userId, visao.acoes[0].id)).rejects.toBeInstanceOf(NaoEncontrado);
    } finally {
      process.env.OWNER_EMAILS = EMAIL;
    }
    expect((await diaDe(DIA.ter)).aguaMl).toBe(500);
    // Com o acesso de volta, o mesmo pedido desfaz normalmente.
    await desfazerAcao(userId, visao.acoes[0].id);
    expect(await diaDe(DIA.ter)).toBeUndefined();
  });

  it("recusa mais de 2.000 ml por chamada, zero e negativo, sem gravar nada", async () => {
    for (const quantidade_ml of [2500, 2001, 0, -250]) {
      const { visao } = await pedir("Bebi água", TERCA_MANHA, [
        "adicionar_agua",
        { quantidade_ml },
      ]);
      expect(visao.acoes).toEqual([]);
      expect(visao.falhas).toEqual(["A água por vez vai de 1 a 2.000 ml. Nada foi registrado."]);
    }
    expect(await diaDe(DIA.ter)).toBeUndefined();
    expect(
      await db().select().from(assistantActions).where(eq(assistantActions.userId, userId)),
    ).toEqual([]);
  });

  it("o teto de 10.000 ml do dia continua valendo", async () => {
    for (let i = 0; i < 5; i++) {
      await pedir("Água", TERCA_MANHA, ["adicionar_agua", { quantidade_ml: 2000 }]);
    }
    const { visao } = await pedir("Água", TERCA_MANHA, ["adicionar_agua", { quantidade_ml: 1 }]);
    expect(visao.acoes).toEqual([]);
    expect(visao.falhas).toEqual(["A água do dia vai de 0 a 10.000 ml."]);
    expect((await diaDe(DIA.ter)).aguaMl).toBe(10_000);
  });

  it("não desfaz por cima de uma mudança mais nova: avisa e mantém o total", async () => {
    const { run } = await pedir("Água", TERCA_MANHA, ["adicionar_agua", { quantidade_ml: 500 }]);
    await atualizarDia(userId, { data: DIA.ter, agua_delta: 250 }, TERCA_MANHA);
    const { avisos } = await desfazerExecucao(userId, run.id);
    expect(avisos).toEqual([expect.stringContaining("mudou depois desta alteração")]);
    expect((await diaDe(DIA.ter)).aguaMl).toBe(750);
  });
});

describe("marcar_refeicao", () => {
  it("marca o almoço com as macros exatas do plano e o Desfazer apaga a marcação", async () => {
    const { run, visao } = await pedir("Almocei", TERCA_MANHA, [
      "marcar_refeicao",
      { refeicao: "almoco" },
    ]);
    expect(await logsDeRefeicao()).toMatchObject([{ data: DIA.ter, feito: true }]);
    expect(visao.acoes[0]).toMatchObject({
      tipo: "concluido",
      categoria: "refeicao",
      ferramenta: "marcar_refeicao",
      resumo: "Almoço: feito (838 kcal, P 66, C 99, G 18)",
      href: "/meta",
    });
    await desfazerExecucao(userId, run.id);
    expect(await logsDeRefeicao()).toEqual([]);
  });

  it("marcar de novo não grava ação, e desmarcar volta ao estado de antes no Desfazer", async () => {
    await pedir("Almocei", TERCA_MANHA, ["marcar_refeicao", { refeicao: "almoco" }]);
    const repetida = await pedir("Almocei", TERCA_MANHA, [
      "marcar_refeicao",
      { refeicao: "almoco" },
    ]);
    expect(repetida.visao.acoes).toEqual([]);

    const { run, visao } = await pedir("Desmarca o almoço", TERCA_MANHA, [
      "marcar_refeicao",
      { refeicao: "almoco", feito: false },
    ]);
    expect(visao.acoes[0]).toMatchObject({ tipo: "alterado", resumo: "Almoço: desmarcado" });
    expect((await logsDeRefeicao())[0].feito).toBe(false);
    await desfazerExecucao(userId, run.id);
    expect((await logsDeRefeicao())[0].feito).toBe(true);
  });

  it("recusa chave de refeição fora do plano", async () => {
    const { visao } = await pedir("Ceei", TERCA_MANHA, ["marcar_refeicao", { refeicao: "ceia" }]);
    expect(visao.acoes).toEqual([]);
    expect(visao.falhas).toEqual(["Dados inválidos para essa ação. Nada foi registrado."]);
    expect(await logsDeRefeicao()).toEqual([]);
  });

  it("refeição desativada no plano não é marcada", async () => {
    await db()
      .update(metaRefeicoes)
      .set({ ativo: false })
      .where(and(eq(metaRefeicoes.userId, userId), eq(metaRefeicoes.chave, "lanche")));
    const { visao } = await pedir("Lanchei", TERCA_MANHA, [
      "marcar_refeicao",
      { refeicao: "lanche" },
    ]);
    expect(visao.falhas).toEqual(["Lanche da tarde está desativada no plano."]);
    expect(await logsDeRefeicao()).toEqual([]);
  });
});

describe("registrar_peso", () => {
  it("na terça de manhã é oficial, mesmo sem o usuário dizer", async () => {
    const { run, visao } = await pedir("Pesei 65,2", TERCA_MANHA, [
      "registrar_peso",
      { peso_kg: 65.2 },
    ]);
    const [p] = await pesagensDeVoz();
    expect(p).toMatchObject({ data: DIA.ter, pesoKg: "65.20", oficial: true, origem: "voz" });
    expect(visao.acoes[0]).toMatchObject({
      tipo: "criado",
      categoria: "peso",
      ferramenta: "registrar_peso",
      resumo: "Peso: 65,2 kg (oficial)",
      href: "/meta/progresso",
      campos: [
        { rotulo: "Peso", antes: "64,5 kg", depois: "65,2 kg" },
        { rotulo: "Pesagem", antes: null, depois: "Oficial" },
      ],
    });
    await desfazerExecucao(userId, run.id);
    expect(await pesagensDeVoz()).toEqual([]);
    // A pesagem inicial do plano continua lá.
    expect(await pesagens()).toHaveLength(1);
  });

  it("fora da terça de manhã não é oficial, e o modelo sozinho não torna oficial", async () => {
    for (const [texto, agora] of [
      ["Pesei 65,5", QUARTA],
      ["Pesei 65,5 na terça à tarde", TERCA_TARDE],
    ] as const) {
      const { visao } = await pedir(texto, agora, [
        "registrar_peso",
        { peso_kg: 65.5, oficial: true },
      ]);
      expect(visao.acoes[0].resumo).toBe("Peso: 65,5 kg (não oficial)");
    }
    expect((await pesagensDeVoz()).map((p) => p.oficial)).toEqual([false, false]);
  });

  it("se o usuário confirma que é a oficial, vira oficial; a segunda da semana é recusada", async () => {
    const { visao } = await pedir("Pesei 65,5, essa é a oficial", QUARTA, [
      "registrar_peso",
      { peso_kg: 65.5, oficial: true },
    ]);
    expect(visao.acoes[0].resumo).toBe("Peso: 65,5 kg (oficial)");

    const segunda = await pedir("Pesei 66, é a oficial", QUARTA, [
      "registrar_peso",
      { peso_kg: 66, oficial: true },
    ]);
    expect(segunda.visao.acoes).toEqual([]);
    expect(segunda.visao.falhas).toEqual([
      "Já existe uma pesagem oficial nesta semana: 65,5 kg em 9 dez. Nada foi registrado. Para trocar, use o Progresso.",
    ]);
    expect((await pesagensDeVoz()).filter((p) => p.oficial)).toHaveLength(1);
  });

  it("recusa peso abaixo de 40 e acima de 200 kg sem gravar", async () => {
    for (const peso_kg of [30, 39.9, 200.1, 760]) {
      const { visao } = await pedir("Pesei", TERCA_MANHA, ["registrar_peso", { peso_kg }]);
      expect(visao.acoes).toEqual([]);
      expect(visao.falhas).toEqual([
        "O peso precisa estar entre 40 e 200 kg. Nada foi registrado.",
      ]);
    }
    expect(await pesagensDeVoz()).toEqual([]);
  });

  it("pedidoConfirmaOficial só aceita a confirmação dita, e não a negada", () => {
    expect(pedidoConfirmaOficial("pesei 77, essa é a oficial")).toBe(true);
    expect(pedidoConfirmaOficial("Pesagem OFICIAL de hoje: 77")).toBe(true);
    expect(pedidoConfirmaOficial("pesei 77")).toBe(false);
    expect(pedidoConfirmaOficial("pesei 77, não é a oficial")).toBe(false);
    expect(pedidoConfirmaOficial("nao oficial")).toBe(false);
    expect(pedidoConfirmaOficial(undefined)).toBe(false);
  });

  it("pedidoConfirmaOficial recusa dúvida, negação e data futura", () => {
    expect(pedidoConfirmaOficial("essa é a oficial")).toBe(true);
    expect(pedidoConfirmaOficial("pesei 65, vale como oficial")).toBe(true);
    for (const texto of [
      "não sei se é a oficial",
      "nem é oficial",
      "a oficial eu faço terça",
      "a pesagem oficial é amanhã",
      "acho que é a oficial",
      "oficial",
    ]) {
      expect(pedidoConfirmaOficial(texto), texto).toBe(false);
    }
  });

  it("ehFerramentaMeta não confunde nomes herdados do objeto com ferramentas", () => {
    expect(ehFerramentaMeta("registrar_peso")).toBe(true);
    for (const nome of ["toString", "constructor", "__proto__", "hasOwnProperty"]) {
      expect(ehFerramentaMeta(nome), nome).toBe(false);
    }
  });
});

describe("registrar_carga", () => {
  const supino = (c: Record<string, unknown>): Chamada => [
    "registrar_carga",
    { exercicio: "supino inclinado", carga_kg: 24, reps: 10, ...c },
  ];

  it("nome ambíguo devolve as opções e não grava nem abre sessão", async () => {
    const { visao } = await pedir("Supino 30 por 10", SEGUNDA, supino({ exercicio: "supino" }));
    expect(visao.acoes).toEqual([]);
    expect(visao.falhas).toEqual([
      '"supino" combina com mais de um exercício do treino A: Supino reto; Supino inclinado. Nada foi registrado: o usuário precisa dizer qual.',
    ]);
    expect(await series()).toEqual([]);
    expect(await sessoes()).toEqual([]);
  });

  it("apelido que serve a dois exercícios do treino também pergunta qual", async () => {
    // O plano de exemplo tem um "ombro" por treino; aqui o Tríceps pulley também atende por "ombro".
    const { exercicio: triceps } = await exercicio("A", "Tríceps pulley");
    await db()
      .update(metaExercicios)
      .set({ apelidos: ["triceps", "ombro"] })
      .where(eq(metaExercicios.id, triceps.id));
    const { visao } = await pedir("Ombro 20 por 10", SEGUNDA, [
      "registrar_carga",
      { exercicio: "ombro", carga_kg: 20, reps: 10 },
    ]);
    expect(visao.acoes).toEqual([]);
    expect(visao.falhas[0]).toContain("Desenvolvimento com halteres; Tríceps pulley");
    expect(await series()).toEqual([]);

    const certa = await pedir("Desenvolvimento 20 por 10", SEGUNDA, [
      "registrar_carga",
      { exercicio: "desenvolvimento com halteres", carga_kg: 20, reps: 10 },
    ]);
    expect(certa.visao.acoes[0].resumo).toBe("Desenvolvimento com halteres, série 1: 20 kg × 10");
  });

  it("grava a próxima série pendente da sessão do dia, abrindo a sessão se preciso", async () => {
    const primeira = await pedir("Supino inclinado 24 por 10", SEGUNDA, supino({}));
    expect(primeira.visao.acoes[0]).toMatchObject({
      tipo: "criado",
      categoria: "carga",
      ferramenta: "registrar_carga",
      titulo: "Supino inclinado",
      resumo: "Supino inclinado, série 1: 24 kg × 10",
      href: "/meta/treino?treino=A",
      campos: [{ rotulo: "Série 1", antes: null, depois: "24 kg × 10" }],
    });
    const segunda = await pedir("Mais uma", SEGUNDA, supino({ carga_kg: 24, reps: 9 }));
    expect(segunda.visao.acoes[0].resumo).toBe("Supino inclinado, série 2: 24 kg × 9");

    const abertas = await sessoes();
    expect(abertas).toHaveLength(1);
    expect(abertas[0]).toMatchObject({ data: DIA.seg, concluidoEm: null });
    const feitas = (await series()).sort((a, b) => a.numero - b.numero);
    expect(feitas.map((s) => [s.numero, s.cargaKg, s.reps, s.concluida])).toEqual([
      [1, "24.00", 10, true],
      [2, "24.00", 9, true],
    ]);
    // A tela enxerga a série como se tivesse sido marcada nela.
    const ficha = await obterFicha(userId, "A", SEGUNDA);
    expect(ficha.sessao_aberta?.series).toHaveLength(2);
  });

  it("o Desfazer apaga a série e, na primeira do dia, também a sessão que ela abriu", async () => {
    const um = await pedir("Série 1", SEGUNDA, supino({}));
    const dois = await pedir("Série 2", SEGUNDA, supino({}));

    await desfazerAcao(userId, dois.visao.acoes[0].id);
    expect((await series()).map((s) => s.numero)).toEqual([1]);
    expect(await sessoes()).toHaveLength(1);

    await desfazerAcao(userId, um.visao.acoes[0].id);
    expect(await series()).toEqual([]);
    expect(await sessoes()).toEqual([]);
  });

  it("corrigir a série pelo número mostra antes e depois, e o Desfazer volta ao valor anterior", async () => {
    await pedir("Série 1", SEGUNDA, supino({ carga_kg: 24, reps: 10 }));
    const { visao } = await pedir(
      "Corrige a série 1",
      SEGUNDA,
      supino({ serie: 1, carga_kg: 26, reps: 8 }),
    );
    expect(visao.acoes[0]).toMatchObject({
      tipo: "alterado",
      resumo: "Supino inclinado, série 1: 24 kg × 10 para 26 kg × 8",
    });
    expect(await series()).toHaveLength(1);

    await desfazerAcao(userId, visao.acoes[0].id);
    const [s] = await series();
    expect([s.cargaKg, s.reps]).toEqual(["24.00", 10]);
    expect(await sessoes()).toHaveLength(1);
  });

  it("sem série pendente, pede o número; série acima do previsto é recusada", async () => {
    for (let i = 0; i < 3; i++) await pedir("Série", SEGUNDA, supino({}));
    const cheia = await pedir("Mais uma", SEGUNDA, supino({}));
    expect(cheia.visao.falhas).toEqual([
      "As 3 séries de Supino inclinado já estão registradas hoje. Diga o número da série para corrigir uma. Nada foi registrado.",
    ]);
    const alem = await pedir("Série 5", SEGUNDA, supino({ serie: 5 }));
    expect(alem.visao.falhas).toEqual(["Supino inclinado tem 3 séries. Nada foi registrado."]);
    expect(await series()).toHaveLength(3);
  });

  it("recusa carga acima de 500 kg, repetições fora de 1 a 50 e série zero, sem gravar nem abrir sessão", async () => {
    const casos: [Record<string, unknown>, string][] = [
      [{ carga_kg: 501 }, "A carga vai de 0 a 500 kg."],
      [{ carga_kg: -5 }, "A carga vai de 0 a 500 kg."],
      [{ reps: 60 }, "As repetições vão de 1 a 50."],
      [{ reps: 0 }, "As repetições vão de 1 a 50."],
      [{ serie: 0 }, "O número da série vai de 1 a 20."],
    ];
    for (const [entrada, mensagemEsperada] of casos) {
      const { visao } = await pedir("Série", SEGUNDA, supino(entrada));
      expect(visao.acoes).toEqual([]);
      expect(visao.falhas).toEqual([`${mensagemEsperada} Nada foi registrado.`]);
    }
    expect(await series()).toEqual([]);
    expect(await sessoes()).toEqual([]);
  });

  it("só enxerga o treino do dia ou o citado: exercício de outro treino e dia de descanso são recusados", async () => {
    const fora = await pedir("Agachamento", SEGUNDA, [
      "registrar_carga",
      { exercicio: "agachamento", carga_kg: 60, reps: 8 },
    ]);
    expect(fora.visao.falhas[0]).toMatch(
      /^Não achei "agachamento" no treino A\. Exercícios: Supino reto;/,
    );

    const descanso = await pedir("Supino inclinado", QUARTA, supino({}));
    expect(descanso.visao.falhas).toEqual([
      "Hoje não é dia de treino. Diga qual treino (A, B, C ou D). Nada foi registrado.",
    ]);
    expect(await series()).toEqual([]);

    // Citando o treino, o mesmo pedido vale no dia de descanso.
    const citado = await pedir("Supino inclinado do A", QUARTA, supino({ treino: "A" }));
    expect(citado.visao.acoes[0].href).toBe("/meta/treino?treino=A");
    expect((await sessoes())[0].data).toBe(DIA.qua);
  });

  it("exercício com variante grava a que foi dita no nome", async () => {
    const { visao } = await pedir("Serrote 50 por 10", SEXTA, [
      "registrar_carga",
      { exercicio: "serrote", carga_kg: 50, reps: 10 },
    ]);
    expect(visao.acoes[0].resumo).toBe("Remada sentada ou serrote, série 1: 50 kg × 10 (Serrote)");
    const [s] = await series();
    expect(s.variante).toBe("Serrote");
  });
});

describe("marcar_treino", () => {
  const agachar = (): Chamada => [
    "registrar_carga",
    { exercicio: "agachamento", carga_kg: 60, reps: 8 },
  ];

  it("conclui o treino do dia com o resumo, e um treino concluído não abre de novo", async () => {
    await pedir("Agachamento", TERCA_TARDE, agachar());
    await pedir("Agachamento", TERCA_TARDE, agachar());
    const { visao } = await pedir("Terminei o treino", TERCA_TARDE, ["marcar_treino", {}]);

    expect(visao.acoes[0]).toMatchObject({
      tipo: "concluido",
      categoria: "treino",
      ferramenta: "marcar_treino",
      titulo: "Treino B · Pernas",
      resumo: "Treino B · Pernas concluído: 2 de 17 séries, 960 kg",
      href: "/meta/treino?treino=B",
    });
    const ficha = await obterFicha(userId, "B", TERCA_TARDE);
    expect(ficha.sessao_aberta).toBeNull();
    expect(ficha.sessao_concluida_hoje?.resumo).toMatchObject({ series_feitas: 2, volume_kg: 960 });

    // A mesma regra da API: nem outra conclusão nem série nova no dia.
    const repetido = await pedir("Terminei", TERCA_TARDE, ["marcar_treino", {}]);
    expect(repetido.visao.acoes).toEqual([]);
    expect(repetido.visao.falhas).toEqual(["Este treino já foi concluído hoje."]);
    const nova = await pedir("Agachamento", TERCA_TARDE, agachar());
    expect(nova.visao.falhas).toEqual(["Este treino já foi concluído hoje."]);
    expect(await series()).toHaveLength(2);
    expect(await sessoes()).toHaveLength(1);
  });

  it("o Desfazer reabre a sessão que estava em andamento, com as séries", async () => {
    await pedir("Agachamento", TERCA_TARDE, agachar());
    const { run } = await pedir("Terminei", TERCA_TARDE, ["marcar_treino", { treino: "B" }]);
    expect((await sessoes())[0].concluidoEm).not.toBeNull();

    await desfazerExecucao(userId, run.id);
    const [s] = await sessoes();
    expect(s.concluidoEm).toBeNull();
    expect(await series()).toHaveLength(1);
    // Reaberto, o treino aceita série de novo.
    const mais = await pedir("Agachamento", TERCA_TARDE, agachar());
    expect(mais.visao.acoes[0].resumo).toBe("Agachamento livre, série 2: 60 kg × 8");
  });

  it("sem sessão aberta, abre e conclui; o Desfazer remove a sessão que nasceu com a ação", async () => {
    const { run, visao } = await pedir("Fiz o treino", TERCA_TARDE, ["marcar_treino", {}]);
    expect(visao.acoes[0].resumo).toBe("Treino B · Pernas concluído: 0 de 17 séries, 0 kg");
    expect(await sessoes()).toHaveLength(1);
    await desfazerExecucao(userId, run.id);
    expect(await sessoes()).toEqual([]);
  });

  it("outra letra no mesmo dia continua permitida, e dia de descanso exige a letra", async () => {
    await pedir("Terminei o B", TERCA_TARDE, ["marcar_treino", {}]);
    const outro = await pedir("Fiz o A também", TERCA_TARDE, ["marcar_treino", { treino: "A" }]);
    expect(outro.visao.acoes[0].titulo).toBe("Treino A · Empurrar");

    const descanso = await pedir("Terminei o treino", QUARTA, ["marcar_treino", {}]);
    expect(descanso.visao.falhas).toEqual([
      "Hoje não é dia de treino. Diga qual treino (A, B, C ou D). Nada foi registrado.",
    ]);
  });
});

describe("limites do assistente", () => {
  it("a área Meta continua negada em criar compromisso e lembrete", async () => {
    const antes = {
      eventos: (await db().select().from(events).where(eq(events.userId, userId))).length,
      lembretes: (await db().select().from(reminders).where(eq(reminders.userId, userId))).length,
    };
    const { visao } = await pedir(
      "Cria na Meta",
      TERCA_MANHA,
      [
        "criar_compromisso",
        { titulo: "Treino extra", area: "meta", data: DIA.ter, hora: "18:00", duracao_min: 60 },
      ],
      ["criar_lembrete", { texto: "Beber água", data: DIA.ter, hora: "18:00", area: "meta" }],
    );
    expect(visao.acoes).toEqual([]);
    expect(visao.falhas).toEqual([
      "Dados inválidos para essa ação.",
      "Dados inválidos para essa ação.",
    ]);
    expect((await db().select().from(events).where(eq(events.userId, userId))).length).toBe(
      antes.eventos,
    );
    expect((await db().select().from(reminders).where(eq(reminders.userId, userId))).length).toBe(
      antes.lembretes,
    );
  });

  it("quem não recebe a Meta não grava nada pelas ferramentas dela", async () => {
    const [fora] = await db()
      .insert(users)
      .values({ name: "Fora", email: "fora-da-meta@pentagon.local" })
      .onConflictDoNothing()
      .returning();
    const id =
      fora?.id ??
      (await db().select().from(users).where(eq(users.email, "fora-da-meta@pentagon.local")))[0].id;
    const { cliente } = roteiro(
      () =>
        mensagem([
          ferramenta("adicionar_agua", { quantidade_ml: 500 }),
          ferramenta("registrar_peso", { peso_kg: 65.5 }),
        ]),
      () => mensagem([ferramenta("responder", { tipo: "acoes", resumo: "ok" })]),
    );
    const run = await executarAssistente(id, "Bebi água e pesei 65,5", {
      cliente,
      agora: TERCA_MANHA,
    });
    const v = await visaoDaExecucao(id, run.id);
    expect(v.acoes).toEqual([]);
    expect(v.falhas).toEqual([
      "Isso fica fora do que o assistente faz nesta conta.",
      "Isso fica fora do que o assistente faz nesta conta.",
    ]);
    expect(await db().select().from(metaDia).where(eq(metaDia.userId, id))).toEqual([]);
    expect(await db().select().from(metaPesagens).where(eq(metaPesagens.userId, id))).toEqual([]);
  });

  it("quem não pode usar a Meta nem recebe as ferramentas dela, e peso fora da faixa recebe a recusa padrão", async () => {
    const [fora] = await db()
      .insert(users)
      .values({ name: "Fora", email: "fora-da-meta@pentagon.local" })
      .onConflictDoNothing()
      .returning();
    const id =
      fora?.id ??
      (await db().select().from(users).where(eq(users.email, "fora-da-meta@pentagon.local")))[0].id;
    const { cliente, chamadas } = roteiro(
      () => mensagem([ferramenta("registrar_peso", { peso_kg: 10 })]),
      () => mensagem([ferramenta("responder", { tipo: "acoes", resumo: "ok" })]),
    );
    const run = await executarAssistente(id, "Pesei 10", { cliente, agora: TERCA_MANHA });
    const nomes = (chamadas[0].tools ?? []).map((t) => (t as { name: string }).name);
    for (const nome of [
      "registrar_peso",
      "marcar_refeicao",
      "marcar_treino",
      "registrar_carga",
      "adicionar_agua",
    ]) {
      expect(nomes, nome).not.toContain(nome);
    }
    expect(JSON.stringify(chamadas[0].system)).not.toContain("registrar_peso");
    // Mesmo chamando, a recusa é a padrão: a faixa de 40 a 200 kg não é revelada.
    const v = await visaoDaExecucao(id, run.id);
    expect(v.falhas).toEqual(["Isso fica fora do que o assistente faz nesta conta."]);
    expect(await db().select().from(metaPesagens).where(eq(metaPesagens.userId, id))).toEqual([]);
  });

  it("pedido fora do app continua recusado e desfaz o que as ferramentas já tinham feito", async () => {
    const { cliente } = roteiro(
      () => mensagem([ferramenta("adicionar_agua", { quantidade_ml: 500 })]),
      () =>
        mensagem([ferramenta("responder", { tipo: "fora_do_escopo", resumo: "Receita de bolo" })]),
    );
    const run = await executarAssistente(userId, "Bebi água e me ensina a fazer um bolo", {
      cliente,
      agora: TERCA_MANHA,
    });
    const v = await visaoDaExecucao(userId, run.id);
    expect(v.tipo).toBe("fora_do_escopo");
    expect(v.acoes).toEqual([]);
    expect(await diaDe(DIA.ter)).toBeUndefined();
  });
});
