import { expect, test } from '@playwright/test'
import { abrir, adicionarPrimeiroNft, entrar } from './ajudantes'

test('favoritos persistem e a falha da mutation volta o estado (otimista com rollback)', async ({ page }) => {
  await abrir(page)
  // espera a lista de favoritos chegar: clicar antes faz a resposta do GET sobrescrever o otimista
  const favoritosCarregados = page.waitForResponse((r) => r.url().endsWith('/api/favorites') && r.request().method() === 'GET')
  await entrar(page)
  await favoritosCarregados
  const coracao = page.locator('#catalogo article').first().getByRole('button', { name: /Favoritar/ })
  const salvo = page.waitForResponse((r) => r.url().includes('/api/favorites/') && r.request().method() === 'PUT')
  await coracao.click()
  await expect(page.locator('#catalogo article').first().getByRole('button', { name: /Tirar .* dos favoritos/ })).toBeVisible()
  await salvo // o coração muda antes do servidor responder; só recarrega depois de salvo
  await page.reload()
  await expect(page.locator('#catalogo article').first().getByRole('button', { name: /Tirar .* dos favoritos/ })).toBeVisible()

  // a API cai: o coração muda na hora e volta quando a mutation falha
  // (page.route não vê o que o MSW responde no service worker; o cenário do mock é lido a cada requisição)
  await page.evaluate(() => localStorage.setItem('jng-mock-cenario', JSON.stringify({ falha: 'erro500' })))
  const segundo = page.locator('#catalogo article').nth(1)
  await segundo.getByRole('button', { name: /Favoritar/ }).click()
  await expect(page.getByText('Não deu para salvar o favorito.')).toBeVisible()
  await expect(segundo.getByRole('button', { name: /Favoritar/ })).toBeVisible()
})

test('carrinho: quantidade, remoção, cupom e persistência após refresh e login', async ({ page }) => {
  await abrir(page)
  await adicionarPrimeiroNft(page)
  await page.goto('/carrinho')
  await page.getByRole('button', { name: 'Aumentar' }).click()
  await expect(page.locator('section[aria-label="Itens do carrinho"] output')).toHaveText('2')

  // cupom inválido e expirado
  await page.getByLabel('Código promocional').fill('XPTO')
  await page.getByRole('button', { name: 'Aplicar' }).click()
  await expect(page.getByText('Esse código não existe.')).toBeVisible()
  await page.getByLabel('Código promocional').fill('EXPIRADO')
  await page.getByRole('button', { name: 'Aplicar' }).click()
  await expect(page.getByText('Esse código já expirou.')).toBeVisible()
  await page.getByLabel('Código promocional').fill('JUNGLE10')
  await page.getByRole('button', { name: 'Aplicar' }).click()
  await expect(page.getByText(/Desconto \(JUNGLE10, 10%\)/)).toBeVisible()

  // refresh mantém o carrinho do visitante e o login junta com a conta
  await page.reload()
  await expect(page.locator('section[aria-label="Itens do carrinho"] li')).toHaveCount(1)
  await entrar(page)
  await page.goto('/carrinho')
  await expect(page.locator('section[aria-label="Itens do carrinho"] output')).toHaveText('2')

  await page.getByRole('button', { name: /^Remover .+/ }).click()
  await expect(page.getByText('Seu carrinho está vazio.')).toBeVisible()
})
