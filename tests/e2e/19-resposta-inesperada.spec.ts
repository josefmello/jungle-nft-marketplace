import { expect, test } from '@playwright/test'
import { abrir } from './ajudantes'

// Erro visto no celular do José (27/11): uma chamada /api que não chegou ao simulador recebeu a página HTML
// do site com status 200, e a tela quebrou com "Cannot read properties of undefined (reading 'reduce')".
test('resposta que não é JSON vira erro tratado, não dado que quebra a tela', async ({ page }) => {
  await abrir(page)
  const r = await page.evaluate(async () => {
    const { http } = await import('/src/api/client.ts')
    try { await http.get('/rota-que-o-simulador-nao-atende'); return 'aceitou' } catch (e) { return (e as { codigo?: string }).codigo ?? String(e) }
  })
  expect(r).toBe('FALHA_TRANSITORIA')
})
