import { expect, test } from '@playwright/test'
import { abrir, adicionarPrimeiroNft, entrar, irParaRevisao } from './ajudantes'

test('faixa ao vivo: mercado ligado mostra compras e mudanças de preço chegando pelo socket', async ({ page }) => {
  await abrir(page)
  const faixa = page.getByRole('region', { name: 'Atividade do mercado ao vivo' })
  await expect(faixa).toContainText('AO VIVO')
  await expect(faixa).toContainText('Acompanhando o mercado em tempo real') // mercado desligado nos testes
  // liga pelo painel, como o avaliador faria
  await page.getByRole('button', { name: 'Abrir painel de cenários da demonstração' }).click()
  await page.getByLabel(/Mercado ao vivo/).check()
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(faixa.getByRole('list', { name: 'Últimas atividades' }).locator('li').first()).toContainText(/comprou|subiu|caiu/, { timeout: 20_000 })
})

test('preço que muda pelo socket pisca no card com a diferença', async ({ page }) => {
  await abrir(page)
  const card = page.locator('#catalogo article').first()
  await expect(card).toBeVisible()
  await page.evaluate(async () => {
    const { dispararMudancaDePreco } = await import('/src/mocks/handlers.ts')
    dispararMudancaDePreco('nft-64')
  })
  await expect(card.locator('[data-mudanca="subiu"]')).toContainText('↑')
  await expect(card.locator('.preco-subiu')).toBeVisible()
  await expect(card.locator('[data-mudanca]')).toBeHidden({ timeout: 6000 }) // some sozinho
})

test('selo do carrinho pula quando entra item', async ({ page }) => {
  await abrir(page)
  await adicionarPrimeiroNft(page)
  await expect(page.locator('header .selo-pulo')).toHaveCount(1)
})

// Achado da 3ª revisão do Argos: qualquer evento de NFT refazia a cotação do checkout.
test('mudança em NFT fora do carrinho não refaz a cotação do checkout', async ({ page }) => {
  await abrir(page)
  await entrar(page)
  await adicionarPrimeiroNft(page) // nft-64
  await irParaRevisao(page)
  let cotacoes = 0
  page.on('request', (r) => { if (r.url().endsWith('/api/quote') && r.method() === 'POST') cotacoes++ })
  await page.evaluate(async () => {
    const { dispararMudancaDePreco } = await import('/src/mocks/handlers.ts')
    for (let i = 0; i < 5; i++) dispararMudancaDePreco('nft-1')
  })
  await page.waitForTimeout(1500)
  expect(cotacoes).toBe(0)
  await expect(page.getByRole('button', { name: 'Confirmar compra' })).toBeEnabled()
})
