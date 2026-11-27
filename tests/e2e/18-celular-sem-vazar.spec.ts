import { expect, test, type Page } from '@playwright/test'
import { abrir, adicionarPrimeiroNft, entrar } from './ajudantes'

// Achado do Romano (27/11): no celular, as abas do detalhe do NFT empurravam a página para o lado.
// Agora toda tela é medida em largura de celular, não só a inicial.
// à direita, o vazamento aumenta o scrollWidth; à esquerda, não (o elemento só some), então mede os dois
const sobra = (page: Page) => page.evaluate(() => {
  const direita = document.documentElement.scrollWidth - document.documentElement.clientWidth
  const esquerda = [...document.querySelectorAll('main *, header *')].filter((e) => {
    const r = e.getBoundingClientRect(); return r.width > 0 && r.left < -1 && getComputedStyle(e).position !== 'fixed' && !e.closest('[class*="overflow-x-auto"], .sr-only')
  }).length
  return Math.max(direita, esquerda)
})

for (const largura of [360, 390]) {
  test(`nenhuma tela rola para o lado em ${largura}px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 })
    await abrir(page)
    await entrar(page)
    await adicionarPrimeiroNft(page)
    const telas: [string, () => Promise<void>][] = [
      ['/', async () => { await page.locator('#catalogo article').first().waitFor() }],
      ['/?pagina=2', async () => { await page.getByRole('navigation', { name: 'Paginação' }).waitFor() }],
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
