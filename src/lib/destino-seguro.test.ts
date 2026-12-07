import { describe, expect, it } from "vitest";
import { destinoSeguro } from "./destino-seguro";

describe("destinoSeguro", () => {
  it("aceita caminho interno, com query", () => {
    expect(destinoSeguro("/hoje")).toBe("/hoje");
    expect(destinoSeguro("/agenda?dia=2026-12-07")).toBe("/agenda?dia=2026-12-07");
  });

  it.each([
    ["URL absoluta", "https://evil.com"],
    ["protocolo relativo", "//evil.com"],
    ["barra invertida", "/\\evil.com"],
    ["ponto e barra dupla", "/.//evil.com"],
    ["ponto ponto e barra dupla", "/..//evil.com"],
    ["tabulação dentro do //", "/\t/evil.com"],
    ["acima de 2048 caracteres", "/" + "a".repeat(2048)],
    ["sem barra inicial", "evil.com"],
    ["quebra de linha", "/hoje\r\nLocation: https://evil.com"],
    ["vazio", ""],
    ["indefinido", undefined],
    ["lista (query repetida)", ["/hoje", "/agenda"]],
  ])("rejeita %s e cai em /", (_nome, entrada) => {
    expect(destinoSeguro(entrada)).toBe("/");
  });
});
