import { expect, test } from '@playwright/test'
import { abrir } from './ajudantes'

test('busca, filtros combinados, ordenação, paginação e restauração pelo histórico', async ({ page }) => {
  await abrir(page)
  const cards = page.locator('#catalogo article')
  await expect(cards).toHaveCount(9)

  // filtro de coleção vai para a URL e volta a paginação para a 1
  await page.getByRole('navigation', { name: 'Paginação' }).getByRole('button', { name: 'Página 2' }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await page.getByRole('checkbox', { name: 'Fotografia' }).click()
  await expect(page).toHaveURL(/categoria=fotografia/)
  await expect(page).not.toHaveURL(/pagina=2/)

  // combinável com outra coleção e com faixa de preço
  await page.getByRole('checkbox', { name: 'Música' }).click()
  await page.getByLabel('Máximo').fill('1.5')
  await page.getByRole('button', { name: 'Aplicar' }).first().click()
  await expect(page).toHaveURL(/precoMax=1.5/)

  // ordenação
  await page.getByLabel('Ordenar por:').selectOption('preco_asc')
  await expect(page).toHaveURL(/ordem=preco_asc/)
  await expect(page.locator('#catalogo [aria-busy="false"]')).toBeVisible() // espera chegar o resultado novo
  const precos = await cards.locator('p').allTextContents()
  const nums = precos.map((t) => parseFloat(t.replace(/[^\d.]/g, ''))).filter((n) => !isNaN(n))
  expect(nums).toEqual([...nums].sort((a, b) => a - b))

  // refresh mantém o estado
  await page.reload()
  await expect(page.getByLabel('Ordenar por:')).toHaveValue('preco_asc')
  await expect(page.getByRole('checkbox', { name: 'Fotografia' })).toBeChecked()

  // voltar no histórico restaura o filtro anterior
  await page.goBack()
  await expect(page).not.toHaveURL(/ordem=preco_asc/)
  await page.goForward()
  await expect(page).toHaveURL(/ordem=preco_asc/)
})

test('busca sem resultado mostra estado vazio', async ({ page }) => {
  await abrir(page, '/?q=nadaencontradoxyz')
  await expect(page.getByText('Nenhum NFT encontrado.')).toBeVisible()
})

test('falha do servidor mostra feedback com opção de tentar de novo', async ({ page }) => {
  await abrir(page, '/', 'erro-servidor')
  await expect(page.getByText('Não deu para carregar os NFTs.')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Tentar de novo' }).first()).toBeVisible()
  // a recuperação com "tentar de novo" é coberta em 12-carregamento.spec.ts
})
