import { expect, test, type Page } from "@playwright/test";
import { semDesfoqueNoWebKit } from "./webkit";

// A navegação do PWA: zoom travado, barra de abas do celular e modo imersão (celular e iPad).
// Os títulos que começam com "Barra de abas" ou "Imersão no celular" também rodam no projeto iphone.

test.beforeEach(async ({ page, browserName }) => {
  await semDesfoqueNoWebKit(page, browserName);
});

const CELULAR = { width: 390, height: 844 };
const IPAD_DEITADO = { width: 1024, height: 768 };

const barra = (page: Page) => page.locator("#barra-menu");
const abas = (page: Page) => page.getByRole("navigation", { name: "Principal" });
const botaoPentagon = (page: Page) => page.getByRole("button", { name: "Mostrar o menu" });
const doca = (page: Page) => page.getByRole("navigation", { name: "Menu recolhido" });

/** Espera a casca ficar pronta (depois do primeiro quadro), quando o movimento passa a valer. */
const casca = (page: Page) => page.locator("[data-pronto]");

async function rolarPara(page: Page, y: number) {
  await page.evaluate((alvo) => window.scrollTo(0, alvo), y);
}

/** A página precisa ter o que rolar: sem isso o teste de rolagem não prova nada. */
async function exigirPaginaLonga(page: Page) {
  const sobra = await page.evaluate(
    () => document.documentElement.scrollHeight - window.innerHeight,
  );
  expect(sobra, "a página de Hoje deveria rolar mais de 400 px").toBeGreaterThan(400);
}

async function abrirImersaoPeloMais(page: Page) {
  await page.getByRole("button", { name: "Mais" }).click();
  await page
    .getByRole("dialog", { name: "Mais" })
    .getByRole("button", { name: "Modo imersão" })
    .click();
}

test.describe("Zoom", () => {
  test.use({ viewport: CELULAR });

  test("Zoom: a escala continua 1 ao focar um campo do Novo item", async ({ page }) => {
    await page.goto("/");
    const viewport = page.locator('meta[name="viewport"]');
    await expect(viewport).toHaveAttribute("content", /maximum-scale=1/);
    await expect(viewport).toHaveAttribute("content", /user-scalable=no/);
    await expect(viewport).toHaveAttribute("content", /viewport-fit=cover/);

    await page.getByRole("button", { name: "Mais" }).click();
    await page
      .getByRole("dialog", { name: "Mais" })
      .getByRole("button", { name: "Novo item" })
      .click();
    const titulo = page.getByRole("dialog", { name: "Novo item" }).getByLabel("Título");
    await titulo.focus();
    await expect(titulo).toBeFocused();
    // O iOS só aproxima a tela se o campo tiver menos de 16 px.
    const tamanho = await titulo.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(tamanho).toBeGreaterThanOrEqual(16);
    expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).touchAction)).toBe(
      "manipulation",
    );
  });

  test("Zoom: os eventos de pinça do Safari são cancelados", async ({ page }) => {
    await page.goto("/");
    await casca(page).waitFor();
    const cancelados = await page.evaluate(() =>
      ["gesturestart", "gesturechange"].map((tipo) => {
        const evento = new Event(tipo, { cancelable: true });
        document.dispatchEvent(evento);
        return evento.defaultPrevented;
      }),
    );
    expect(cancelados).toEqual([true, true]);
  });
});

