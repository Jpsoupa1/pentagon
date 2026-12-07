import { readFileSync } from "node:fs";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { Pool } from "pg";
import { ESTADO_AMIGO, exigirBancoLocal } from "./sessao";
import { semDesfoqueNoWebKit } from "./webkit";

// Pentagon Glass: vidro só na camada de navegação, tokens por tema e destaque, movimento e
// transparência reduzidos. Os títulos que começam com "Barra de abas" também rodam no projeto iphone.

test.beforeEach(async ({ page, browserName }) => {
  await semDesfoqueNoWebKit(page, browserName);
});

const CELULAR = { width: 390, height: 844 };

// `pendente`: tela que ainda usa <Vidro> ou vidro-* em conteúdo. O Assistente (/voz)
// só sai do vidro na T-025, com o PR #31 dentro; as outras telas já estão no visual novo.
// `foraDoPlano`: para a conta do dono o /estudos e o /trilhas redirecionam para /plano; os testes
// dessas telas usam a conta fora do OWNER_EMAILS, que vê as telas de verdade.
// `plano`: o estado do plano do dono que a rota exige. /plano e /plano/inicio redirecionam uma para
// a outra conforme `plano_iniciado_em`; o teste prepara o estado, confere a URL e restaura o que
// havia, para nunca varrer outra tela no lugar da esperada.
// `comCartao`: tela que ainda monta parte do conteúdo com `Cartao` (célula sólida do plano 1).
const TELAS = [
  { nome: "Hoje", caminho: "/", pendente: false, comCartao: false },
  { nome: "Agenda", caminho: "/agenda", pendente: false, comCartao: false },
  { nome: "Provas", caminho: "/provas", pendente: false, comCartao: false },
  { nome: "Estudos", caminho: "/estudos", pendente: false, comCartao: false, foraDoPlano: true },
  { nome: "Estágio", caminho: "/estagio", pendente: false, comCartao: false },
  { nome: "Áreas", caminho: "/areas", pendente: false, comCartao: false },
  { nome: "Aulas", caminho: "/aulas", pendente: false, comCartao: false },
  { nome: "Trilhas", caminho: "/trilhas", pendente: false, comCartao: false, foraDoPlano: true },
  { nome: "Lembretes", caminho: "/lembretes", pendente: false, comCartao: false },
  { nome: "Ajustes", caminho: "/ajustes", pendente: false, comCartao: false },
  { nome: "Meta", caminho: "/meta", pendente: false, comCartao: false },
  { nome: "Assistente", caminho: "/voz", pendente: false, comCartao: false },
  {
    nome: "Plano",
    caminho: "/plano",
    pendente: false,
    comCartao: false,
    plano: "iniciado" as const,
  },
  {
    nome: "Primeira abertura",
    caminho: "/plano/inicio",
    pendente: false,
    comCartao: false,
    plano: "zerado" as const,
  },
  {
    nome: "Arquivadas",
    caminho: "/plano/arquivadas",
    pendente: false,
    comCartao: false,
    plano: "iniciado" as const,
  },
];

/** O Assistente é rota própria, fora da navegação do app: espera o título em vez da barra. */
async function esperarTela(page: Page, tela: (typeof TELAS)[number]) {
  if (tela.caminho === "/voz") {
    await expect(page.getByRole("main")).toBeVisible();
    return;
  }
  await expect(page.getByRole("navigation", { name: "Principal" })).toBeVisible();
}

// Classes de ui.module.css: o Turbopack as publica como `<hash>_<nome>`, com o mesmo hash para o
// arquivo todo. Dá para achar o hash do módulo e, com ele, o `Cartao` antigo (`cartao*`) no DOM.
const CLASSES_DO_UI = [
  ...new Set(
    [...readFileSync("src/components/ui/ui.module.css", "utf8").matchAll(/^\.([A-Za-z]\w*)/gm)].map(
      (m) => m[1],
    ),
  ),
];
const CLASSES_DE_CARTAO = CLASSES_DO_UI.filter((n) => n.toLowerCase().includes("cartao"));

/** Elementos de conteúdo (dentro de main) com classe `cartao*` do ui.module.css. */
async function cartoesAntigos(page: Page) {
  return page.evaluate(
    ([todas, cartoes]) => {
      const seletores = [...document.styleSheets].flatMap((folha) =>
        [...folha.cssRules].map((r) => (r as CSSStyleRule).selectorText ?? ""),
      );
      // O hash do módulo é o prefixo que aparece junto com (quase) todas as classes do ui.module.css.
      const porPrefixo = new Map<string, Set<string>>();
      for (const seletor of seletores) {
        for (const [, prefixo, nome] of seletor.matchAll(/\.([\w-]+?)_([A-Za-z]\w*)/g)) {
          if (todas.includes(nome))
            porPrefixo.set(prefixo, (porPrefixo.get(prefixo) ?? new Set()).add(nome));
        }
      }
      const prefixo = [...porPrefixo].find(
        ([, nomes]) => cartoes.every((c) => nomes.has(c)) && nomes.size >= todas.length * 0.8,
      )?.[0];
      if (!prefixo) return { prefixo: null, achados: [] as string[] };
      const classes = new Set(cartoes.map((c) => `${prefixo}_${c}`));
      const achados = [...document.querySelectorAll("main *")]
        .filter((el) => [...el.classList].some((c) => classes.has(c)))
        .map((el) => `${el.tagName.toLowerCase()}.${el.className}`);
      return { prefixo, achados };
    },
    [CLASSES_DO_UI, CLASSES_DE_CARTAO] as const,
  );
}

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

