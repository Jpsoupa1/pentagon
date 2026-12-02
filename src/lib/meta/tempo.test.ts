import { describe, expect, it } from "vitest";
import { diaCivil, diaDaSemana, ehTercaDeManha, semanaDaMeta } from "./tempo";

describe("diaCivil", () => {
  it("troca o dia à 0h de São Paulo, não à 0h de UTC", () => {
    // 23h59 em São Paulo ainda é dia 1; 0h00 já é dia 2.
    expect(diaCivil(new Date("2026-12-02T02:59:00Z"))).toBe("2026-12-01");
    expect(diaCivil(new Date("2026-12-02T03:00:00Z"))).toBe("2026-12-02");
  });

  it("não depende do fuso do aparelho: 0h de UTC ainda é o dia anterior em São Paulo", () => {
    expect(diaCivil(new Date("2026-12-02T00:00:00Z"))).toBe("2026-12-01");
  });

  it("aceita outro fuso quando pedido", () => {
    expect(diaCivil(new Date("2026-12-02T03:00:00Z"), "UTC")).toBe("2026-12-02");
    expect(diaCivil(new Date("2026-12-01T23:30:00Z"), "Asia/Tokyo")).toBe("2026-12-02");
  });
});

describe("diaDaSemana", () => {
  it("devolve 0 para domingo e 6 para sábado", () => {
    expect(diaDaSemana("2026-12-06")).toBe(0);
    expect(diaDaSemana("2026-12-01")).toBe(2);
    expect(diaDaSemana("2026-12-05")).toBe(6);
  });
});

describe("semanaDaMeta", () => {
  it("semana 1 vai de 01/12 a 07/12", () => {
    expect(semanaDaMeta("2026-12-01")).toBe(1);
    expect(semanaDaMeta("2026-12-07")).toBe(1);
  });

  it("semana 2 começa em 08/12", () => {
    expect(semanaDaMeta("2026-12-08")).toBe(2);
    expect(semanaDaMeta("2026-12-14")).toBe(2);
    expect(semanaDaMeta("2026-12-15")).toBe(3);
  });

  it("antes do início devolve 0", () => {
    expect(semanaDaMeta("2026-11-30")).toBe(0);
    expect(semanaDaMeta("2026-11-24")).toBe(0);
  });

  it("aceita outro início", () => {
    expect(semanaDaMeta("2027-01-11", "2027-01-04")).toBe(2);
  });
});

describe("ehTercaDeManha", () => {
  // 2026-12-08 é terça. São Paulo está 3 h atrás de UTC.
  it("vale na terça até 11h59 em São Paulo", () => {
    expect(ehTercaDeManha(new Date("2026-12-08T09:00:00Z"))).toBe(true); // 06h00
    expect(ehTercaDeManha(new Date("2026-12-08T14:59:00Z"))).toBe(true); // 11h59
  });

  it("não vale a partir do meio-dia nem em outro dia da semana", () => {
    expect(ehTercaDeManha(new Date("2026-12-08T15:00:00Z"))).toBe(false); // 12h00
    expect(ehTercaDeManha(new Date("2026-12-09T13:00:00Z"))).toBe(false); // quarta de manhã
    expect(ehTercaDeManha(new Date("2026-12-07T13:00:00Z"))).toBe(false); // segunda de manhã
  });

  it("usa o dia civil de São Paulo, não o de UTC", () => {
    // Terça 00h30 em UTC ainda é segunda 21h30 em São Paulo.
    expect(ehTercaDeManha(new Date("2026-12-08T00:30:00Z"))).toBe(false);
    // Quarta 01h00 em UTC já é terça 22h00 em São Paulo, mas à noite.
    expect(ehTercaDeManha(new Date("2026-12-09T01:00:00Z"))).toBe(false);
  });
});
