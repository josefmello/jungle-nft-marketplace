import { expect, type Page } from '@playwright/test'

export const ANA = { email: 'ana@teste.dev', senha: 'Senha@123' }
export const BRUNO = { email: 'bruno@teste.dev', senha: 'Senha@123' }

/** abre o app num cenário dos mocks (ver README) */
export async function abrir(page: Page, caminho = '/', cenario?: string) {
  const sep = caminho.includes('?') ? '&' : '?'
  await page.goto(cenario ? `${caminho}${sep}cenario=${cenario}` : caminho)
  // o app só monta depois que o MSW sobe; espera o cabeçalho para não agir numa página vazia
  await expect(page.locator('header').first()).toBeAttached()
}

export async function entrar(page: Page, conta = ANA) {
  await page.getByRole('button', { name: 'Entrar' }).first().click()
  const dialogo = page.getByRole('dialog')
  await dialogo.getByPlaceholder('Digite seu e-mail').fill(conta.email)
  await dialogo.getByPlaceholder('Senha').fill(conta.senha)
  await dialogo.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(dialogo).toBeHidden()
}

/** abre o primeiro NFT com estoque do catálogo e coloca no carrinho */
export async function adicionarPrimeiroNft(page: Page, qtd = 1) {
  await page.locator('#catalogo article a').first().click()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  for (let i = 1; i < qtd; i++) await page.getByRole('button', { name: 'Aumentar quantidade' }).click()
  await page.getByRole('button', { name: 'Adicionar ao carrinho' }).click()
  await expect(page.getByText('Adicionado ao carrinho.')).toBeVisible()
}

export async function irParaRevisao(page: Page) {
  await page.goto('/pagamento')
  await page.getByRole('button', { name: 'Revisar pedido' }).click()
  await expect(page.getByText('Total').last()).toBeVisible()
  await page.getByRole('button', { name: 'Conectar carteira' }).click()
  await expect(page.getByText(/Carteira conectada/)).toBeVisible()
}
