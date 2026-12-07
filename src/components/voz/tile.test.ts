import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { areaIds } from "@/lib/dominio";
import { tileDaAcao } from "./tile";

describe("tileDaAcao", () => {
  it.each([
    ["refeicao", "check", "meta"],
    ["agua", "gota", "estagio"],
    ["carga", "halter", "pessoal"],
    ["peso", "meta", "meta"],
    ["treino", "meta", "meta"],
  ])("tipo %s vira o tile da Meta", (tipo, icone, area) => {
    expect(tileDaAcao({ tipo })).toEqual({ variante: tipo, meta: true, area, icone });
  });

  it.each([
    ["marcar_refeicao", "refeicao"],
    ["adicionar_agua", "agua"],
    ["registrar_carga", "carga"],
    ["registrar_peso", "peso"],
    ["marcar_treino", "treino"],
  ])("sem tipo da Meta, deriva pela ferramenta %s", (ferramenta, variante) => {
    const t = tileDaAcao({ tipo: "criado", ferramenta });
    expect(t.variante).toBe(variante);
    expect(t.meta).toBe(true);
  });

  it("o tipo vale mais que a ferramenta", () => {
    expect(tileDaAcao({ tipo: "agua", ferramenta: "registrar_peso" }).variante).toBe("agua");
  });

  it.each([
    ["aulas", "aulas"],
    ["provas", "provas"],
    ["estudos", "estudos"],
    ["estagio", "estagio"],
    ["pessoal", "lembretes"],
    ["meta", "meta"],
  ])("ação antiga da área %s ganha o ícone e a cor da área, sem botão da Meta", (areaId, icone) => {
    expect(tileDaAcao({ tipo: "criado", areaId })).toEqual({
      variante: "padrao",
      meta: false,
      area: areaId,
      icone,
    });
  });

  it.each([
    [{ tipo: "criado" }],
    [{ tipo: "apagado", ferramenta: "criar_lembrete", areaId: null }],
    [{ ferramenta: "toString" }],
    [{ tipo: "constructor" }],
    [{ tipo: "criado", areaId: "constructor" }],
    [{ tipo: "criado", areaId: "inexistente" }],
    [{}],
  ])("ação antiga %j sem área válida cai no lembrete, sem botão da Meta", (acao) => {
    expect(tileDaAcao(acao)).toEqual({
      variante: "padrao",
      meta: false,
      area: "pessoal",
      icone: "lembretes",
    });
  });

  it("a categoria vale mais que o tipo e a ferramenta", () => {
    const t = tileDaAcao({ categoria: "agua", tipo: "peso", ferramenta: "registrar_peso" });
    expect(t.variante).toBe("agua");
    expect(tileDaAcao({ categoria: null, tipo: "peso" }).variante).toBe("peso");
    expect(tileDaAcao({ categoria: "constructor", ferramenta: "adicionar_agua" }).variante).toBe(
      "agua",
    );
  });

  // Contrato com o servidor: ação como `visaoDaExecucao` devolve (tipo é o selo, não a categoria).
  it("uma ação real do servidor da Meta vira o tile certo e as outras ações ficam padrão", () => {
    const aguaDoServidor = {
      id: "a1",
      tipo: "alterado",
      status: "feita",
      areaId: "meta",
      titulo: "Água",
      campos: [{ rotulo: "Água do dia", antes: "1,25 L", depois: "1,75 L" }],
      conflitos: [],
      conflitoDecisao: null,
      categoria: "agua",
      ferramenta: "adicionar_agua",
      resumo: "Água: 1,25 para 1,75 L",
      href: "/meta",
    } as const;
    expect(tileDaAcao(aguaDoServidor)).toEqual({
      variante: "agua",
      meta: true,
      area: "estagio",
      icone: "gota",
    });
    const lembreteDoServidor = { tipo: "criado", categoria: null, ferramenta: null };
    expect(tileDaAcao(lembreteDoServidor)).toMatchObject({
      variante: "padrao",
      meta: false,
      icone: "lembretes",
    });
  });
});

