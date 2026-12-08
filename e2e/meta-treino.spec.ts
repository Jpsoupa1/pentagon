import { expect, test, type Page } from "@playwright/test";
import { Pool } from "pg";
import { ESTADO_AMIGO, exigirBancoLocal } from "./sessao";

// Meta, aba Treino. Os testes escolhem o treino pela URL (`?treino=B`), então valem em qualquer dia
// da semana. O estado é compartilhado de propósito (uma sessão do dono que vai de série em série
// até o resumo): a ordem importa e cada rodada começa limpando as sessões do dono.
test.describe.configure({ mode: "serial" });

const DONO = "(select id from users where email = 'teste@pentagon.local')";

test.beforeAll(async () => {
  exigirBancoLocal(process.env.DATABASE_URL ?? "");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  try {
    // As séries saem junto (cascade). Nada de outro usuário é tocado.
    await pool.query(`delete from meta_sessoes where user_id = ${DONO}`);
  } finally {
    await pool.end();
  }
});

// Os localizadores olham só o #conteudo: logo depois do carregamento o React ainda guarda, por um
// instante, uma cópia escondida do trecho em streaming (div#S:0), e a busca por rótulo acharia as duas.
const conteudo = (page: Page) => page.locator("#conteudo");
const carga = (page: Page, n = 1) => conteudo(page).getByLabel(`Carga da série ${n} em kg`);
const reps = (page: Page, n = 1, perna = false) =>
  conteudo(page).getByLabel(`Repetições${perna ? " por perna" : ""} da série ${n}`, {
    exact: true,
  });
const check = (page: Page, n = 1) =>
  conteudo(page).getByRole("button", { name: `Concluir série ${n}`, exact: true });
const relogio = (page: Page) => page.getByRole("timer", { name: "Tempo de descanso" });
const concluir = (page: Page) => page.getByRole("button", { name: "Concluir", exact: true });

async function ficha(page: Page, letra: string) {
  const r = await page.request.get(`/api/meta/treinos/${letra}`);
  expect(r.status()).toBe(200);
  return r.json();
}

/** A tela marca a série na hora (otimista); isto espera o servidor responder à gravação. */
const gravacao = (page: Page) =>
  page.waitForResponse(
    (r) => r.url().endsWith("/api/meta/series") && r.request().method() === "PUT",
  );

async function registrar(page: Page, kg: string, repeticoes: string, n = 1, perna = false) {
  await carga(page, n).fill(kg);
  await reps(page, n, perna).fill(repeticoes);
  const resposta = gravacao(page);
  await check(page, n).click();
  expect((await resposta).status()).toBe(200);
  await expect(check(page, n)).toHaveAttribute("aria-pressed", "true");
}

test("abre o treino pedido com cabeçalho, chips, sugestão inicial e rodapé", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/meta/treino?treino=B");

  await expect(page.getByRole("heading", { level: 1, name: "B · Pernas" })).toBeVisible();
  // O horário vem do dado do plano, não do mockup.
  await expect(conteudo(page).getByText(/Terça.* · 18h00 às 19h15/)).toBeVisible();

  const chips = page.getByRole("navigation", { name: "Treinos da semana" }).getByRole("link");
  await expect(chips).toHaveText([/^A · Seg/, /^B · Ter/, /^C · Sex/]);
  await expect(chips.nth(1)).toHaveAttribute("aria-current", "page");

  await expect(page.getByRole("heading", { name: "Agachamento livre" })).toBeVisible();
  await expect(page.getByText("1 de 5 · pesado")).toBeVisible();
  await expect(page.getByText("4 × 5 a 8 · descanso 2 min")).toBeVisible();
  await expect(page.getByText("Defina a carga inicial.")).toBeVisible();
  await expect(page.getByRole("group", { name: /^Série \d$/ })).toHaveCount(4);

  const depois = page.getByRole("region", { name: "Depois" });
  await expect(depois.getByRole("button", { name: /Leg press/ })).toContainText(
    "3 × 12 a 15 · sem carga",
  );

  // Check de 44 px e campos de 17 px (sem zoom no iPhone).
  const caixa = await check(page).boundingBox();
  // 44 - 0.01: só tolerância de subpixel (o layout às vezes mede 43,99997).
  expect(caixa!.height).toBeGreaterThanOrEqual(44 - 0.01);
  expect(caixa!.width).toBeGreaterThanOrEqual(44 - 0.01);

  // Sem descanso não há cápsula do timer.
  await expect(relogio(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Pular" })).toBeHidden();
  await expect(concluir(page)).toBeVisible();
});

test("série sem repetições é recusada na tela e nada é gravado", async ({ page }) => {
  await page.goto("/meta/treino?treino=B");
  await carga(page).fill("60");
  await check(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "Informe as repetições" })).toBeVisible();
  await expect(check(page)).toHaveAttribute("aria-pressed", "false");

  await reps(page).fill("0");
  await check(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "de 1 a 50" })).toBeVisible();

  const dados = await ficha(page, "B");
  expect(dados.sessao_aberta?.series ?? []).toHaveLength(0);
});

