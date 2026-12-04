import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

// A Home do Pentagon Glass: cartão do pentágono, folha "Seu dia", "A seguir" e o notebook.

const CELULAR = { width: 390, height: 844 };
const NOTEBOOK = { width: 1440, height: 900 };

test.describe("Home do Pentagon Glass", () => {
  test("topo com título Hoje e o grupo de vidro: Lembretes e abrir Novo item", async ({ page }) => {
    await page.setViewportSize(CELULAR);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoje");
    const grupo = page.locator("header").getByRole("group");
    await expect(grupo.getByRole("link", { name: "Lembretes" })).toHaveAttribute(
      "href",
      "/lembretes",
    );
    await grupo.getByRole("button", { name: "Novo" }).click();
    await expect(page.getByRole("dialog", { name: "Novo item" })).toBeVisible();
  });

  test("cartão: porcentagem, resumo e SVG com cada área e valor no aria-label", async ({
    page,
  }) => {
    await page.setViewportSize(CELULAR);
    await page.goto("/");
    const cartao = page.getByRole("region", { name: "Seu dia" });
    await expect(cartao).toBeVisible();
    await expect(cartao).toContainText(/^Seu dia\s*\d{1,3}%/);

    const desenho = cartao.getByRole("img");
    const rotulo = (await desenho.getAttribute("aria-label")) ?? "";
    expect(rotulo).toMatch(/^Pentágono do dia: /);
    for (const area of ["Aulas", "Estágio", "Meta", "Estudos", "Provas"]) {
      expect(rotulo).toMatch(new RegExp(`${area} (\\d{1,3}%|inativo)`));
    }
    // Cinco pontos, um por eixo, e três pentágonos de grade.
    await expect(cartao.locator("svg circle")).toHaveCount(5);
    await expect(cartao.locator("svg polygon")).toHaveCount(4);
  });

  test("o cartão usa o --hero nos dois temas e só o botão tem vidro", async ({
    page,
    browserName,
  }) => {
    await page.setViewportSize(CELULAR);
    const fundo = async () =>
      page
        .getByRole("region", { name: "Seu dia" })
        .evaluate((el) => getComputedStyle(el).backgroundColor);
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    expect(await fundo()).toBe("rgb(11, 11, 15)");
    await page.emulateMedia({ colorScheme: "dark" });
    await page.reload();
    expect(await fundo()).toBe("rgb(20, 20, 22)");

    test.skip(browserName === "webkit", "o WebKit do teste zera o backdrop-filter");
    const desfoque = await page.getByRole("region", { name: "Seu dia" }).evaluate((el) => {
      const filtro = (e: Element) => {
        const c = getComputedStyle(e);
        return c.backdropFilter || c.getPropertyValue("-webkit-backdrop-filter");
      };
      return {
        cartao: filtro(el),
        botao: filtro(el.querySelector("button")!),
      };
    });
    expect(desfoque.cartao === "none" || desfoque.cartao === "").toBe(true);
    expect(desfoque.botao).not.toBe("none");
  });

  test("a folha Seu dia abre pelo botão e pelo cartão, lista as cinco áreas e fecha", async ({
    page,
  }) => {
    await page.setViewportSize(CELULAR);
    await page.goto("/");
    const cartao = page.getByRole("region", { name: "Seu dia" });
    await cartao.getByRole("button", { name: "Detalhes do dia" }).click();
    const folha = page.getByRole("dialog", { name: "Seu dia" });
    await expect(folha).toBeVisible();
    const linhas = folha.getByRole("listitem");
    await expect(linhas).toHaveCount(5);
    for (const [i, nome] of ["Aulas", "Estágio", "Meta", "Estudos", "Provas"].entries()) {
      await expect(linhas.nth(i)).toContainText(nome);
      await expect(linhas.nth(i)).toContainText(/\d{1,3}%|Inativo/);
    }
    await folha.getByRole("button", { name: "Fechar" }).click();
    await expect(folha).toBeHidden();

    // Tocar no cartão também abre; Esc fecha.
    await cartao.click({ position: { x: 40, y: 150 } });
    await expect(folha).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(folha).toBeHidden();
  });

  test("A seguir: cabeçalho com Agenda e a lista do resto do dia", async ({ page }) => {
    await page.setViewportSize(CELULAR);
    await page.goto("/");
    const secao = page.getByRole("region", { name: "A seguir" });
    await expect(secao.getByRole("heading", { name: "A seguir", level: 2 })).toBeVisible();
    await expect(secao.getByRole("link", { name: "Agenda" })).toHaveAttribute("href", "/agenda");
    // Com dados ou sem eles, a seção responde: linhas com horário ou o aviso de dia livre.
    const linhas = secao.getByRole("listitem");
    if ((await linhas.count()) > 0) {
      await expect(linhas.first()).toContainText(/Agora|\d{1,2}h\d{2}/);
    } else {
      await expect(secao).toContainText("Nada mais por hoje.");
    }
  });

  test("no celular não há células de resumo; no notebook há, com o pentágono à esquerda", async ({
    page,
  }) => {
    await page.setViewportSize(CELULAR);
    await page.goto("/");
    await expect(page.getByRole("list", { name: "Resumo do dia" })).toBeHidden();

    await page.setViewportSize(NOTEBOOK);
    await page.goto("/");
    const resumo = page.getByRole("list", { name: "Resumo do dia" });
    await expect(resumo).toBeVisible();
    await expect(resumo).toContainText("Provas");
    await expect(resumo).toContainText("Estudos");
    await expect(resumo).toContainText(/\d+ min/);

    const cartao = await page.getByRole("region", { name: "Seu dia" }).boundingBox();
    const seguir = await page.getByRole("region", { name: "A seguir" }).boundingBox();
    const celulas = await resumo.boundingBox();
    expect(cartao!.x).toBeLessThan(seguir!.x);
    expect(cartao!.width).toBeGreaterThan(seguir!.width);
    expect(celulas!.y).toBeGreaterThan(Math.max(cartao!.y + cartao!.height, seguir!.y) - 1);
  });

  test("a Home não tem o radar semanal antigo nem vidro de conteúdo", async ({ page }) => {
    await page.setViewportSize(CELULAR);
    await page.goto("/");
    await expect(page.getByText("Equilíbrio da semana")).toHaveCount(0);
    const antigos = await page.evaluate(
      () =>
        [...document.querySelectorAll("main *")].filter((el) =>
          /(^|\s)vidro-(fino|regular|espesso)(\s|$)/.test(
            typeof el.className === "string" ? el.className : "",
          ),
        ).length,
    );
    expect(antigos).toBe(0);
  });

  test("com redução de movimento a forma não anima", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(CELULAR);
    await page.goto("/");
    const animacao = await page
      .getByRole("region", { name: "Seu dia" })
      .locator("svg g")
      .first()
      .evaluate((g) => getComputedStyle(g).animationName);
    expect(animacao).toBe("none");
  });

  test("sem overflow lateral em 390, 820, 1024 e 1440", async ({ page }) => {
    for (const [width, height] of [
      [390, 844],
      [820, 1180],
      [1024, 768],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      await expect(page.getByRole("region", { name: "Seu dia" })).toBeVisible();
      const largura = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(largura, `rolagem lateral em ${width}`).toBeLessThanOrEqual(width);
    }
  });

  // Capturas para conferir com o mockup. Só rodam com CAPTURAS_T013=<pasta> (nunca no CI).
  test("capturas da Home por tamanho e tema", async ({ page, browserName }) => {
    const pasta = process.env.CAPTURAS_T013;
    test.skip(!pasta || browserName !== "chromium", "só sob demanda, no Chromium");
    mkdirSync(pasta!, { recursive: true });
    for (const tema of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" });
      for (const [width, height] of [
        [390, 844],
        [820, 1180],
        [1024, 768],
        [1440, 900],
      ]) {
        await page.setViewportSize({ width, height });
        await page.goto("/");
        await expect(page.getByRole("region", { name: "Seu dia" })).toBeVisible();
        // Espera o fade de entrada da página e a animação do cartão terminarem.
        await page.waitForTimeout(900);
        await page.screenshot({ path: `${pasta}/home-${width}-${tema}.png` });
      }
    }
  });
});
