import { expect, test, type APIRequestContext } from "@playwright/test";

// O theme-color vem montado no servidor (generateViewport) pela aparência do dono. Os testes leem o
// HTML da resposta, antes de qualquer script do cliente, e não o DOM depois da hidratação.

const CLARO = "#F2F2F7";
const ESCURO = "#000000";

/** As metas theme-color do HTML cru, na ordem em que aparecem. */
function metasDaBarra(html: string) {
  return [...html.matchAll(/<meta\s+name="theme-color"[^>]*>/g)].map((m) => ({
    cor: m[0].match(/content="([^"]*)"/)?.[1],
    media: m[0].match(/media="([^"]*)"/)?.[1],
  }));
}

async function htmlDe(request: APIRequestContext, caminho: string) {
  const resposta = await request.get(caminho);
  expect(resposta.ok()).toBe(true);
  return resposta.text();
}

async function definirTema(request: APIRequestContext, tema: "auto" | "claro" | "escuro") {
  const resposta = await request.patch("/api/ajustes", { data: { tema } });
  expect(resposta.ok()).toBe(true);
}

test.describe("Tema: theme-color no HTML do servidor", () => {
  test.afterEach(async ({ request }) => {
    await definirTema(request, "auto");
  });

  test("Tema Escuro com o aparelho no claro: o HTML já traz só a cor escura", async ({
    browser,
  }) => {
    // O contexto herda a sessão do projeto; o aparelho claro prova que a cor não vem do media.
    const contexto = await browser.newContext({
      colorScheme: "light",
      storageState: "e2e/.auth/estado.json",
    });
    try {
      await definirTema(contexto.request, "escuro");
      for (const caminho of ["/", "/agenda", "/ajustes"]) {
        const metas = metasDaBarra(await htmlDe(contexto.request, caminho));
        expect(metas, caminho).toEqual([{ cor: ESCURO, media: undefined }]);
      }
    } finally {
      await contexto.close();
    }
  });

  test("Tema Claro: o HTML traz só a cor clara, sem media", async ({ request }) => {
    await definirTema(request, "claro");
    expect(metasDaBarra(await htmlDe(request, "/"))).toEqual([{ cor: CLARO, media: undefined }]);
  });

  test("Tema Automático: uma cor por esquema do aparelho", async ({ request }) => {
    await definirTema(request, "auto");
    expect(metasDaBarra(await htmlDe(request, "/"))).toEqual([
      { cor: CLARO, media: "(prefers-color-scheme: light)" },
      { cor: ESCURO, media: "(prefers-color-scheme: dark)" },
    ]);
  });

  test("Sem sessão, mesmo com o dono em Escuro: a página de login usa as duas cores por media", async ({
    browser,
    request,
  }) => {
    await definirTema(request, "escuro");
    const anonimo = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    try {
      const metas = metasDaBarra(await htmlDe(anonimo.request, "/login"));
      expect(metas.map((m) => m.media)).toEqual([
        "(prefers-color-scheme: light)",
        "(prefers-color-scheme: dark)",
      ]);
    } finally {
      await anonimo.close();
    }
  });

  test("Trocar o tema em Ajustes muda a barra sem recarregar", async ({ page }) => {
    await page.goto("/ajustes");
    let recarregou = false;
    page.on("load", () => (recarregou = true));
    const salvou = page.waitForResponse(
      (r) => r.url().endsWith("/api/ajustes") && r.request().method() === "PATCH",
    );
    await page.getByRole("radio", { name: "Escuro" }).click();
    expect((await salvou).ok()).toBe(true);
    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((m) =>
            m.content.toUpperCase(),
          ),
        ),
      )
      .toEqual(expect.arrayContaining(["#000000"]));
    const cores = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((m) =>
        m.content.toUpperCase(),
      ),
    );
    expect(new Set(cores)).toEqual(new Set([ESCURO]));
    expect(recarregou).toBe(false);
  });
});
