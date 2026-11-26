import { expect, test } from '@playwright/test'
import { abrir, adicionarPrimeiroNft, entrar, irParaRevisao } from './ajudantes'

test('clique repetido cria um pedido só', async ({ page }) => {
  await abrir(page)
  await entrar(page)
  await adicionarPrimeiroNft(page)
  await irParaRevisao(page)
  let criacoes = 0
  page.on('request', (r) => { if (r.url().endsWith('/api/orders') && r.method() === 'POST') criacoes++ })
  const botao = page.getByRole('button', { name: 'Confirmar compra' })
  await botao.click()
  // cliques extras logo em seguida (o botão trava enquanto envia e some ao navegar)
  await botao.click({ force: true, timeout: 500 }).catch(() => {})
  await botao.click({ force: true, timeout: 500 }).catch(() => {})
  await expect(page.getByRole('heading', { name: 'Seus NFTs agora estão na sua carteira' })).toBeVisible({ timeout: 12_000 })
  expect(criacoes).toBe(1)
})

test('timeout depois de criar o pedido: a nova tentativa recupera o MESMO pedido (idempotência)', async ({ page }) => {
  await abrir(page, '/', 'timeout-pedido')
  await entrar(page)
  await adicionarPrimeiroNft(page)
  await irParaRevisao(page)
  const chaves: string[] = []
  page.on('request', (r) => { if (r.url().endsWith('/api/orders') && r.method() === 'POST') chaves.push(r.headers()['idempotency-key']) })
  await page.getByRole('button', { name: 'Confirmar compra' }).click()
  await expect(page.getByRole('heading', { name: 'Seus NFTs agora estão na sua carteira' })).toBeVisible({ timeout: 25_000 })
  expect(chaves.length).toBe(2)
  expect(chaves[0]).toBe(chaves[1])
})
