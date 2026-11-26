import { expect, test } from '@playwright/test'
import { abrir } from './ajudantes'

test('navegação por teclado, foco no diálogo e validação de formulário', async ({ page }) => {
  await abrir(page)
  // primeiro Tab leva ao "pular para o conteúdo"
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Pular para o conteúdo' })).toBeFocused()
  // o diálogo de login prende o foco e o ESC fecha
  await page.getByRole('button', { name: 'Entrar' }).first().click()
  const d = page.getByRole('dialog')
  await expect(d).toBeVisible()
  // o diálogo move o foco para dentro ao abrir; só testa o Tab depois disso
  await expect.poll(() => d.evaluate((el) => el.contains(document.activeElement))).toBe(true)
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    // no fim da lista o foco passa por um "guard" invisível do Base UI e é devolvido ao primeiro item;
    // espera assentar e confere que nunca para num elemento de verdade fora do diálogo
    await expect.poll(() => d.evaluate((el) => {
      const a = document.activeElement
      if (!a || a === document.body || a.hasAttribute('data-base-ui-focus-guard')) return 'em trânsito'
      return el.contains(a) ? 'dentro' : 'fora'
    })).toBe('dentro')
  }
  await d.getByRole('button', { name: 'Entrar', exact: true }).click()
  const email = d.getByPlaceholder('Digite seu e-mail')
  await expect(email).toHaveAttribute('aria-invalid', 'true')
  await expect(email).toHaveAttribute('aria-describedby', 'conta-email-erro')
  await page.keyboard.press('Escape')
  await expect(d).toBeHidden()
})

test('sem rolagem horizontal nas larguras pedidas', async ({ page }) => {
  for (const largura of [390, 768, 1440]) {
    await page.setViewportSize({ width: largura, height: 900 })
    await abrir(page)
    await expect(page.locator('#catalogo article').first()).toBeVisible()
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(sobra, `largura ${largura}`).toBeLessThanOrEqual(0)
  }
})
