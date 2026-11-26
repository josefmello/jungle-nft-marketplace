import { expect, test } from '@playwright/test'
import { abrir, entrar } from './ajudantes'

test('perfil, senha e carteiras com erros de validação', async ({ page }) => {
  await abrir(page)
  await entrar(page)
  await page.goto('/perfil')
  await page.getByLabel(/^Nome de exibição/).fill('')
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByText('Informe seu nome.')).toBeVisible()
  await page.getByLabel(/^Nome de exibição/).fill('Ana Nova')
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByText('Perfil salvo.')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel(/^Nome de exibição/)).toHaveValue('Ana Nova')

  // senha atual errada
  await page.getByLabel(/^Senha atual/).fill('errada123')
  await page.getByLabel(/^Nova senha/).fill('NovaSenha123')
  await page.getByLabel(/^Confirmar nova senha/).fill('NovaSenha123')
  await page.getByRole('button', { name: 'Salvar senha' }).click()
  await expect(page.locator('#pf-atual-erro')).toHaveText('Senha atual incorreta.')

  // avatar
  await page.locator('#pf-avatar').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') })
  await expect(page.getByRole('img', { name: 'Seu avatar' })).toBeVisible()

  // carteira com endereço inválido
  await page.goto('/perfil/carteiras')
  const end = page.getByLabel(/^Endereço da carteira/).first()
  await end.fill('0x123')
  await page.getByRole('button', { name: 'Salvar carteira' }).first().click()
  await expect(page.getByText(/Endereço inválido/)).toBeVisible()
})
