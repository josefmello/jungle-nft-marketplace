import { expect, test } from '@playwright/test'
import { ANA, BRUNO, abrir, entrar } from './ajudantes'

test('cadastro com validação e conflito de e-mail', async ({ page }) => {
  await abrir(page, '/?entrar=cadastro')
  const d = page.getByRole('dialog')
  await d.getByRole('button', { name: 'Criar conta' }).last().click()
  await expect(d.getByText('Informe seu nome.')).toBeVisible()
  await d.getByPlaceholder('Nome de exibição').fill('Teste')
  await d.getByPlaceholder('Nome de usuário').fill('teste_novo')
  await d.getByPlaceholder('Digite seu e-mail').fill(ANA.email) // já existe
  await d.getByPlaceholder('Senha', { exact: true }).fill('SenhaForte1')
  await d.getByPlaceholder('Confirmar senha').fill('SenhaForte1')
  await d.getByRole('button', { name: 'Criar conta' }).last().click()
  await expect(d.getByText('E-mail já cadastrado.')).toBeVisible()
  await d.getByPlaceholder('Digite seu e-mail').fill('novo@teste.dev')
  await d.getByRole('button', { name: 'Criar conta' }).last().click()
  await expect(d).toBeHidden()
  await expect(page.getByRole('button', { name: /Conta de Teste/ })).toBeVisible()
})

test('login, sessão recuperada no refresh, logout e troca de usuário', async ({ page }) => {
  await abrir(page)
  await entrar(page, ANA)
  await page.reload()
  await expect(page.getByRole('button', { name: /Conta de Ana/ })).toBeVisible()
  await page.getByRole('button', { name: /Conta de Ana/ }).click()
  await page.getByRole('menuitem', { name: 'Sair' }).click()
  await expect(page.getByRole('button', { name: 'Entrar' }).first()).toBeVisible()
  await entrar(page, BRUNO)
  // o Bruno não vê as carteiras da Ana (dados privados isolados por usuário)
  await page.goto('/perfil/carteiras')
  await expect(page.getByText('Carteira principal')).toBeVisible()
  await expect(page.locator('main')).not.toContainText('0x8f3a')
})

test('sessão expirada durante a navegação leva ao login e volta para onde estava', async ({ page }) => {
  await abrir(page, '/', 'sessao-5s') // cenário de teste: a sessão dura 5 s
  await entrar(page, ANA)
  await page.goto('/perfil')
  await expect(page.getByLabel(/^Nome de exibição/)).toHaveValue('Ana Colecionadora')
  await page.waitForTimeout(6000)
  await page.getByRole('button', { name: 'Salvar' }).first().click()
  await expect(page.getByText('Sua sessão expirou.', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(/entrar=login/)
  await expect(page).toHaveURL(/redirect=%2Fperfil|redirect=\/perfil/)
})

test('rota privada sem sessão pede login', async ({ page }) => {
  await abrir(page, '/perfil')
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page).toHaveURL(/entrar=login/)
})
