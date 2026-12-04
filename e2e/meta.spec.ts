import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { Pool } from "pg";
import { PLANO_EXEMPLO } from "../tests/plano-exemplo";
import { ESTADO_AMIGO, exigirBancoLocal } from "./sessao";

// Meta Hoje, Dieta e Progresso, e o card da Meta na Home. O dia é o de hoje em São Paulo, escolhido
// pelo servidor; as pesagens usam terças fixas no passado, então o teste não depende do dia em que roda.

const TERCA_PASSADA = "2026-11-17";
const QUARTA_DA_MESMA_SEMANA = "2026-11-18";

const DONO = "(select id from users where email = 'teste@pentagon.local')";

/** Volta a Meta do dono ao começo: só a pesagem inicial do seed, nada marcado e nenhum ajuste. */
async function zerarMeta(avisoAcademia: string | null = null) {
  exigirBancoLocal(process.env.DATABASE_URL ?? "");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  try {
    for (const tabela of ["meta_refeicao_log", "meta_dia", "meta_medidas", "meta_ajustes"]) {
      await pool.query(`delete from ${tabela} where user_id = ${DONO}`);
    }
    await pool.query(`delete from meta_pesagens where user_id = ${DONO} and data <> '2026-11-23'`);
    await pool.query(
      `update meta_perfil set ajuste_kcal_aplicado = 0, ajuste_carbo_aplicado = 0 where user_id = ${DONO}`,
    );
    await pool.query(`update settings set meta_aviso_academia = $1 where user_id = ${DONO}`, [
      avisoAcademia,
    ]);
  } finally {
    await pool.end();
  }
}

/** Espera o servidor guardar o que a tela fez: recarregar no meio cancelaria o pedido. */
async function gravado(
  request: APIRequestContext,
  pronto: (hoje: Record<string, any>) => unknown, // eslint-disable-line @typescript-eslint/no-explicit-any
) {
  await expect
    .poll(async () => pronto(await (await request.get("/api/meta/hoje")).json()))
    .toBeTruthy();
}

function vigiarConsole(page: Page) {
  const erros: string[] = [];
  page.on("console", (m) => {
    // A aba Treino é de outra tarefa e pode ainda não existir nesta base: o prefetch dela não conta.
    if (m.type() === "error" && !m.location().url.includes("/meta/treino")) erros.push(m.text());
  });
  page.on("pageerror", (e) => erros.push(e.message));
  return erros;
}

/** Abre a Meta uma vez antes de zerar: o primeiro acesso é o que semeia o plano. */
async function prepararMeta(page: Page) {
  await page.goto("/meta");
  await expect(page.getByRole("heading", { name: "Meta", level: 1 })).toBeVisible();
  await zerarMeta();
}

const TELAS = [
  { nome: "iphone", largura: 390, altura: 844 },
  { nome: "notebook 1440", largura: 1440, altura: 900 },
];

