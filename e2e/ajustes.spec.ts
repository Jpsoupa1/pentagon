import { expect, test } from "@playwright/test";

// A aparência muda no <html> na hora (sem recarregar) e fica gravada nos ajustes.
test("Ajustes: tema, cor de destaque e movimento trocam sem recarregar e ficam salvos", async ({
  page,
}) => {
  await page.goto("/ajustes");
  const html = page.locator("html");
  let recarregou = false;
  page.on("load", () => (recarregou = true));
  recarregou = false;

  const salvou = () =>
    page.waitForResponse(
      (r) => r.url().endsWith("/api/ajustes") && r.request().method() === "PATCH",
    );

  let resposta = salvou();
  await page.getByRole("radio", { name: "Escuro" }).click();
  expect((await resposta).ok()).toBe(true);
  await expect(html).toHaveAttribute("data-tema", "escuro");

  resposta = salvou();
  await page.getByRole("radio", { name: "Roxo" }).click();
  expect((await resposta).ok()).toBe(true);
  await expect(html).toHaveAttribute("data-destaque", "roxo");

  resposta = salvou();
  await page.getByRole("switch", { name: "Movimento do fundo" }).click();
  expect((await resposta).ok()).toBe(true);
  await expect(html).toHaveAttribute("data-movimento", "off");
  expect(recarregou).toBe(false);

  // Gravado: ao abrir de novo, o servidor já entrega o <html> assim.
  await page.reload();
  await expect(html).toHaveAttribute("data-tema", "escuro");
  await expect(html).toHaveAttribute("data-destaque", "roxo");
  await expect(html).toHaveAttribute("data-movimento", "off");

  // Devolve o padrão para não vazar para os outros testes.
  for (const [nome, tipo] of [
    ["Automático", "radio"],
    ["Azul", "radio"],
  ] as const) {
    const r = salvou();
    await page.getByRole(tipo, { name: nome }).click();
    await r;
  }
  const r = salvou();
  await page.getByRole("switch", { name: "Movimento do fundo" }).click();
  await r;
  await expect(html).toHaveAttribute("data-tema", "auto");
  await expect(html).toHaveAttribute("data-movimento", "on");
});

test("Ajustes: preferência recusada pelo servidor volta ao valor anterior", async ({ page }) => {
  await page.goto("/ajustes");
  await page.route("**/api/ajustes", (rota) =>
    rota.request().method() === "PATCH"
      ? rota.fulfill({ status: 400, json: { erro: "Valor inválido" } })
      : rota.continue(),
  );
  const interruptor = page.getByRole("switch", { name: "Silêncio durante a aula" });
  const antes = await interruptor.getAttribute("aria-checked");
  await interruptor.click();
  await expect(page.getByRole("alert").filter({ hasText: "Valor inválido" })).toBeVisible();
  await expect(interruptor).toHaveAttribute("aria-checked", antes ?? "false");
});
