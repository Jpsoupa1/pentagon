import { describe, expect, it } from "vitest";
import { paraUtc } from "@/lib/tempo";
import { avisosDaMeta, listaEmTexto, type EntradaMeta } from "./planejar-meta";

const fuso = "America/Sao_Paulo";
// Segunda 07/12/2026 (a pesagem é na terça 08/12).
const SEGUNDA = "2026-12-07";
const TERCA = "2026-12-08";
const agora = paraUtc(SEGUNDA, "05:00", fuso);

const PRE_TREINO = ["Whey protein", "Banana", "Aveia em flocos", "Pasta de amendoim"];
const base: EntradaMeta = {
  pesagem: { ativo: true, horario: "06:30" },
  creatina: { ativo: true, horario: "12:30" },
  refeicoes: [
    { id: "r1", nome: "Café da manhã", horario: "06:45", itens: ["Ovo"], ativo: true },
    { id: "r2", nome: "Almoço", horario: "12:30", itens: ["Arroz"], ativo: true },
    { id: "r3", nome: "Pré treino", horario: "16:00", itens: PRE_TREINO, ativo: true },
    { id: "r4", nome: "Jantar", horario: "22:15", itens: ["Frango"], ativo: true },
  ],
  treinos: [
    { id: "t1", nome: "Empurrar", diaSemana: 1, horario: "16:00", ativo: true },
    { id: "t2", nome: "Pernas", diaSemana: 2, horario: "16:00", ativo: true },
  ],
  refeicoesFeitas: new Set(),
  creatinaTomada: new Set(),
};
const planejar = (e: Partial<EntradaMeta> = {}, quando = agora) =>
  avisosDaMeta({ ...base, ...e }, SEGUNDA, quando, fuso);
const horas = (avisos: ReturnType<typeof planejar>) =>
  avisos.map((a) => [a.alvoId.split(":")[0], a.enviarEm.toISOString()]);

describe("avisos da Meta", () => {
  it("planeja as 48 h em horário de São Paulo, sem lembrete de água", () => {
    const avisos = planejar();
    expect(avisos.every((a) => a.alvoTipo === "meta" && a.url === "/meta")).toBe(true);
    expect(avisos.some((a) => /água|agua/i.test(a.titulo + a.corpo))).toBe(false);
    // Segunda a partir das 05:00: café, almoço, creatina, pré treino, treino e jantar; terça até 05:00 de quarta: tudo da terça.
    const segunda = avisos
      .filter((a) => a.ocorrencia === SEGUNDA)
      .map((a) => a.alvoId.split(":")[0]);
    expect(segunda.sort()).toEqual([
      "creatina",
      "refeicao",
      "refeicao",
      "refeicao",
      "refeicao",
      "treino",
    ]);
    const pre = avisos.find((a) => a.alvoId === `refeicao:r3:${SEGUNDA}`)!;
    expect(pre.enviarEm).toEqual(paraUtc(SEGUNDA, "16:00", fuso));
    expect(pre.enviarEm.toISOString()).toBe("2026-12-07T19:00:00.000Z");
  });

  it("escreve o texto do pré treino com os itens e o do treino com o nome", () => {
    const avisos = planejar();
    expect(avisos.find((a) => a.alvoId.startsWith("refeicao:r3"))!.titulo).toBe(
      "Pré treino agora: whey protein, banana, aveia em flocos e pasta de amendoim",
    );
    const treino = avisos.find((a) => a.alvoId === `treino:t1:${SEGUNDA}`)!;
    expect([treino.titulo, treino.corpo]).toEqual(["Treino às 16h00", "Empurrar"]);
    expect(listaEmTexto(["Ovo"])).toBe("ovo");
  });

  it("pesagem só na terça às 06:30", () => {
    const pesagens = planejar().filter((a) => a.alvoId.startsWith("pesagem"));
    expect(pesagens.map((a) => [a.alvoId, a.enviarEm.toISOString()])).toEqual([
      [`pesagem:${TERCA}`, "2026-12-08T09:30:00.000Z"],
    ]);
  });

  it("treino só no dia da semana dele", () => {
    const treinos = planejar().filter((a) => a.alvoId.startsWith("treino"));
    expect(treinos.map((a) => a.alvoId)).toEqual([`treino:t1:${SEGUNDA}`, `treino:t2:${TERCA}`]);
  });

  it("refeição marcada no dia não planeja; a de outro dia segue", () => {
    const avisos = planejar({ refeicoesFeitas: new Set([`${SEGUNDA}:r3`]) });
    const ids = avisos.map((a) => a.alvoId);
    expect(ids).not.toContain(`refeicao:r3:${SEGUNDA}`);
    expect(ids).toContain(`refeicao:r3:${TERCA}`);
  });

  it("creatina tomada no dia não planeja", () => {
    const ids = planejar({ creatinaTomada: new Set([SEGUNDA]) }).map((a) => a.alvoId);
    expect(ids).not.toContain(`creatina:${SEGUNDA}`);
    expect(ids).toContain(`creatina:${TERCA}`);
  });

  it("lembrete desligado não planeja", () => {
    const e = planejar({
      pesagem: { ativo: false, horario: "06:30" },
      creatina: { ativo: false, horario: "12:30" },
      refeicoes: base.refeicoes.map((r) => ({ ...r, ativo: false })),
      treinos: base.treinos.map((t) => ({ ...t, ativo: false })),
    });
    expect(e).toEqual([]);
  });

  it("usa o horário editado e ignora o que já passou", () => {
    const avisos = planejar(
      { creatina: { ativo: true, horario: "13:15" } },
      paraUtc(SEGUNDA, "13:00", fuso),
    );
    expect(horas(avisos.filter((a) => a.alvoId === `creatina:${SEGUNDA}`))[0][1]).toBe(
      paraUtc(SEGUNDA, "13:15", fuso).toISOString(),
    );
    // Às 13:00 o almoço das 12:30 já passou.
    expect(avisos.map((a) => a.alvoId)).not.toContain(`refeicao:r2:${SEGUNDA}`);
  });

  it("não passa de 48 h", () => {
    const fim = agora.getTime() + 48 * 60 * 60_000;
    expect(planejar().every((a) => a.enviarEm.getTime() <= fim)).toBe(true);
  });
});
