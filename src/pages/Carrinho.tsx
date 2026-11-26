import { useEffect, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError } from '@/api/client'
import { api } from '@/api/endpoints'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { VitrineNfts } from '@/components/nft/VitrineNfts'
import { ResumoValores } from '@/components/carrinho/ResumoValores'
import { formatEth, multEth } from '@/lib/eth'
import { useAlterarQuantidade, useCarrinho, useCotacao, useRemoverItem } from '@/state/hooks'
import { useCupom } from '@/state/cupom'
import { useSessao } from '@/state/sessao'
import { tempoReal } from '@/state/tempo-real'

export function PaginaCarrinho() {
  const carrinho = useCarrinho()
  const { usuario } = useSessao()
  const [cupom, setCupom] = useCupom()
  const cotacao = useCotacao(cupom, 'ethereum', carrinho.data?.itens.length ? carrinho.data.versao : undefined)
  const alterar = useAlterarQuantidade()
  const remover = useRemoverItem()
  const navegar = useNavigate()
  const [codigo, setCodigo] = useState(cupom ?? '')
  const [erroCupom, setErroCupom] = useState('')
  const [validando, setValidando] = useState(false)
  const [alteracao, setAlteracao] = useState('')

  // preço/estoque de algo no carrinho mudou em tempo real: avisa e o resumo se refaz sozinho
  useEffect(() => tempoReal.ouvir({
    aoNft: (e) => {
      const item = carrinho.data?.itens.find((i) => i.nftId === e.recurso.id); if (!item) return
      const ed = e.dados.edicoes.find((x) => x.id === item.edicaoId)
      const msg = !ed || ed.disponivel === 0 ? `${item.nome} esgotou.` : ed.precoEth !== item.precoEth ? `O preço de ${item.nome} mudou de ${formatEth(item.precoEth)} para ${formatEth(ed.precoEth)}.` : `A disponibilidade de ${item.nome} mudou.`
      setAlteracao(msg); toast.warning('Seu carrinho foi atualizado', { description: msg })
    },
  }), [carrinho.data])

  const aplicarCupom = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!codigo.trim()) return
    setValidando(true); setErroCupom('')
    try { const c = await api.validarCupom(codigo); setCupom(c.codigo); toast.success(`Cupom ${c.codigo} aplicado: ${c.percentual}% de desconto.`) }
    catch (err) { setErroCupom(err instanceof ApiError ? (err.campos?.cupom ?? err.message) : 'Não deu para validar o cupom.') }
    finally { setValidando(false) }
  }

  if (carrinho.isPending) return <div className="space-y-3" aria-busy="true" aria-label="Carregando carrinho">{[0, 1, 2].map((i) => <Skeleton key={i} className="shimmer h-16 w-full" />)}</div>
  if (carrinho.isError) return (
    <div role="alert" className="rounded bg-card p-8 text-center"><p className="font-bold">Não deu para carregar o carrinho.</p><p className="text-sm text-muted-foreground">{carrinho.error.message}</p><Button className="mt-4" onClick={() => carrinho.refetch()}>Tentar de novo</Button></div>
  )
  const itens = carrinho.data.itens
  const avisos = cotacao.data?.avisos ?? []
  const bloqueado = avisos.some((a) => a.tipo === 'indisponivel')

  return (
    <div>
      <nav aria-label="Trilha" className="mb-4 text-sm"><Link to="/">Início</Link> / <Link to="/" hash="catalogo">Mercado</Link> / <span aria-current="page">Carrinho</span></nav>
      <h1 className="mb-4 text-xl font-bold">Seu carrinho</h1>
      {alteracao && <p role="status" className="mb-4 rounded border border-primary bg-card p-3 text-sm">{alteracao}</p>}
      {itens.length === 0 ? (
        <div className="rounded bg-card p-8 text-center"><p className="font-bold">Seu carrinho está vazio.</p><Link to="/" hash="catalogo" className={buttonVariants({ className: 'mt-4' })}>Explorar NFTs</Link></div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
          <section aria-label="Itens do carrinho">
            <ul className="space-y-2">
              {itens.map((i) => {
                const aviso = avisos.find((a) => a.itemId === i.id)
                const maximo = Math.max(1, i.disponivel)
                return (
                  <li key={i.id} className="grid grid-cols-[56px_1fr] items-center gap-3 rounded bg-card p-2 sm:grid-cols-[56px_1fr_auto_auto_auto]">
                    <img src={i.imagem} alt="" width={56} height={56} className="aspect-square rounded object-cover" />
                    <div className="min-w-0">
                      <Link to="/nft/$id" params={{ id: i.nftId }} className="block truncate font-bold hover:text-text-accent">{i.nome}</Link>
                      <p className="text-xs text-muted-foreground">{i.edicaoNome} · {formatEth(i.precoEth)} cada</p>
                      {aviso && <p role="alert" className="text-xs text-destructive">{aviso.tipo === 'preco_mudou' ? `Preço mudou de ${formatEth(aviso.de)} para ${formatEth(aviso.para)}.` : aviso.disponivel === 0 ? 'Esgotou. Remova para continuar.' : `Só restam ${aviso.disponivel}. Ajuste a quantidade.`}</p>}
                    </div>
                    <div className="col-span-2 flex items-center gap-1 sm:col-span-1" role="group" aria-label={`Quantidade de ${i.nome}`}>
                      <Button size="icon" variant="outline" className="size-7" aria-label="Diminuir" disabled={i.quantidade <= 1 || alterar.isPending} onClick={() => alterar.mutate({ itemId: i.id, quantidade: i.quantidade - 1 })}><Minus className="size-3" /></Button>
                      <output className="w-6 text-center" aria-live="polite">{i.quantidade}</output>
                      <Button size="icon" variant="outline" className="size-7" aria-label="Aumentar" disabled={i.quantidade >= maximo || alterar.isPending} onClick={() => alterar.mutate({ itemId: i.id, quantidade: i.quantidade + 1 })}><Plus className="size-3" /></Button>
                    </div>
                    <span className="font-bold text-text-accent">{formatEth(multEth(i.precoEth, i.quantidade))}</span>
                    <Button size="icon" variant="ghost" aria-label={`Remover ${i.nome}`} disabled={remover.isPending} onClick={() => remover.mutate({ itemId: i.id })}><Trash2 className="size-4" /></Button>
                  </li>
                )
              })}
            </ul>
          </section>
          <aside className="h-fit space-y-4 rounded bg-card p-4" aria-label="Resumo do carrinho">
            <h2 className="font-bold">Resumo da carteira</h2>
            <form onSubmit={aplicarCupom} noValidate>
              <label htmlFor="cupom" className="text-xs font-bold">Código promocional</label>
              <div className="mt-1 flex">
                <input id="cupom" value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="Digite o código promocional..." aria-invalid={!!erroCupom} aria-describedby={erroCupom ? 'cupom-erro' : undefined}
                  className="h-9 min-w-0 flex-1 rounded-l border border-input bg-background px-2 text-sm" />
                <Button type="submit" className="rounded-l-none" disabled={validando}>{validando ? 'Validando…' : 'Aplicar'}</Button>
              </div>
              {erroCupom && <p id="cupom-erro" role="alert" className="mt-1 text-xs text-destructive">{erroCupom}</p>}
              {cupom && <p className="mt-1 text-xs">Cupom <b>{cupom}</b> aplicado. <button type="button" className="underline" onClick={() => { setCupom(null); setCodigo('') }}>Remover</button></p>}
            </form>
            <ResumoValores cotacao={cotacao.data} carregando={cotacao.isFetching} />
            {cotacao.isError && <p role="alert" className="text-xs text-destructive">{cotacao.error.message} <button className="underline" onClick={() => cotacao.refetch()}>Tentar de novo</button></p>}
            <Button className="w-full" disabled={bloqueado || !cotacao.data}
              onClick={() => (usuario ? navegar({ to: '/pagamento' }) : navegar({ to: '/', search: { entrar: 'login', redirect: '/pagamento' } }))}>
              {usuario ? 'Conectar e finalizar' : 'Entrar para finalizar'}
            </Button>
            {bloqueado && <p className="text-xs text-destructive">Ajuste os itens indisponíveis para continuar.</p>}
            <Link to="/" hash="catalogo" className="block text-center text-sm text-text-accent hover:underline">Continuar explorando</Link>
          </aside>
        </div>
      )}
      <VitrineNfts titulo="Colecionadores também viram" filtros={{ aba: 'em_alta', ordem: 'em_alta' }} />
    </div>
  )
}