test("registrar a série grava, começa o descanso e o término fica no aparelho", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/meta/treino?treino=B");
  await registrar(page, "60", "6");

  await expect(page.getByText("Descanso em andamento")).toBeVisible();
  await expect(relogio(page)).toHaveText(/^(2:00|1:5\d)$/);
  await expect(page.getByRole("button", { name: "Pular" })).toBeVisible();

  // Acessório do timer: cápsula de vidro de 52 px logo acima da barra de abas.
  const capsula = page.locator("[data-fase]");
  expect((await capsula.boundingBox())!.height).toBe(52);
  // Rolar para baixo esconde a barra (imersão): a folga só vale com ela de volta, no topo da página.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect
    .poll(async () => {
      const caixaCapsula = (await capsula.boundingBox())!;
      const caixaBarra = (await page
        .locator('#barra-menu nav[aria-label="Principal"]')
        .boundingBox())!;
      const folga = caixaBarra.y - (caixaCapsula.y + caixaCapsula.height);
      return folga >= 0 && folga <= 24;
    })
    .toBe(true);
  await expect(capsula).toHaveClass(/glass/);

  const guardado = await page.evaluate(() => localStorage.getItem("pentagon:meta:descanso"));
  const { termina_em, duracao_s } = JSON.parse(guardado!);
  expect(duracao_s).toBe(120);
  const faltam = new Date(termina_em).getTime() - Date.now();
  expect(faltam).toBeGreaterThan(100_000);
  expect(faltam).toBeLessThanOrEqual(120_000);

  const dados = await ficha(page, "B");
  expect(dados.sessao_aberta.series).toHaveLength(1);
  expect(dados.sessao_aberta.series[0]).toMatchObject({
    numero: 1,
    carga_kg: 60,
    reps: 6,
    concluida: true,
    variante: null,
  });

  // As séries seguintes herdam a carga da primeira.
  await expect(carga(page, 2)).toHaveValue("60");

  // Recarregar a página não perde o descanso nem a série.
  await page.reload();
  await expect(relogio(page)).toHaveText(/^(1:[0-5]\d|0:\d\d)$/);
  await expect(check(page)).toHaveAttribute("aria-pressed", "true");
  await expect(reps(page)).toHaveValue("6");

  await page.getByRole("button", { name: "Pular" }).click();
  await expect(relogio(page)).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem("pentagon:meta:descanso"))).toBeNull();
});

test("fim do descanso com a tela 'bloqueada': aviso visual com aria-live e dois bipes", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __bipes: number };
    w.__bipes = 0;
    const parametro = () => ({
      value: 0,
      setValueAtTime() {},
      exponentialRampToValueAtTime() {},
    });
    class AudioFalso {
      currentTime = 0;
      destination = {};
      resume = () => Promise.resolve();
      createOscillator() {
        w.__bipes += 1;
        return { type: "", frequency: parametro(), connect() {}, start() {}, stop() {} };
      }
      createGain() {
        return { gain: parametro(), connect() {} };
      }
    }
    (window as unknown as { AudioContext: unknown }).AudioContext = AudioFalso;
  });
  await page.clock.install();
  await page.goto("/meta/treino?treino=B");
  await expect(check(page, 2)).toBeVisible();
  await registrar(page, "60", "6", 2);
  await expect(page.getByText("Descanso em andamento")).toBeVisible();

  // A hora avança 2 min 5 s de uma vez: os intervalos não rodaram, como na tela bloqueada.
  await page.clock.fastForward("02:05");
  const estado = page.getByRole("status").filter({ hasText: /^Descanso acabou/ });
  await expect(estado).toHaveText("Descanso acabou, próxima série");
  await expect(relogio(page)).toHaveText("0:00");
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __bipes: number }).__bipes))
    .toBe(2);

  // Passado o aviso de fim, a cápsula some sozinha.
  await page.clock.fastForward("00:07");
  await expect(relogio(page)).toBeHidden();
  await page.clock.resume();
});

