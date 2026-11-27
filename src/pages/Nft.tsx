import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { Heart, Minus, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError } from '@/api/client'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { VitrineNfts } from '@/components/nft/VitrineNfts'
import { formatEth, multEth } from '@/lib/eth'
import { useAdicionarAoCarrinho, useAlternarFavorito, useAvaliacoes, useCategorias, useFavoritos, useNft } from '@/state/hooks'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Estrelas, ListaAvaliacoes } from '@/components/nft/Avaliacoes'
import { useSessao } from '@/state/sessao'
import { tempoReal } from '@/state/tempo-real'

// a rota reaproveita o componente quando só o id muda; a key zera foto, quantidade e aviso a cada NFT
export function PaginaNft() {
  const { id } = useParams({ from: '/nft/$id' })
  return <DetalheNft key={id} id={id} />
}

function DetalheNft({ id }: { id: string }) {
  const nft = useNft(id)
  const { usuario } = useSessao()
  const favs = useFavoritos()
  const alternar = useAlternarFavorito()
  const adicionar = useAdicionarAoCarrinho()
  const navegar = useNavigate()
  const [foto, setFoto] = useState(0)
  const [aba, setAba] = useState<'detalhes' | 'avaliacoes'>('detalhes')
  const avaliacoes = useAvaliacoes(id)
  const categorias = useCategorias()
  const [edicaoId, setEdicaoId] = useState<string | null>(null)
  const [qtd, setQtd] = useState(1)

  const n = nft.data
  const edicao = n?.edicoes.find((e) => e.id === edicaoId) ?? n?.edicoes.find((e) => e.disponivel > 0) ?? n?.edicoes[0]
  const maximo = edicao ? Math.min(edicao.disponivel, edicao.limitePorPedido) : 1
  // se o estoque cair (tempo real), a quantidade escolhida encolhe junto
  const qtdValida = Math.max(1, Math.min(qtd, maximo || 1))
  if (qtdValida !== qtd) setQtd(qtdValida)

  // aviso acessível quando o preço/estoque deste NFT muda em tempo real
  const [aviso, setAviso] = useState('')
  useEffect(() => tempoReal.ouvir({ aoNft: (e) => { if (e.recurso.id === id) setAviso('O preço ou a disponibilidade deste NFT acabou de mudar.') } }), [id])

  if (nft.isPending) return <EsqueletoDetalhe />
  if (nft.isError) {
    const naoExiste = nft.error instanceof ApiError && nft.error.status === 404
    return (
      <div role="alert" className="mx-auto max-w-md rounded bg-card p-8 text-center">
        <h1 className="text-xl font-bold">{naoExiste ? 'NFT não encontrado' : 'Não deu para carregar este NFT'}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{naoExiste ? 'Esse NFT não existe ou foi removido do mercado.' : nft.error.message}</p>
        <div className="mt-4 flex justify-center gap-2">
          {!naoExiste && <Button onClick={() => nft.refetch()}>Tentar de novo</Button>}
          <Link to="/" className={buttonVariants({ variant: 'outline' })}>Voltar ao catálogo</Link>
        </div>
      </div>
    )
  }

  if (!n) return null
  const fav = !!favs.data?.includes(n.id)
  const comprar = (ir: boolean) => {
    if (!edicao || maximo < 1) return
    adicionar.mutate({ nftId: n.id, edicaoId: edicao.id, quantidade: qtd }, {
      onSuccess: () => { if (ir) navegar({ to: '/carrinho' }); else toast.success('Adicionado ao carrinho.', { description: `${n.nome} · ${edicao.nome} (x${qtd})` }) },
    })
  }

  return (
    <article>
      <nav aria-label="Trilha" className="mb-4 text-sm"><Link to="/" className="hover:text-text-accent">Início</Link> / <Link to="/" hash="catalogo" className="hover:text-text-accent">Mercado</Link> / <span aria-current="page">{n.nome}</span></nav>
      <p className="sr-only" aria-live="polite">{aviso}</p>
      {aviso && <p className="mb-4 rounded border border-primary bg-card p-3 text-sm" role="status">{aviso}</p>}
      <div className="grid gap-8 lg:grid-cols-[80px_minmax(0,420px)_1fr]">
        <div className="order-2 flex gap-2 lg:order-1 lg:flex-col" role="group" aria-label="Galeria">
          {n.imagens.map((src, i) => (
            <button key={i} onClick={() => setFoto(i)} aria-label={`Ver imagem ${i + 1} de ${n.imagens.length}`} aria-pressed={foto === i}
              className={`overflow-hidden rounded border-2 ${foto === i ? 'border-primary' : 'border-transparent'}`}>
              <img src={src} alt="" width={76} height={76} className="aspect-square w-16 object-cover lg:w-full" />
            </button>
          ))}
        </div>
        <img src={n.imagens[foto]} alt={`Arte do NFT ${n.nome}, imagem ${foto + 1}`} width={420} height={420} fetchPriority="high" className="order-1 aspect-square w-full rounded-xl object-cover lg:order-2" />
        <div className="order-3 space-y-4">
          <div>
            <h1 className="text-2xl font-bold">{n.nome}</h1>
            <p className="mt-1 text-sm text-muted-foreground">por {n.criador}</p>
            {edicao && <p className="mt-2 text-xl font-bold text-text-accent">{formatEth(edicao.precoEth)}</p>}
            {avaliacoes.data && (
              <button type="button" aria-label={`${avaliacoes.data.total} avaliações de colecionadores, nota média ${avaliacoes.data.media.toLocaleString('pt-BR', { minimumFractionDigits: 1 })} de 5`} onClick={() => { setAba('avaliacoes'); document.getElementById('sobre-nft')?.scrollIntoView({ behavior: 'smooth' }) }}
                className="mt-1 inline-flex min-h-8 items-center gap-2 text-xs text-muted-foreground hover:text-text-accent">
                <Estrelas nota={avaliacoes.data.media} tamanho="size-3" />
                <span aria-hidden>{avaliacoes.data.total} avaliações de colecionadores</span>
              </button>
            )}
          </div>
          <div>
            <h2 className="text-sm font-bold">Sobre este NFT:</h2>
            <p className="mt-1 text-sm text-muted-foreground">{n.descricao}</p>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-bold">Edição:</legend>
            <div className="flex flex-wrap gap-2">
              {n.edicoes.map((e) => (
                <label key={e.id} className={`cursor-pointer rounded-full border px-3 py-1 text-xs has-[:checked]:border-primary has-[:checked]:text-text-accent has-[:focus-visible]:outline-2 ${e.disponivel === 0 ? 'cursor-not-allowed opacity-50' : ''}`}>
                  <input type="radio" name="edicao" className="sr-only" checked={edicao?.id === e.id} disabled={e.disponivel === 0} onChange={() => setEdicaoId(e.id)} />
                  {e.nome} · {formatEth(e.precoEth)} {e.disponivel === 0 ? '(esgotada)' : `(${e.disponivel} disp.)`}
                </label>
              ))}
            </div>
          </fieldset>
          {maximo < 1 ? <p role="status" className="text-sm text-destructive">Edição indisponível no momento.</p> : (
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2" role="group" aria-label="Quantidade">
                <Button size="icon" variant="outline" aria-label="Diminuir quantidade" disabled={qtd <= 1} onClick={() => setQtd(qtd - 1)}><Minus className="size-4" /></Button>
                <output aria-live="polite" className="w-6 text-center">{qtd}</output>
                <Button size="icon" variant="outline" aria-label="Aumentar quantidade" disabled={qtd >= maximo} onClick={() => setQtd(qtd + 1)}><Plus className="size-4" /></Button>
              </div>
              <span className="text-xs text-muted-foreground">máx. {maximo} por pedido · total {edicao && formatEth(multEth(edicao.precoEth, qtd))}</span>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button disabled={maximo < 1 || adicionar.isPending} onClick={() => comprar(true)}>Comprar</Button>
            <Button variant="outline" disabled={maximo < 1 || adicionar.isPending} onClick={() => comprar(false)}>Adicionar ao carrinho</Button>
            {usuario ? (
              <Button variant="outline" aria-pressed={fav} onClick={() => alternar.mutate({ nftId: n.id, favoritar: !fav })} className="gap-1">
                <Heart className={`size-4 ${fav ? 'fill-primary text-primary' : ''}`} /> {fav ? 'Favoritado' : 'Favoritar'}
              </Button>
            ) : (
              <Link to="/" search={{ entrar: 'login', redirect: `/nft/${n.id}` }} className={buttonVariants({ variant: 'outline', className: 'gap-1' })}><Heart className="size-4" /> Entre para favoritar</Link>
            )}
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <dt>ID do token:</dt><dd>#{n.id.replace('nft-', '').padStart(4, '0')}</dd>
            <dt>Coleção:</dt><dd>{categorias.data?.find((c) => c.id === n.categoriaId)?.nome ?? n.categoriaId}</dd>
          </dl>
        </div>
      </div>

      <Tabs id="sobre-nft" value={aba} onValueChange={(v) => setAba(v as 'detalhes' | 'avaliacoes')} className="mt-12 rounded bg-card p-6">
        <TabsList activateOnFocus variant="line" className="w-full justify-start gap-4 border-b border-border sm:gap-6" aria-label="Sobre o NFT">
          <TabsTrigger value="detalhes" className="flex-none font-bold">Detalhes do NFT</TabsTrigger>
          <TabsTrigger value="avaliacoes" className="flex-none font-bold" aria-label={`Avaliações de colecionadores${avaliacoes.data ? ` (${avaliacoes.data.total})` : ''}`}>
            {/* no celular o rótulo encurta para caber; o leitor de tela ouve o nome completo */}
            <span className="sm:hidden">Avaliações</span><span className="hidden sm:inline">Avaliações de colecionadores</span>{avaliacoes.data ? ` (${avaliacoes.data.total})` : ''}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="detalhes">
        <p className="text-sm leading-6 text-muted-foreground">{n.descricao}</p>
        <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <caption className="sr-only">Edições de {n.nome}</caption>
          <thead className="text-xs text-muted-foreground"><tr><th scope="col" className="pb-2 font-normal">Edição</th><th scope="col" className="pb-2 font-normal">Preço</th><th scope="col" className="pb-2 font-normal">Disponível</th><th scope="col" className="pb-2 font-normal">Limite por pedido</th></tr></thead>
          <tbody>
            {n.edicoes.map((e) => (
              <tr key={e.id} className="border-t border-border">
                <td className="py-2">{e.nome}</td><td className="py-2 text-text-accent">{formatEth(e.precoEth)}</td>
                <td className="py-2">{e.disponivel === 0 ? 'Esgotada' : e.disponivel}</td><td className="py-2">{e.limitePorPedido}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        </TabsContent>
        <TabsContent value="avaliacoes">
          <ListaAvaliacoes dados={avaliacoes.data} carregando={avaliacoes.isPending} erro={avaliacoes.isError} />
        </TabsContent>
      </Tabs>

      <VitrineNfts titulo="Mais desta coleção" filtros={{ categorias: [n.categoriaId] }} excluir={n.id} />
    </article>
  )
}

function EsqueletoDetalhe() {
  return (
    <div className="grid gap-8 lg:grid-cols-[80px_minmax(0,420px)_1fr]" aria-busy="true" aria-label="Carregando NFT">
      <div className="hidden flex-col gap-2 lg:flex">{[0, 1, 2].map((i) => <Skeleton key={i} className="shimmer aspect-square w-full" />)}</div>
      <Skeleton className="shimmer aspect-square w-full rounded-xl" />
      <div className="space-y-3"><Skeleton className="shimmer h-8 w-2/3" /><Skeleton className="shimmer h-6 w-1/4" /><Skeleton className="shimmer h-20 w-full" /><Skeleton className="shimmer h-10 w-1/2" /></div>
    </div>
  )
}
