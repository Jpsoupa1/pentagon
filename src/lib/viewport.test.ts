import { describe, expect, it } from "vitest";
import { COR_DA_BARRA } from "./aparencia";
import { viewportDoTema } from "./viewport";

describe("viewportDoTema", () => {
  it.each(["auto", "claro", "escuro"] as const)("%s: trava a escala em 1 e proíbe o zoom", (t) => {
    const v = viewportDoTema(t);
    expect(v.initialScale).toBe(1);
    expect(v.maximumScale).toBe(1);
    expect(v.userScalable).toBe(false);
    expect(v.viewportFit).toBe("cover");
  });

  it("automático: uma cor por esquema do aparelho", () => {
    expect(viewportDoTema("auto").themeColor).toEqual([
      { media: "(prefers-color-scheme: light)", color: "#F2F2F7" },
      { media: "(prefers-color-scheme: dark)", color: "#000000" },
    ]);
  });

  it("claro e escuro: uma cor só, a do tema, sem media", () => {
    expect(viewportDoTema("claro").themeColor).toBe(COR_DA_BARRA.claro);
    expect(viewportDoTema("escuro").themeColor).toBe(COR_DA_BARRA.escuro);
  });

  it("as cores da barra são o --bg de cada tema", () => {
    expect(COR_DA_BARRA).toEqual({ claro: "#F2F2F7", escuro: "#000000" });
  });
});
