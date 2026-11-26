import { expect, test } from '@playwright/test'
import { abrir } from './ajudantes'

test('acesso direto ao detalhe e NFT inexistente', async ({ page }) => {
  await abrir(page, '/nft/nft-3')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('#003')
  await expect(page.getByRole('group', { name: 'Galeria' }).getByRole('button')).toHaveCount(3)

  await abrir(page, '/nft/nao-existe')
  await expect(page.getByRole('heading', { name: 'NFT não encontrado' })).toBeVisible()
  await page.getByRole('link', { name: 'Voltar ao catálogo' }).click()
  await expect(page).toHaveURL('/')
})

test('edição esgotada fica indisponível e a quantidade respeita o limite', async ({ page }) => {
  await abrir(page, '/nft/nft-6') // fixture com a primeira edição esgotada
  await expect(page.getByRole('radio', { name: /esgotada/ })).toBeDisabled()
  const mais = page.getByRole('button', { name: 'Aumentar quantidade' })
  for (let i = 0; i < 12; i++) if (await mais.isEnabled()) await mais.click()
  await expect(mais).toBeDisabled()
})

test('rota inexistente mostra 404', async ({ page }) => {
  await abrir(page, '/qualquer/coisa')
  await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible()
})
