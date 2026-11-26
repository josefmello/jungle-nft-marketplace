import { expect, test, type Page } from '@playwright/test'
import { BRUNO, abrir, adicionarPrimeiroNft, entrar, irParaRevisao } from './ajudantes'

async function sair(page: Page) {
  await page.getByRole('button', { name: /^Conta de / }).click()
  await page.getByRole('menuitem', { name: 'Sair' }).click()
  await expect(page.getByRole('button', { name: 'Entrar' }).first()).toBeVisible()
}

// Achado do Argos (26/11): o checkout guardado no sessionStorage não tinha dono.
test('outra conta na mesma aba não herda o pedido pendente nem o rascunho do checkout', async ({ page }) => {
  await abrir(page)
  await entrar(page)
  await adicionarPrimeiroNft(page)
  await irParaRevisao(page)
  await page.getByRole('button', { name: 'Confirmar compra' }).click()
  // sai da página enquanto o pedido ainda está pendente (a tela diz que pode)
  await expect(page.getByRole('heading', { name: 'Aguardando confirmação da rede' })).toBeVisible()
  await page.goto('/')
  await sair(page)

  await entrar(page, BRUNO)
  await adicionarPrimeiroNft(page)
  await page.goto('/pagamento')
  await expect(page).toHaveURL(/\/pagamento$/)
  await expect(page.getByLabel(/^Nome de exibição/)).not.toHaveValue(/Ana/)
  await expect(page.getByLabel(/^E-mail/)).not.toHaveValue('ana@teste.dev')
})
