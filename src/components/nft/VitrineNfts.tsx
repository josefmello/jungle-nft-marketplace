import { useRef } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { FiltrosCatalogo } from '@/api/contracts'
import { useCatalogo } from '@/state/hooks'
import { Button } from '@/components/ui/button'
import { CardNft, CardNftEsqueleto } from './CardNft'

// Faixa horizontal de NFTs ("Mais desta coleção", "Colecionadores também viram").
// Rola com o dedo/trackpad (scroll-snap) e com os botões; some quando não há o que mostrar.
export function VitrineNfts({ titulo, filtros, excluir }: { titulo: string; filtros: FiltrosCatalogo; excluir?: string }) {
  const lista = useCatalogo({ porPagina: 10, ...filtros })
  const trilho = useRef<HTMLUListElement>(null)
  const itens = (lista.data?.itens ?? []).filter((n) => n.id !== excluir)
  if (lista.isError || (lista.isSuccess && !itens.length)) return null
  const rolar = (dir: 1 | -1) => trilho.current?.scrollBy({ left: dir * trilho.current.clientWidth * 0.8, behavior: 'smooth' })
  const id = `vitrine-${titulo.toLowerCase().replace(/\W+/g, '-')}`
  return (
    <section className="mt-16" aria-labelledby={id}>
      <div className="mb-4 flex items-center justify-between">
        <h2 id={id} className="text-lg font-bold text-text-accent">{titulo}</h2>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" aria-label={`Anteriores em ${titulo}`} onClick={() => rolar(-1)}><ChevronLeft className="size-4" /></Button>
          <Button variant="ghost" size="icon" aria-label={`Próximos em ${titulo}`} onClick={() => rolar(1)}><ChevronRight className="size-4" /></Button>
        </div>
      </div>
      <ul ref={trilho} className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:thin]">
        {lista.isPending
          ? [0, 1, 2, 3, 4].map((i) => <li key={i} className="w-[180px] shrink-0 sm:w-[200px]"><CardNftEsqueleto /></li>)
          : itens.map((n) => <li key={n.id} className="w-[180px] shrink-0 snap-start sm:w-[200px]"><CardNft nft={n} /></li>)}
      </ul>
    </section>
  )
}
