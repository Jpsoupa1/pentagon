import { describe, expect, it } from "vitest";
import {
  agruparPorPeriodo,
  periodoDoHorario,
  periodoDoInstante,
  periodoDosMinutos,
} from "./lembretes-periodo";

describe("periodoDoHorario", () => {
  it.each([
    ["00:00", "manha"],
    ["11:59", "manha"],
    ["12:00", "tarde"],
    ["17:59", "tarde"],
    ["18:00", "noite"],
    ["23:59", "noite"],
  ])("%s cai em %s", (hm, esperado) => {
    expect(periodoDoHorario(hm)).toBe(esperado);
  });

  it("os limites em minutos batem com os de horário", () => {
    expect(periodoDosMinutos(11 * 60 + 59)).toBe("manha");
    expect(periodoDosMinutos(12 * 60)).toBe("tarde");
  });
});

describe("periodoDoInstante", () => {
  // 14h30 UTC é 11h30 em São Paulo (manhã) mas ainda 14h30 em UTC (tarde).
  const instante = new Date("2026-12-03T14:30:00Z");

  it("usa o fuso do dono, não o do servidor", () => {
    expect(periodoDoInstante(instante, "America/Sao_Paulo")).toBe("manha");
    expect(periodoDoInstante(instante, "UTC")).toBe("tarde");
  });

  it("depois das 18h no relógio do dono é noite, mesmo já sendo outro dia em UTC", () => {
    // 01h00 UTC de 4/12 é 22h00 de 3/12 em São Paulo.
    expect(periodoDoInstante(new Date("2026-12-04T01:00:00Z"), "America/Sao_Paulo")).toBe("noite");
  });
});

describe("agruparPorPeriodo", () => {
  it("mantém a ordem Manhã, Tarde, Noite e preserva a ordem dos itens em cada grupo", () => {
    const itens = [{ hm: "18:30" }, { hm: "06:45" }, { hm: "16:00" }, { hm: "06:30" }];
    const grupos = agruparPorPeriodo(itens, (i) => periodoDoHorario(i.hm));
    expect(grupos.map((g) => g.titulo)).toEqual(["Manhã", "Tarde", "Noite"]);
    expect(grupos.map((g) => g.itens.map((i) => i.hm))).toEqual([
      ["06:45", "06:30"],
      ["16:00"],
      ["18:30"],
    ]);
  });

  it("sem itens devolve os três grupos vazios", () => {
    const grupos = agruparPorPeriodo<{ hm: string }>([], (i) => periodoDoHorario(i.hm));
    expect(grupos.map((g) => g.itens.length)).toEqual([0, 0, 0]);
  });
});
