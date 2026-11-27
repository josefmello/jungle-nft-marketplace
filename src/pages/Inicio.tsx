import { useState } from 'react'
import { BannersColecao, DiarioCunhagem, OfertaDestaque } from '@/components/inicio/SecoesInicio'
import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import type { Aba, Ordenacao } from '@/api/contracts'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { CardNft, CardNftEsqueleto } from '@/components/nft/CardNft'
import { useCatalogo, useCategorias } from '@/state/hooks'
import { arteFigma } from '@/lib/imagens'

const rota = getRouteApi('/')
const POR_PAGINA = 9
const ABAS: { id: Aba; rotulo: string }[] = [{ id: 'todos', rotulo: 'Todos os NFTs' }, { id: 'novos', rotulo: 'Novos lançamentos' }, { id: 'em_alta', rotulo: 'Em alta' }]
const ORDENS: { id: Ordenacao; rotulo: string }[] = [
  { id: 'recentes', rotulo: 'Listados recentemente' }, { id: 'em_alta', rotulo: 'Em alta' }, { id: 'preco_asc', rotulo: 'Menor preço' }, { id: 'preco_desc', rotulo: 'Maior preço' }, { id: 'nome', rotulo: 'Nome (A-Z)' },
]

export function PaginaInicio() {
  const busca = rota.useSearch()
  const navegar = useNavigate({ from: '/' })
  const filtros = { q: busca.q, categorias: busca.categoria, precoMin: busca.precoMin, precoMax: busca.precoMax, ordem: busca.ordem ?? 'recentes', aba: busca.aba ?? 'todos', pagina: busca.pagina ?? 1, porPagina: POR_PAGINA }
  const catalogo = useCatalogo(filtros)
  const categorias = useCategorias()

  // qualquer mudança de filtro volta para a página 1 (pagina: undefined)
  const mudar = (m: Partial<typeof busca>, manterPagina = false) =>
    navegar({ search: (s) => ({ ...s, ...m, ...(manterPagina ? {} : { pagina: undefined }) }), resetScroll: false })

  const [faixa, setFaixa] = useState({ min: busca.precoMin ?? '', max: busca.precoMax ?? '' })
  // a URL manda: se a faixa mudar por fora (voltar/avançar, limpar filtros), os campos acompanham
  const chaveFaixa = `${busca.precoMin ?? ''}|${busca.precoMax ?? ''}`
  const [faixaVista, setFaixaVista] = useState(chaveFaixa)
  if (chaveFaixa !== faixaVista) { setFaixaVista(chaveFaixa); setFaixa({ min: busca.precoMin ?? '', max: busca.precoMax ?? '' }) }
  // mesma regra da URL (router.tsx): número com ponto opcional. Valor malformado avisa em vez de ser ignorado calado
  const numeroOk = (v: string) => !v || /^\d+(\.\d+)?$/.test(v)
  const erroFaixa = !numeroOk(faixa.min) || !numeroOk(faixa.max) ? 'Use só números, como 1.5.'
    : faixa.min && faixa.max && Number(faixa.min) > Number(faixa.max) ? 'O mínimo precisa ser menor que o máximo.' : ''
  const faixaInvalida = !!erroFaixa

  const marcar = (id: string, on: boolean) => {
    const atual = new Set(busca.categoria ?? [])
    if (on) atual.add(id); else atual.delete(id)
    mudar({ categoria: atual.size ? [...atual] : undefined })
  }

  const temFiltro = !!(busca.q || busca.categoria?.length || busca.precoMin || busca.precoMax)
  const d = catalogo.data

  return (
    <>
      {/* destaque */}
      <section className="grid items-center gap-8 pb-16 pt-6 md:grid-cols-[1fr_auto]" aria-labelledby="titulo-hero">
        <div>
          <p className="mb-3 text-sm tracking-[0.1em]">Bem-vindo à Kurio</p>
          <h1 id="titulo-hero" className="max-w-[600px] text-3xl font-bold uppercase leading-[1.6] md:text-[43px]">Seja dono do futuro da arte digital</h1>
          <p className="mt-4 max-w-[557px] text-sm leading-6 text-muted-foreground">Descubra NFTs selecionados de criadores emergentes e consagrados. Colecione arte digital rara, apoie artistas e tenha uma parte da cultura da internet.</p>
          <Button size="lg" className="mt-8 font-bold uppercase" onClick={() => document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' })}>Explorar</Button>
        </div>
        <img src={arteFigma(0)} alt="Arte em destaque da coleção Kurio" width={360} height={360} fetchPriority="high" className="hidden aspect-square w-[360px] rounded-2xl object-cover md:block" />
      </section>

      <section id="catalogo" className="grid scroll-mt-4 gap-8 lg:grid-cols-[280px_1fr]" aria-labelledby="titulo-catalogo">
        <h2 id="titulo-catalogo" className="sr-only">Catálogo de NFTs</h2>
        {/* filtros */}
        <aside className="h-fit space-y-6 rounded bg-card p-4" aria-label="Filtros">
          <fieldset>
            <legend className="mb-2 text-lg font-bold">Coleções</legend>
            {categorias.isPending ? Array.from({ length: 6 }, (_, i) => <div key={i} className="shimmer my-2 h-6 rounded bg-muted" />) :
              categorias.isError ? <p role="alert" className="text-sm text-destructive">Não deu para carregar as coleções. <button className="underline" onClick={() => categorias.refetch()}>Tentar de novo</button></p> :
              <ul className="space-y-1">
                {categorias.data.map((c) => {
                  const on = !!busca.categoria?.includes(c.id)
                  return (
                    <li key={c.id} className="flex items-center justify-between gap-2">
                      <label className="flex cursor-pointer items-center gap-2 py-1.5 text-[15px] text-text-accent">
                        <Checkbox checked={on} onCheckedChange={(v) => marcar(c.id, !!v)} />
                        {c.nome}
                      </label>
                      <span className="text-[15px] font-bold text-muted-foreground">({c.total})</span>
                    </li>
                  )
                })}
              </ul>}
          </fieldset>

          <form onSubmit={(e) => { e.preventDefault(); if (!faixaInvalida) mudar({ precoMin: faixa.min || undefined, precoMax: faixa.max || undefined }) }} noValidate>
            <fieldset>
              <legend className="mb-2 text-lg font-bold">Faixa de preço (ETH)</legend>
              <div className="flex gap-2">
                <label className="flex-1 text-xs">Mínimo
                  <input inputMode="decimal" value={faixa.min} onChange={(e) => setFaixa({ ...faixa, min: e.target.value.replace(',', '.') })} placeholder="0.00" aria-invalid={faixaInvalida}
                    className="mt-1 h-9 w-full rounded border border-input bg-background px-2 text-sm" />
                </label>
                <label className="flex-1 text-xs">Máximo
                  <input inputMode="decimal" value={faixa.max} onChange={(e) => setFaixa({ ...faixa, max: e.target.value.replace(',', '.') })} placeholder="10.00" aria-invalid={faixaInvalida} aria-describedby={faixaInvalida ? 'faixa-erro' : undefined}
                    className="mt-1 h-9 w-full rounded border border-input bg-background px-2 text-sm" />
                </label>
              </div>
              {faixaInvalida && <p id="faixa-erro" role="alert" className="mt-1 text-xs text-destructive">{erroFaixa}</p>}
              <Button type="submit" size="sm" className="mt-3" disabled={faixaInvalida}>Aplicar</Button>
            </fieldset>
          </form>

          {temFiltro && <Button variant="outline" size="sm" className="w-full gap-1" onClick={() => navegar({ search: { aba: busca.aba, ordem: busca.ordem } })}><RotateCcw className="size-4" /> Limpar filtros</Button>}
        </aside>

        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div role="tablist" aria-label="Recorte do catálogo" className="flex gap-5">
              {ABAS.map((a) => (
                <button key={a.id} role="tab" aria-selected={filtros.aba === a.id} onClick={() => mudar({ aba: a.id === 'todos' ? undefined : a.id })}
                  className={`border-b-2 pb-1 text-base ${filtros.aba === a.id ? 'border-primary text-text-accent' : 'border-transparent hover:text-text-accent'}`}>{a.rotulo}</button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm">Ordenar por:
              <select value={filtros.ordem} onChange={(e) => mudar({ ordem: e.target.value === 'recentes' ? undefined : (e.target.value as Ordenacao) })}
                className="h-9 rounded border border-input bg-background px-2">
                {ORDENS.map((o) => <option key={o.id} value={o.id}>{o.rotulo}</option>)}
              </select>
            </label>
          </div>

          {busca.q && <p className="mb-3 text-sm text-muted-foreground">Resultados para “<b className="text-foreground">{busca.q}</b>” <button className="ml-2 underline" onClick={() => mudar({ q: undefined })}>limpar busca</button></p>}

          {/* resultado: carregando, erro, vazio ou lista */}
          <div aria-live="polite" aria-busy={catalogo.isFetching}>
            {catalogo.isPending ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: POR_PAGINA }, (_, i) => <CardNftEsqueleto key={i} />)}</div>
            ) : catalogo.isError && !d ? (
              <div role="alert" className="rounded bg-card p-8 text-center">
                <p className="font-bold">Não deu para carregar os NFTs.</p>
                <p className="mt-1 text-sm text-muted-foreground">{catalogo.error.message}</p>
                <Button className="mt-4" onClick={() => catalogo.refetch()}>Tentar de novo</Button>
              </div>
            ) : d && d.itens.length === 0 ? (
              <div className="rounded bg-card p-8 text-center">
                <p className="font-bold">Nenhum NFT encontrado.</p>
                <p className="mt-1 text-sm text-muted-foreground">Tente outra busca ou tire alguns filtros.</p>
              </div>
            ) : d && (
              <>
                {catalogo.isError && <p role="alert" className="mb-3 text-sm text-destructive">Falha ao atualizar; mostrando o último resultado. <button className="underline" onClick={() => catalogo.refetch()}>Tentar de novo</button></p>}
                <p className="sr-only">{d.total} NFTs encontrados, página {d.pagina} de {d.totalPaginas}.</p>
                <div className={`grid grid-cols-1 gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-3 ${catalogo.isPlaceholderData ? 'opacity-60' : ''}`}>
                  {d.itens.map((n, i) => <CardNft key={n.id} nft={n} prioridade={i < 3} />)}
                </div>
                {d.totalPaginas > 1 && (
                  <nav aria-label="Paginação" className="mt-6 flex flex-wrap items-center justify-center gap-1 sm:justify-end">
                    <Button variant="ghost" size="icon" aria-label="Página anterior" disabled={d.pagina <= 1} onClick={() => mudar({ pagina: d.pagina - 1 > 1 ? d.pagina - 1 : undefined }, true)}><ChevronLeft className="size-4" /></Button>
                    {Array.from({ length: d.totalPaginas }, (_, i) => i + 1).map((p) => (
                      <Button key={p} size="icon" variant={p === d.pagina ? 'default' : 'ghost'} aria-current={p === d.pagina ? 'page' : undefined} aria-label={`Página ${p}`}
                        onClick={() => mudar({ pagina: p > 1 ? p : undefined }, true)} className="size-8">{p}</Button>
                    ))}
                    <Button variant="ghost" size="icon" aria-label="Próxima página" disabled={d.pagina >= d.totalPaginas} onClick={() => mudar({ pagina: d.pagina + 1 }, true)}><ChevronRight className="size-4" /></Button>
                  </nav>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      <OfertaDestaque />
      <BannersColecao />
      <DiarioCunhagem />
    </>
  )
}
