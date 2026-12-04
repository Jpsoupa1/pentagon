import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { metaTreinos, users } from "@/server/db/schema";
import { agenda, semanaDe } from "@/server/servicos/agenda";
import { importarPlanoDeExemplo } from "./apoio";

// Semana de segunda 2026-12-07 a domingo 2026-12-13 (treinos do plano de exemplo: A seg, B ter, C sex).
const SEMANA = semanaDe("2026-12-09");
const DONO = "agenda-treino-dono@pentagon.local";
const FORA = "agenda-treino-fora@pentagon.local";
const NOVO = "agenda-treino-novo@pentagon.local";
const EMAILS = [DONO, FORA, NOVO];

let dono: string;
let fora: string;
let novo: string;

async function criarUsuario(email: string) {
  await db().delete(users).where(eq(users.email, email));
  const [u] = await db().insert(users).values({ email }).returning();
  return u.id;
}

beforeAll(async () => {
  process.env.OWNER_EMAILS = `${DONO},${NOVO}`;
  [dono, fora, novo] = [
    await criarUsuario(DONO),
    await criarUsuario(FORA),
    await criarUsuario(NOVO),
  ];
  // O plano da Meta é gravado para o dono e também para o usuário de fora: o que o deixa sem o
  // bloco é a permissão, não a falta de dados. O usuário novo é dono que ainda não abriu a Meta.
  await importarPlanoDeExemplo(dono);
  await importarPlanoDeExemplo(fora);
});

afterAll(async () => {
  for (const e of EMAILS) await db().delete(users).where(eq(users.email, e));
  delete process.env.OWNER_EMAILS;
});

describe("treino na Agenda", () => {
  it("o dono vê o treino de seg, ter e sex como bloco da área Meta, das 18:00 às 19:15", async () => {
    const { treinos, ocorrencias } = await agenda(dono, SEMANA);
    expect(treinos.map((t) => [t.dataOriginal, t.titulo])).toEqual([
      ["2026-12-07", "Treino A · Empurrar"],
      ["2026-12-08", "Treino B · Pernas"],
      ["2026-12-11", "Treino C · Puxar"],
    ]);
    for (const t of treinos) {
      expect(t.areaId).toBe("meta");
      expect(t.origem).toBe("treino");
      expect(t.diaInteiro).toBe(false);
      // 18:00 e 19:15 em São Paulo (UTC-3).
      expect(t.inicio.toISOString().slice(11, 16)).toBe("21:00");
      expect(t.fim.toISOString().slice(11, 16)).toBe("22:15");
    }
    // O treino não entra na lista dos compromissos nem nas horas por área de antes.
    expect(ocorrencias.some((o) => o.areaId === "meta")).toBe(false);
  });

  it("quarta, quinta, sábado e domingo não têm treino", async () => {
    const dias = (await agenda(dono, SEMANA)).treinos.map((t) => t.dataOriginal);
    for (const dia of ["2026-12-09", "2026-12-10", "2026-12-12", "2026-12-13"]) {
      expect(dias).not.toContain(dia);
    }
  });

  it("refeições não aparecem na Agenda", async () => {
    const { treinos, ocorrencias } = await agenda(dono, SEMANA);
    const titulos = [...treinos, ...ocorrencias].map((o) => o.titulo.toLowerCase());
    const refeicao = /caf[eé] da manh|almo[cç]o|jantar|lanche|pr[eé] treino/;
    expect(titulos.some((t) => refeicao.test(t))).toBe(false);
  });

  it("quem não é dono não vê o treino, mesmo com o plano gravado", async () => {
    expect((await agenda(fora, SEMANA)).treinos).toEqual([]);
  });

  it("sem OWNER_EMAILS definido ninguém vê o treino", async () => {
    delete process.env.OWNER_EMAILS;
    try {
      expect((await agenda(dono, SEMANA)).treinos).toEqual([]);
    } finally {
      process.env.OWNER_EMAILS = `${DONO},${NOVO}`;
    }
  });

  it("dono sem plano gravado não tem bloco, e ler a Agenda não semeia", async () => {
    expect((await agenda(novo, SEMANA)).treinos).toEqual([]);
    const gravados = await db().select().from(metaTreinos).where(eq(metaTreinos.userId, novo));
    expect(gravados).toEqual([]);
  });
});
