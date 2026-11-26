// "Banco" da API simulada. Fica na camada de rede (MSW): componentes, hooks e Axios nunca leem daqui.
// Persistido no localStorage pra sobreviver a refresh; reset() volta ao cenário conhecido.
import type { Carrinho, Carteira, EventoAtividade, EventoNft, EventoPedido, Nft, Pedido, Usuario } from '@/api/contracts'
import { CARTEIRAS_SEED, gerarNfts, USUARIOS_SEED } from './fixtures'

const CHAVE = 'jng-mock-db-v3'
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
type Ouvinte = { aoNft: (e: EventoNft) => void; aoPedido: (e: EventoPedido) => void; aoAtividade?: (e: EventoAtividade) => void }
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

// ---------- mercado ao vivo (outros colecionadores comprando, preços mudando) ----------
// Muda o banco de verdade (estoque e preço) e avisa pelos mesmos canais de um servidor real.
// Desligado com localStorage jng-mock-mercado=off (os testes E2E desligam para ter dados estáveis).
export const mercadoLigado = () => { try { return localStorage.getItem('jng-mock-mercado') !== 'off' } catch { return true } }
const COMPRADORES = ['@marina.coleciona', '@thiago_nft', '@kaoru', '@bia.pixels', '@rafa.cripto', '@joana.galeria', '@pedro.mint', '@lupa.art']
let seqAtividade = 0
export function simularMercado() {
  if (!mercadoLigado()) return
  // o mock não reserva estoque no pedido pendente: o mercado deixa esses NFTs em paz até a confirmação
  const reservados = new Set(Object.values(estado.pedidos).filter((p) => p.status === 'pendente').flatMap((p) => p.itens.map((i) => i.nftId)))
  const vivos = estado.nfts.filter((n) => !reservados.has(n.id) && n.edicoes.some((e) => e.disponivel > 1))
  if (!vivos.length) return
  const n = vivos[Math.floor(Math.random() * vivos.length)]
  const e = n.edicoes.find((x) => x.disponivel > 1)!
  const base = { id: `ev-mkt-${Date.now().toString(36)}-${seqAtividade++}`, tipo: 'market.activity' as const, em: new Date().toISOString(), nftId: n.id, nftNome: n.nome }
  let ev: EventoAtividade
  if (Math.random() < 0.65) {
    atualizarNft(n.id, (x) => { x.edicoes.find((y) => y.id === e.id)!.disponivel -= 1 })
    ev = { ...base, acao: 'venda', comprador: COMPRADORES[Math.floor(Math.random() * COMPRADORES.length)], quantidade: 1 }
  } else {
    const antes = e.precoEth
    const fator = 1 + (Math.random() < 0.5 ? -1 : 1) * (0.04 + Math.random() * 0.08)
    const depois = String(Math.max(0.01, Math.round(Number(antes) * fator * 100) / 100))
    atualizarNft(n.id, (x) => { x.edicoes.find((y) => y.id === e.id)!.precoEth = depois })
    ev = { ...base, acao: 'preco', antesEth: antes, depoisEth: depois }
  }
  for (const o of ouvintes) o.aoAtividade?.(ev)
}
