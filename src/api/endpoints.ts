// Uma função por operação REST, tipada pelos contratos. Os hooks (TanStack Query) chamam só isto.
import type { Avaliacoes, Carrinho, Carteira, Categoria, Cotacao, FiltrosCatalogo, Nft, Pagina, Pedido, Rede, Sessao, Usuario } from './contracts'
import { http } from './client'

const dados = <T,>(p: Promise<{ data: T }>) => p.then((r) => r.data)

export const api = {
  // sessão e conta
  cadastrar: (b: { nome: string; email: string; usuario: string; senha: string }) => dados<Sessao>(http.post('/auth/register', b)),
  entrar: (b: { email: string; senha: string }) => dados<Sessao>(http.post('/auth/login', b)),
  sessao: () => dados<Sessao>(http.get('/auth/session')),
  sair: () => dados<void>(http.post('/auth/logout')),

  // catálogo (o signal deixa o TanStack Query cancelar a requisição velha quando os filtros mudam)
  categorias: (signal?: AbortSignal) => dados<Categoria[]>(http.get('/categories', { signal })),
  nfts: (f: FiltrosCatalogo, signal?: AbortSignal) => {
    const p = new URLSearchParams()
    if (f.q) p.set('q', f.q)
    f.categorias?.forEach((c) => p.append('categoria', c))
    if (f.precoMin) p.set('precoMin', f.precoMin)
    if (f.precoMax) p.set('precoMax', f.precoMax)
    if (f.ordem) p.set('ordem', f.ordem)
    if (f.aba) p.set('aba', f.aba)
    p.set('pagina', String(f.pagina ?? 1))
    p.set('porPagina', String(f.porPagina ?? 9))
    return dados<Pagina<Nft>>(http.get('/nfts', { params: p, signal }))
  },
  nft: (id: string, signal?: AbortSignal) => dados<Nft>(http.get(`/nfts/${id}`, { signal })),
  avaliacoes: (id: string, signal?: AbortSignal) => dados<Avaliacoes>(http.get(`/nfts/${id}/reviews`, { signal })),

  // favoritos
  favoritos: () => dados<string[]>(http.get('/favorites')),
  favoritar: (nftId: string) => dados<string[]>(http.put(`/favorites/${nftId}`)),
  desfavoritar: (nftId: string) => dados<string[]>(http.delete(`/favorites/${nftId}`)),

  // carrinho
  carrinho: () => dados<Carrinho>(http.get('/cart')),
  adicionarItem: (b: { nftId: string; edicaoId: string; quantidade: number }) => dados<Carrinho>(http.post('/cart/items', b)),
  alterarItem: (itemId: string, quantidade: number) => dados<Carrinho>(http.patch(`/cart/items/${itemId}`, { quantidade })),
  removerItem: (itemId: string) => dados<Carrinho>(http.delete(`/cart/items/${itemId}`)),
  aceitarValores: () => dados<Carrinho>(http.post('/cart/sync')),
  juntarCarrinho: (carrinhoVisitanteId: string | null) => dados<Carrinho>(http.post('/cart/merge', { carrinhoVisitanteId })),
  validarCupom: (codigo: string) => dados<{ codigo: string; percentual: number }>(http.post('/coupons/validate', { codigo })),

  // cotação e pedido (a chave de idempotência acompanha toda tentativa do mesmo pedido)
  cotar: (b: { cupom: string | null; rede: Rede; checkout?: boolean }) => dados<Cotacao>(http.post('/quote', b)),
  criarPedido: (b: { cotacaoId: string; carteiraId: string; comprador: { nome: string; email: string } }, chave: string) =>
    dados<Pedido>(http.post('/orders', b, { headers: { 'Idempotency-Key': chave } })),
  pedido: (id: string) => dados<Pedido>(http.get(`/orders/${id}`)),

  // perfil e carteiras
  perfil: () => dados<Usuario>(http.get('/profile')),
  salvarPerfil: (b: Partial<Usuario>) => dados<Usuario>(http.patch('/profile', b)),
  trocarSenha: (b: { atual: string; nova: string }) => dados<void>(http.post('/profile/password', b)),
  carteiras: () => dados<Carteira[]>(http.get('/wallets')),
  criarCarteira: (b: Omit<Carteira, 'id'>) => dados<Carteira>(http.post('/wallets', b)),
  salvarCarteira: (id: string, b: Partial<Carteira>) => dados<Carteira>(http.patch(`/wallets/${id}`, b)),
}
