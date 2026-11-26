// "Banco" da API simulada. Fica na camada de rede (MSW): componentes, hooks e Axios nunca leem daqui.
// Persistido no localStorage pra sobreviver a refresh; reset() volta ao cenário conhecido.
import type { Carrinho, Carteira, EventoNft, EventoPedido, Nft, Pedido, Usuario } from '@/api/contracts'
import { CARTEIRAS_SEED, gerarNfts, USUARIOS_SEED } from './fixtures'

const CHAVE = 'jng-mock-db-v1'
const CHAVE_CENARIO = 'jng-mock-cenario'

export type UsuarioDb = Usuario & { senhaHash: string }
export type CotacaoDb = { id: string; usuarioId: string; carrinhoVersao: number; itens: { itemId: string; nftId: string; edicaoId: string; nome: string; quantidade: number; precoUnitEth: string; totalEth: string }[]; subtotalEth: string; descontoEth: string; taxaRedeEth: string; totalEth: string; rede: Pedido['rede']; cupom: { codigo: string; percentual: number } | null; expiraEm: string }

type Estado = {
  nfts: Nft[]
  usuarios: UsuarioDb[]
  sessoes: Record<string, { usuarioId: string; expiraEm: string }>
  carrinhos: Record<string, Carrinho & { donoId: string | null }> // por id de carrinho
  carrinhoDoUsuario: Record<string, string>
  favoritos: Record<string, string[]>
  carteiras: Record<string, Carteira[]>
  cotacoes: Record<string, CotacaoDb>
  pedidos: Record<string, Pedido & { usuarioId: string; corpoHash: string }>
  idempotencia: Record<string, string> // chave -> pedidoId
  seq: number
}

export type Cenario = {
  latencia: 'normal' | 'lenta' | 'variavel'
  falha: 'nenhuma' | 'offline' | 'erro500' | 'vazio'
  sessaoCurtaSeg: number // 0 = normal (30 min)
  precoMudaNoCarrinho: boolean // dispara nft.updated alguns segundos depois de abrir o carrinho
  esgotaNoCheckout: boolean
  timeoutNoPedido: boolean // cria o pedido mas a resposta demora mais que o timeout do cliente
  pagamentoRecusado: boolean
}
export const CENARIO_PADRAO: Cenario = { latencia: 'normal', falha: 'nenhuma', sessaoCurtaSeg: 0, precoMudaNoCarrinho: false, esgotaNoCheckout: false, timeoutNoPedido: false, pagamentoRecusado: false }

// presets nomeados (ver README: ?cenario=nome)
export const PRESETS: Record<string, Partial<Cenario>> = {
  padrao: {},
  lento: { latencia: 'lenta' },
  'latencia-variavel': { latencia: 'variavel' },
  offline: { falha: 'offline' },
  'erro-servidor': { falha: 'erro500' },
  vazio: { falha: 'vazio' },
  'sessao-curta': { sessaoCurtaSeg: 45 },
  'sessao-5s': { sessaoCurtaSeg: 5 },
  'preco-muda': { precoMudaNoCarrinho: true },
  'esgota-no-checkout': { esgotaNoCheckout: true },
  'timeout-pedido': { timeoutNoPedido: true },
  'pagamento-recusado': { pagamentoRecusado: true },
}

export async function hashSenha(senha: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('jng-sal|' + senha))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

let estado: Estado
let pronto: Promise<void>

async function inicial(): Promise<Estado> {
  const usuarios: UsuarioDb[] = []
  for (const u of USUARIOS_SEED) usuarios.push({ id: u.id, nome: u.nome, email: u.email, usuario: u.usuario, bio: u.bio, avatarUrl: null, senhaHash: await hashSenha(u.senha) })
  return { nfts: gerarNfts(), usuarios, sessoes: {}, carrinhos: {}, carrinhoDoUsuario: {}, favoritos: {}, carteiras: structuredClone(CARTEIRAS_SEED), cotacoes: {}, pedidos: {}, idempotencia: {}, seq: 1 }
}

export function carregar(): Promise<void> {
  if (pronto) return pronto
  pronto = (async () => {
    try { const s = localStorage.getItem(CHAVE); if (s) { estado = JSON.parse(s); return } } catch { /* sem storage: segue com o inicial */ }
    estado = await inicial(); salvar()
  })()
  return pronto
}
export function db(): Estado { return estado }
export function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(estado)) } catch { /* cheio ou bloqueado */ } }
export async function resetar() { estado = await inicial(); salvar() }
export const novoId = (prefixo: string) => `${prefixo}-${Date.now().toString(36)}-${(estado.seq++).toString(36)}`

// ---------- cenário ----------
// o ?cenario= da URL vale uma vez por carregamento de página; depois, quem manda é o painel
let cenarioDaUrlAplicado = false
export function cenario(): Cenario {
  try {
    const url = cenarioDaUrlAplicado ? null : new URL(location.href).searchParams.get('cenario')
    cenarioDaUrlAplicado = true
    if (url && PRESETS[url]) { const c = { ...CENARIO_PADRAO, ...PRESETS[url] }; localStorage.setItem(CHAVE_CENARIO, JSON.stringify(c)); return c }
    const s = localStorage.getItem(CHAVE_CENARIO); if (s) return { ...CENARIO_PADRAO, ...JSON.parse(s) }
  } catch { /* ignora */ }
  return CENARIO_PADRAO
}
export function definirCenario(c: Partial<Cenario>) { try { localStorage.setItem(CHAVE_CENARIO, JSON.stringify({ ...cenario(), ...c })) } catch { /* ignora */ } }

// ---------- eventos de tempo real ----------
type Ouvinte = { aoNft: (e: EventoNft) => void; aoPedido: (e: EventoPedido) => void }
const ouvintes = new Set<Ouvinte>()
export function ouvir(o: Ouvinte) { ouvintes.add(o); return () => ouvintes.delete(o) }

export function atualizarNft(nftId: string, muda: (n: Nft) => void) {
  const n = estado.nfts.find((x) => x.id === nftId); if (!n) return
  muda(n); n.versao++; salvar()
  const ev: EventoNft = { id: `ev-nft-${n.id}-v${n.versao}`, tipo: 'nft.updated', recurso: { tipo: 'nft', id: n.id }, versao: n.versao, dados: structuredClone(n), em: new Date().toISOString() }
  for (const o of ouvintes) o.aoNft(ev)
}
export function emitirPedido(p: Pedido & { usuarioId: string; corpoHash?: string }) {
  const { usuarioId, corpoHash: _c, ...pub } = p
  const ev: EventoPedido = { id: `ev-order-${p.id}-v${p.versao}`, tipo: 'order.updated', recurso: { tipo: 'order', id: p.id }, versao: p.versao, dados: pub as Pedido, usuarioId, em: new Date().toISOString() }
  for (const o of ouvintes) o.aoPedido(ev)
}
