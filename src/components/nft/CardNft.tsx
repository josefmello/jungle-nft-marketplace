import { Link } from '@tanstack/react-router'
import { Heart } from 'lucide-react'
import type { Nft } from '@/api/contracts'
import { formatEth, compararEth } from '@/lib/eth'
import { useAlternarFavorito, useFavoritos } from '@/state/hooks'
import { useSessao } from '@/state/sessao'
import { Skeleton } from '@/components/ui/skeleton'

export const menorPreco = (n: Nft) => n.edicoes.reduce((m, e) => (compararEth(e.precoEth, m) < 0 ? e.precoEth : m), n.edicoes[0].precoEth)
export const esgotado = (n: Nft) => n.edicoes.every((e) => e.disponivel === 0)

export function CardNft({ nft, prioridade = false }: { nft: Nft; prioridade?: boolean }) {
  const { usuario } = useSessao()
  const favs = useFavoritos()
  const alternar = useAlternarFavorito()
  const fav = !!favs.data?.includes(nft.id)
  return (
    <article className="group relative rounded bg-card p-2">
      <Link to="/nft/$id" params={{ id: nft.id }} className="block rounded focus-visible:outline-2">
        <img src={nft.imagens[0]} alt={`Arte do NFT ${nft.nome}`} width={258} height={258} loading={prioridade ? 'eager' : 'lazy'} fetchPriority={prioridade ? 'high' : undefined}
          className="aspect-square w-full rounded-lg object-cover" />
        <h3 className="mt-3 truncate text-base">{nft.nome}</h3>
        <p className="mt-1 text-sm font-bold text-text-accent">{esgotado(nft) ? <span className="text-muted-foreground">Esgotado</span> : <>a partir de {formatEth(menorPreco(nft))}</>}</p>
      </Link>
      {usuario && (
        <button type="button" onClick={() => alternar.mutate({ nftId: nft.id, favoritar: !fav })} aria-pressed={fav}
          aria-label={fav ? `Tirar ${nft.nome} dos favoritos` : `Favoritar ${nft.nome}`}
          className="absolute right-4 top-4 grid size-8 place-items-center rounded-full bg-background/80 text-foreground hover:text-text-accent">
          <Heart className={`size-4 ${fav ? 'fill-primary text-primary' : ''}`} />
        </button>
      )}
    </article>
  )
}

export function CardNftEsqueleto() {
  return (
    <div className="rounded bg-card p-2" aria-hidden>
      <Skeleton className="shimmer aspect-square w-full rounded-lg" />
      <Skeleton className="shimmer mt-3 h-4 w-3/4" />
      <Skeleton className="shimmer mt-2 h-4 w-1/3" />
    </div>
  )
}
