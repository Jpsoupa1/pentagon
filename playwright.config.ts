import { defineConfig, devices } from "@playwright/test";

const porta = Number(process.env.PORTA_E2E ?? 3100);

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  globalSetup: "./e2e/global-setup.ts",
  use: {
    baseURL: `http://localhost:${porta}`,
    storageState: "e2e/.auth/estado.json",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    // Motor do Safari com tela e toque de iPhone (só os fluxos de interface).
    {
      name: "iphone",
      use: { ...devices["iPhone 15"] },
      grep: /Novo item|Agenda|lembrete|disciplina|Assistente|Barra de abas|Imersão no celular|login leva o destino/,
    },
  ],
  webServer: {
    command: `npm run start -- -p ${porta}`,
    url: `http://localhost:${porta}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      AUTH_SECRET: process.env.AUTH_SECRET ?? "segredo-de-teste-local-com-32-caracteres!",
      AUTH_GITHUB_ID: process.env.AUTH_GITHUB_ID ?? "teste",
      AUTH_GITHUB_SECRET: process.env.AUTH_GITHUB_SECRET ?? "teste",
      // O segundo email entra no app mas fica fora do OWNER_EMAILS: ele não recebe o plano.
      ALLOWED_EMAILS: `${process.env.ALLOWED_EMAILS ?? "teste@pentagon.local"},amigo@pentagon.local`,
      OWNER_EMAILS: "teste@pentagon.local",
      AUTH_URL: `http://localhost:${porta}`,
      // API do Claude simulada (e2e/claude-falso.ts), iniciada no globalSetup.
      ANTHROPIC_BASE_URL: `http://localhost:${porta + 99}`,
      ANTHROPIC_API_KEY: "teste",
    },
  },
});
