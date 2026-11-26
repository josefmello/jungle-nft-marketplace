import { expect, test } from '@playwright/test'
import { abrir, adicionarPrimeiroNft, entrar, irParaRevisao } from './ajudantes'

test('preço muda pelo Socket.IO com o NFT no carrinho e o checkout exige nova confirmação', async ({ page }) => {
  await abrir(page)
  await entrar(page)
  await adicionarPrimeiroNft(page)
  await irParaRevisao(page)
  // dispara a mudança no servidor simulado (o evento chega pelo socket.io-client, não por setter)
  await page.getByRole('button', { name: 'Abrir painel de cenários da demonstração' }).click()
  await page.getByRole('button', { name: 'Mudar preço do 1º item do carrinho' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByText('Algo mudou desde que você abriu o pedido:')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Confirmar compra' })).toBeDisabled()
  await page.getByRole('button', { name: 'Aceitar novos valores e revisar' }).click()
  await expect(page.getByText('Algo mudou desde que você abriu o pedido:')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Confirmar compra' })).toBeEnabled()
})

test('eventos duplicados ou antigos não regridem o estado', async ({ page }) => {
  await abrir(page, '/nft/nft-1')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const resultado = await page.evaluate(async () => {
    const { tempoReal } = await import('/src/state/tempo-real.ts')
    const { queryClient } = await import('/src/state/query-client.ts')
    const atual = queryClient.getQueryData<{ versao: number; edicoes: { precoEth: string }[] }>(['nft', 'nft-1'])!
    const novo = structuredClone(atual); novo.versao = atual.versao + 1; novo.edicoes[0].precoEth = '9.99'
    const antigo = structuredClone(atual); antigo.versao = atual.versao; antigo.edicoes[0].precoEth = '0.01'
    const ev = (d: typeof atual, id: string) => ({ id, tipo: 'nft.updated', recurso: { tipo: 'nft', id: 'nft-1' }, versao: d.versao, dados: d, em: new Date().toISOString() })
    tempoReal.receberNft(ev(novo, 'x-novo') as never)
    tempoReal.receberNft(ev(novo, 'x-novo') as never) // duplicado
    tempoReal.receberNft(ev(antigo, 'x-velho') as never) // mais velho
    return queryClient.getQueryData<{ edicoes: { precoEth: string }[] }>(['nft', 'nft-1'])!.edicoes[0].precoEth
  })
  expect(resultado).toBe('9.99')
})

test('desconexão com pedido pendente: ao reconectar, recupera o estado sem criar outra compra', async ({ page }) => {
  await abrir(page)
  await entrar(page)
  await adicionarPrimeiroNft(page)
  await irParaRevisao(page)
  let criacoes = 0
  page.on('request', (r) => { if (r.url().endsWith('/api/orders') && r.method() === 'POST') criacoes++ })
  await page.getByRole('button', { name: 'Confirmar compra' }).click()
  await expect(page.getByText('Aguardando confirmação da rede')).toBeVisible()
  await page.evaluate(async () => (await import('/src/state/tempo-real.ts')).tempoReal.desconectar())
  await page.reload() // recarrega no meio do pedido pendente
  await expect(page.getByRole('heading', { name: 'Seus NFTs agora estão na sua carteira' })).toBeVisible({ timeout: 15_000 })
  expect(criacoes).toBe(1)
})
