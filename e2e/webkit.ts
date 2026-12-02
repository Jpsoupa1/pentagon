import type { Page } from "@playwright/test";

/**
 * O WebKit headless do Playwright pinta o backdrop-filter na CPU e, em Hoje (muitas camadas de
 * vidro, a 3x), leva segundos por quadro: o requestAnimationFrame quase não dispara e folhas e
 * barras que se movem nunca ficam "stable" para o clique. Sem o desfoque o fluxo é o mesmo; o vidro
 * continua coberto pelo Chromium e pelas capturas de tela (mesma decisão do e2e/app.spec.ts).
 */
export async function semDesfoqueNoWebKit(page: Page, browserName: string) {
  if (browserName !== "webkit") return;
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const estilo = document.createElement("style");
      estilo.textContent =
        "*{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}";
      document.head.append(estilo);
    });
  });
}
