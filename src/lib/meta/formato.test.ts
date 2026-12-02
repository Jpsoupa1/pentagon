import { describe, expect, it } from "vitest";
import {
  formatarData,
  formatarHora,
  formatarItem,
  formatarKcal,
  formatarKg,
  formatarLitros,
  formatarMacros,
  formatarRelogio,
} from "./formato";

describe("formatarKcal", () => {
  it("usa ponto de milhar", () => {
    expect(formatarKcal(2243)).toBe("2.243");
    expect(formatarKcal(1658)).toBe("1.658");
    expect(formatarKcal(1234567)).toBe("1.234.567");
  });

  it("não põe ponto abaixo de mil e arredonda", () => {
    expect(formatarKcal(999)).toBe("999");
    expect(formatarKcal(0)).toBe("0");
    expect(formatarKcal(754.6)).toBe("755");
  });

  it("mantém o sinal de valores negativos", () => {
    expect(formatarKcal(-1200)).toBe("-1.200");
  });
});

describe("formatarLitros", () => {
  it("usa vírgula e duas casas por padrão", () => {
    expect(formatarLitros(1750)).toBe("1,75");
    expect(formatarLitros(250)).toBe("0,25");
    expect(formatarLitros(0)).toBe("0,00");
    expect(formatarLitros(3500)).toBe("3,50");
  });

  it("aceita menos casas, como a meta de 3,5 L", () => {
    expect(formatarLitros(3500, 1)).toBe("3,5");
    expect(formatarLitros(3500, 0)).toBe("4");
    expect(formatarLitros(1750, 3)).toBe("1,750");
  });

  it("arredonda meio para cima sem erro de ponto flutuante", () => {
    expect(formatarLitros(1005)).toBe("1,01");
    expect(formatarLitros(10_000)).toBe("10,00");
  });
});

describe("formatarKg", () => {
  it("usa vírgula e tira os zeros à direita", () => {
    expect(formatarKg(64.5)).toBe("64,5");
    expect(formatarKg(60)).toBe("60");
    expect(formatarKg(62.5)).toBe("62,5");
    expect(formatarKg(22.25)).toBe("22,25");
    expect(formatarKg(70)).toBe("70");
  });

  it("zero e meio quilo", () => {
    expect(formatarKg(0)).toBe("0");
    expect(formatarKg(0.5)).toBe("0,5");
  });
});

describe("formatarRelogio", () => {
  it("mostra minutos e segundos com dois dígitos nos segundos", () => {
    expect(formatarRelogio(120)).toBe("2:00");
    expect(formatarRelogio(30)).toBe("0:30");
    expect(formatarRelogio(65)).toBe("1:05");
  });

  it("nunca mostra tempo negativo", () => {
    expect(formatarRelogio(-3)).toBe("0:00");
  });
});

describe("formatarMacros", () => {
  it("monta a linha da refeição", () => {
    expect(formatarMacros({ kcal: 755, proteinaG: 38, carboG: 95, gorduraG: 24 })).toBe(
      "755 kcal, P 38, C 95, G 24",
    );
  });

  it("arredonda os gramas e põe milhar nas kcal", () => {
    expect(formatarMacros({ kcal: 2243, proteinaG: 157.6, carboG: 278.4, gorduraG: 54.5 })).toBe(
      "2.243 kcal, P 158, C 278, G 55",
    );
  });
});

describe("formatarHora", () => {
  it("tira o zero da hora e usa h", () => {
    expect(formatarHora("06:45")).toBe("6h45");
    expect(formatarHora("16:00")).toBe("16h00");
    expect(formatarHora("17:20")).toBe("17h20");
  });
});

describe("formatarData", () => {
  it("devolve dia e mês, e o ano quando pedido", () => {
    expect(formatarData("2026-12-01")).toBe("01/12");
    expect(formatarData("2027-01-31", true)).toBe("31/01/2027");
  });
});

describe("formatarItem", () => {
  it("escreve a quantidade entre parênteses, sem depender de plural", () => {
    expect(formatarItem({ alimento: "Ovo mexido", quantidade: 3, unidade: "unidade" })).toBe(
      "Ovo mexido (3 un)",
    );
    expect(formatarItem({ alimento: "Arroz cozido", quantidade: 250, unidade: "g" })).toBe(
      "Arroz cozido (250 g)",
    );
    expect(formatarItem({ alimento: "Whey protein", quantidade: 1, unidade: "scoop" })).toBe(
      "Whey protein (1 scoop)",
    );
  });
});