for (const largura of [375, 390]) {
  test(`Barra de abas: ${largura} px mostra os cinco nomes, rente ao rodapé e sem cobrir a página`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.goto("/");
    await expect(abas(page)).toBeVisible();

    const nomes = abas(page).locator("a, button");
    await expect(nomes).toHaveCount(5);
    const medidas = await nomes.evaluateAll((itens) =>
      itens.map((item) => {
        const rotulo = item.querySelector("span")!;
        const caixa = item.getBoundingClientRect();
        return {
          nome: rotulo.textContent,
          fonte: getComputedStyle(rotulo).fontSize,
          cortado: rotulo.scrollWidth > rotulo.clientWidth,
          // O nome cabe dentro do próprio item, sem vazar para o vizinho.
          cabe: rotulo.getBoundingClientRect().width <= caixa.width,
          altura: caixa.height,
        };
      }),
    );
    expect(medidas.map((m) => m.nome)).toEqual(["Hoje", "Agenda", "Meta", "Plano", "Mais"]);
    for (const m of medidas) {
      expect(m.cortado, m.nome ?? "").toBe(false);
      expect(m.cabe, m.nome ?? "").toBe(true);
      expect(m.fonte).toBe("10px");
      expect(m.altura).toBeGreaterThanOrEqual(44);
    }

    // Cápsula de 64 px, a no máximo 12 px do rodapé (sem área segura no navegador de teste).
    const cap = (await abas(page).boundingBox())!;
    expect(cap.height).toBeCloseTo(64, 0);
    const altura = await page.evaluate(() => window.innerHeight);
    expect(altura - (cap.y + cap.height)).toBeLessThanOrEqual(12.5);

    // O microfone é um círculo de 64 px fora da cápsula, à direita, a 8 px.
    const mic = (await page
      .getByRole("link", { name: "Assistente de voz", exact: true })
      .boundingBox())!;
    expect(mic.width).toBeCloseTo(64, 0);
    expect(mic.height).toBeCloseTo(64, 0);
    expect(mic.x - (cap.x + cap.width)).toBeCloseTo(8, 0);

    // O fim da página fica acima da barra.
    await rolarPara(page, 100000);
    const fim = await page
      .locator("main > div")
      .evaluate((el) => el.getBoundingClientRect().bottom);
    expect(fim).toBeLessThanOrEqual(cap.y);
  });
}

