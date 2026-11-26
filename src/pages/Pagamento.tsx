import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Loader2, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import type { Rede } from '@/api/contracts'
import { ApiError } from '@/api/client'
import { api } from '@/api/endpoints'
import { Button, buttonVariants } from '@/components/ui/button'
import { ResumoValores } from '@/components/carrinho/ResumoValores'
import { formatEth } from '@/lib/eth'
import { useCarrinho, useCarteiras, useCotacao } from '@/state/hooks'
import { chaves } from '@/state/keys'
import { useCupom } from '@/state/cupom'
import { useSessao } from '@/state/sessao'

const REDES: { id: Rede; nome: string }[] = [{ id: 'ethereum', nome: 'Ethereum' }, { id: 'polygon', nome: 'Polygon' }, { id: 'base', nome: 'Base' }]
const RASCUNHO = 'jng-checkout-rascunho'
const TENTATIVA = 'jng-checkout-tentativa'
type Rascunho = { nome: string; email: string; carteiraId: string; rede: Rede }
type Tentativa = { chave: string; assinatura: string; pedidoId?: string }

const ler = <T,>(k: string): T | null => { try { return JSON.parse(sessionStorage.getItem(k) || 'null') } catch { return null } }
const gravar = (k: string, v: unknown) => { try { if (v) sessionStorage.setItem(k, JSON.stringify(v)); else sessionStorage.removeItem(k) } catch { /* ignora */ } }

