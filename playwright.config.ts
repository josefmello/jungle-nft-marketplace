import { defineConfig, devices } from '@playwright/test'

// Testes E2E rodam contra o app com os mocks do MSW. Cada teste começa com navegador limpo
// (contexto novo = banco simulado no estado inicial; só a chave que desliga o mercado ao vivo vem marcada).
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45_000,
  expect: { timeout: 8_000, toHaveScreenshot: { maxDiffPixelRatio: 0.02, animations: 'disabled' } },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  reporter: [['html', { open: 'never' }], ['list']],
  use: {
    baseURL: 'http://localhost:5190',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // o "mercado ao vivo" do mock muda preço e estoque sozinho; nos testes ele começa desligado
    // (quem testa a faixa ao vivo liga de propósito)
    storageState: { cookies: [], origins: [{ origin: 'http://localhost:5190', localStorage: [{ name: 'jng-mock-mercado', value: 'off' }] }] },
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npm run dev -- --port 5190 --strictPort',
    url: 'http://localhost:5190',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