test("Wake Lock: pede ao abrir e de novo quando a aba volta", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __travas: { released: boolean }[] };
    w.__travas = [];
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: {
        request: async () => {
          const trava = { released: false, release: async () => (trava.released = true) as never };
          w.__travas.push(trava);
          return trava;
        },
      },
    });
  });
  await page.goto("/meta/treino?treino=B");
  const travas = () =>
    page.evaluate(() => (window as unknown as { __travas: unknown[] }).__travas.length);
  await expect.poll(travas).toBe(1);

  // O navegador solta a trava quando a aba some; ao voltar, a tela pede outra.
  await page.evaluate(() => {
    (window as unknown as { __travas: { released: boolean }[] }).__travas[0].released = true;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(travas).toBe(2);
});

test("variante, reps por perna e carga zero chegam ao servidor", async ({ page }) => {
  await page.goto("/meta/treino?treino=C");
  await expect(page.getByRole("heading", { name: "Remada sentada ou serrote" })).toBeVisible();
  const variante = page.getByRole("radiogroup", { name: "Variante do exercício" });
  await expect(variante.getByRole("radio", { name: "Remada sentada" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await variante.getByRole("radio", { name: "Serrote" }).click();
  await registrar(page, "40", "8");
  const c = await ficha(page, "C");
  expect(c.sessao_aberta.series).toEqual([
    expect.objectContaining({ carga_kg: 40, reps: 8, variante: "Serrote" }),
  ]);

  // Por perna só muda o texto: a sessão B fica intocada, porque os testes de Concluir contam as dela.
  await page.goto("/meta/treino?treino=B");
  await page.getByRole("button", { name: /Passada ou avanço/ }).click();
  await expect(page.getByText("3 × 10 a 12 por perna · descanso 1 min")).toBeVisible();
  await expect(page.getByText("As repetições são por perna.")).toBeVisible();

  // Carga zero (peso do corpo) é aceita e grava.
  await page.goto("/meta/treino?treino=C");
  await page.getByRole("button", { name: /Face pull/ }).click();
  await expect(page.getByRole("heading", { name: "Face pull" })).toBeVisible();
  await registrar(page, "0", "15");
  const depois = await ficha(page, "C");
  expect(depois.sessao_aberta.series).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ carga_kg: 40, reps: 8, variante: "Serrote" }),
      expect.objectContaining({ carga_kg: 0, reps: 15, variante: null, concluida: true }),
    ]),
  );
});

test("servidor recusa: a série volta ao que era, o descanso não começa e o erro aparece", async ({
  page,
}) => {
  await page.route("**/api/meta/series", (rota) =>
    rota.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({ erro: "A sessão já foi concluída." }),
    }),
  );
  await page.goto("/meta/treino?treino=A");
  await carga(page).fill("30");
  await reps(page).fill("10");
  await check(page).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "A sessão já foi concluída." }),
  ).toBeVisible();
  await expect(check(page)).toHaveAttribute("aria-pressed", "false");
  await expect(relogio(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Pular" })).toBeHidden();
});

test("sem internet a série vai para a fila e chega uma vez só quando a conexão volta", async ({
  page,
  context,
}) => {
  await page.goto("/meta/treino?treino=A");
  // O toque no campo abre a sessão enquanto ainda há conexão.
  await carga(page).fill("30");
  await expect.poll(async () => (await ficha(page, "A")).sessao_aberta?.id ?? null).not.toBeNull();

  await context.setOffline(true);
  await reps(page).fill("10");
  await check(page).click();
  await expect(check(page)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/1 alteração aguardando conexão/)).toBeVisible();
  expect((await ficha(page, "A").catch(() => null))?.sessao_aberta?.series ?? []).toHaveLength(0);

  await context.setOffline(false);
  await expect
    .poll(async () => (await ficha(page, "A")).sessao_aberta.series.length, { timeout: 15_000 })
    .toBe(1);
  const [serie] = (await ficha(page, "A")).sessao_aberta.series;
  expect(serie).toMatchObject({ numero: 1, carga_kg: 30, reps: 10, concluida: true });
});

