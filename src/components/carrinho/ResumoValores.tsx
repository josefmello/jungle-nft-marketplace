import type { Cotacao } from '@/api/contracts'
import { formatEth } from '@/lib/eth'
import { Skeleton } from '@/components/ui/skeleton'

// resumo coerente com a resposta da API: todos os números vêm da cotação, nada é recalculado aqui
export function ResumoValores({ cotacao, carregando }: { cotacao?: Cotacao; carregando: boolean }) {
  if (!cotacao && carregando) return (
    <div className="space-y-2" aria-busy="true" aria-label="Calculando valores">
      {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="shimmer h-5 w-full" />)}
    </div>
  )
  if (!cotacao) return null
  return (
    <dl className={`space-y-2 text-sm transition-opacity ${carregando ? 'opacity-60' : ''}`} aria-live="polite">
      <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatEth(cotacao.subtotalEth)}</dd></div>
      <div className="flex justify-between"><dt>Desconto{cotacao.cupom ? ` (${cotacao.cupom.codigo}, ${cotacao.cupom.percentual}%)` : ''}</dt><dd>(-) {formatEth(cotacao.descontoEth)}</dd></div>
      <div className="flex justify-between"><dt>Taxa de rede <span className="text-xs text-muted-foreground">({cotacao.rede}, estimada)</span></dt><dd>{formatEth(cotacao.taxaRedeEth)}</dd></div>
      <div className="flex justify-between border-t border-border pt-2 text-base font-bold"><dt>Total</dt><dd className="text-text-accent">{formatEth(cotacao.totalEth)}</dd></div>
    </dl>
  )
}
