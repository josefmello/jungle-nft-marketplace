import { expect, test, type Page } from '@playwright/test'
import { abrir, adicionarPrimeiroNft, entrar } from './ajudantes'

// Achado do Romano (27/11): no celular, as abas do detalhe do NFT empurravam a página para o lado.
// Agora toda tela é medida em largura de celular, não só a inicial.
const sobra = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

for (const largura of [360, 390]) {
  test(`nenhuma tela rola para o lado em ${largura}px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 })
    await abrir(page)
    await entrar(page)
    await adicionarPrimeiroNft(page)
    const telas: [string, () => Promise<void>][] = [
      ['/', async () => { await page.locator('#catalogo article').first().waitFor() }],
      ['/nft/nft-62', async () => { await page.getByRole('tab', { name: /Avaliações/ }).click(); await page.getByRole('list', { name: 'Distribuição das notas' }).waitFor() }],
      ['/nft/nft-3', async () => { await page.getByRole('heading', { level: 1 }).waitFor() }],
      ['/carrinho', async () => { await page.getByRole('heading', { name: 'Seu carrinho' }).waitFor() }],
      ['/pagamento', async () => { await page.getByRole('button', { name: /Revisar pedido|Carregando/ }).waitFor() }],
      ['/perfil', async () => { await page.getByLabel(/^Nome de exibição/).waitFor() }],
      ['/perfil/carteiras', async () => { await page.getByLabel(/^Endereço da carteira/).first().waitFor() }],
    ]
    for (const [rota, pronta] of telas) {
      await page.goto(rota); await pronta(); await page.waitForTimeout(300)
      expect(await sobra(page), `${rota} em ${largura}px`).toBeLessThanOrEqual(0)
    }
  })
}
