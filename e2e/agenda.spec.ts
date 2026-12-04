import { expect, test, type Page } from "@playwright/test";
import { semDesfoqueNoWebKit } from "./webkit";

const DIA_MS = 86_400_000;
const hojeEmSaoPaulo = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const somar = (data: string, dias: number) =>
  new Date(new Date(`${data}T12:00:00Z`).getTime() + dias * DIA_MS).toISOString().slice(0, 10);

const faixa = (page: Page) => page.getByRole("group", { name: "Dias da semana" });
const diaEscolhido = (page: Page) => faixa(page).locator('[aria-current="true"]');
const listaDoDia = (page: Page) => page.getByRole("region", { name: "Lista do dia" });

// Uma semana fixa no passado (26 de outubro a 1 de novembro de 2026), para não depender de hoje.
const SEGUNDA = "2026-10-26";
const QUINTA = "2026-10-29";

test("Agenda no celular: toca em quinta, a URL ganha ?dia=, recarregar mantém e Novo item abre pelo topo", async ({
  page,
  request,
  browserName,
}) => {
  await semDesfoqueNoWebKit(page, browserName);
  const titulo = `Reunião de quinta ${Date.now()}`;
  const criado = await request.post("/api/eventos", {
    data: {
      titulo,
      areaId: "pessoal",
      data: QUINTA,
      hora: "10:00",
      duracaoMin: 60,
      ignorarConflito: true,
    },
  });
  expect(criado.status(), await criado.text()).toBe(201);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/agenda?dia=${SEGUNDA}`);
  await expect(diaEscolhido(page)).toHaveAccessibleName(/Segunda, 26 de outubro/);
  await expect(listaDoDia(page).getByText(titulo)).toHaveCount(0);

  // Trocar de dia dentro da semana não pede a página de novo ao servidor. Pré-carga (prefetch) dos
  // links da navegação e da faixa não conta: ela leva o cabeçalho next-router-prefetch e só aquece
  // o cache. Navegação de verdade é um pedido _rsc sem esse cabeçalho.
  const pedidos: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("_rsc") && !r.headers()["next-router-prefetch"]) pedidos.push(r.url());
  });
  await faixa(page)
    .getByRole("button", { name: /Quinta, 29 de outubro/ })
    .click();
  await expect(diaEscolhido(page)).toHaveAccessibleName(/Quinta, 29 de outubro/);
  await expect(
    listaDoDia(page).getByRole("heading", { name: "Quinta, 29 de outubro" }),
  ).toBeVisible();
  await expect(listaDoDia(page).getByText(titulo)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/agenda\\?dia=${QUINTA}$`));
  expect(pedidos).toEqual([]);

  await page.reload();
  await expect(diaEscolhido(page)).toHaveAccessibleName(/Quinta, 29 de outubro/);
  await expect(listaDoDia(page).getByText(titulo)).toBeVisible();

  // Dia sem nada: o estado vazio, não uma lista em branco.
  await page.goto("/agenda?dia=2030-01-06");
  await expect(listaDoDia(page).getByText("Nada marcado para este dia")).toBeVisible();
  await expect(listaDoDia(page).getByRole("listitem")).toHaveCount(0);

  // O botão Novo do grupo de vidro do topo abre o mesmo diálogo "Novo item".
  await page.getByRole("button", { name: "Novo", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Novo item" })).toBeVisible();
});

test.describe("faixa da semana", () => {
  test("mostra segunda a domingo, com hoje marcado e alvos de 44 px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/agenda");
    const botoes = faixa(page).getByRole("button");
    await expect(botoes).toHaveCount(7);
    await expect(botoes.first()).toHaveAccessibleName(/^Segunda, /);
    await expect(botoes.last()).toHaveAccessibleName(/^Domingo, /);
    // Sem ?dia=, o dia escolhido é hoje.
    await expect(diaEscolhido(page)).toHaveAccessibleName(/, hoje$/);
    for (const alvo of [
      ...(await botoes.all()),
      page.getByRole("link", { name: "Semana anterior" }),
      page.getByRole("link", { name: "Próxima semana" }),
    ]) {
      const caixa = (await alvo.boundingBox())!;
      expect(caixa.width).toBeGreaterThanOrEqual(44);
      expect(caixa.height).toBeGreaterThanOrEqual(44);
    }
  });

  test("as setas trocam de semana mantendo o dia da semana, e Hoje volta", async ({ page }) => {
    const hoje = hojeEmSaoPaulo();
    await page.goto("/agenda");
    await page.getByRole("link", { name: "Próxima semana" }).click();
    await expect(page).toHaveURL(new RegExp(`\\?dia=${somar(hoje, 7)}$`));
    await expect(diaEscolhido(page)).not.toHaveAccessibleName(/, hoje$/);
    await page.getByRole("link", { name: "Semana anterior" }).click();
    await expect(page).toHaveURL(new RegExp(`\\?dia=${hoje}$`));
    await page.getByRole("link", { name: "Semana anterior" }).click();
    await expect(page).toHaveURL(new RegExp(`\\?dia=${somar(hoje, -7)}$`));
    await page.locator("main").getByRole("link", { name: "Hoje", exact: true }).click();
    await expect(diaEscolhido(page)).toHaveAccessibleName(/, hoje$/);
  });

  test("deslizar para a esquerda vai para a próxima semana e para a direita volta", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", "O TouchEvent sintético só existe no Chromium.");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/agenda?dia=${QUINTA}`);
    const deslizar = (de: number, ate: number) =>
      faixa(page).evaluate(
        (el, [x0, x1]) => {
          const alvo = el.parentElement!;
          const toque = (x: number) =>
            new Touch({ identifier: 1, target: alvo, clientX: x, clientY: 100 });
          const evento = (tipo: string, x: number) =>
            new TouchEvent(tipo, {
              bubbles: true,
              touches: tipo === "touchend" ? [] : [toque(x)],
              changedTouches: [toque(x)],
            });
          alvo.dispatchEvent(evento("touchstart", x0));
          alvo.dispatchEvent(evento("touchend", x1));
        },
        [de, ate],
      );
    await deslizar(300, 100);
    await expect(page).toHaveURL(new RegExp(`\\?dia=${somar(QUINTA, 7)}$`));
    await deslizar(100, 300);
    await expect(page).toHaveURL(new RegExp(`\\?dia=${QUINTA}$`));
    // Um toque curto não troca de semana.
    await deslizar(200, 230);
    await expect(page).toHaveURL(new RegExp(`\\?dia=${QUINTA}$`));
  });

  test("?semana= antigo cai na segunda da semana e ?dia= inválido cai em hoje", async ({
    page,
  }) => {
    await page.goto("/agenda?semana=2026-10-21");
    await expect(diaEscolhido(page)).toHaveAccessibleName(/Segunda, 19 de outubro/);
    await page.goto("/agenda?dia=2026-02-31");
    await expect(diaEscolhido(page)).toHaveAccessibleName(/, hoje$/);
    await page.goto("/agenda?dia=lixo");
    await expect(diaEscolhido(page)).toHaveAccessibleName(/, hoje$/);
  });
});

