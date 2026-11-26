import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { useCatalogo } from '@/state/hooks'
import { arteFigma } from '@/lib/imagens'
import { formatEth } from '@/lib/eth'
import { buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { menorPreco } from '@/components/nft/CardNft'

// "NFT em destaque / oferta limitada": o mais em alta do momento, vindo da API (não fixo no código).
export function OfertaDestaque() {
  const emAlta = useCatalogo({ aba: 'em_alta', ordem: 'em_alta', porPagina: 1 })
  if (emAlta.isError) return null
  const n = emAlta.data?.itens[0]
  return (
    <section className="mt-16 grid items-center gap-8 rounded bg-card p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:p-10" aria-labelledby="titulo-oferta">
      {n ? <img src={n.imagens[0]} alt={`Arte do NFT ${n.nome}`} width={420} height={420} loading="lazy" className="aspect-square w-full max-w-[420px] rounded-2xl object-cover" />
        : <Skeleton className="shimmer aspect-square w-full max-w-[420px] rounded-2xl" />}
      <div>
        <p className="text-sm tracking-[0.1em] text-text-accent">NFT EM DESTAQUE</p>
        <h2 id="titulo-oferta" className="mt-2 text-2xl font-bold uppercase md:text-3xl">Oferta limitada</h2>
        {n ? (
          <>
            <p className="mt-4 text-lg font-bold">{n.nome}</p>
            <p className="text-sm text-muted-foreground">por {n.criador}</p>
            <p className="mt-4 line-clamp-3 max-w-[480px] text-sm leading-6 text-muted-foreground">{n.descricao}</p>
            <p className="mt-4 font-bold text-text-accent">a partir de {formatEth(menorPreco(n))}</p>
            <Link to="/nft/$id" params={{ id: n.id }} className={buttonVariants({ className: 'mt-6 gap-2 font-bold uppercase' })}>Ver oferta <ArrowRight className="size-4" /></Link>
          </>
        ) : <Skeleton className="shimmer mt-4 h-32 w-full max-w-[480px]" />}
      </div>
    </section>
  )
}

const BANNERS = [
  { seed: 1, titulo: 'Lançamentos gênesis de edição limitada', texto: 'Colecione edições escassas diretamente dos criadores no momento da revelação.', aba: 'novos' as const },
  { seed: 2, titulo: 'Arte digital selecionada e muito mais', texto: 'Explore peças em alta, coleções de música e obras digitais que definem a cultura.', aba: 'em_alta' as const },
]

export function BannersColecao() {
  return (
    <section className="mt-16 grid gap-6 md:grid-cols-2" aria-label="Coleções em evidência">
      {BANNERS.map((b) => (
        <article key={b.seed} className="grid grid-cols-[120px_minmax(0,1fr)] items-center gap-4 rounded bg-card p-4 sm:grid-cols-[160px_minmax(0,1fr)]">
          <img src={arteFigma(b.seed)} alt="" width={160} height={160} loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
          <div>
            <h2 className="font-bold">{b.titulo}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{b.texto}</p>
            <Link to="/" search={{ aba: b.aba }} hash="catalogo" className={buttonVariants({ size: 'sm', className: 'mt-4 gap-1' })}>Explorar <ArrowRight className="size-3" /></Link>
          </div>
        </article>
      ))}
    </section>
  )
}

// Conteúdo editorial: fixo de propósito (não há CMS no escopo). Links desligados para não levar a página vazia.
const POSTS = [
  { seed: 3, data: '2026-11-18', titulo: 'O que torna uma edição limitada valiosa', resumo: 'Escassez, procedência e o papel do criador no valor de longo prazo.' },
  { seed: 0, data: '2026-11-09', titulo: 'Guia rápido de carteiras para colecionadores', resumo: 'Como escolher a rede certa e guardar sua coleção com segurança.' },
  { seed: 1, data: '2026-10-27', titulo: 'Bastidores: como nasce uma coleção gênesis', resumo: 'Do primeiro esboço à revelação, contado por quem cria.' },
]

export function DiarioCunhagem() {
  const fmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
  return (
    <section className="mt-16" aria-labelledby="titulo-diario">
      <h2 id="titulo-diario" className="text-center text-2xl font-bold">Diário da Cunhagem</h2>
      <p className="mt-2 text-center text-sm text-muted-foreground">Histórias, guias e bastidores para colecionadores sobre o universo da propriedade digital.</p>
      <ul className="mt-8 grid gap-6 md:grid-cols-3">
        {POSTS.map((p) => (
          <li key={p.seed}>
            <article className="h-full rounded bg-card p-3">
              <img src={arteFigma(p.seed)} alt="" width={360} height={200} loading="lazy" className="aspect-[16/9] w-full rounded-lg object-cover object-top" />
              <time dateTime={p.data} className="mt-3 block text-xs text-muted-foreground">{fmt.format(new Date(`${p.data}T12:00:00`))}</time>
              <h3 className="mt-1 font-bold">{p.titulo}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{p.resumo}</p>
              <p className="mt-3 text-xs text-text-accent">Leitura em breve</p>
            </article>
          </li>
        ))}
      </ul>
    </section>
  )
}
