import { useEffect } from 'react'
import { CHAVES_CHECKOUT } from '@/state/checkout-local'
const ler = (k: string): { pedidoId?: string } | null => { try { return JSON.parse(sessionStorage.getItem(k) || 'null') } catch { return null } }
import { Link, useParams } from '@tanstack/react-router'
import { CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { ApiError } from '@/api/client'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatEth } from '@/lib/eth'
import { usePedido } from '@/state/hooks'

export function PaginaPedido() {
  const { id } = useParams({ from: '/pedido/$id' })
  const pedido = usePedido(id)
  const p = pedido.data

  // pedido terminou (confirmado ou recusado): a tentativa de checkout pode ser esquecida
  useEffect(() => {
    if (!p || p.status === 'pendente') return
    try { sessionStorage.removeItem('jng-checkout-tentativa'); if (p.status === 'confirmado') { sessionStorage.removeItem('jng-checkout-rascunho'); sessionStorage.removeItem('jng-cupom') } } catch { /* ignora */ }
  }, [p])

  if (pedido.isPending) return <div className="mx-auto max-w-xl space-y-3" aria-busy="true" aria-label="Carregando pedido"><Skeleton className="shimmer h-24" /><Skeleton className="shimmer h-48" /></div>
  if (pedido.isError) {
    const e = pedido.error as ApiError
    // pedido que não existe ou não é desta conta não pode prender o checkout em redirecionamento
    if (e.status === 403 || e.status === 404) { try { if (ler(CHAVES_CHECKOUT.tentativa)?.pedidoId === id) sessionStorage.removeItem(CHAVES_CHECKOUT.tentativa) } catch { /* ignora */ } }
    return (
      <div role="alert" className="mx-auto max-w-md rounded bg-card p-8 text-center">
        <h1 className="font-bold">{e.status === 404 ? 'Pedido não encontrado' : e.status === 403 ? 'Esse pedido é de outra conta' : 'Não deu para carregar o pedido'}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{e.message}</p>
        {e.transitorio && <Button className="mt-4" onClick={() => pedido.refetch()}>Tentar de novo</Button>}
      </div>
    )
  }

  if (!p) return null
  if (p.status === 'pendente') return (
    <section className="mx-auto max-w-md rounded bg-card p-8 text-center" aria-live="polite" aria-busy="true">
      <Loader2 className="mx-auto size-10 animate-spin text-primary" aria-hidden />
      <h1 className="mt-4 text-lg font-bold">Aguardando confirmação da rede</h1>
      <p className="mt-2 text-sm text-muted-foreground">Seu pedido foi registrado e está sendo processado na rede {p.rede}. Pode fechar esta página: ao voltar, você continua daqui.</p>
      <p className="mt-2 text-xs text-muted-foreground">Pedido {p.id}</p>
    </section>
  )

  if (p.status === 'recusado') return (
    <section className="mx-auto max-w-md rounded bg-card p-8 text-center" aria-live="assertive">
      <XCircle className="mx-auto size-10 text-destructive" aria-hidden />
      <h1 className="mt-4 text-lg font-bold">Pagamento recusado</h1>
      <p className="mt-2 text-sm text-muted-foreground">{p.motivoRecusa ?? 'A transação não foi concluída.'} Nada foi cobrado e seus itens continuam no carrinho.</p>
      <Link to="/carrinho" className={buttonVariants({ className: 'mt-4' })}>Voltar ao carrinho</Link>
    </section>
  )

  // recibo: snapshot do pedido (os valores não mudam se o catálogo mudar depois)
  return (
    <section className="mx-auto max-w-2xl overflow-hidden rounded bg-card" aria-labelledby="recibo-titulo" aria-live="polite">
      <div className="p-6 text-center">
        <CheckCircle2 className="mx-auto size-10 text-primary" aria-hidden />
        <h1 id="recibo-titulo" className="mt-3 text-lg font-bold">Seus NFTs agora estão na sua carteira</h1>
      </div>
      <dl className="grid grid-cols-2 gap-3 border-y border-primary/60 p-4 text-xs sm:grid-cols-4">
        <div><dt className="text-muted-foreground">ID da transação</dt><dd className="truncate" title={p.transacao?.hash}>{p.transacao ? `${p.transacao.hash.slice(0, 8)}…${p.transacao.hash.slice(-4)}` : '-'}</dd></div>
        <div><dt className="text-muted-foreground">Data</dt><dd>{new Date(p.criadoEm).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })}</dd></div>
        <div><dt className="text-muted-foreground">Total</dt><dd>{formatEth(p.totalEth)}</dd></div>
        <div><dt className="text-muted-foreground">Carteira</dt><dd>{p.carteira.apelido}</dd></div>
      </dl>
      <div className="p-6">
        <h2 className="mb-3 font-bold">Detalhes da transação</h2>
        <table className="w-full text-sm">
          <caption className="sr-only">Itens comprados</caption>
          <thead><tr className="text-left text-xs text-muted-foreground"><th className="pb-2 font-normal">NFT</th><th className="pb-2 font-normal">Edições</th><th className="pb-2 text-right font-normal">Subtotal</th></tr></thead>
          <tbody>{p.itens.map((i) => <tr key={i.itemId} className="border-t border-border"><td className="py-2">{i.nome}</td><td>x{i.quantidade}</td><td className="text-right font-bold text-text-accent">{formatEth(i.totalEth)}</td></tr>)}</tbody>
        </table>
        <dl className="mt-4 space-y-1 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatEth(p.subtotalEth)}</dd></div>
          <div className="flex justify-between"><dt>Desconto</dt><dd>(-) {formatEth(p.descontoEth)}</dd></div>
          <div className="flex justify-between"><dt>Taxa de rede</dt><dd>{formatEth(p.taxaRedeEth)}</dd></div>
          <div className="flex justify-between font-bold"><dt>Total</dt><dd className="text-text-accent">{formatEth(p.totalEth)}</dd></div>
        </dl>
        <p className="mt-4 text-center text-xs text-muted-foreground">Transação confirmada na rede {p.rede} (simulação). A propriedade foi transferida para a carteira {p.carteira.endereco.slice(0, 6)}…{p.carteira.endereco.slice(-4)}.</p>
        <div className="mt-4 flex justify-center gap-2">
          {p.transacao && <a href={p.transacao.exploradorUrl} target="_blank" rel="noreferrer" className={buttonVariants()}>Ver no explorador (simulado)</a>}
          <Link to="/" hash="catalogo" className={buttonVariants({ variant: 'outline' })}>Continuar explorando</Link>
        </div>
      </div>
    </section>
  )
}
