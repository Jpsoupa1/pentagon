import { expect, test, type Locator, type Page } from "@playwright/test";
import { ESTADO_AMIGO } from "./sessao";

// Grupo de vidro no topo de Provas, Estudos, Estágio e Lembretes, como Hoje e Agenda.

const CELULAR = { width: 390, height: 844 };

const TELAS_COM_NOVO = [
  { nome: "Provas", caminho: "/provas", area: "Provas", amigo: false },
  // Para a conta do dono o /estudos redireciona para /plano: usa a conta fora do plano.
  { nome: "Estudos", caminho: "/estudos", area: "Estudos", amigo: true },
  { nome: "Estágio", caminho: "/estagio", area: "Estágio", amigo: false },
];

/** Confere o grupo no topo com o botão de 44 px e abre o diálogo (repete o clique até hidratar). */
async function abrirPeloGrupo(page: Page, botao: string, exato: boolean, dialogo: string) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const grupo = page.locator("#conteudo").getByRole("group");
  await expect(grupo).toHaveCount(1);
  const novo: Locator = grupo.getByRole("button", { name: botao, exact: exato });
  const caixa = await novo.boundingBox();
  // O 0.01 é só tolerância de subpixel, sem arredondar a medida.
  expect(caixa?.width ?? 0).toBeGreaterThanOrEqual(44 - 0.01);
  expect(caixa?.height ?? 0).toBeGreaterThanOrEqual(44 - 0.01);
  await expect(async () => {
    await novo.click();
    await expect(page.getByRole("dialog", { name: dialogo })).toBeVisible({ timeout: 1000 });
  }).toPass();
  return page.getByRole("dialog", { name: dialogo });
}

test.describe("Grupo de vidro no topo", () => {
  for (const tela of TELAS_COM_NOVO) {
    test(`${tela.nome}: botão Novo de 44 px abre o Novo item já na área`, async ({
      browser,
      page: padrao,
    }) => {
      const contexto = tela.amigo
        ? await browser.newContext({ storageState: ESTADO_AMIGO, locale: "pt-BR" })
        : null;
      try {
        const page = contexto ? await contexto.newPage() : padrao;
        await page.setViewportSize(CELULAR);
        await page.goto(tela.caminho);
        const folha = await abrirPeloGrupo(page, "Novo", true, "Novo item");
        await expect(folha.getByRole("radio", { name: tela.area })).toBeChecked();
      } finally {
        await contexto?.close();
      }
    });
  }

  test("Lembretes: o Novo lembrete é botão de ícone de 44 px no grupo e abre a folha", async ({
    page,
  }) => {
    await page.setViewportSize(CELULAR);
    await page.goto("/lembretes");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lembretes");
    await abrirPeloGrupo(page, "Novo lembrete", false, "Novo lembrete");
  });
});