const DONO = "(select id from users where email = 'teste@pentagon.local')";

/** Põe o plano do dono em `estado` (direto no banco de teste), roda `verificar` e restaura o valor anterior. */
async function comEstadoDoPlano(estado: "zerado" | "iniciado", verificar: () => Promise<void>) {
  const url = process.env.DATABASE_URL!;
  exigirBancoLocal(url);
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    const { rows } = await pool.query(
      `select plano_iniciado_em as antes from settings where user_id = ${DONO}`,
    );
    const antes: Date | null = rows[0]?.antes ?? null;
    const alvo = estado === "zerado" ? null : (antes ?? new Date());
    await pool.query(`update settings set plano_iniciado_em = $1 where user_id = ${DONO}`, [alvo]);
    try {
      await verificar();
    } finally {
      await pool.query(`update settings set plano_iniciado_em = $1 where user_id = ${DONO}`, [
        antes,
      ]);
    }
  } finally {
    await pool.end();
  }
}

/**
 * Abre a tela no tamanho do celular e entrega a página ao teste, depois de conferir que a URL é a
 * da rota (um redirecionamento falha em vez de varrer outra tela). Telas `foraDoPlano` abrem com a
 * conta fora do plano e fecham o contexto no fim; telas com `plano` preparam e restauram o estado.
 */
async function naTela(
  browser: Browser,
  padrao: Page,
  tela: (typeof TELAS)[number],
  verificar: (page: Page) => Promise<void>,
) {
  const abrir = async () => {
    const contexto = tela.foraDoPlano
      ? await browser.newContext({ storageState: ESTADO_AMIGO, locale: "pt-BR" })
      : null;
    try {
      const page = contexto ? await contexto.newPage() : padrao;
      await page.setViewportSize(CELULAR);
      await page.goto(tela.caminho);
      await expect(page).toHaveURL(new RegExp(`${tela.caminho}$`));
      await esperarTela(page, tela);
      await verificar(page);
    } finally {
      await contexto?.close();
    }
  };
  if (tela.plano) await comEstadoDoPlano(tela.plano, abrir);
  else await abrir();
}

for (const tela of TELAS) {
  test(`Vidro: ${tela.nome} só tem backdrop-filter na navegação`, async ({
    browser,
    page: padrao,
    browserName,
  }) => {
    test.fixme(tela.pendente, "O Assistente sai do vidro na T-025");
    test.skip(browserName === "webkit", "o WebKit do teste zera o backdrop-filter");
    await naTela(browser, padrao, tela, async (page) => {
      expect(await comDesfoqueForaDaNavegacao(page)).toEqual([]);
    });
  });

  test(`Vidro: ${tela.nome} sem fundo vivo nem classe vidro- em conteúdo`, async ({
    browser,
    page: padrao,
  }) => {
    test.fixme(tela.pendente, "O Assistente sai do vidro na T-025");
    await naTela(browser, padrao, tela, async (page) => {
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
  });

  test(`Vidro: ${tela.nome} sem Cartao antigo em conteúdo`, async ({ browser, page: padrao }) => {
    test.fixme(tela.pendente, "O Assistente sai do vidro na T-025");
    test.fixme(
      tela.comCartao,
      "Ainda monta parte do conteúdo com Cartao; ver o relatório da T-024",
    );
    await naTela(browser, padrao, tela, async (page) => {
      expect((await cartoesAntigos(page)).achados).toEqual([]);
    });
  });
}

// /cards é provisório: a T-035 troca a sanidade do detector.
test("Vidro: o detector de Cartao antigo acha o Cartao numa tela que ainda o usa", async ({
  page,
}) => {
  // Sem este teste, uma mudança no nome das classes deixaria a checagem acima sempre verde.
  await page.setViewportSize(CELULAR);
  await page.goto("/cards");
  const { prefixo, achados } = await cartoesAntigos(page);
  expect(prefixo).not.toBeNull();
  expect(achados.length).toBeGreaterThan(0);
});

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
  // O navegador devolve a custom property como foi escrita (#000) ou já normalizada (#000000):
  // compara as duas na forma de seis dígitos e minúsculas, sem aceitar nenhuma outra cor.
  const hexCompleto = (cor: string) =>
    /^#[0-9a-f]{3}$/i.test(cor)
      ? `#${[...cor.slice(1)].map((c) => c + c).join("")}`.toLowerCase()
      : cor.toLowerCase();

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
        expect(hexCompleto(valor), `${destaque} no ${tema}`).toBe(hexCompleto(alvo));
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