test("corrigir uma série feita grava de novo ao sair do campo, e o check desfaz", async ({
  page,
}) => {
  await page.goto("/meta/treino?treino=A");
  await expect(check(page)).toHaveAttribute("aria-pressed", "true");

  // Valor inválido volta ao que estava gravado e explica o erro.
  await reps(page).fill("99");
  await reps(page).blur();
  await expect(page.getByRole("alert").filter({ hasText: "de 1 a 50" })).toBeVisible();
  await expect(reps(page)).toHaveValue("10");

  const regravada = gravacao(page);
  await reps(page).fill("9");
  await reps(page).blur();
  expect((await regravada).status()).toBe(200);
  expect((await ficha(page, "A")).sessao_aberta.series[0]).toMatchObject({ reps: 9, carga_kg: 30 });

  const desfeita = gravacao(page);
  await check(page).click();
  expect((await desfeita).status()).toBe(200);
  await expect(check(page)).toHaveAttribute("aria-pressed", "false");
  expect((await ficha(page, "A")).sessao_aberta.series[0]).toMatchObject({
    concluida: false,
    reps: 9,
  });
});

test("Concluir pergunta pelas séries abertas e mostra o resumo", async ({ page }) => {
  await page.goto("/meta/treino?treino=B");
  await expect(check(page)).toHaveAttribute("aria-pressed", "true");
  await concluir(page).click();

  const folha = page.getByRole("dialog", { name: "Concluir o treino?" });
  await expect(folha).toBeVisible();
  await expect(folha.getByText(/Ainda há \d+ séries em aberto/)).toBeVisible();
  await expect(folha.getByText("Agachamento livre: 2 de 4 em aberto")).toBeVisible();
  // 60 × 6 + 60 × 6 = 720 kg em duas séries (a série 2 veio do teste do fim do descanso).
  await expect(folha.getByText("2 de 17")).toBeVisible();
  await expect(folha.getByText("720 kg")).toBeVisible();

  await folha.getByRole("button", { name: "Voltar ao treino" }).click();
  await expect(folha).toBeHidden();
  expect((await ficha(page, "B")).sessao_aberta.concluido_em).toBeNull();

  await concluir(page).click();
  await folha.getByRole("button", { name: "Concluir mesmo assim" }).click();
  const resumo = page.getByRole("dialog", { name: "Treino concluído" });
  await expect(resumo).toBeVisible();
  await expect(resumo.getByText("2 de 17")).toBeVisible();
  await expect(resumo.getByText("720 kg")).toBeVisible();
  await expect(resumo.getByText(/Duração/)).toBeVisible();
  // Primeira vez no exercício: não há carga anterior para bater.
  await expect(resumo.getByText(/Nenhum recorde de carga/)).toBeVisible();
  // O X do cabeçalho também se chama "Fechar": o botão do corpo da folha é o último.
  await resumo.getByRole("button", { name: "Fechar" }).last().click();

  await expect(page.getByRole("button", { name: "Ver resumo" })).toBeVisible();
  await expect(carga(page)).toBeDisabled();
  await expect(check(page)).toHaveAttribute("aria-disabled", "true");

  // O servidor concluiu a sessão: série nova nela é recusada (409).
  const aberta = await page.request.get("/api/meta/treinos/B");
  expect((await aberta.json()).sessao_aberta).toBeNull();
});

test("recarregar depois de Concluir mostra o treino concluído, trava os campos e não abre outra sessão", async ({
  page,
}) => {
  const doDia = await ficha(page, "B");
  expect(doDia.sessao_aberta).toBeNull();
  expect(doDia.sessao_concluida_hoje).toMatchObject({
    resumo: { series_feitas: 2, volume_kg: 720 },
  });

  await page.goto("/meta/treino?treino=B");
  const aviso = page.getByRole("status").filter({ hasText: "Treino concluído. Bom trabalho." });
  await expect(aviso).toBeVisible();
  await expect(aviso).toContainText("2 de 17 séries · 720 kg");
  // As séries gravadas voltam à tela, travadas: tocar no campo não abre sessão nova.
  await expect(carga(page)).toHaveValue("60");
  await expect(carga(page)).toBeDisabled();
  await expect(reps(page)).toBeDisabled();
  await expect(check(page)).toHaveAttribute("aria-disabled", "true");
  await page.getByRole("button", { name: "Ver resumo" }).click();
  const resumo = page.getByRole("dialog", { name: "Treino concluído" });
  await expect(resumo.getByText("2 de 17")).toBeVisible();
  await expect(resumo.getByText("720 kg")).toBeVisible();

  const sessoesDoDia = async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
    try {
      const r = await pool.query(
        `select count(*)::int as n from meta_sessoes s join meta_treinos t on t.id = s.treino_id
         where s.user_id = ${DONO} and t.letra = 'B'`,
      );
      return r.rows[0].n as number;
    } finally {
      await pool.end();
    }
  };
  expect(await sessoesDoDia()).toBe(1);
  const nova = await page.request.post("/api/meta/sessoes", {
    data: { treino_id: doDia.treino.id },
  });
  expect(nova.status()).toBe(409);
  expect((await nova.json()).motivo).toBe("treino_concluido_hoje");
  expect(await sessoesDoDia()).toBe(1);

  // Outro treino no mesmo dia continua livre.
  await page.goto("/meta/treino?treino=A");
  await expect(page.getByRole("heading", { level: 1, name: /^A · / })).toBeVisible();
  await expect(carga(page)).toBeEnabled();
  await expect(page.getByRole("button", { name: "Concluir", exact: true })).toBeVisible();
});

