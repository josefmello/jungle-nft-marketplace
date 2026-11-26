import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Heart } from 'lucide-react'
import type { Nft } from '@/api/contracts'
import { compararEth, formatEth, subEth } from '@/lib/eth'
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
  const [pop, setPop] = useState(0)

  // preço mudou enquanto a pessoa olhava (tempo real): destaca por alguns segundos com a diferença
  const preco = esgotado(nft) ? null : menorPreco(nft)
  const [precoVisto, setPrecoVisto] = useState(preco)
  const [mudanca, setMudanca] = useState<{ subiu: boolean; dif: string; vez: number } | null>(null)
  if (preco !== precoVisto) {
    setPrecoVisto(preco)
    if (preco && precoVisto && compararEth(preco, precoVisto) !== 0) {
      const subiu = compararEth(preco, precoVisto) > 0
      setMudanca({ subiu, dif: subiu ? subEth(preco, precoVisto) : subEth(precoVisto, preco), vez: (mudanca?.vez ?? 0) + 1 })
    }
  }
  useEffect(() => { if (!mudanca) return; const t = setTimeout(() => setMudanca(null), 4000); return () => clearTimeout(t) }, [mudanca])

  return (
    <article className="group relative rounded bg-card p-2">
      <Link to="/nft/$id" params={{ id: nft.id }} className="block rounded focus-visible:outline-2">
        <img src={nft.imagens[0]} alt={`Arte do NFT ${nft.nome}`} width={258} height={258} loading={prioridade ? 'eager' : 'lazy'} fetchPriority={prioridade ? 'high' : undefined}
          className={`aspect-square w-full rounded-lg object-cover ${prioridade ? '' : 'imagem-aparece'}`} />
        <h3 className="mt-3 truncate text-base">{nft.nome}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm font-bold text-text-accent">
          {preco === null ? <span className="text-muted-foreground">Esgotado</span>
            : <span key={mudanca?.vez} className={`-mx-1 rounded px-1 ${mudanca ? (mudanca.subiu ? 'preco-subiu' : 'preco-caiu') : ''}`}>a partir de {formatEth(preco)}</span>}
          {mudanca && (
            // só visual: anunciar cada mudança do catálogo no leitor de tela seria ruído (a página do NFT avisa)
            <span aria-hidden data-mudanca={mudanca.subiu ? 'subiu' : 'caiu'} className={`text-xs ${mudanca.subiu ? 'text-text-accent' : 'text-[#8fc79a]'}`}>
              {mudanca.subiu ? '↑' : '↓'} {formatEth(mudanca.dif)}
            </span>
          )}
        </p>
      </Link>
      {usuario && (
        <button type="button" onClick={() => { setPop((x) => x + 1); alternar.mutate({ nftId: nft.id, favoritar: !fav }) }} aria-pressed={fav}
          aria-label={fav ? `Tirar ${nft.nome} dos favoritos` : `Favoritar ${nft.nome}`}
          className="absolute right-4 top-4 grid size-8 place-items-center rounded-full bg-background/80 text-foreground hover:text-text-accent">
          <Heart key={pop} className={`size-4 ${fav ? 'fill-primary text-primary' : ''} ${pop ? 'coracao-pop' : ''}`} />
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
