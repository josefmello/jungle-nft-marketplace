// Painel de cenários da demonstração (só existe com os mocks ligados). Escolhe o cenário do MSW,
// restaura os dados conhecidos e dispara eventos de tempo real. Não é usado pelos fluxos do app.
import { useState } from 'react'
import { FlaskConical } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { queryClient } from '@/state/query-client'
import { tempoReal } from '@/state/tempo-real'

const PRESETS = [
  ['padrao', 'Padrão'], ['lento', 'Rede lenta'], ['latencia-variavel', 'Latência variável'], ['offline', 'Sem conexão'], ['erro-servidor', 'Erro 503'],
  ['vazio', 'Catálogo vazio'], ['sessao-curta', 'Sessão expira em 45 s'], ['preco-muda', 'Preço muda no carrinho'], ['esgota-no-checkout', 'Esgota no checkout'],
  ['timeout-pedido', 'Timeout ao criar pedido'], ['pagamento-recusado', 'Pagamento recusado'],
] as const

export function PainelCenarios() {
  const [atual, setAtual] = useState(() => { try { return new URL(location.href).searchParams.get('cenario') || localStorage.getItem('jng-mock-cenario-nome') || 'padrao' } catch { return 'padrao' } })
  const [mercado, setMercado] = useState(() => { try { return localStorage.getItem('jng-mock-mercado') !== 'off' } catch { return true } })
  if (import.meta.env.VITE_MOCKS === 'off') return null

  const escolher = async (nome: string) => {
    const { PRESETS: P, definirCenario, CENARIO_PADRAO } = await import('@/mocks/db')
    definirCenario({ ...CENARIO_PADRAO, ...P[nome] })
    try { localStorage.setItem('jng-mock-cenario-nome', nome) } catch { /* ignora */ }
    setAtual(nome)
    queryClient.invalidateQueries()
  }
  const resetar = async () => {
    const { resetar: r } = await import('@/mocks/db')
    await r()
    try { ['jng-sessao', 'jng-carrinho-visitante'].forEach((k) => localStorage.removeItem(k)); sessionStorage.clear() } catch { /* ignora */ }
    location.assign('/')
  }
  const mudarPreco = async () => {
    const { db } = await import('@/mocks/db')
    const { dispararMudancaDePreco } = await import('@/mocks/handlers')
    const c = Object.values(db().carrinhos).find((x) => x.itens.length)
    dispararMudancaDePreco(c?.itens[0].nftId ?? 'nft-1', c?.itens[0].edicaoId)
  }

  const alternarMercado = (on: boolean) => { try { if (on) localStorage.removeItem('jng-mock-mercado'); else localStorage.setItem('jng-mock-mercado', 'off') } catch { /* ignora */ } setMercado(on) }

  return (
    <Sheet>
      <SheetTrigger render={<Button size="icon" variant="outline" className="fixed bottom-4 right-4 z-40 rounded-full shadow-lg" aria-label="Abrir painel de cenários da demonstração" />}><FlaskConical className="size-4" /></SheetTrigger>
      <SheetContent side="right" className="overflow-y-auto bg-card">
        <SheetHeader className="pr-12">
          <SheetTitle>Cenários da demonstração</SheetTitle>
          <SheetDescription>Mocks do MSW. Também dá para usar a URL: <code>?cenario=nome</code>.</SheetDescription>
        </SheetHeader>
        <div className="space-y-4 px-4 pb-6">
          <fieldset>
            <legend className="mb-2 text-sm font-bold">Cenário ativo</legend>
            {PRESETS.map(([id, rotulo]) => (
              <label key={id} className="flex items-center gap-2 py-1 text-sm">
                <input type="radio" name="cenario" checked={atual === id} onChange={() => escolher(id)} /> {rotulo} <code className="text-xs text-muted-foreground">{id}</code>
              </label>
            ))}
          </fieldset>
          <div className="space-y-2">
            <p className="text-sm font-bold">Eventos em tempo real</p>
            <label className="flex items-center gap-2 py-1 text-sm">
              <input type="checkbox" checked={mercado} onChange={(e) => alternarMercado(e.target.checked)} />
              Mercado ao vivo (outros colecionadores comprando, preços mudando)
            </label>
            <Button size="sm" variant="outline" className="h-auto w-full whitespace-normal py-1.5" onClick={mudarPreco}>Mudar preço do 1º item do carrinho</Button>
            <Button size="sm" variant="outline" className="w-full" onClick={() => tempoReal.desconectar()}>Derrubar conexão</Button>
            <Button size="sm" variant="outline" className="w-full" onClick={() => tempoReal.reconectar()}>Reconectar</Button>
          </div>
          <Button size="sm" variant="destructive" className="w-full" onClick={resetar}>Restaurar dados iniciais</Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
