import type { Page } from "@playwright/test";

export type Tema = "claro" | "escuro";
export type Medida = { texto: string; cor: string; fundo: string; razao: number; tamanho: number };

/**
 * Mede, no navegador, o contraste de cada texto visível dentro de `raiz`: a cor do texto contra o
 * fundo composto pelos ancestrais (camadas translúcidas sobre o fundo opaco mais próximo, com
 * `--bg` do tema como último recurso). Não enxerga brilho de vidro nem gradiente: serve para os
 * tokens de texto, e o limite de 4,5:1 vale para o pior caso desses fundos.
 */
export async function medirTextos(page: Page, raiz = "body"): Promise<Medida[]> {
  return page.evaluate((seletorRaiz) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const rgba = (css: string): number[] => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "#000";
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const sobre = (topo: number[], base: number[]) => {
      const a = topo[3];
      return [0, 1, 2].map((i) => topo[i] * a + base[i] * (1 - a)).concat(1);
    };
    const luz = (c: number[]) => {
      const [r, g, b] = c.slice(0, 3).map((v) => {
        const x = v / 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const fundoDe = (el: Element) => {
      const camadas: number[][] = [];
      for (let e: Element | null = el; e; e = e.parentElement) {
        const c = rgba(getComputedStyle(e).backgroundColor);
        if (c[3] > 0) camadas.push(c);
        if (c[3] === 1) break;
      }
      let base = rgba(
        getComputedStyle(document.documentElement).getPropertyValue("--bg") || "#fff",
      );
      if (camadas.at(-1)?.[3] === 1) base = camadas.pop()!;
      return camadas.reduceRight((acc, c) => sobre(c, acc), base);
    };
    const saida: Medida[] = [];
    const raizEl = document.querySelector(seletorRaiz);
    if (!raizEl) return saida;
    const caminhante = document.createTreeWalker(raizEl, NodeFilter.SHOW_TEXT);
    for (let n = caminhante.nextNode(); n; n = caminhante.nextNode()) {
      const texto = n.textContent?.trim();
      const el = n.parentElement;
      if (!texto || !el) continue;
      if (["SCRIPT", "STYLE", "NOSCRIPT"].includes(el.tagName)) continue;
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const estilo = getComputedStyle(el);
      const fundo = fundoDe(el);
      const cor = sobre(rgba(estilo.color), fundo);
      const [a, b] = [luz(cor), luz(fundo)];
      const razao = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      saida.push({
        texto: texto.slice(0, 40),
        cor: cor.slice(0, 3).map(Math.round).join(","),
        fundo: fundo.slice(0, 3).map(Math.round).join(","),
        razao: Math.round(razao * 100) / 100,
        tamanho: parseFloat(estilo.fontSize),
      });
    }
    return saida;
  }, raiz);
}

/** Texto grande (WCAG): a partir de 24 px. Abaixo disso vale 4,5:1. */
export const minimoDe = (m: Medida) => (m.tamanho >= 24 ? 3 : 4.5);