test.describe("Imersão no celular", () => {
  test.use({ viewport: CELULAR });

  test("Imersão no celular: a barra some ao rolar para baixo e volta ao rolar para cima", async ({
    page,
  }) => {
    await page.goto("/");
    await casca(page).waitFor();
    await exigirPaginaLonga(page);
    await expect(botaoPentagon(page)).toBeHidden();

    await rolarPara(page, 200);
    await expect(abas(page)).toBeHidden();
    await expect(botaoPentagon(page)).toBeVisible();
    await expect(botaoPentagon(page)).toHaveAttribute("aria-controls", "barra-menu");
    await expect(botaoPentagon(page)).toHaveAttribute("aria-expanded", "false");
    // Esconder ao rolar não é imersão: nada fica salvo.
    expect(await page.evaluate(() => localStorage.getItem("pentagon.imersao.v1"))).toBeNull();

    await rolarPara(page, 150);
    await expect(abas(page)).toBeVisible();
    await expect(botaoPentagon(page)).toBeHidden();
  });

  test("Imersão no celular: tocar no botão do Pentagon traz a barra de volta", async ({ page }) => {
    await page.goto("/");
    await casca(page).waitFor();
    await exigirPaginaLonga(page);
    await rolarPara(page, 300);
    await expect(botaoPentagon(page)).toBeVisible();
    await botaoPentagon(page).click();
    await expect(abas(page)).toBeVisible();
    await expect(botaoPentagon(page)).toBeHidden();
  });

  test("Imersão no celular: a barra volta no topo da página", async ({ page }) => {
    await page.goto("/");
    await casca(page).waitFor();
    await exigirPaginaLonga(page);
    await rolarPara(page, 300);
    await expect(abas(page)).toBeHidden();
    await rolarPara(page, 0);
    await expect(abas(page)).toBeVisible();
  });

  test("Imersão no celular: com a folha Mais aberta a barra não some ao rolar", async ({
    page,
  }) => {
    await page.goto("/");
    await casca(page).waitFor();
    await exigirPaginaLonga(page);
    await page.getByRole("button", { name: "Mais" }).click();
    await expect(page.getByRole("dialog", { name: "Mais" })).toBeVisible();
    await rolarPara(page, 400);
    // Dois quadros: o tempo que o rastreio da rolagem leva para decidir.
    await page.evaluate(
      () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))),
    );
    await expect(barra(page)).not.toHaveAttribute("inert", "");
    await expect(page.locator("[data-escondida]")).toHaveCount(0);
    await expect(botaoPentagon(page)).toBeHidden();
  });

  test("Imersão no celular: Modo imersão em Mais deixa só o botão, que traz a barra e desliga", async ({
    page,
  }) => {
    await page.goto("/");
    await casca(page).waitFor();
    await abrirImersaoPeloMais(page);

    await expect(abas(page)).toBeHidden();
    await expect(barra(page)).toHaveAttribute("inert", "");
    await expect(botaoPentagon(page)).toBeVisible();
    await expect(botaoPentagon(page)).toBeFocused();
    await expect(page.locator("[aria-live=polite]", { hasText: "Menu recolhido" })).toBeAttached();
    expect(await page.evaluate(() => localStorage.getItem("pentagon.imersao.v1"))).toBe(
      '{"ligada":true}',
    );

    // A escolha sobrevive ao reload, sem a barra aparecer de relance.
    await page.reload();
    await expect(botaoPentagon(page)).toBeVisible();
    await expect(abas(page)).toBeHidden();
    await expect(barra(page)).toHaveAttribute("inert", "");

    await botaoPentagon(page).click();
    await expect(abas(page)).toBeVisible();
    await expect(botaoPentagon(page)).toBeHidden();
    await expect(barra(page)).not.toHaveAttribute("inert", "");
    await expect(page.getByRole("button", { name: "Mais" })).toBeFocused();
    await expect(page.locator("[aria-live=polite]", { hasText: "Menu aberto" })).toBeAttached();
    expect(await page.evaluate(() => localStorage.getItem("pentagon.imersao.v1"))).toBe(
      '{"ligada":false}',
    );
    await page.reload();
    await expect(abas(page)).toBeVisible();
  });

  test("Imersão no celular: o aviso da primeira vez some sozinho e não volta", async ({ page }) => {
    await page.goto("/");
    await casca(page).waitFor();
    await abrirImersaoPeloMais(page);
    const aviso = page.getByText("Menu recolhido. Toque no Pentagon para abrir");
    await expect(aviso).toBeVisible();
    await expect(aviso).toBeHidden({ timeout: 6000 });

    await botaoPentagon(page).click();
    await abrirImersaoPeloMais(page);
    await expect(botaoPentagon(page)).toBeVisible();
    await expect(aviso).toHaveCount(0);
  });

  test("Imersão no celular: a imersão reserva só o botão no fim da página", async ({ page }) => {
    await page.goto("/");
    await casca(page).waitFor();
    const reserva = () =>
      page.locator("main").evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
    expect(await reserva()).toBe(64 + 12 + 16);
    await abrirImersaoPeloMais(page);
    await expect(botaoPentagon(page)).toBeVisible();
    expect(await reserva()).toBe(52 + 12 + 16);
  });
});

