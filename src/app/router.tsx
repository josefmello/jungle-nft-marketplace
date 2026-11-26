import { createRootRouteWithContext, createRoute, createRouter, lazyRouteComponent, redirect } from '@tanstack/react-router'
import type { Aba, Ordenacao } from '@/api/contracts'
import { armazenamento } from '@/api/client'
import type { useSessao } from '@/state/sessao'
import { Layout } from '@/components/layout/Layout'
import { PaginaNaoEncontrada } from '@/pages/NaoEncontrada'
import { PaginaInicio } from '@/pages/Inicio'
// a Início vai no pacote principal (é a primeira tela); as demais páginas baixam sob demanda

type Contexto = { sessao: ReturnType<typeof useSessao> }

export type BuscaInicio = { q?: string; categoria?: string[]; precoMin?: string; precoMax?: string; ordem?: Ordenacao; aba?: Aba; pagina?: number; entrar?: 'login' | 'cadastro'; redirect?: string }

const raiz = createRootRouteWithContext<Contexto>()({ component: Layout, notFoundComponent: PaginaNaoEncontrada })

const ORDENS: Ordenacao[] = ['recentes', 'preco_asc', 'preco_desc', 'em_alta', 'nome']
const ABAS: Aba[] = ['todos', 'novos', 'em_alta']
const precoOk = (v: unknown) => (typeof v === 'string' || typeof v === 'number') && /^\d+(\.\d+)?$/.test(String(v)) ? String(v) : undefined

// o estado do catálogo mora na URL: sobrevive a refresh e ao voltar/avançar do navegador
const inicio = createRoute({
  getParentRoute: () => raiz,
  path: '/',
  validateSearch: (s: Record<string, unknown>): BuscaInicio => ({
    q: typeof s.q === 'string' && s.q.trim() ? s.q : undefined,
    categoria: Array.isArray(s.categoria) ? s.categoria.map(String) : typeof s.categoria === 'string' ? [s.categoria] : undefined,
    precoMin: precoOk(s.precoMin),
    precoMax: precoOk(s.precoMax),
    ordem: ORDENS.includes(s.ordem as Ordenacao) ? (s.ordem as Ordenacao) : undefined,
    aba: ABAS.includes(s.aba as Aba) ? (s.aba as Aba) : undefined,
    pagina: Number(s.pagina) > 1 ? Math.floor(Number(s.pagina)) : undefined,
    entrar: s.entrar === 'login' || s.entrar === 'cadastro' ? s.entrar : undefined,
    redirect: typeof s.redirect === 'string' && s.redirect.startsWith('/') ? s.redirect : undefined,
  }),
  component: PaginaInicio,
})

const nft = createRoute({ getParentRoute: () => raiz, path: '/nft/$id', component: lazyRouteComponent(() => import('@/pages/Nft'), 'PaginaNft') })
const carrinho = createRoute({ getParentRoute: () => raiz, path: '/carrinho', component: lazyRouteComponent(() => import('@/pages/Carrinho'), 'PaginaCarrinho') })

// rotas privadas: sem sessão, vai para o login e volta para cá depois
const exigirSessao = ({ location }: { location: { href: string } }) => {
  if (!armazenamento.token()) throw redirect({ to: '/', search: { entrar: 'login', redirect: location.href } })
}
const pagamento = createRoute({ getParentRoute: () => raiz, path: '/pagamento', beforeLoad: exigirSessao, component: lazyRouteComponent(() => import('@/pages/Pagamento'), 'PaginaPagamento') })
const pedido = createRoute({ getParentRoute: () => raiz, path: '/pedido/$id', beforeLoad: exigirSessao, component: lazyRouteComponent(() => import('@/pages/Pedido'), 'PaginaPedido') })
const perfil = createRoute({ getParentRoute: () => raiz, path: '/perfil', beforeLoad: exigirSessao, component: lazyRouteComponent(() => import('@/pages/Perfil'), 'PaginaPerfil') })
const carteiras = createRoute({ getParentRoute: () => raiz, path: '/perfil/carteiras', beforeLoad: exigirSessao, component: lazyRouteComponent(() => import('@/pages/Carteiras'), 'PaginaCarteiras') })

const arvore = raiz.addChildren([inicio, nft, carrinho, pagamento, pedido, perfil, carteiras])

// busca na URL em formato comum: ?categoria=a&categoria=b (o padrão do TanStack grava listas como JSON)
function lerBusca(texto: string): Record<string, unknown> {
  const p = new URLSearchParams(texto.startsWith('?') ? texto.slice(1) : texto), o: Record<string, unknown> = {}
  for (const k of new Set(p.keys())) { const v = p.getAll(k); o[k] = v.length > 1 || k === 'categoria' ? v : v[0] }
  return o
}
function gravarBusca(o: Record<string, unknown>): string {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined || v === null || v === '') continue
    if (Array.isArray(v)) v.forEach((x) => p.append(k, String(x))); else p.set(k, String(v))
  }
  const s = p.toString()
  return s ? `?${s}` : ''
}

export const router = createRouter({
  routeTree: arvore,
  parseSearch: lerBusca,
  stringifySearch: gravarBusca,
  context: { sessao: undefined! },
  defaultPreload: 'intent',
  scrollRestoration: true,
})

declare module '@tanstack/react-router' {
  interface Register { router: typeof router }
}
