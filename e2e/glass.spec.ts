import { expect, test, type Page } from "@playwright/test";
import { semDesfoqueNoWebKit } from "./webkit";

// Pentagon Glass: vidro só na camada de navegação, tokens por tema e destaque, movimento e
// transparência reduzidos. Os títulos que começam com "Barra de abas" também rodam no projeto iphone.

test.beforeEach(async ({ page, browserName }) => {
  await semDesfoqueNoWebKit(page, browserName);
});

const CELULAR = { width: 390, height: 844 };

// `pendente`: tela que ainda usa <Vidro> ou vidro-* em conteúdo. Home e Meta já saíram do vidro
// (ondas 3 e 4), então nenhuma está pendente.
const TELAS = [
  { nome: "Hoje", caminho: "/", pendente: false },
  { nome: "Agenda", caminho: "/agenda", pendente: false },
  { nome: "Meta", caminho: "/meta", pendente: false },
];

/** Quem pode ter backdrop-filter: navegação, topo, controle segmentado e sheet. */
const PERMITIDO =
  'div:has(> nav[aria-label="Menu recolhido"]), #barra-menu, [data-imersao-logo], nav, header, dialog, [role="tablist"], [role="radiogroup"], .glass--sheet, .glass--on-dark';

async function comDesfoqueForaDaNavegacao(page: Page) {
  return page.evaluate((permitido) => {
    return [...document.querySelectorAll<HTMLElement>("body *")]
      .filter((el) => {
        const e = getComputedStyle(el);
        const filtro = e.backdropFilter || e.getPropertyValue("-webkit-backdrop-filter");
        return filtro && filtro !== "none" && !el.closest(permitido);
      })
      .map((el) => `${el.tagName.toLowerCase()}.${el.className}`);
  }, PERMITIDO);
}

for (const tela of TELAS) {
  test(`Vidro: ${tela.nome} só tem backdrop-filter na navegação`, async ({ page, browserName }) => {
    test.fixme(tela.pendente, "Home e Meta saem do vidro na onda 3");
    test.skip(browserName === "webkit", "o WebKit do teste zera o backdrop-filter");
    await page.setViewportSize(CELULAR);
    await page.goto(tela.caminho);
    await expect(page.getByRole("navigation", { name: "Principal" })).toBeVisible();
    expect(await comDesfoqueForaDaNavegacao(page)).toEqual([]);
  });

  test(`Vidro: ${tela.nome} sem fundo vivo nem classe vidro- em conteúdo`, async ({ page }) => {
    test.fixme(tela.pendente, "Home e Meta saem do vidro na onda 3");
    await page.setViewportSize(CELULAR);
    await page.goto(tela.caminho);
    await expect(page.getByRole("navigation", { name: "Principal" })).toBeVisible();
    const achados = await page.evaluate(() => {
      const classes = (el: Element) => (typeof el.className === "string" ? el.className : "");
      const antigos = [...document.querySelectorAll("main *")].filter((el) =>
        /(^|\s)vidro-(fino|regular|espesso)(\s|$)/.test(classes(el)),
      );
      const fundoVivo = [...document.querySelectorAll("body *")].filter((el) =>
        /FundoVivo|mancha/i.test(classes(el)),
      );
      return { antigos: antigos.length, fundoVivo: fundoVivo.length };
    });
    expect(achados).toEqual({ antigos: 0, fundoVivo: 0 });
  });
}

test("Vidro: a barra de abas e o microfone usam o material novo", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "o WebKit do teste zera o backdrop-filter");
  await page.setViewportSize(CELULAR);
  await page.goto("/");
  const estilos = await page.evaluate(() => {
    const ler = (el: Element) => {
      const e = getComputedStyle(el);
      return { filtro: e.backdropFilter, classe: el.className };
    };
    return {
      pilula: ler(document.querySelector('#barra-menu nav[aria-label="Principal"]')!),
      microfone: ler(document.querySelector('#barra-menu a[aria-label="Assistente de voz"]')!),
    };
  });
  for (const [nome, e] of Object.entries(estilos)) {
    expect(e.classe, nome).toContain("glass");
    expect(e.filtro, nome).toContain("blur(14px)");
  }
});