test.describe("Imersão no iPad", () => {
  test.use({ viewport: IPAD_DEITADO });

  test("Imersão no iPad: o pé da barra lateral liga a doca e o logo da doca desfaz", async ({
    page,
  }) => {
    await page.goto("/");
    await casca(page).waitFor();
    const lateral = abas(page);
    await expect(lateral).toBeVisible();
    const largura = () => page.locator("main").evaluate((el) => el.getBoundingClientRect().width);
    const antes = await largura();

    const pe = lateral.getByRole("button", { name: /^Modo imersão/ });
    await expect(pe).toContainText(/Ctrl \\|⌘ \\/);
    await pe.click();

    await expect(lateral).toBeHidden();
    await expect(page.locator("#vao-menu nav")).toHaveAttribute("inert", "");
    await expect(page.locator("#vao-menu nav")).toHaveAttribute("aria-hidden", "true");
    await expect(doca(page)).toBeVisible();
    await expect(botaoPentagon(page)).toHaveAttribute("aria-controls", "vao-menu");
    await expect(botaoPentagon(page)).toBeFocused();
    for (const nome of ["Hoje", "Agenda", "Meta", "Plano", "Assistente de voz"]) {
      await expect(doca(page).getByRole("link", { name: nome })).toBeVisible();
    }
    await expect(doca(page).getByRole("link", { name: "Hoje" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    // Depois da entrada (os botões crescem de 0,6 a 1), todos têm 44 px ou mais; o logo tem 52.
    const agenda = doca(page).getByRole("link", { name: "Agenda" });
    await expect.poll(async () => (await agenda.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    expect((await agenda.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect
      .poll(async () => (await botaoPentagon(page).boundingBox())!.width)
      .toBeCloseTo(52, 0);
    // A coluna do vão encolhe e o conteúdo ganha largura.
    await expect.poll(largura).toBeGreaterThan(antes + 100);

    await page.reload();
    await expect(doca(page)).toBeVisible();
    await expect(lateral).toBeHidden();

    await botaoPentagon(page).click();
    await expect(lateral).toBeVisible();
    await expect(doca(page)).toBeHidden();
    await expect(page.locator("#vao-menu nav")).not.toHaveAttribute("inert", "");
    await expect(lateral.getByRole("button", { name: /^Modo imersão/ })).toBeFocused();
    await expect.poll(largura).toBeCloseTo(antes, 0);
  });

  test("Imersão no iPad: Ctrl \\ liga e desliga a imersão", async ({ page }) => {
    await page.goto("/");
    await casca(page).waitFor();
    await page.keyboard.press("Control+Backslash");
    await expect(doca(page)).toBeVisible();
    await expect(abas(page)).toBeHidden();
    await page.keyboard.press("Control+Backslash");
    await expect(abas(page)).toBeVisible();
    await expect(doca(page)).toBeHidden();
  });

  test("Imersão no iPad: Ctrl \\ não age com o foco num campo de texto", async ({ page }) => {
    await page.goto("/");
    await casca(page).waitFor();
    await page.evaluate(() => {
      const campo = document.createElement("input");
      campo.setAttribute("aria-label", "Campo de teste");
      document.querySelector("main")!.append(campo);
      campo.focus();
    });
    await page.keyboard.press("Control+Backslash");
    await expect(abas(page)).toBeVisible();
    await expect(page.locator("[data-imersao]")).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("pentagon.imersao.v1"))).toBeNull();
  });

  test("Imersão no iPad: Ctrl \\ não age com uma folha aberta", async ({ page }) => {
    await page.goto("/");
    await casca(page).waitFor();
    await abas(page).getByRole("button", { name: "Novo item" }).click();
    const folha = page.getByRole("dialog", { name: "Novo item" });
    await expect(folha).toBeVisible();
    await folha.getByRole("button", { name: "Fechar" }).focus();
    await page.keyboard.press("Control+Backslash");
    await expect(page.locator("[data-imersao]")).toHaveCount(0);
    await expect(abas(page)).toBeVisible();
  });

  test("Imersão no iPad: cruzar 900 px com a imersão ligada troca de navegação sem apagar a escolha", async ({
    page,
  }) => {
    await page.goto("/");
    await casca(page).waitFor();
    await page.keyboard.press("Control+Backslash");
    await expect(doca(page)).toBeVisible();
    await page.setViewportSize(CELULAR);
    await expect(doca(page)).toBeHidden();
    await expect(botaoPentagon(page)).toBeVisible();
    await expect(abas(page)).toBeHidden();
    await page.setViewportSize(IPAD_DEITADO);
    await expect(doca(page)).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("pentagon.imersao.v1"))).toBe(
      '{"ligada":true}',
    );
  });
});

test.describe("Imersão no iPad com janela baixa", () => {
  test.use({ viewport: { width: 1024, height: 520 } });

  test("Imersão no iPad: o microfone da doca é alcançável por rolagem e por foco", async ({
    page,
  }) => {
    await page.goto("/");
    await casca(page).waitFor();
    await page.keyboard.press("Control+Backslash");
    await expect(doca(page)).toBeVisible();
    const mic = doca(page).getByRole("link", { name: "Assistente de voz" });
    await expect
      .poll(() => doca(page).evaluate((el) => el.scrollHeight > el.clientHeight))
      .toBe(true);
    // O logo fica no topo mesmo com a doca rolada.
    await mic.scrollIntoViewIfNeeded();
    await expect(mic).toBeInViewport({ ratio: 1 });
    await expect(botaoPentagon(page)).toBeInViewport({ ratio: 1 });
    await doca(page).evaluate((el) => (el.scrollTop = 0));
    await mic.focus();
    await expect(mic).toBeFocused();
    await expect(mic).toBeInViewport({ ratio: 1 });
  });
});

test.describe("Movimento reduzido", () => {
  test.use({ reducedMotion: "reduce", viewport: IPAD_DEITADO });

  test("Imersão no iPad: sem deslize nem escala com prefers-reduced-motion", async ({ page }) => {
    await page.goto("/");
    await casca(page).waitFor();
    await page.keyboard.press("Control+Backslash");
    await expect(doca(page)).toBeVisible();

    const estilos = await page.evaluate(() => {
      const pegar = (seletor: string) => {
        const el = document.querySelector(seletor)!;
        const e = getComputedStyle(el);
        return {
          transform: e.transform,
          transicao: e.transitionProperty,
          duracao: e.transitionDuration,
        };
      };
      return {
        lateral: pegar("#vao-menu nav"),
        doca: pegar('nav[aria-label="Menu recolhido"]'),
        logo: pegar('[data-imersao-logo="doca"]'),
        vao: pegar("#vao-menu"),
      };
    });
    for (const [nome, e] of Object.entries(estilos)) {
      expect(e.transform, `${nome}: transform`).toBe("none");
      expect(e.transicao, `${nome}: propriedades animadas`).not.toContain("transform");
      expect(e.transicao, `${nome}: propriedades animadas`).not.toContain("width");
    }
    // O que sobra é um fade de no máximo 120 ms.
    for (const nome of ["lateral", "doca"] as const) {
      const maior = Math.max(...estilos[nome].duracao.split(",").map((d) => parseFloat(d) * 1000));
      expect(maior, nome).toBeLessThanOrEqual(120);
    }
  });

  test("Imersão no celular: sem deslize nem escala com prefers-reduced-motion", async ({
    page,
  }) => {
    await page.setViewportSize(CELULAR);
    await page.goto("/");
    await casca(page).waitFor();
    await abrirImersaoPeloMais(page);
    await expect(botaoPentagon(page)).toBeVisible();
    const estilos = await page.evaluate(() => {
      const pegar = (seletor: string) => {
        const e = getComputedStyle(document.querySelector(seletor)!);
        return { transform: e.transform, transicao: e.transitionProperty };
      };
      return { barra: pegar("#barra-menu"), botao: pegar('[data-imersao-logo="botao"]') };
    });
    for (const [nome, e] of Object.entries(estilos)) {
      expect(e.transform, nome).toBe("none");
      expect(e.transicao, nome).not.toContain("transform");
    }
  });
});

test("Imersão no iPad: com movimento normal a barra lateral desliza para fora", async ({
  page,
}) => {
  await page.setViewportSize(IPAD_DEITADO);
  await page.goto("/");
  await casca(page).waitFor();
  await page.keyboard.press("Control+Backslash");
  await expect(doca(page)).toBeVisible();
  // Prova de que o teste de movimento reduzido mede algo: sem a redução, há transform na saída.
  const transform = await page.evaluate(
    () => getComputedStyle(document.querySelector("#vao-menu nav")!).transform,
  );
  expect(transform).not.toBe("none");
});
