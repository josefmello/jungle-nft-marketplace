import { expect, test } from '@playwright/test'
import { abrir, adicionarPrimeiroNft } from './ajudantes'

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

test('preço que muda pelo socket pisca no card com a diferença e avisa o leitor de tela', async ({ page }) => {
  await abrir(page)
  const card = page.locator('#catalogo article').first()
  await expect(card).toBeVisible()
  await page.evaluate(async () => {
    const { dispararMudancaDePreco } = await import('/src/mocks/handlers.ts')
    dispararMudancaDePreco('nft-64')
  })
  await expect(card.getByRole('status')).toContainText(/O preço de .* subiu/)
  await expect(card.locator('.preco-subiu')).toBeVisible()
  await expect(card.getByRole('status')).toBeHidden({ timeout: 6000 }) // some sozinho
})

test('selo do carrinho pula quando entra item', async ({ page }) => {
  await abrir(page)
  await adicionarPrimeiroNft(page)
  await expect(page.locator('header .selo-pulo')).toHaveCount(1)
})