test.describe("Tokens", () => {
  const tint = (page: Page) =>
    page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--tint").trim(),
    );

  test("Tokens: fundo e texto de cada tema são os do pedido", async ({ page }) => {
    await page.goto("/agenda");
    const cores = async (tema: string) => {
      await page.evaluate((t) => (document.documentElement.dataset.tema = t), tema);
      return page.evaluate(() => {
        const e = getComputedStyle(document.body);
        return { fundo: e.backgroundColor, texto: e.color, fonte: e.fontFamily };
      });
    };
    const claro = await cores("claro");
    const escuro = await cores("escuro");
    expect(claro.fundo).toBe("rgb(242, 242, 247)");
    expect(claro.texto).toBe("rgb(0, 0, 0)");
    expect(escuro.fundo).toBe("rgb(0, 0, 0)");
    expect(escuro.texto).toBe("rgb(255, 255, 255)");
    expect(claro.fonte).toContain("-apple-system");
  });

  test("Tokens: azul, verde, laranja e grafite trocam o --tint, nos dois temas", async ({
    page,
  }) => {
    await page.goto("/agenda");
    const esperado: Record<string, [string, string]> = {
      azul: ["#007aff", "#0a84ff"],
      verde: ["#34c759", "#30d158"],
      laranja: ["#ff9500", "#ff9f0a"],
      grafite: ["var(--label)", "var(--label)"],
    };
    for (const [i, tema] of ["claro", "escuro"].entries()) {
      for (const [destaque, valores] of Object.entries(esperado)) {
        await page.evaluate(
          ([t, d]) => {
            document.documentElement.dataset.tema = t;
            document.documentElement.dataset.destaque = d;
          },
          [tema, destaque],
        );
        const valor = await tint(page);
        // O grafite aponta para --label: o valor lido é o próprio texto do tema.
        const alvo =
          valores[i] === "var(--label)" ? (tema === "claro" ? "#000" : "#fff") : valores[i];
        expect(valor, `${destaque} no ${tema}`).toBe(alvo);
      }
    }
  });
});

test.describe("Movimento reduzido", () => {
  test.use({ reducedMotion: "reduce" });

  test("Barra de abas: com movimento reduzido a pílula não desliza, só troca com fade", async ({
    page,
  }) => {
    await page.setViewportSize(CELULAR);
    await page.goto("/");
    await expect(page.locator("[data-pronto]")).toBeAttached();
    const estilos = await page.evaluate(() => {
      const indicador = document.querySelector<HTMLElement>("#barra-menu nav span[aria-hidden]")!;
      const atual = document.querySelector<HTMLElement>('#barra-menu a[aria-current="page"]')!;
      return {
        indicador: getComputedStyle(indicador).display,
        fundoDaAba: getComputedStyle(atual).backgroundColor,
        transicao: getComputedStyle(atual).transitionProperty,
      };
    });
    expect(estilos.indicador).toBe("none");
    expect(estilos.fundoDaAba).not.toBe("rgba(0, 0, 0, 0)");
    expect(estilos.transicao).not.toContain("transform");
  });

  test("Vidro: sem escala ao tocar com movimento reduzido", async ({ page }) => {
    await page.setViewportSize(CELULAR);
    await page.goto("/");
    const escala = await page.evaluate(() => {
      const el = document.createElement("button");
      el.className = "toque";
      document.body.append(el);
      const e = getComputedStyle(el);
      const r = { transicao: e.transitionProperty, duracao: e.transitionDuration };
      el.remove();
      return r;
    });
    expect(escala.transicao).not.toContain("transform");
  });
});

test.describe("Barra de abas: pílula da aba atual", () => {
  test("Barra de abas: a pílula acompanha a aba atual e some fora delas", async ({ page }) => {
    await page.setViewportSize(CELULAR);
    await page.goto("/");
    const posicao = () =>
      page.evaluate(() => {
        const i = document.querySelector<HTMLElement>("#barra-menu nav span[aria-hidden]")!;
        return { ativa: i.style.getPropertyValue("--ativa"), sem: i.hasAttribute("data-sem") };
      });
    expect(await posicao()).toEqual({ ativa: "0", sem: false });
    await page
      .getByRole("navigation", { name: "Principal" })
      .getByRole("link", { name: "Agenda" })
      .click();
    await expect(page).toHaveURL(/\/agenda/);
    expect(await posicao()).toEqual({ ativa: "1", sem: false });
  });
});

test("Vidro: com redução de transparência o vidro vira sólido (CSS calculado)", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "a leitura de regras @media é a mesma nos motores");
  await page.goto("/agenda");
  const regra = await page.evaluate(() => {
    for (const folha of document.styleSheets) {
      for (const r of folha.cssRules) {
        if (r instanceof CSSMediaRule && r.conditionText.includes("prefers-reduced-transparency")) {
          for (const interna of r.cssRules) {
            const estilo = (interna as CSSStyleRule).style;
            if ((interna as CSSStyleRule).selectorText.includes(".glass")) {
              return { fundo: estilo.background, filtro: estilo.backdropFilter };
            }
          }
        }
      }
    }
    return null;
  });
  expect(regra).not.toBeNull();
  expect(regra!.filtro).toBe("none");
  expect(regra!.fundo).toContain("var(--cell)");
});
