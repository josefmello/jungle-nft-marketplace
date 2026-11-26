import { expect, test } from '@playwright/test'
import { abrir } from './ajudantes'

test('skeletons durante carregamento lento, feedback de falha e recuperação', async ({ page }) => {
  await abrir(page, '/', 'lento')
  await expect(page.locator('#catalogo .shimmer').first()).toBeVisible()
  await expect(page.locator('#catalogo article')).toHaveCount(9, { timeout: 15_000 })

  // sem conexão: feedback e nova tentativa
  await page.evaluate(() => localStorage.setItem('jng-mock-cenario', JSON.stringify({ falha: 'offline' })))
  await page.goto('/nft/nft-2')
  await expect(page.getByRole('heading', { name: 'Não deu para carregar este NFT' })).toBeVisible({ timeout: 20_000 })
  await page.evaluate(() => localStorage.setItem('jng-mock-cenario', JSON.stringify({ falha: 'nenhuma' })))
  await page.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('#002')
})