export function PaginaPagamento() {
  const { usuario } = useSessao()
  const qc = useQueryClient()
  const navegar = useNavigate()
  const carrinho = useCarrinho()
  const carteiras = useCarteiras()
  const [cupom] = useCupom()
  // o rascunho sobrevive a refresh e à sessão expirando no meio (volta preenchido depois do login)
  const [f, setF] = useState<Rascunho>(() => ({ nome: usuario?.nome ?? '', email: usuario?.email ?? '', carteiraId: '', rede: 'ethereum', ...ler<Rascunho>(RASCUNHO) }))
  const [erros, setErros] = useState<Partial<Record<keyof Rascunho, string>>>({})
  const [etapa, setEtapa] = useState<'dados' | 'revisao'>('dados')
  const [conexao, setConexao] = useState<'desconectada' | 'conectando' | 'conectada' | 'recusada'>('desconectada')
  const [enviando, setEnviando] = useState(false)
  const enviandoRef = useRef(false)
  useEffect(() => gravar(RASCUNHO, f), [f])

  // pedido já criado e ainda em andamento (refresh/reconexão): retoma em vez de criar outro
  useEffect(() => { const t = ler<Tentativa>(TENTATIVA); if (t?.pedidoId) navegar({ to: '/pedido/$id', params: { id: t.pedidoId }, replace: true }) }, [navegar])

  // sem carteira válida escolhida, usa a principal (ajuste no render; só dispara quando falta)
  const lista = carteiras.data
  if (lista?.length && !(f.carteiraId && lista.some((w) => w.id === f.carteiraId))) {
    const p = lista.find((w) => w.principal) ?? lista[0]
    setF((x) => ({ ...x, carteiraId: p.id, rede: p.rede }))
    setErros((e) => ({ ...e, carteiraId: undefined }))
  }

  // revalida preço, estoque, cupom e taxas sempre que entra na revisão (cotação nova)
  const cotacao = useCotacao(cupom, f.rede, etapa === 'revisao' ? carrinho.data?.versao : undefined, true)
  const avisos = cotacao.data?.avisos ?? []

  const validar = () => {
    const e: typeof erros = {}
    if (!f.nome.trim()) e.nome = 'Informe o nome de exibição.'
    if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Informe um e-mail válido.'
    if (!f.carteiraId) e.carteiraId = 'Escolha uma carteira cadastrada.'
    setErros(e)
    if (Object.keys(e).length) { document.getElementById(`pg-${Object.keys(e)[0]}`)?.focus(); return false }
    return true
  }
  const conectar = () => {
    setConexao('conectando')
    // simulação de conexão com a carteira: a recusa é exercitada pelo cenário "pagamento-recusado" e pelo botão abaixo
    setTimeout(() => setConexao('conectada'), 700)
  }

  const aceitarNovosValores = async () => {
    const c = await api.aceitarValores()
    qc.setQueryData(chaves.carrinho(usuario?.id ?? null), c)
    toast.info('Valores atualizados. Revise de novo antes de confirmar.')
  }

  const confirmar = async () => {
    if (enviandoRef.current || !cotacao.data || avisos.length) return // trava cliques repetidos
    enviandoRef.current = true; setEnviando(true)
    const corpo = { cotacaoId: cotacao.data.id, carteiraId: f.carteiraId, comprador: { nome: f.nome, email: f.email } }
    const assinatura = JSON.stringify(corpo)
    // mesma tentativa = mesma chave (sobrevive a refresh); conteúdo novo = chave nova
    let t = ler<Tentativa>(TENTATIVA)
    if (!t || t.assinatura !== assinatura) { t = { chave: crypto.randomUUID(), assinatura }; gravar(TENTATIVA, t) }
    try {
      let pedido
      try { pedido = await api.criarPedido(corpo, t.chave) }
      catch (e) {
        // timeout ou queda depois de enviar: o pedido pode ter sido criado. Repete com a MESMA chave e recupera o mesmo pedido.
        if (e instanceof ApiError && (e.codigo === 'TIMEOUT' || e.codigo === 'REDE')) { toast.info('Conferindo se o pedido foi registrado…'); pedido = await api.criarPedido(corpo, t.chave) }
        else throw e
      }
      gravar(TENTATIVA, { ...t, pedidoId: pedido.id })
      qc.setQueryData(chaves.pedido(usuario?.id ?? null, pedido.id), pedido)
      // continua travado: o botão segue na tela até a página do pedido carregar
      navegar({ to: '/pedido/$id', params: { id: pedido.id } })
    } catch (e) {
      enviandoRef.current = false; setEnviando(false)
      const err = e as ApiError
      toast.error('Não foi possível confirmar a compra.', { description: err.message })
      if (err.codigo === 'CONFLITO') { setEtapa('revisao'); qc.invalidateQueries({ queryKey: chaves.carrinho(usuario?.id ?? null) }) }
    }
  }

  if (carrinho.data && carrinho.data.itens.length === 0 && !ler<Tentativa>(TENTATIVA)?.pedidoId) return (
    <div className="rounded bg-card p-8 text-center"><p className="font-bold">Seu carrinho está vazio.</p><Link to="/" hash="catalogo" className={buttonVariants({ className: 'mt-4' })}>Explorar NFTs</Link></div>
  )

  const campo = (id: keyof Rascunho, rotulo: string, tipo = 'text') => (
    <div>
      <label htmlFor={`pg-${id}`} className="text-sm">{rotulo}<span aria-hidden className="text-destructive">*</span></label>
      <input id={`pg-${id}`} type={tipo} value={f[id]} onChange={(e) => { setF({ ...f, [id]: e.target.value }); if (erros[id]) setErros({ ...erros, [id]: undefined }) }} required aria-invalid={!!erros[id]} aria-describedby={erros[id] ? `pg-${id}-erro` : undefined}
        className="mt-1 h-10 w-full rounded border border-input bg-background px-3 text-sm" />
      {erros[id] && <p id={`pg-${id}-erro`} className="mt-1 text-xs text-destructive">{erros[id]}</p>}
    </div>
  )

  return (
    <div>
      <nav aria-label="Trilha" className="mb-4 text-sm"><Link to="/">Início</Link> / <Link to="/carrinho">Carrinho</Link> / <span aria-current="page">Pagamento</span></nav>
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <section aria-labelledby="pg-titulo">
          <h1 id="pg-titulo" className="mb-4 font-bold">Perfil do colecionador</h1>
          <form className="grid gap-4 sm:grid-cols-2" noValidate onSubmit={(e) => { e.preventDefault(); if (validar()) setEtapa('revisao') }}>
            {campo('nome', 'Nome de exibição')}
            {campo('email', 'E-mail', 'email')}
            <div>
              <label htmlFor="pg-carteiraId" className="text-sm">Carteira<span aria-hidden className="text-destructive">*</span></label>
              <select id="pg-carteiraId" value={f.carteiraId} onChange={(e) => { const w = carteiras.data?.find((x) => x.id === e.target.value); setF({ ...f, carteiraId: e.target.value, rede: w?.rede ?? f.rede }); setConexao('desconectada') }}
                aria-invalid={!!erros.carteiraId} aria-describedby={erros.carteiraId ? 'pg-carteiraId-erro' : undefined} className="mt-1 h-10 w-full rounded border border-input bg-background px-2 text-sm">
                <option value="">Selecione uma carteira</option>
                {carteiras.data?.map((w) => <option key={w.id} value={w.id}>{w.apelido} · {w.endereco.slice(0, 6)}…{w.endereco.slice(-4)}</option>)}
              </select>
              {erros.carteiraId && <p id="pg-carteiraId-erro" className="mt-1 text-xs text-destructive">{erros.carteiraId}</p>}
              {carteiras.data?.length === 0 && <p className="mt-1 text-xs">Nenhuma carteira cadastrada. <Link to="/perfil/carteiras" className="underline">Cadastrar carteira</Link></p>}
            </div>
            <div>
              <label htmlFor="pg-rede" className="text-sm">Rede<span aria-hidden className="text-destructive">*</span></label>
              <select id="pg-rede" value={f.rede} onChange={(e) => setF({ ...f, rede: e.target.value as Rede })} className="mt-1 h-10 w-full rounded border border-input bg-background px-2 text-sm">
                {REDES.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" variant={etapa === 'revisao' ? 'outline' : 'default'} disabled={carteiras.isPending}>{carteiras.isPending ? 'Carregando carteiras…' : etapa === 'revisao' ? 'Atualizar revisão' : 'Revisar pedido'}</Button>
            </div>
          </form>
        </section>

        <aside className="h-fit space-y-4 rounded bg-card p-4" aria-label="Revisão do pedido">
          <h2 className="font-bold">Seus NFTs</h2>
          <ul className="space-y-2 text-sm">
            {carrinho.data?.itens.map((i) => (
              <li key={i.id} className="flex items-center gap-2">
                <img src={i.imagem} alt="" width={36} height={36} className="size-9 rounded object-cover" />
                <span className="min-w-0 flex-1 truncate">{i.nome}</span><span className="text-muted-foreground">x{i.quantidade}</span>
              </li>
            ))}
          </ul>
          {etapa === 'dados' ? <p className="text-sm text-muted-foreground">Preencha seus dados e clique em “Revisar pedido” para ver os valores finais.</p> : (
            <>
              <ResumoValores cotacao={cotacao.data} carregando={cotacao.isFetching} />
              {cotacao.isError && <p role="alert" className="text-sm text-destructive">{cotacao.error.message} <button className="underline" onClick={() => cotacao.refetch()}>Tentar de novo</button></p>}
              {avisos.length > 0 && (
                <div role="alert" className="space-y-2 rounded border border-destructive p-3 text-sm">
                  <p className="font-bold">Algo mudou desde que você abriu o pedido:</p>
                  <ul className="list-disc pl-4">{avisos.map((a) => <li key={a.itemId + a.tipo}>{a.tipo === 'preco_mudou' ? `Preço mudou de ${formatEth(a.de)} para ${formatEth(a.para)}.` : a.disponivel === 0 ? 'Um item esgotou e será removido.' : `Só restam ${a.disponivel} de um item.`}</li>)}</ul>
                  <Button size="sm" onClick={aceitarNovosValores}>Aceitar novos valores e revisar</Button>
                </div>
              )}
              <div className="rounded border border-border p-3 text-sm" aria-live="polite">
                <p className="mb-2 font-bold">Carteira e rede</p>
                {conexao === 'conectada' ? <p className="text-text-accent">Carteira conectada na rede {f.rede}.</p>
                  : conexao === 'recusada' ? <p className="text-destructive">Conexão recusada pela carteira.</p>
                  : conexao === 'conectando' ? <p className="flex items-center gap-2"><Loader2 className="size-4 animate-spin" /> Conectando…</p>
                  : <p className="text-muted-foreground">Carteira desconectada.</p>}
                <div className="mt-2 flex gap-2">
                  {conexao !== 'conectada' ? <Button size="sm" variant="outline" onClick={conectar} disabled={conexao === 'conectando'} className="gap-1"><Wallet className="size-4" /> Conectar carteira</Button>
                    : <Button size="sm" variant="ghost" onClick={() => setConexao('desconectada')}>Desconectar</Button>}
                  {conexao === 'desconectada' && <Button size="sm" variant="ghost" onClick={() => setConexao('recusada')}>Simular recusa</Button>}
                </div>
              </div>
              <Button className="w-full" onClick={confirmar} disabled={enviando || conexao !== 'conectada' || !cotacao.data || avisos.length > 0 || cotacao.isFetching} aria-busy={enviando}>
                {enviando ? <><Loader2 className="size-4 animate-spin" /> Confirmando…</> : 'Confirmar compra'}
              </Button>
            </>
          )}
        </aside>
      </div>
    </div>
  )
}
