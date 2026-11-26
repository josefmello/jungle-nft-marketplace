import { expect, test } from '@playwright/test'
import { abrir } from './ajudantes'

// Achados da 2ª revisão do Argos (26/11).
test('quantidade escolhida num NFT não passa para o próximo (mesmo com o próximo já em cache)', async ({ page }) => {
  await abrir(page, '/nft/nft-1')
  const vitrine = page.getByRole('region', { name: 'Mais desta coleção' })
  const segundo = vitrine.locator('article a').nth(1)
  await segundo.click()
  await expect(page.getByRole('group', { name: 'Quantidade' }).locator('output')).toHaveText('1')
  await page.goBack()
  await page.getByRole('button', { name: 'Aumentar quantidade' }).click()
  await expect(page.getByRole('group', { name: 'Quantidade' }).locator('output')).toHaveText('2')
  await vitrine.locator('article a').nth(1).click()
  await expect(page).not.toHaveURL(/nft-1$/)
  await expect(page.getByRole('group', { name: 'Quantidade' }).locator('output')).toHaveText('1')
})

test('faixa de preço malformada avisa em vez de ser ignorada', async ({ page }) => {
  await abrir(page)
  await page.getByLabel('Mínimo').fill('1.')
  await expect(page.getByText('Use só números, como 1.5.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Aplicar' })).toBeDisabled()
})