test.describe("lista do dia e aulas da semana", () => {
  test("a lista traz o compromisso com horário e fim, o prazo do dia e as aulas da semana", async ({
    page,
    request,
  }) => {
    const sufixo = Date.now();
    const compromisso = await request.post("/api/eventos", {
      data: {
        titulo: `Treino de teste ${sufixo}`,
        areaId: "pessoal",
        data: "2026-10-28",
        hora: "07:00",
        duracaoMin: 90,
        local: "Sala 3",
        ignorarConflito: true,
      },
    });
    expect(compromisso.status(), await compromisso.text()).toBe(201);
    const aula = await request.post("/api/eventos", {
      data: {
        titulo: `Aula de teste ${sufixo}`,
        areaId: "aulas",
        data: "2026-10-27",
        hora: "20:00",
        duracaoMin: 60,
        ignorarConflito: true,
      },
    });
    expect(aula.status(), await aula.text()).toBe(201);
    const prova = await request.post("/api/avaliacoes", {
      data: {
        tipo: "prova",
        titulo: `Prova de teste ${sufixo}`,
        data: "2026-10-28",
        hora: "08:00",
      },
    });
    expect(prova.status(), await prova.text()).toBe(201);
    const { id } = await prova.json();

    await page.goto("/agenda?dia=2026-10-28");
    const linha = listaDoDia(page)
      .getByRole("listitem")
      .filter({ hasText: `Treino de teste ${sufixo}` });
    await expect(linha).toContainText("07:00 – 08:30");
    await expect(linha).toContainText("Sala 3");
    await expect(linha.locator('[data-area="pessoal"]')).toBeVisible();
    // O prazo do dia entra na lista, depois do compromisso que começa antes, e leva para a prova.
    const linhas = listaDoDia(page).getByRole("listitem");
    const textos = await linhas.allTextContents();
    expect(textos.findIndex((x) => x.includes("Treino de teste"))).toBeLessThan(
      textos.findIndex((x) => x.includes("Prova de teste")),
    );
    await expect(
      listaDoDia(page).getByRole("link", { name: `Prova de teste ${sufixo}` }),
    ).toHaveAttribute("href", `/provas?item=${id}`);

    // As aulas da semana aparecem agrupadas, em qualquer dia escolhido da semana.
    const aulas = page.getByRole("region", { name: "Aulas da semana" });
    await expect(
      aulas.getByRole("listitem").filter({ hasText: `Aula de teste ${sufixo}` }),
    ).toBeVisible();
    await expect(aulas.getByText("Ter", { exact: true })).toBeVisible();

    // Outro dia da semana não traz o compromisso de quarta.
    await faixa(page)
      .getByRole("button", { name: /Quinta, 29 de outubro/ })
      .click();
    await expect(listaDoDia(page).getByText(`Treino de teste ${sufixo}`)).toHaveCount(0);

    await request.delete(`/api/avaliacoes/${id}`);
  });

  test("o filtro por área deixa só as linhas da área escolhida", async ({ page }) => {
    await page.goto("/agenda?dia=2026-10-28");
    const pontos = () =>
      listaDoDia(page)
        .getByRole("listitem")
        .evaluateAll((lis) =>
          lis.map((li) => li.querySelector("[data-area]")?.getAttribute("data-area")),
        );
    expect((await pontos()).length).toBeGreaterThan(0);
    await page.getByLabel("Filtrar por área").selectOption("estudos");
    await expect.poll(async () => [...new Set(await pontos())]).toEqual(["estudos"]);
  });
});
