import { readFileSync } from "node:fs";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { medirTextos, minimoDe, type Tema } from "./contraste";
import { Pool } from "pg";
import { EMAIL_TESTE, ESTADO_AMIGO, exigirBancoLocal } from "./sessao";

// Contraste medido no navegador, nos dois temas, para o que a verificação visual final apontou.
// O tema vem do aparelho (Ajustes em Automático), então basta emular o esquema de cores.

const TEMAS: Tema[] = ["claro", "escuro"];
const TAMANHOS = [390, 1024, 1440];
const exemplo = JSON.parse(readFileSync("docs/cards/exemplo.json", "utf8"));

async function abrir(page: Page, caminho: string, tema: Tema, largura: number) {
  await page.setViewportSize({ width: largura, height: 900 });
  await page.emulateMedia({ colorScheme: tema === "claro" ? "light" : "dark" });
  await page.goto(caminho);
  await page.waitForLoadState("networkidle");
}

/** Acervo do dono do zero: o cartão só tem "Começar" com cards a revisar, e outros testes respondem. */
async function reimportarCards(request: APIRequestContext) {
  const url = process.env.DATABASE_URL!;
  exigirBancoLocal(url);
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    await pool.query(
      "delete from flashcards where user_id = (select id from users where email = $1)",
      [EMAIL_TESTE],
    );
  } finally {
    await pool.end();
  }
  expect((await request.post("/api/cards/importar", { data: exemplo })).ok()).toBe(true);
}

/** Falha listando cada texto abaixo do mínimo, com cor, fundo e razão medida. */
async function exigirContraste(page: Page, raiz: string) {
  const ruins = (await medirTextos(page, raiz)).filter((m) => m.razao < minimoDe(m));
  expect(ruins, raiz).toEqual([]);
}

test.describe("Contraste dos textos", () => {
  for (const tema of TEMAS) {
    for (const largura of TAMANHOS) {
      const onde = `${tema} ${largura}px`;

      test(`Cards: sessão do dia, botões e rótulos das caixas, ${onde}`, async ({
        page,
        request,
      }) => {
        await reimportarCards(request);
        await abrir(page, "/cards", tema, largura);
        await expect(page.getByRole("link", { name: "Começar" })).toBeVisible();
        await exigirContraste(page, "main");
      });

      test(`Login: subtítulo, ${onde}`, async ({ browser }) => {
        const contexto = await browser.newContext({ storageState: { cookies: [], origins: [] } });
        const page = await contexto.newPage();
        await abrir(page, "/login", tema, largura);
        await exigirContraste(page, "main");
        await contexto.close();
      });

      test(`Aulas: rótulos e lista, ${onde}`, async ({ page }) => {
        await abrir(page, "/aulas", tema, largura);
        await exigirContraste(page, "main");
      });

      // Para o dono o /estudos redireciona para /plano: a tela de verdade é a da conta fora do plano.
      test(`Estudos: sessão do dia e linhas, ${onde}`, async ({ browser }) => {
        const contexto = await browser.newContext({ storageState: ESTADO_AMIGO, locale: "pt-BR" });
        const page = await contexto.newPage();
        await abrir(page, "/estudos", tema, largura);
        await exigirContraste(page, "main");
        await contexto.close();
      });
    }
  }
});
