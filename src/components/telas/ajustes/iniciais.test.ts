import { describe, expect, it } from "vitest";
import { iniciais } from "./iniciais";

describe("iniciais do avatar", () => {
  it("usa a primeira e a última palavra do nome", () => {
    expect(iniciais("João Pedro Souza")).toBe("JS");
    expect(iniciais("ana lima")).toBe("AL");
  });
  it("com uma palavra, usa as duas primeiras letras", () => {
    expect(iniciais("Joana")).toBe("JO");
  });
  it("com e-mail, usa o começo antes do arroba", () => {
    expect(iniciais("maria.silva@exemplo.com")).toBe("MS");
  });
  it("sem nome, devolve um ponto de interrogação", () => {
    expect(iniciais("   ")).toBe("?");
    expect(iniciais("")).toBe("?");
  });
});