test.describe("o dono", () => {
  test.beforeEach(({ page }) => prepararMeta(page));

  for (const t of TELAS) {
    test.describe(`Meta em ${t.nome}`, () => {
      test.use({ viewport: { width: t.largura, height: t.altura } });

      test("Hoje: marcar café e almoço atualiza os anéis e continua marcado depois de recarregar", async ({
        page,
        request,
      }) => {
        const erros = vigiarConsole(page);
        await page.goto("/meta");
        const cafe = page.getByRole("button", { name: /^Café da manhã/ });
        const almoco = page.getByRole("button", { name: /^Almoço/ });
        await expect(cafe).toHaveAttribute("aria-pressed", "false");

        await cafe.click();
        await almoco.click();
        await expect(cafe).toHaveAttribute("aria-pressed", "true");
        const resumo = page.getByRole("region", { name: "Resumo do dia" });
        await expect(resumo).toContainText(/1\.392[\s\S]*de 2\.243 kcal/);
        await expect(resumo).toContainText(/94 g[\s\S]*de 158 g/);
        await expect(page.getByText("2 de 4")).toBeVisible();

        // Espera a API terminar de gravar: recarregar no meio cancelaria o pedido.
        await gravado(
          request,
          (d) => d.refeicoes.filter((r: { feito: boolean }) => r.feito).length === 2,
        );
        await page.reload();
        await expect(page.getByRole("button", { name: /^Café da manhã/ })).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await expect(page.getByRole("region", { name: "Resumo do dia" })).toContainText(
          /1\.392[\s\S]*de 2\.243 kcal/,
        );

        // Desmarcar volta o total.
        await page.getByRole("button", { name: /^Almoço/ }).click();
        await expect(page.getByRole("region", { name: "Resumo do dia" })).toContainText("554");

        // Sem rolagem lateral e sem erro no console.
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          t.largura,
        );
        expect(erros).toEqual([]);
      });

      test("Hoje: água soma 250 ml, desfaz o último acréscimo e corrige pelo número", async ({
        page,
        request,
      }) => {
        await page.goto("/meta");
        const agua = page.getByRole("region", { name: "Água" });
        await agua.getByRole("button", { name: "+ 250 ml" }).click();
        await agua.getByRole("button", { name: "+ 250 ml" }).click();
        await expect(agua.getByRole("button", { name: /^Água do dia: 0,50 litros/ })).toBeVisible();

        await agua.getByRole("button", { name: /^Desfazer o último acréscimo/ }).click();
        await expect(agua.getByRole("button", { name: /^Água do dia: 0,25 litros/ })).toBeVisible();

        await agua.getByRole("button", { name: /^Água do dia/ }).click();
        await agua.getByLabel("Total de água do dia em mililitros").fill("1750");
        await agua.getByRole("button", { name: "Salvar" }).click();
        await expect(agua.getByRole("button", { name: /^Água do dia: 1,75 litros/ })).toBeVisible();

        // Recarregar mostra o que o servidor guardou.
        // Espera a API terminar de gravar: recarregar no meio cancelaria o pedido.
        await gravado(request, (d) => d.dia.agua_ml === 1750);
        await page.reload();
        await expect(
          page.getByRole("region", { name: "Água" }).getByRole("button", { name: /1,75 litros/ }),
        ).toBeVisible();
      });

      test("Hoje: suplementos e peso do dia (opcional, não oficial)", async ({ page, request }) => {
        await page.goto("/meta");
        const creatina = page.getByRole("switch", { name: /^Creatina 3 g/ });
        await creatina.click();
        await expect(creatina).toBeChecked();

        const peso = page.locator("#conteudo").getByLabel(/^Peso de hoje/);
        await peso.fill("64,9");
        // Depois de gravar, a tela pede o cabeçalho de novo (router.refresh): espera esse pedido.
        const atualizou = page.waitForResponse(
          (r) => r.request().method() === "GET" && r.request().headers()["rsc"] === "1",
        );
        await peso.press("Enter");
        await expect(page.locator("#conteudo").getByLabel(/^Peso de hoje/)).toHaveValue("64,9");
        // Espera a API terminar de gravar: recarregar no meio cancelaria o pedido.
        await gravado(request, (d) => d.dia.peso_opcional_kg === 64.9 && d.dia.creatina);
        await atualizou;
        await page.reload();
        await expect(page.locator("#conteudo").getByLabel(/^Peso de hoje/)).toHaveValue("64,9");
        await expect(page.getByRole("switch", { name: /^Creatina 3 g/ })).toBeChecked();

        // O peso da Hoje vira uma pesagem não oficial.
        const { pesagens } = await (await request.get("/api/meta/progresso")).json();
        expect(pesagens.find((p: { origem: string }) => p.origem === "hoje")).toMatchObject({
          peso_kg: 64.9,
          oficial: false,
        });

        // Texto que não é peso é recusado na tela, sem pedir nada à API.
        await page
          .locator("#conteudo")
          .getByLabel(/^Peso de hoje/)
          .fill("abc");
        await page
          .locator("#conteudo")
          .getByLabel(/^Peso de hoje/)
          .blur();
        await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText(
          "Use um peso de 40 a 200 kg",
        );
      });

      test("Progresso: pesagem de terça salva como oficial e aparece no gráfico", async ({
        page,
      }) => {
        await page.goto("/meta/progresso");
        await page.getByLabel("Peso em kg").fill("64,8");
        await page.getByLabel("Data").fill(TERCA_PASSADA);
        await page.getByRole("button", { name: "Salvar", exact: true }).click();
        await expect(page.getByRole("status")).toContainText(
          "Pesagem de 64,8 kg em 17/11/2026 salva como oficial.",
        );

        const ponto = page.getByRole("button", { name: "17/11/2026: 64,8 kg, pesagem oficial" });
        await expect(ponto).toBeVisible();
        await ponto.click();
        await expect(page.getByText("17/11/2026: 64,8 kg, pesagem oficial").last()).toBeVisible();
        await expect(page.getByRole("group", { name: /Gráfico de peso/ })).toBeVisible();

        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          t.largura,
        );
      });
    });
  }

  test("Hoje: se a API recusar, o check volta e a tela avisa", async ({ page }) => {
    await page.goto("/meta");
    await page.route("**/api/meta/refeicoes/*/log", (rota) => rota.abort());
    const cafe = page.getByRole("button", { name: /^Café da manhã/ });
    await cafe.click();
    await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText(
      "Não foi possível salvar",
    );
    await expect(cafe).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByRole("region", { name: "Resumo do dia" })).toContainText(
      "de 2.243 kcal",
    );
  });

  test("Hoje: o treino do dia vem do dado, com os horários da ficha, ou o descanso", async ({
    page,
    request,
  }) => {
    const hoje = await (await request.get("/api/meta/hoje")).json();
    await page.goto("/meta");
    const cartao = page.getByRole("link", { name: /Treino de hoje|Descanso/ });
    await expect(cartao).toBeVisible();
    if (hoje.treino_do_dia) {
      const t = hoje.treino_do_dia;
      const hora = (hm: string) => `${Number(hm.slice(0, 2))}h${hm.slice(3, 5)}`;
      await expect(cartao).toContainText(`${t.letra} · ${t.nome}`);
      await expect(cartao).toContainText(`${hora(t.horario_inicio)} · ${t.exercicios} exerc`);
      // O horário é o da ficha importada (plano de exemplo), não o da Academia antiga.
      expect(t.horario_inicio.slice(0, 5)).toBe(PLANO_EXEMPLO.horario_treino.inicio);
    } else {
      await expect(cartao).toContainText("Descanso");
      await expect(cartao).toContainText("Próximo:");
    }
  });

  test("Progresso: fora da terça pergunta se a pesagem é oficial, e o 409 pede para substituir", async ({
    page,
  }) => {
    await page.goto("/meta/progresso");
    const salvar = async (kg: string, data: string) => {
      await page.getByLabel("Peso em kg").fill(kg);
      await page.getByLabel("Data").fill(data);
      await page.getByRole("button", { name: "Salvar", exact: true }).click();
    };

    await salvar("64,8", TERCA_PASSADA);
    await expect(page.getByRole("status")).toContainText("salva como oficial");

    // Quarta da mesma semana: pergunta; "Não, só registrar" grava sem ser oficial e sem conflito.
    await salvar("64,7", QUARTA_DA_MESMA_SEMANA);
    const pergunta = page.getByRole("dialog", { name: "Esta pesagem é oficial?" });
    await expect(pergunta).toBeVisible();
    await pergunta.getByRole("button", { name: "Não, só registrar" }).click();
    await expect(page.getByRole("status")).toContainText("Pesagem de 64,7 kg em 18/11/2026 salva.");
    await expect(
      page.getByRole("button", { name: "18/11/2026: 64,7 kg, peso do dia" }),
    ).toBeVisible();

    // De novo, agora como oficial: já existe a de terça, então a API responde 409 e a tela confirma.
    await salvar("64,6", QUARTA_DA_MESMA_SEMANA);
    await page
      .getByRole("dialog", { name: "Esta pesagem é oficial?" })
      .getByRole("button", { name: "Sim, é oficial" })
      .click();
    const substituir = page.getByRole("dialog", { name: "Substituir a pesagem da semana?" });
    await expect(substituir).toContainText("64,8 kg em 17/11/2026");
    await substituir.getByRole("button", { name: "Substituir" }).click();
    await expect(page.getByRole("status")).toContainText(
      "Pesagem de 64,6 kg em 18/11/2026 salva como oficial.",
    );
    // A de terça saiu: só a nova oficial da semana permanece.
    await expect(
      page.getByRole("button", { name: "17/11/2026: 64,8 kg, pesagem oficial" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "18/11/2026: 64,6 kg, pesagem oficial" }),
    ).toBeVisible();
  });

  test("Progresso: peso fora de 40 a 200 kg é recusado antes de pedir à API", async ({ page }) => {
    await page.goto("/meta/progresso");
    await page.getByLabel("Peso em kg").fill("30");
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText(
      "Use um peso de 40 a 200 kg",
    );
  });

  test("Ajuste pendente aparece no topo e Dispensar o tira, sem mudar a meta", async ({
    page,
    request,
  }) => {
    // Oficiais 64,1 (10/11), 64,3 (17/11) e a inicial 64,5 (23/11): +0,2 e +0,2 por semana.
    for (const [data, peso_kg] of [
      ["2026-11-10", 64.1],
      ["2026-11-17", 64.3],
    ] as const) {
      const r = await request.post("/api/meta/pesagens", {
        data: { data, peso_kg, oficial: true },
      });
      expect(r.status()).toBe(201);
    }
    await page.goto("/meta");
    const sugestao = page.getByRole("region", { name: /Sugestão: somar 250 kcal por dia/ });
    await expect(sugestao).toBeVisible();
    await expect(sugestao).toContainText("leva a meta do dia a 2.493 kcal e 340 g de carboidrato");

    await page.goto("/meta/progresso");
    await expect(page.getByRole("region", { name: /Sugestão: somar 250 kcal/ })).toBeVisible();
    await page.getByRole("button", { name: "Dispensar" }).click();
    await expect(page.getByRole("region", { name: /Sugestão: somar/ })).toHaveCount(0);

    await page.goto("/meta");
    await expect(page.getByRole("region", { name: "Resumo do dia" })).toContainText(
      "de 2.243 kcal",
    );
  });

  test("Ajuste aplicado muda a meta do dia e aparece na Dieta com a sugestão de arroz", async ({
    page,
    request,
  }) => {
    for (const [data, peso_kg] of [
      ["2026-11-10", 64.1],
      ["2026-11-17", 64.3],
    ] as const) {
      await request.post("/api/meta/pesagens", { data: { data, peso_kg, oficial: true } });
    }
    await page.goto("/meta");
    await page.getByRole("button", { name: "Aplicar" }).click();
    await expect(page.getByRole("region", { name: /Sugestão/ })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Resumo do dia" })).toContainText(
      "de 2.493 kcal",
    );

    await page.goto("/meta/dieta");
    await expect(
      page.getByRole("heading", { name: "Ajustes de calorias aplicados" }),
    ).toBeVisible();
    await expect(page.getByText("some cerca de 220 g de arroz cozido")).toBeVisible();
    await expect(page.getByRole("region", { name: "Total do plano" })).toContainText("meta 2.493");
  });

  test("Dieta: total do plano, quatro refeições e as substituições", async ({ page }) => {
    await page.goto("/meta/dieta");
    const total = page.getByRole("region", { name: "Total do plano" });
    await expect(total).toContainText("2.243");
    await expect(total).toContainText("158 g");
    for (const nome of ["Café da manhã", "Almoço", "Lanche", "Jantar"]) {
      await expect(page.getByRole("heading", { name: nome, level: 2 })).toBeVisible();
    }
    await expect(page.getByText("Pão: 60 g de tapioca")).toBeVisible();
    await expect(page.getByText("TACO, 4ª edição")).toBeVisible();
    await expect(page.getByRole("link", { name: "Dieta" })).toHaveAttribute("aria-current", "page");
  });

  test("O aviso da Academia aparece uma vez: Entendi o dispensa de vez", async ({ page }) => {
    await zerarMeta("A Academia antiga continua na sua Agenda.");
    await page.goto("/meta");
    const aviso = page.getByRole("region", { name: "Aviso sobre a Academia" });
    await expect(aviso).toContainText("A Academia antiga continua na sua Agenda.");
    await aviso.getByRole("button", { name: "Entendi" }).click();
    await expect(aviso).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("region", { name: "Aviso sobre a Academia" })).toHaveCount(0);
  });

  test("Home: card da Meta, refeições e treino em Próximos e na linha do dia", async ({
    page,
    request,
  }) => {
    const hoje = await (await request.get("/api/meta/hoje")).json();
    await page.goto("/");
    const card = page.getByRole("link", { name: /^Meta · hoje/ });
    await expect(card).toBeVisible();
    await expect(card).toContainText("0 / 2.243 kcal");
    await expect(card).toContainText("0 de 4 refeições");
    await expect(card).toHaveAttribute("href", "/meta");

    const linha = page.getByRole("region", { name: "Linha do dia" });
    await expect(linha.getByRole("link", { name: "Café da manhã" })).toBeVisible();
    await expect(linha.getByRole("link", { name: "Jantar" })).toBeVisible();
    if (hoje.treino_do_dia) {
      await expect(
        linha.getByRole("link", {
          name: `Treino ${hoje.treino_do_dia.letra} · ${hoje.treino_do_dia.nome}`,
        }),
      ).toBeVisible();
      // Horário da ficha importada (plano de exemplo), não o da Academia antiga.
      const { inicio, fim } = PLANO_EXEMPLO.horario_treino;
      await expect(linha).toContainText(`${inicio} – ${fim}`);
    } else {
      await expect(linha).toContainText("Descanso, sem treino hoje");
    }

    // Marcar uma refeição na Meta muda o card da Home.
    await page.goto("/meta");
    await page.getByRole("button", { name: /^Café da manhã/ }).click();
    await expect(page.getByText("1 de 4")).toBeVisible();
    await page.goto("/");
    await expect(page.getByRole("link", { name: /^Meta · hoje/ })).toContainText(
      "1 de 4 refeições",
    );
  });

  test("as quatro abas existem em todas as páginas da Meta, com aria-current na certa", async ({
    page,
  }) => {
    const paginas = [
      { caminho: "/meta", aba: "Hoje" },
      { caminho: "/meta/treino", aba: "Treino" },
      { caminho: "/meta/dieta", aba: "Dieta" },
      { caminho: "/meta/progresso", aba: "Progresso" },
    ];
    for (const { caminho, aba } of paginas) {
      await page.goto(caminho);
      const abas = page.getByRole("navigation", { name: "Seções da Meta" });
      for (const { aba: nome } of paginas) {
        const link = abas.getByRole("link", { name: nome, exact: true });
        await expect(link).toBeVisible();
        if (nome === aba) await expect(link).toHaveAttribute("aria-current", "page");
        else await expect(link).not.toHaveAttribute("aria-current");
      }
    }
  });

  test("o dono vê a Meta no menu e a aba atual é marcada", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/meta/progresso");
    const menu = page.getByRole("navigation", { name: "Principal" }).filter({ visible: true });
    await expect(menu.getByRole("link", { name: /^Meta/ })).toHaveCount(1);
    const abas = page.getByRole("navigation", { name: "Seções da Meta" });
    await expect(abas.getByRole("link", { name: "Progresso" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await abas.getByRole("link", { name: "Dieta" }).click();
    await expect(page).toHaveURL(/\/meta\/dieta$/);
  });
});

test.describe("quem não recebe a Meta", () => {
  test.use({ storageState: ESTADO_AMIGO });

  test("as páginas /meta dão 404, o menu não mostra a Meta e a Home não tem o card", async ({
    page,
    request,
  }) => {
    for (const caminho of ["/meta", "/meta/dieta", "/meta/progresso"]) {
      const r = await page.goto(caminho);
      expect(r?.status(), caminho).toBe(404);
      await expect(page.getByRole("heading", { name: "Meta", level: 1 })).toHaveCount(0);
    }
    expect((await request.get("/api/meta/hoje")).status()).toBe(404);
    expect((await request.delete("/api/meta/aviso-academia")).status()).toBe(404);

    await page.goto("/");
    await expect(page.getByRole("link", { name: /^Meta · hoje/ })).toHaveCount(0);
    const menu = page.getByRole("navigation", { name: "Principal" }).filter({ visible: true });
    await expect(menu.getByRole("link", { name: /^Meta/ })).toHaveCount(0);
  });
});
