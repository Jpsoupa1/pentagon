import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { destaques } from "@/lib/aparencia";

const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

// Conteúdo entre os marcadores "nome:inicio" e "nome:fim", sem o nome do tema nos seletores.
function bloco(nome: string) {
  const m = css.match(new RegExp(`/\\* ${nome}:inicio \\*/([\\s\\S]*?)/\\* ${nome}:fim \\*/`));
  if (!m) throw new Error(`Bloco ${nome} não encontrado em tokens.css`);
  return m[1]
    .replace(/data-tema="(escuro|auto)"/g, 'data-tema="X"')
    .replace(/\s+/g, " ")
    .trim();
}

describe("tokens.css", () => {
  it("os blocos escuros do tema manual e do automático são iguais", () => {
    expect(bloco("auto")).toBe(bloco("escuro"));
  });

  it("tem um destaque para cada cor de Ajustes", () => {
    for (const d of destaques) expect(css).toContain(`[data-destaque="${d}"]`);
  });

  it("o fallback de vidro existe para quem não tem backdrop-filter", () => {
    const vidro = readFileSync(new URL("./vidro.css", import.meta.url), "utf8");
    expect(vidro).toContain("@supports not (");
    expect(vidro).toContain("var(--vidro-solido)");
  });
});