// Contraste do ícone sobre o fundo do tile, nos dois temas. O CSS usa `--area-text` de fundo e
// `light-dark(claro, escuro)` de ícone; aqui o teste lê os dois pontos e confere 3:1 (ícone).
describe("contraste do ícone do tile", () => {
  const tokens = readFileSync(new URL("../../styles/tokens.css", import.meta.url), "utf8");
  const css = readFileSync(new URL("./ModoVoz.module.css", import.meta.url), "utf8");

  const corpo = (seletor: string) => {
    const i = tokens.indexOf(`${seletor} {`);
    return tokens.slice(i, tokens.indexOf("\n}", i));
  };
  const hex = (bloco: string, nome: string) =>
    bloco.match(new RegExp(`${nome}:\\s*(#[0-9a-fA-F]{6})`))![1];

  const luminancia = (cor: string) => {
    const c = [1, 3, 5]
      .map((i) => parseInt(cor.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const contraste = (a: string, b: string) => {
    const [x, y] = [luminancia(a), luminancia(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };

  const [, iconeClaro, iconeEscuro] = css.match(
    /\.tile \{[^}]*color: light-dark\((#\w+), (#\w+)\)/,
  )!;
  const expande = (c: string) =>
    c.length === 4 ? `#${[...c.slice(1)].map((d) => d + d).join("")}` : c;

  it("o fundo do tile é a variante -txt da área", () => {
    expect(css).toMatch(/\.tile \{[^}]*background: var\(--area-text\)/);
  });

  it.each([
    ["claro", ":root", iconeClaro],
    ["escuro", ':root[data-tema="escuro"]', iconeEscuro],
  ])("em toda área, no tema %s, o ícone passa 3:1", (_tema, seletor, icone) => {
    const bloco = corpo(seletor);
    for (const area of areaIds) {
      const token = area === "pessoal" ? "lembretes" : area;
      const fundo = hex(bloco, `--${token}-txt`);
      expect(contraste(expande(icone), fundo), `${area} sobre ${fundo}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("o check `ok` usa a mesma solução do tile: -txt de fundo e ícone que inverte com o tema", () => {
    expect(css).toMatch(/\.ok \{[^}]*background: var\(--meta-txt\)/);
    expect(css).toMatch(/\.ok \{[^}]*color: light-dark\(#fff, #000\)/);
  });

  it.each([
    ["claro", ":root", iconeClaro],
    ["escuro", ':root[data-tema="escuro"]', iconeEscuro],
  ])("o check `ok` passa 3:1 no tema %s", (_tema, seletor, icone) => {
    const fundo = hex(corpo(seletor), "--meta-txt");
    expect(contraste(expande(icone), fundo)).toBeGreaterThanOrEqual(3);
  });

  // Painel do assistente medido na verificação visual: #eeeeef no claro, --bg no escuro.
  it.each([
    ["claro", ":root", "#eeeeef"],
    ["escuro", ':root[data-tema="escuro"]', "#000000"],
  ])("o selo CRIADO passa 4,5:1 no tema %s", (_tema, seletor, painel) => {
    expect(css).toMatch(/\.tipo\[data-tipo="criado"\] \{\s*color: var\(--meta-txt\)/);
    expect(contraste(hex(corpo(seletor), "--meta-txt"), painel)).toBeGreaterThanOrEqual(4.5);
  });
});

// Quadrados de Ajustes: fundo na variante -txt da área (ou no cinza) e ícone que inverte com o tema.
describe("contraste do ícone dos quadrados de Ajustes", () => {
  const tokens = readFileSync(new URL("../../styles/tokens.css", import.meta.url), "utf8");
  const css = readFileSync(new URL("../telas/ajustes/Ajustes.module.css", import.meta.url), "utf8");
  const preferencias = readFileSync(new URL("../telas/Preferencias.tsx", import.meta.url), "utf8");

  const corpo = (seletor: string) => {
    const i = tokens.indexOf(`${seletor} {`);
    return tokens.slice(i, tokens.indexOf("\n}", i));
  };
  const hex = (bloco: string, nome: string) =>
    bloco.match(new RegExp(`${nome}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
  const luminancia = (cor: string) => {
    const c = [1, 3, 5]
      .map((i) => parseInt(cor.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const contraste = (a: string, b: string) => {
    const [x, y] = [luminancia(a), luminancia(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };

  const quadrado = css.match(/\.quadrado \{[^}]*\}/)![0];

  it("o fundo é a -txt da área (ou o cinza) e o ícone inverte com o tema, sem cor inline", () => {
    expect(quadrado).toContain("background: var(--area-text, var(--cinza-icone))");
    expect(quadrado).toContain("color: light-dark(#fff, #000)");
    expect(
      readFileSync(new URL("../telas/ajustes/IconeAjuste.tsx", import.meta.url), "utf8"),
    ).not.toMatch(/style=/);
  });

  const [, iconeClaro, iconeEscuro] = quadrado.match(/light-dark\((#\w+), (#\w+)\)/)!;
  const expande = (c: string) =>
    c.length === 4 ? `#${[...c.slice(1)].map((d) => d + d).join("")}` : c;

  it.each([
    ["claro", ":root", iconeClaro],
    ["escuro", ':root[data-tema="escuro"]', iconeEscuro],
  ])("toda área usada em Ajustes e o cinza passam 3:1 no tema %s", (_tema, seletor, icone) => {
    const bloco = corpo(seletor);
    const usadas = [...preferencias.matchAll(/area="(\w+)"|"(\w+)"\)\}/g)].map((m) => m[1] ?? m[2]);
    const tokensUsados = new Set(
      usadas.filter(
        (a) => a in { aulas: 1, provas: 1, estudos: 1, estagio: 1, pessoal: 1, meta: 1 },
      ),
    );
    expect(tokensUsados.size, "Ajustes usa mais de uma área").toBeGreaterThan(3);
    // O escuro herda o cinza do :root.
    const fundos = [
      ...[...tokensUsados].map((a) => hex(bloco, `--${a === "pessoal" ? "lembretes" : a}-txt`)),
      hex(corpo(":root"), "--cinza-icone"),
    ];
    for (const fundo of fundos) {
      expect(fundo).toBeDefined();
      expect(contraste(expande(icone), fundo!), `sobre ${fundo}`).toBeGreaterThanOrEqual(3);
    }
  });
});
