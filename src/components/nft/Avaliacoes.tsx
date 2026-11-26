import { Star } from 'lucide-react'
import type { Avaliacoes } from '@/api/contracts'
import { Skeleton } from '@/components/ui/skeleton'

// Estrelas só de leitura. O número vai em texto para leitor de tela; as estrelas são decoração.
export function Estrelas({ nota, tamanho = 'size-4' }: { nota: number; tamanho?: string }) {
  return (
    <span className="inline-flex" aria-hidden>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`${tamanho} ${nota >= i - 0.25 ? 'fill-primary text-primary' : 'text-muted-foreground'}`} />
      ))}
    </span>
  )
}

const fmtData = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
const fmtMedia = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export function ListaAvaliacoes({ dados, carregando, erro }: { dados?: Avaliacoes; carregando: boolean; erro: boolean }) {
  if (carregando) return <div className="space-y-3" aria-busy="true" aria-label="Carregando avaliações">{[0, 1, 2].map((i) => <Skeleton key={i} className="shimmer h-16" />)}</div>
  if (erro || !dados) return <p role="alert" className="text-sm text-muted-foreground">Não deu para carregar as avaliações agora.</p>
  const contagem = [5, 4, 3, 2, 1].map((n) => ({ n, qtd: dados.itens.filter((a) => a.nota === n).length }))
  return (
    <div className="grid gap-8 md:grid-cols-[220px_minmax(0,1fr)]">
      <div>
        <p className="text-4xl font-bold">{fmtMedia.format(dados.media)}</p>
        <Estrelas nota={dados.media} />
        <p className="mt-1 text-xs text-muted-foreground">{dados.total} {dados.total === 1 ? 'avaliação' : 'avaliações'} de colecionadores</p>
        <ul className="mt-4 space-y-1 text-xs" aria-label="Distribuição das notas">
          {contagem.map(({ n, qtd }) => (
            <li key={n} className="grid grid-cols-[5rem_1fr_1.5rem] items-center gap-2 whitespace-nowrap">
              <span>{n} {n === 1 ? 'estrela' : 'estrelas'}</span>
              <span className="h-1.5 overflow-hidden rounded bg-band" aria-hidden><span className="block h-full bg-primary" style={{ width: `${(qtd / dados.total) * 100}%` }} /></span>
              <span className="text-right text-muted-foreground">{qtd}</span>
            </li>
          ))}
        </ul>
      </div>
      <ul className="divide-y divide-border">
        {dados.itens.map((a) => (
          <li key={a.id} className="py-3 first:pt-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-bold">{a.autor}</span>
              <Estrelas nota={a.nota} tamanho="size-3" />
              <span className="sr-only">nota {a.nota} de 5</span>
              <time dateTime={a.criadoEm} className="text-xs text-muted-foreground">{fmtData.format(new Date(a.criadoEm))}</time>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{a.texto}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}
