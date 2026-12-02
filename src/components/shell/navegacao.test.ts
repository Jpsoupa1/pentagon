import { describe, expect, it } from "vitest";
import {
  destinosDaPilula,
  HREF_ASSISTENTE,
  itensDaLateral,
  menuDe,
  restoDoMenu,
} from "./navegacao";

describe("menuDe", () => {
  it("o dono vê Plano no lugar de Estudos e Trilhas, e continua com Cards", () => {
    const rotulos = menuDe(true).map((i) => i.rotulo);
    expect(rotulos).toContain("Plano");
    expect(rotulos).toContain("Cards");
    expect(rotulos).not.toContain("Estudos");
    expect(rotulos).not.toContain("Trilhas");
  });

  it("quem não é dono mantém o menu atual: Estudos e Trilhas, sem Plano", () => {
    const rotulos = menuDe(false).map((i) => i.rotulo);
    expect(rotulos).toContain("Estudos");
    expect(rotulos).toContain("Trilhas");
    expect(rotulos).toContain("Cards");
    expect(rotulos).not.toContain("Plano");
    expect(menuDe(false).some((i) => i.href === "/plano")).toBe(false);
  });

  it("a Meta aparece só para o dono", () => {
    expect(menuDe(true).some((i) => i.href === "/meta" && i.area === "meta")).toBe(true);
    expect(menuDe(false).some((i) => i.href === "/meta")).toBe(false);
  });
});

describe("podeMeta separado do dono", () => {
  it("dono sem podeMeta (OWNER_EMAILS não definido) não vê a Meta e mantém o resto do menu", () => {
    const hrefs = (lista: { href: string }[]) => lista.map((i) => i.href);
    expect(hrefs(menuDe(true, false))).not.toContain("/meta");
    expect(hrefs(itensDaLateral(true, false))).not.toContain("/meta");
    expect(hrefs(destinosDaPilula(true, false))).toEqual(["/", "/agenda", "/plano"]);
    expect(hrefs(restoDoMenu(true, false))).not.toContain("/meta");
    expect(hrefs(menuDe(true, false))).toEqual(hrefs(menuDe(true)).filter((h) => h !== "/meta"));
  });
});

describe("pílula do celular", () => {
  it("o dono tem Hoje, Agenda, Meta e Plano", () => {
    expect(destinosDaPilula(true).map((i) => i.rotulo)).toEqual([
      "Hoje",
      "Agenda",
      "Meta",
      "Plano",
    ]);
  });

  it("quem não é dono tem Hoje, Agenda e Estudos, sem Meta", () => {
    expect(destinosDaPilula(false).map((i) => i.rotulo)).toEqual(["Hoje", "Agenda", "Estudos"]);
  });

  it.each([true, false])(
    "nenhum destino some (dono=%s): pílula, Mais e microfone cobrem o menu",
    (dono) => {
      const todos = menuDe(dono)
        .map((i) => i.href)
        .sort();
      const cobertos = [
        ...destinosDaPilula(dono).map((i) => i.href),
        ...restoDoMenu(dono).map((i) => i.href),
        HREF_ASSISTENTE,
      ].sort();
      expect(cobertos).toEqual(todos);
    },
  );

  it("o Mais não repete a pílula nem o assistente", () => {
    const resto = restoDoMenu(true).map((i) => i.href);
    expect(resto).not.toContain("/");
    expect(resto).not.toContain("/meta");
    expect(resto).not.toContain(HREF_ASSISTENTE);
    expect(resto).toContain("/cards");
    expect(resto).toContain("/ajustes");
  });
});

describe("barra lateral", () => {
  it("lista o menu inteiro menos o assistente, que vai no rodapé", () => {
    const hrefs = itensDaLateral(true).map((i) => i.href);
    expect(hrefs).toContain("/meta");
    expect(hrefs).toContain("/plano");
    expect(hrefs).not.toContain(HREF_ASSISTENTE);
  });
});
