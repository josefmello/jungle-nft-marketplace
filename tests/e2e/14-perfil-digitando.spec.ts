import { expect, test } from '@playwright/test'
import { abrir, entrar } from './ajudantes'

// O formulário do perfil assume os dados do servidor quando eles chegam. Uma nova busca com os
// MESMOS dados (ex.: voltar para a aba) não pode apagar o que a pessoa está digitando.
test('perfil: nova busca do servidor não apaga o que está sendo digitado', async ({ page }) => {
  await abrir(page)
  await entrar(page)
  await page.goto('/perfil')
  const nome = page.getByLabel(/^Nome de exibição/)
  await expect(nome).toHaveValue(/.+/)
  await nome.fill('Ana Digitando')

  // volta para a aba: o TanStack Query busca o perfil de novo
  const rebusca = page.waitForResponse((r) => r.url().endsWith('/api/profile') && r.request().method() === 'GET')
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await rebusca
  await page.waitForTimeout(300)
  await expect(nome).toHaveValue('Ana Digitando')
})
