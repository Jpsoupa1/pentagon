import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COR_DA_BARRA } from "../lib/aparencia";

const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const vidro = readFileSync(new URL("./vidro.css", import.meta.url), "utf8");

// Conteúdo entre os marcadores "nome:inicio" e "nome:fim", sem o nome do tema nos seletores.
function bloco(nome: string) {
  const m = css.match(new RegExp(`/\\* ${nome}:inicio \\*/([\\s\\S]*?)/\\* ${nome}:fim \\*/`));
  if (!m) throw new Error(`Bloco ${nome} não encontrado em tokens.css`);
  return m[1]
    .replace(/data-tema="(escuro|auto)"/g, 'data-tema="X"')
    .replace(/\s+/g, " ")
    .trim();
}

// Variáveis declaradas no corpo de uma regra (primeira ocorrência do seletor).
function variaveis(corpo: string) {
  const mapa = new Map<string, string>();
  for (const [, nome, valor] of corpo.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) {
    if (!mapa.has(nome)) mapa.set(nome, valor.trim());
  }
  return mapa;
}

function regra(seletor: string, texto = css) {
  const i = texto.indexOf(`${seletor} {`);
  if (i < 0) throw new Error(`Regra ${seletor} não encontrada`);
  return texto.slice(i, texto.indexOf("\n}", i));
}

const claro = variaveis(regra(":root"));
const escuro = variaveis(regra(':root[data-tema="escuro"]'));

