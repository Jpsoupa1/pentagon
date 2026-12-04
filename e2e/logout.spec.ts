import { expect, test, type Browser, type Page } from "@playwright/test";
import { criarSessaoDeOutroUsuario, EMAIL_TESTE } from "./sessao";

// Dado de saúde (Meta) não pode sobreviver ao logout no aparelho: nem no cache de páginas do
// service worker, nem no banco local. Cada teste usa uma sessão própria do dono, porque sair
// apaga a sessão no servidor e derrubaria o estado compartilhado dos outros testes.

test.skip(
  ({ browserName }) => browserName !== "chromium",
  "Service worker com offline só é confiável no Chromium do Playwright",
);

async function abrirComoDono(browser: Browser): Promise<Page> {
  const estado = await criarSessaoDeOutroUsuario(process.env.DATABASE_URL!, EMAIL_TESTE);
  const contexto = await browser.newContext({ storageState: estado, locale: "pt-BR" });
  const page = await contexto.newPage();
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  // Com o service worker no controle, a visita à Meta fica guardada no cache de páginas.
  await page.reload();
  await page.goto("/meta");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect
    .poll(
      () => page.evaluate(async () => !!(await (await caches.open("paginas")).match("/meta"))),
      {
        timeout: 15_000,
      },
    )
    .toBe(true);
  return page;
}

test("logado, a Meta continua abrindo offline", async ({ browser }) => {
  const page = await abrirComoDono(browser);
  await page.context().setOffline(true);
  await page.goto("/meta");
  await expect(page.getByRole("heading", { name: "Sem conexão", level: 1 })).toHaveCount(0);
  await expect(page.locator("body")).toContainText("kg");
  await page.context().close();
});

test("depois de sair, a Meta offline cai na página sem conexão e sem dado de saúde", async ({
  browser,
}) => {
  const page = await abrirComoDono(browser);
  await page.goto("/ajustes");
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/login/);
  expect(
    await page.evaluate(async () => [await caches.has("paginas"), await caches.has("apis")]),
  ).toEqual([false, false]);

  await page.context().setOffline(true);
  await page.goto("/meta");
  await expect(page.getByRole("heading", { name: "Sem conexão", level: 1 })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("kg");
  await page.context().close();
});

// ---------------------------------------------------------------- Fila pendente ao sair

const PENDENTE = { texto: "Lembrete da fila ao sair", data: "2026-12-20", hora: "09:00" };

/** Põe um lembrete na fila do aparelho, do mesmo jeito que o app faz sem conexão. */
async function enfileirarLembrete(page: Page) {
  await page.evaluate(
    (corpo) =>
      new Promise<void>((ok, erro) => {
        const abrir = indexedDB.open("pentagon", 2);
        abrir.onsuccess = () => {
          const tx = abrir.result.transaction("fila", "readwrite");
          tx.objectStore("fila").add({
            metodo: "POST",
            url: "/api/lembretes",
            corpo: { ...corpo, repetir: "nunca" },
            criadoEm: Date.now(),
          });
          tx.oncomplete = () => {
            abrir.result.close();
            ok();
          };
          tx.onerror = () => erro(tx.error);
        };
        abrir.onerror = () => erro(abrir.error);
      }),
    PENDENTE,
  );
}

const pendentesNoAparelho = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((ok) => {
        const abrir = indexedDB.open("pentagon", 2);
        abrir.onsuccess = () => {
          const req = abrir.result.transaction("fila").objectStore("fila").count();
          req.onsuccess = () => {
            abrir.result.close();
            ok(req.result);
          };
        };
      }),
  );

/**
 * Espera o botão Sair estar hidratado: antes disso o clique cai no HTML do servidor e se perde.
 * O React 19 marca o nó com a chave __reactProps$ ao hidratar.
 */
async function abrirAjustes(page: Page) {
  await page.goto("/ajustes");
  await page.waitForFunction(() =>
    [...document.querySelectorAll("button")]
      .filter((b) => b.textContent?.trim() === "Sair")
      .some((b) => Object.keys(b).some((k) => k.startsWith("__reactProps$"))),
  );
}

async function lembretesDoDono(browser: Browser) {
  const estado = await criarSessaoDeOutroUsuario(process.env.DATABASE_URL!, EMAIL_TESTE);
  const contexto = await browser.newContext({ storageState: estado });
  const r = await contexto.request.get("/api/lembretes");
  const lista = (await r.json()) as { texto: string }[];
  await contexto.close();
  return lista.filter((l) => l.texto === PENDENTE.texto).length;
}

test("com rede, a fila é enviada antes de limpar e o lembrete aparece no servidor", async ({
  browser,
}) => {
  const antes = await lembretesDoDono(browser);
  const page = await abrirComoDono(browser);
  await abrirAjustes(page);
  await enfileirarLembrete(page);
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/login/);
  expect(await lembretesDoDono(browser)).toBe(antes + 1);
  await page.context().close();
});

test("sem enviar a fila, Cancelar mantém tudo e Sair mesmo assim apaga e sai", async ({
  browser,
}) => {
  const antes = await lembretesDoDono(browser);
  const page = await abrirComoDono(browser);
  await abrirAjustes(page);
  await enfileirarLembrete(page);
  // O servidor recusa o envio: a alteração fica pendente.
  await page.route("**/api/lembretes", (rota) => rota.fulfill({ status: 503, body: "{}" }));

  await page.getByRole("button", { name: "Sair" }).click();
  const folha = page.getByRole("dialog", { name: "Sair da conta" });
  await expect(folha.getByText(/1 alteração ainda não foi enviada/)).toBeVisible();
  await folha.getByRole("button", { name: "Cancelar" }).click();
  await expect(folha).toBeHidden();
  await expect(page).toHaveURL(/\/ajustes/);
  expect(await pendentesNoAparelho(page)).toBe(1);
  expect((await page.request.get("/api/lembretes")).status()).toBe(200);

  await page.getByRole("button", { name: "Sair" }).click();
  await folha.getByRole("button", { name: "Sair mesmo assim" }).click();
  await expect(page).toHaveURL(/\/login/);
  expect(await lembretesDoDono(browser)).toBe(antes);
  await page.context().close();
});
