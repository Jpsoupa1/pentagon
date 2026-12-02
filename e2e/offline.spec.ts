import { expect, test } from "@playwright/test";

// A página offline é estática e guardada pelo service worker: com sessão e tema do usuário,
// ela continua saindo com a aparência padrão.
test("/~offline renderiza com a aparência padrão mesmo com sessão", async ({ page }) => {
  await page.goto("/~offline");
  await expect(page.getByRole("heading", { name: "Sem conexão", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ir para Hoje" })).toBeVisible();
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-tema", "auto");
  await expect(html).toHaveAttribute("data-destaque", "azul");
  await expect(html).toHaveAttribute("data-movimento", "on");
});