const luminancia = (hex: string) => {
  const c = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contraste = (a: string, b: string) => {
  const [x, y] = [luminancia(a), luminancia(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

// Cor rgba(r, g, b, a) composta sobre um fundo opaco em hex: o que o olho vê de uma camada translúcida.
const compor = (rgba: string, fundo: string) => {
  const m = rgba.match(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/);
  if (!m) throw new Error(`Não é rgba: ${rgba}`);
  const alfa = Number(m[4]);
  const canais = [1, 2, 3].map((i) => {
    const sobre = parseInt(fundo.slice(2 * i - 1, 2 * i + 1), 16);
    return Math.round(Number(m[i]) * alfa + sobre * (1 - alfa));
  });
  return `#${canais.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
};

const AREAS = ["aulas", "provas", "estudos", "estagio", "meta", "lembretes"];

const tokensDoPedido = [
  "--bg",
  "--cell",
  "--label",
  "--label-2",
  "--label-3",
  "--sep",
  "--fill",
  "--switch-off",
  "--sel",
  "--thumb",
  "--hero",
  "--tint",
  "--glass",
  "--glass-rim",
  "--glass-sheen",
  "--glass-shadow",
  "--aulas",
  "--aulas-txt",
  "--provas",
  "--provas-txt",
  "--estudos",
  "--estudos-txt",
  "--estagio",
  "--estagio-txt",
  "--meta",
  "--meta-txt",
  "--lembretes",
  "--lembretes-txt",
  "--agua",
];

describe("tokens.css", () => {
  it("os blocos escuros do tema manual e do automático são iguais", () => {
    expect(bloco("auto")).toBe(bloco("escuro"));
  });

  it("os dois temas definem todos os tokens do Pentagon Glass", () => {
    for (const nome of tokensDoPedido) {
      expect(claro.has(nome), `claro sem ${nome}`).toBe(true);
      expect(escuro.has(nome), `escuro sem ${nome}`).toBe(true);
    }
  });

  it("o fundo de cada tema é o do pedido (e o da theme-color)", () => {
    expect(claro.get("--bg")).toBe("#f2f2f7");
    expect(escuro.get("--bg")).toBe("#000000");
    expect(COR_DA_BARRA.claro.toLowerCase()).toBe(claro.get("--bg"));
    expect(COR_DA_BARRA.escuro.toLowerCase()).toBe(escuro.get("--bg"));
  });

  it("tem um destaque para cada cor de Ajustes e nenhum roxo", () => {
    for (const d of ["azul", "verde", "laranja", "grafite"]) {
      expect(css, `claro sem ${d}`).toContain(`[data-destaque="${d}"]`);
      expect(css, `escuro sem ${d}`).toContain(`:root[data-tema="escuro"][data-destaque="${d}"]`);
    }
    expect(css).not.toContain('data-destaque="roxo"');
  });

  it("o grafite usa --label como destaque", () => {
    expect(regra('[data-destaque="grafite"]')).toContain("--tint: var(--label)");
  });

  it("não depende de data-movimento", () => {
    expect(css).not.toContain("data-movimento");
    expect(vidro).not.toContain("data-movimento");
  });

  it("a fonte do sistema vem antes da Inter, que fica de reserva", () => {
    const fonte = claro.get("--font") ?? "";
    expect(fonte.indexOf("-apple-system")).toBeGreaterThanOrEqual(0);
    expect(fonte.indexOf("-apple-system")).toBeLessThan(fonte.indexOf("var(--font-inter)"));
    expect(claro.get("--font-num")).toContain("ui-rounded");
  });

  describe.each([
    ["claro", claro],
    ["escuro", escuro],
  ])("contraste no tema %s", (nome, tema) => {
    it("--label-2 passa 4,5:1 sobre --bg e sobre --cell", () => {
      const cor = tema.get("--label-2")!;
      expect(contraste(cor, tema.get("--bg")!)).toBeGreaterThanOrEqual(4.5);
      expect(contraste(cor, tema.get("--cell")!)).toBeGreaterThanOrEqual(4.5);
    });

    it("o destaque azul padrão passa em texto (--tint-txt) e em botão (--tint-fill com --on-tint)", () => {
      const bg = tema.get("--bg")!;
      expect(contraste(tema.get("--tint-txt")!, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contraste(tema.get("--tint-txt")!, tema.get("--cell")!)).toBeGreaterThanOrEqual(4.5);
      expect(contraste(tema.get("--tint-fill")!, tema.get("--on-tint")!)).toBeGreaterThanOrEqual(
        4.5,
      );
    });

    it("o texto da aba ativa (--tint-txt) passa 4,5:1 sobre a pílula --sel composta em --bg", () => {
      const pilula = compor(tema.get("--sel")!, tema.get("--bg")!);
      expect(contraste(tema.get("--tint-txt")!, pilula)).toBeGreaterThanOrEqual(4.5);
    });

    it.each(["azul", "verde", "laranja", "grafite"])(
      "o item ativo da barra lateral (%s) passa 4,5:1 sobre a pílula --sel no vidro, mesmo com --cell por trás",
      (destaque) => {
        const escopo =
          nome === "claro"
            ? `[data-destaque="${destaque}"]`
            : `:root[data-tema="escuro"] [data-destaque="${destaque}"]`;
        const txt = variaveis(regra(escopo)).get("--tint-txt")!;
        const cor = txt.startsWith("var(") ? tema.get("--label")! : txt;
        // Pior caso: o vidro da lateral (--glass) sobre uma célula sólida, e a pílula sobre o vidro.
        const vidro = compor(tema.get("--glass")!, tema.get("--cell")!);
        const pilula = compor(tema.get("--sel")!, vidro);
        expect(contraste(cor, pilula), `sobre ${pilula}`).toBeGreaterThanOrEqual(4.5);
      },
    );

    it("o chevron decorativo (--seta) passa 3:1 sobre --cell", () => {
      const seta = tema.get("--seta") ?? claro.get("--seta")!;
      expect(contraste(seta, tema.get("--cell")!)).toBeGreaterThanOrEqual(3);
    });

    it.each(["azul", "verde", "laranja", "grafite"])(
      "o destaque %s passa 4,5:1 em texto sobre --bg, --cell e a pílula --sel",
      (destaque) => {
        const escopo =
          nome === "claro"
            ? `[data-destaque="${destaque}"]`
            : `:root[data-tema="escuro"] [data-destaque="${destaque}"]`;
        // O azul e o grafite herdam do tema; os outros trazem o --tint-txt no próprio escopo.
        const txt = variaveis(regra(escopo)).get("--tint-txt")!;
        const cor = txt.startsWith("var(") ? tema.get("--label")! : txt;
        const pilula = compor(tema.get("--sel")!, tema.get("--bg")!);
        expect(contraste(cor, tema.get("--bg")!), "sobre --bg").toBeGreaterThanOrEqual(4.5);
        expect(contraste(cor, tema.get("--cell")!), "sobre --cell").toBeGreaterThanOrEqual(4.5);
        expect(contraste(cor, pilula), "sobre --sel").toBeGreaterThanOrEqual(4.5);
      },
    );

    it("o texto da linha de prova selecionada (--label) passa 4,5:1 sobre --sel composta em --cell", () => {
      const linha = compor(tema.get("--sel")!, tema.get("--cell")!);
      expect(contraste(tema.get("--label")!, linha)).toBeGreaterThanOrEqual(4.5);
    });

    it("o texto dos chips de opção (--label) passa 4,5:1 sobre --fill e --sel compostos em --bg e --cell", () => {
      for (const fundo of ["--bg", "--cell"]) {
        for (const camada of ["--fill", "--sel"]) {
          const chip = compor(tema.get(camada)!, tema.get(fundo)!);
          expect(
            contraste(tema.get("--label")!, chip),
            `${camada} sobre ${fundo}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    });

    it("o ícone branco sobre --cinza-icone passa 3:1", () => {
      expect(contraste("#ffffff", claro.get("--cinza-icone")!)).toBeGreaterThanOrEqual(3);
      expect(escuro.has("--cinza-icone"), "o escuro herda o do :root").toBe(false);
    });

    it("toda cor de área em texto (-txt) passa 4,5:1 sobre --bg e sobre --cell", () => {
      for (const area of AREAS) {
        const cor = tema.get(`--${area}-txt`)!;
        expect(contraste(cor, tema.get("--bg")!), `${area} sobre --bg`).toBeGreaterThanOrEqual(4.5);
        expect(contraste(cor, tema.get("--cell")!), `${area} sobre --cell`).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    });
  });

  it("o rótulo do eixo inativo do pentágono passa 4,5:1 sobre o fundo do cartão, sem opacity", () => {
    const cartao = readFileSync(
      new URL("../components/telas/hoje/CartaoPentagono.module.css", import.meta.url),
      "utf8",
    );
    const corpo = regra(".rotuloInativo", cartao);
    expect(corpo).not.toContain("opacity");
    const cor = corpo.match(/fill:\s*(#[0-9a-f]{6})/i)?.[1];
    expect(cor).toBeDefined();
    // --hero, o centro clareado pelo gradiente do cartão e o cinza das células escuras
    for (const fundo of ["#0b0b0f", "#141416", "#1c1c1e"]) {
      expect(contraste(cor!, fundo), `sobre ${fundo}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("o fallback e a redução de transparência do vidro existem", () => {
    expect(vidro).toContain("@supports not (");
    expect(vidro).toContain("@media (prefers-reduced-transparency: reduce)");
    expect(regra("@media (prefers-reduced-transparency: reduce)", vidro)).toContain(
      "background: var(--cell)",
    );
  });

  it("a redução de movimento deixa só o fade", () => {
    const reduzido = vidro.slice(vidro.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduzido).toContain("animation: fade");
    expect(reduzido).toContain("transform: none");
  });

  it("o vidro tem as três receitas do pedido e nenhuma sombra colorida", () => {
    for (const classe of [".glass,", ".glass--on-dark {", ".glass-tinted {"]) {
      expect(vidro).toContain(classe);
    }
    expect(vidro).not.toMatch(/box-shadow:[^;]*var\(--tint/);
    expect(css).toContain("--destaque-sombra: transparent");
  });
});
