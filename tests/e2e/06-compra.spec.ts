import { expect, test } from '@playwright/test'
import { abrir, adicionarPrimeiroNft, entrar, irParaRevisao } from './ajudantes'

test('compra completa: do catálogo ao recibo confirmado', async ({ page }) => {
  await abrir(page)
  await adicionarPrimeiroNft(page, 2)
  await page.getByRole('link', { name: /Carrinho/ }).click()
  await expect(page.getByRole('heading', { name: 'Seu carrinho' })).toBeVisible()
  await expect(page.getByText('Total').last()).toBeVisible()

  // visitante: o botão leva ao login, e depois do login volta para o pagamento com os itens preservados
  await page.getByRole('button', { name: 'Entrar para finalizar' }).click()
  const dialogo = page.getByRole('dialog')
  await dialogo.getByPlaceholder('Digite seu e-mail').fill('ana@teste.dev')
  await dialogo.getByPlaceholder('Senha').fill('Senha@123')
  await dialogo.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page).toHaveURL(/\/pagamento/)

  await irParaRevisao(page)
  await page.getByRole('button', { name: 'Confirmar compra' }).click()
  await expect(page.getByText('Aguardando confirmação da rede')).toBeVisible()
  // a confirmação chega pelo Socket.IO (order.updated)
  await expect(page.getByRole('heading', { name: 'Seus NFTs agora estão na sua carteira' })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByRole('table', { name: 'Itens comprados' })).toContainText('x2')

  // o carrinho fica sem os itens comprados
  await page.goto('/carrinho')
  await expect(page.getByText('Seu carrinho está vazio.')).toBeVisible()
})

test('pagamento recusado mantém os itens no carrinho', async ({ page }) => {
  await abrir(page, '/', 'pagamento-recusado')
  await entrar(page)
  await adicionarPrimeiroNft(page)
  await irParaRevisao(page)
  await page.getByRole('button', { name: 'Confirmar compra' }).click()
  await expect(page.getByRole('heading', { name: 'Pagamento recusado' })).toBeVisible({ timeout: 10_000 })
  await page.getByRole('link', { name: 'Voltar ao carrinho' }).click()
  await expect(page.locator('section[aria-label="Itens do carrinho"] li')).toHaveCount(1)
})
