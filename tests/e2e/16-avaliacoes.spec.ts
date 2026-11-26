import { expect, test } from '@playwright/test'
import { abrir } from './ajudantes'

test('avaliações: resumo perto do preço abre a aba com média, distribuição e lista', async ({ page }) => {
  await abrir(page, '/nft/nft-3')
  await expect(page.locator('dt:has-text("Coleção") + dd')).toHaveText('Música') // nome da coleção, não o id
  const resumo = page.getByRole('button', { name: /avaliações de colecionadores, nota média/ })
  await expect(resumo).toBeVisible()
  const total = Number((await resumo.textContent())!.match(/(\d+) avaliações/)![1])
  await resumo.click()
  const aba = page.getByRole('tab', { name: /Avaliações de colecionadores/ })
  await expect(aba).toHaveAttribute('aria-selected', 'true')
  await expect(aba).toContainText(`(${total})`)
  const painel = page.getByRole('tabpanel')
  await expect(painel.getByRole('list', { name: 'Distribuição das notas' })).toBeVisible()
  await expect(painel.getByText(/nota \d de 5/)).toHaveCount(total)
  // teclado: setas trocam de aba
  await aba.focus(); await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('tab', { name: 'Detalhes do NFT' })).toHaveAttribute('aria-selected', 'true')
})
