import { expect, test } from "@playwright/test";
import { Pool } from "pg";
import { PLANO_EXEMPLO } from "../tests/plano-exemplo";
import { ESTADO_AMIGO, exigirBancoLocal } from "./sessao";

// Importar o plano da Meta pela tela: o estado vazio, os erros de validação e a troca com confirmação.
// O arquivo roda antes dos outros da Meta (ordem alfabética) e termina com o plano de exemplo importado.

const DONO = "(select id from users where email = 'teste@pentagon.local')";

/** Tira o plano do dono, como se ele nunca tivesse importado. Exercícios, séries e registros saem junto. */
async function tirarPlano() {
  exigirBancoLocal(process.env.DATABASE_URL ?? "");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  try {
    for (const tabela of [
      "meta_series_log",
      "meta_sessoes",
      "meta_treinos",
      "meta_refeicoes",
      "meta_dia",
      "meta_perfil",
    ]) {
      await pool.query(`delete from ${tabela} where user_id = ${DONO}`);
    }
    await pool.query(`update settings set meta_semeada_em = null where user_id = ${DONO}`);
  } finally {
    await pool.end();
  }
}

test.describe("Importar o plano da Meta", () => {
  test("sem plano a Meta mostra o estado de importar, e importar o plano de exemplo funciona", async ({
    page,
  }) => {
    await tirarPlano();
    await page.goto("/meta");
    const vazio = page.getByRole("heading", { name: "Sua Meta ainda não tem plano" });
    await expect(vazio).toBeVisible();
    // O Next também usa role=alert (anunciador de rotas): só vale o aviso dentro do formulário.
    const alerta = page.locator("[aria-live=polite] [role=alert]");
    const importar = page.getByRole("button", { name: "Importar plano" });
    await expect(importar).toBeDisabled();

    // O seletor de arquivo é o botão do app, em português: o nome do arquivo aparece ao lado.
    await expect(page.getByText("Escolher arquivo", { exact: true })).toBeVisible();
    await page.locator("input[type=file]").setInputFiles({
      name: "plano.json",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
    await expect(page.locator("#conteudo").getByText("plano.json", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Plano em JSON")).toHaveValue("{}");

    // Texto que não é JSON.
    await page.getByLabel("Plano em JSON").fill("{ isto não é json");
    await importar.click();
    await expect(alerta).toContainText("não é um JSON válido");

    // Uma altura impossível: o servidor recusa e a tela mostra o motivo, sem importar nada.
    await page
      .getByLabel("Plano em JSON")
      .fill(
        JSON.stringify({ ...PLANO_EXEMPLO, perfil: { ...PLANO_EXEMPLO.perfil, alturaCm: 20 } }),
      );
    await importar.click();
    await expect(alerta).toBeVisible();
    await expect(vazio).toBeVisible();

    await page.getByLabel("Plano em JSON").fill(JSON.stringify(PLANO_EXEMPLO));
    await importar.click();
    await expect(vazio).toBeHidden();
    await expect(page.getByRole("heading", { name: "Meta", level: 1 })).toBeVisible();
  });

  test("com plano, trocar pelos Ajustes pede a confirmação antes de substituir", async ({
    page,
  }) => {
    await page.goto("/ajustes");
    const cartao = page.locator("#plano-da-meta");
    await expect(cartao).toBeVisible();
    await cartao.getByLabel("Plano em JSON").fill(JSON.stringify(PLANO_EXEMPLO));
    await cartao.getByRole("button", { name: "Importar plano" }).click();

    const confirmacao = cartao.getByRole("alertdialog", { name: "Substituir o plano" });
    await expect(confirmacao).toBeVisible();

    // Cancelar não troca nada.
    await confirmacao.getByRole("button", { name: "Cancelar" }).click();
    await expect(confirmacao).toBeHidden();

    await cartao.getByRole("button", { name: "Importar plano" }).click();
    await cartao.getByRole("button", { name: "Substituir plano" }).click();
    await expect(cartao.getByText("Plano importado.")).toBeVisible();
  });

  test.describe("sem ser o dono", () => {
    test.use({ storageState: ESTADO_AMIGO });

    test("o cartão do plano não aparece nos Ajustes", async ({ page }) => {
      await page.goto("/ajustes");
      await expect(page.getByRole("heading", { name: "Ajustes", level: 1 })).toBeVisible();
      await expect(page.locator("#plano-da-meta")).toHaveCount(0);
    });
  });
});