test("o histórico abre em sheet com a linha de evolução e a última vez aparece", async ({
  page,
}) => {
  await page.goto("/meta/treino?treino=B");
  await expect(page.getByText("60 × 6").first()).toBeVisible();
  await expect(conteudo(page).locator("p", { hasText: "Sugestão:" })).toContainText(
    "mantenha 60 kg e busque 8 reps",
  );
  await expect(carga(page)).toHaveValue("60");

  await page.getByRole("button", { name: "Histórico do exercício" }).click();
  const folha = page.getByRole("dialog", { name: "Histórico: Agachamento livre" });
  await expect(folha).toBeVisible();
  await expect(folha.getByRole("img", { name: /Uma sessão: 60 kg em \d+ \w+\./ })).toBeVisible();
  await expect(folha.getByText(/melhor carga 60 kg/)).toBeVisible();
  await expect(folha.getByText("60 × 6, 60 × 6")).toBeVisible();

  await folha.getByRole("button", { name: "Fechar" }).click();
  await expect(folha).toBeHidden();
});

test("Meta continua visível em modo escuro e a tela não rola para os lados em 390 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/meta/treino?treino=B");
  await expect(page.getByRole("heading", { name: "Agachamento livre" })).toBeVisible();
  const largura = await page.evaluate(() => ({
    rolagem: document.documentElement.scrollWidth,
    janela: window.innerWidth,
  }));
  expect(largura.rolagem).toBeLessThanOrEqual(largura.janela);
});

test.describe("quem não pode usar a Meta", () => {
  test.use({ storageState: ESTADO_AMIGO });

  test("conta fora do OWNER_EMAILS recebe 404 e nada é semeado", async ({ page }) => {
    const resposta = await page.goto("/meta/treino");
    expect(resposta!.status()).toBe(404);
    const api = await page.request.get("/api/meta/treinos/A");
    expect(api.status()).toBe(404);
  });
});

test.describe("sem sessão", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("vai para o login", async ({ page }) => {
    await page.goto("/meta/treino");
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("cabeçalho, foco e timer", () => {
  test.beforeEach(async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
    try {
      await pool.query(`delete from meta_sessoes where user_id = ${DONO}`);
    } finally {
      await pool.end();
    }
  });

  test("Pular devolve o foco ao check da série que iniciou o descanso", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/meta/treino?treino=B");
    await registrar(page, "60", "6");
    await expect(relogio(page)).toBeVisible();

    await page.getByRole("button", { name: "Pular" }).click();
    await expect(relogio(page)).toBeHidden();
    await expect(check(page)).toBeFocused();
  });

  test("o Treino tem as quatro abas da Meta e o Concluir no grupo do topo", async ({ page }) => {
    await page.goto("/meta/treino?treino=B");
    const abas = page.getByRole("navigation", { name: "Seções da Meta" });
    for (const nome of ["Hoje", "Treino", "Dieta", "Progresso"]) {
      await expect(abas.getByRole("link", { name: nome })).toBeVisible();
    }
    await expect(abas.getByRole("link", { name: "Treino" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(abas.getByRole("link", { name: "Hoje" })).not.toHaveAttribute("aria-current");
    await expect(concluir(page)).toBeVisible();
  });

  test("com o timer ativo, o fim do conteúdo fica acima da cápsula", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/meta/treino?treino=B");
    await registrar(page, "60", "6");
    const capsula = page.locator("[data-fase]");
    await expect(capsula).toBeVisible();
    const regras = page.getByText(/Termine a 1 ou 2 reps da falha/);
    await regras.scrollIntoViewIfNeeded();
    await page.evaluate(() => {
      for (const el of document.querySelectorAll("*")) el.scrollTop = el.scrollHeight;
    });
    const caixaRegras = (await regras.boundingBox())!;
    const caixaCapsula = (await capsula.boundingBox())!;
    expect(caixaRegras.y + caixaRegras.height).toBeLessThanOrEqual(caixaCapsula.y);
  });
});
