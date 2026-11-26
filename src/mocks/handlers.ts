// Handlers REST do MSW. Toda a "regra de negócio" simulada mora aqui e em db.ts;
// o app conversa com isto só por HTTP (Axios), como faria com um backend de verdade.
import { delay, http, HttpResponse } from 'msw'
import type { Carrinho, Carteira, Cotacao, ErroApi, FiltrosCatalogo, Nft, Pagina, Pedido, Rede, Sessao, Usuario } from '@/api/contracts'
import { compararEth, multEth, pctEth, somaEth, subEth } from '@/lib/eth'
import { atualizarNft, carregar, cenario, db, emitirPedido, hashSenha, novoId, salvar, type CotacaoDb, type UsuarioDb } from './db'
import { CATEGORIAS, CUPONS, avaliacoesDe } from './fixtures'

export const API = '/api'
const TAXA_REDE: Record<Rede, string> = { ethereum: '0.016', polygon: '0.002', base: '0.004' }

// ---------- utilidades ----------
const erro = (status: number, codigo: ErroApi['codigo'], mensagem: string, campos?: Record<string, string>) =>
  HttpResponse.json<ErroApi>({ codigo, mensagem, ...(campos ? { campos } : {}) }, { status })

async function condicoes(semFalha = false) {
  await carregar()
  const c = cenario()
  if (c.latencia === 'lenta') await delay(1500 + Math.random() * 1000)
  else if (c.latencia === 'variavel') await delay(80 + Math.random() * 1600)
  else await delay(150 + Math.random() * 150)
  if (semFalha) return null
  if (c.falha === 'offline') return HttpResponse.error()
  if (c.falha === 'erro500') return erro(503, 'FALHA_TRANSITORIA', 'Serviço temporariamente indisponível. Tente de novo.')
  return null
}

function usuarioDaSessao(req: Request): UsuarioDb | null | 'expirada' {
  const auth = req.headers.get('authorization') || ''
  const token = auth.replace(/^Bearer /, '')
  if (!token) return null
  const s = db().sessoes[token]
  if (!s) return 'expirada'
  if (new Date(s.expiraEm).getTime() < Date.now()) { delete db().sessoes[token]; salvar(); return 'expirada' }
  return db().usuarios.find((u) => u.id === s.usuarioId) || null
}
/** exige sessão válida; devolve o usuário ou a resposta de erro pronta */
function exigir(req: Request): UsuarioDb | Response {
  const u = usuarioDaSessao(req)
  if (u === 'expirada') return erro(401, 'SESSAO_INVALIDA', 'Sua sessão expirou. Entre de novo para continuar.')
  if (!u) return erro(401, 'SESSAO_INVALIDA', 'Entre na sua conta para continuar.')
  return u
}
const publico = (u: UsuarioDb): Usuario => ({ id: u.id, nome: u.nome, email: u.email, usuario: u.usuario, avatarUrl: u.avatarUrl, bio: u.bio })

function criarSessao(u: UsuarioDb): Sessao {
  const token = novoId('tok') + Math.random().toString(36).slice(2)
  const seg = cenario().sessaoCurtaSeg || 30 * 60
  const expiraEm = new Date(Date.now() + seg * 1000).toISOString()
  db().sessoes[token] = { usuarioId: u.id, expiraEm }
  salvar()
  return { token, expiraEm, usuario: publico(u) }
}

// ---------- carrinho ----------
function carrinhoPorId(id: string | null): (Carrinho & { donoId: string | null }) | null {
  return id ? db().carrinhos[id] || null : null
}
function carrinhoDoRequest(req: Request, criar = true) {
  const u = usuarioDaSessao(req)
  const usuario = u && u !== 'expirada' ? u : null
  if (usuario) {
    let id = db().carrinhoDoUsuario[usuario.id]
    if (!id && criar) { id = novoId('cart'); db().carrinhos[id] = { id, itens: [], versao: 1, donoId: usuario.id }; db().carrinhoDoUsuario[usuario.id] = id }
    return carrinhoPorId(id ?? null)
  }
  let id = req.headers.get('x-cart-id')
  const c = carrinhoPorId(id)
  if (c && c.donoId) return null // carrinho de outro usuário: nunca expor
  if (!c && criar) { id = novoId('cart'); db().carrinhos[id] = { id, itens: [], versao: 1, donoId: null } }
  return carrinhoPorId(id)
}
/** atualiza o espelho do catálogo (preço/disponível) nos itens, para a tela */
function vistaCarrinho(c: Carrinho): Carrinho {
  return {
    id: c.id, versao: c.versao,
    itens: c.itens.map((i) => {
      const n = db().nfts.find((x) => x.id === i.nftId), e = n?.edicoes.find((x) => x.id === i.edicaoId)
      return { ...i, nome: n?.nome ?? i.nome, imagem: n?.imagens[0] ?? i.imagem, edicaoNome: e?.nome ?? i.edicaoNome, precoEth: e?.precoEth ?? i.precoEth, disponivel: e?.disponivel ?? 0 }
    }),
  }
}

// ---------- cotação ----------
function cotar(c: Carrinho, cupomCodigo: string | null, rede: Rede, usuarioId: string): Cotacao | Response {
  if (!c.itens.length) return erro(422, 'VALIDACAO', 'Seu carrinho está vazio.')
  const avisos: Cotacao['avisos'] = []
  const itens: Cotacao['itens'] = []
  for (const i of c.itens) {
    const n = db().nfts.find((x) => x.id === i.nftId), e = n?.edicoes.find((x) => x.id === i.edicaoId)
    if (!n || !e) { avisos.push({ tipo: 'indisponivel', itemId: i.id, disponivel: 0 }); continue }
    if (compararEth(e.precoEth, i.precoEth) !== 0) avisos.push({ tipo: 'preco_mudou', itemId: i.id, de: i.precoEth, para: e.precoEth })
    if (e.disponivel < i.quantidade) avisos.push({ tipo: 'indisponivel', itemId: i.id, disponivel: e.disponivel })
    itens.push({ itemId: i.id, nftId: n.id, edicaoId: e.id, nome: `${n.nome} · ${e.nome}`, quantidade: i.quantidade, precoUnitEth: e.precoEth, totalEth: multEth(e.precoEth, i.quantidade) })
  }
  let cupom: Cotacao['cupom'] = null
  if (cupomCodigo) {
    const cp = CUPONS[cupomCodigo.trim().toUpperCase()]
    if (!cp) return erro(422, 'VALIDACAO', 'Cupom inválido.', { cupom: 'Esse código não existe.' })
    if (new Date(cp.expiraEm).getTime() < Date.now()) return erro(422, 'VALIDACAO', 'Cupom expirado.', { cupom: 'Esse código já expirou.' })
    cupom = { codigo: cupomCodigo.trim().toUpperCase(), percentual: cp.percentual }
  }
  const subtotal = itens.length ? somaEth(...itens.map((i) => i.totalEth)) : '0'
  const desconto = cupom ? pctEth(subtotal, cupom.percentual * 100) : '0'
  const taxa = TAXA_REDE[rede]
  const total = somaEth(subEth(subtotal, desconto), taxa)
  const cot: CotacaoDb = { id: novoId('quote'), usuarioId, carrinhoVersao: c.versao, itens, subtotalEth: subtotal, descontoEth: desconto, taxaRedeEth: taxa, totalEth: total, rede, cupom, expiraEm: new Date(Date.now() + 5 * 60e3).toISOString() }
  db().cotacoes[cot.id] = cot
  // cotação expirada não serve para nada: descarta para o banco (localStorage) não crescer sem limite
  const agora = Date.now()
  for (const [id, c] of Object.entries(db().cotacoes)) if (new Date(c.expiraEm).getTime() < agora) delete db().cotacoes[id]
  salvar()
  return { id: cot.id, itens, subtotalEth: subtotal, descontoEth: desconto, taxaRedeEth: taxa, totalEth: total, cupom, rede, avisos, expiraEm: cot.expiraEm }
}

// ---------- pedidos ----------
function publicoPedido(p: Pedido & { usuarioId: string; corpoHash: string }): Pedido {
  const { usuarioId: _u, corpoHash: _c, ...rest } = p
  return rest
}
const TEMPO_CONFIRMACAO = 2500
function agendarResultado(pedidoId: string) {
  setTimeout(() => resolverPedido(pedidoId), TEMPO_CONFIRMACAO)
}
/** pedido pendente há mais tempo que a confirmação (ex.: a página recarregou e o timer morreu) se resolve agora */
export function resolverAtrasados() {
  for (const p of Object.values(db().pedidos)) {
    if (p.status !== 'pendente') continue
    const falta = TEMPO_CONFIRMACAO - (Date.now() - new Date(p.criadoEm).getTime())
    setTimeout(() => resolverPedido(p.id), Math.max(0, falta))
  }
}
function resolverPedido(pedidoId: string) {
  {
    const p = db().pedidos[pedidoId]; if (!p || p.status !== 'pendente') return
    if (cenario().pagamentoRecusado) { p.status = 'recusado'; p.motivoRecusa = 'A carteira recusou a assinatura da transação.' }
    else {
      p.status = 'confirmado'
      const hash = '0x' + Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('')
      p.transacao = { hash, exploradorUrl: `https://sepolia.etherscan.io/tx/${hash}` } // link simulado
      // baixa o estoque e tira do carrinho só o que foi comprado
      for (const it of p.itens) atualizarNft(it.nftId, (n) => { const e = n.edicoes.find((x) => x.id === it.edicaoId); if (e) e.disponivel = Math.max(0, e.disponivel - it.quantidade) })
      const cartId = db().carrinhoDoUsuario[p.usuarioId], cart = cartId && db().carrinhos[cartId]
      if (cart) {
        for (const it of p.itens) { const ci = cart.itens.find((x) => x.id === it.itemId); if (ci) ci.quantidade -= it.quantidade }
        cart.itens = cart.itens.filter((x) => x.quantidade > 0); cart.versao++
      }
    }
    p.versao++; salvar(); emitirPedido(p)
  }
}

// ---------- mudança de preço/estoque vinda do "servidor" (cenário preco-muda e painel de cenários) ----------
const precoJaMudou = new Set<string>()
export function dispararMudancaDePreco(nftId: string, edicaoId?: string) {
  atualizarNft(nftId, (n) => {
    const e = n.edicoes.find((x) => x.id === edicaoId) || n.edicoes[0]
    e.precoEth = pctEth(e.precoEth, 11000) // +10%
  })
}
export function dispararEsgotamento(nftId: string, edicaoId?: string) {
  atualizarNft(nftId, (n) => { const e = n.edicoes.find((x) => x.id === edicaoId) || n.edicoes[0]; e.disponivel = 0 })
}

// ---------- handlers ----------
export const handlers = [
  // ---- sessão e conta ----
  http.post(`${API}/auth/register`, async ({ request }) => {
    const f = await condicoes(); if (f) return f
    const b = (await request.json()) as { nome?: string; email?: string; usuario?: string; senha?: string }
    const campos: Record<string, string> = {}
    if (!b.nome?.trim()) campos.nome = 'Informe seu nome.'
    if (!b.email || !/^\S+@\S+\.\S+$/.test(b.email)) campos.email = 'E-mail inválido.'
    if (!b.usuario || !/^[a-z0-9_.]{3,20}$/i.test(b.usuario)) campos.usuario = 'Use de 3 a 20 letras, números, ponto ou _.'
    if (!b.senha || b.senha.length < 8) campos.senha = 'A senha precisa de pelo menos 8 caracteres.'
    if (Object.keys(campos).length) return erro(422, 'VALIDACAO', 'Confira os campos destacados.', campos)
    if (db().usuarios.some((u) => u.email.toLowerCase() === b.email!.toLowerCase())) return erro(409, 'CONFLITO', 'Já existe uma conta com esse e-mail.', { email: 'E-mail já cadastrado.' })
    if (db().usuarios.some((u) => u.usuario.toLowerCase() === b.usuario!.toLowerCase())) return erro(409, 'CONFLITO', 'Esse nome de usuário já está em uso.', { usuario: 'Nome de usuário em uso.' })
    const u: UsuarioDb = { id: novoId('u'), nome: b.nome!.trim(), email: b.email!.trim(), usuario: b.usuario!.trim(), bio: '', avatarUrl: null, senhaHash: await hashSenha(b.senha!) }
    db().usuarios.push(u); db().carteiras[u.id] = []
    return HttpResponse.json(criarSessao(u), { status: 201 })
  }),
  http.post(`${API}/auth/login`, async ({ request }) => {
    const f = await condicoes(); if (f) return f
    const b = (await request.json()) as { email?: string; senha?: string }
    const u = db().usuarios.find((x) => x.email.toLowerCase() === (b.email || '').toLowerCase())
    if (!u || u.senhaHash !== (await hashSenha(b.senha || ''))) return erro(401, 'VALIDACAO', 'E-mail ou senha incorretos.', { senha: 'E-mail ou senha incorretos.' })
    return HttpResponse.json(criarSessao(u))
  }),
  http.get(`${API}/auth/session`, async ({ request }) => {
    const f = await condicoes(true); if (f) return f
    const u = exigir(request); if (u instanceof Response) return u
    const token = request.headers.get('authorization')!.replace(/^Bearer /, '')
    return HttpResponse.json<Sessao>({ token, expiraEm: db().sessoes[token].expiraEm, usuario: publico(u) })
  }),
  http.post(`${API}/auth/logout`, async ({ request }) => {
    await condicoes(true)
    const token = (request.headers.get('authorization') || '').replace(/^Bearer /, '')
    delete db().sessoes[token]; salvar()
    return new HttpResponse(null, { status: 204 })
  }),

  // ---- catálogo ----
  http.get(`${API}/categories`, async () => {
    const f = await condicoes(); if (f) return f
    return HttpResponse.json(CATEGORIAS.map((c) => ({ ...c, total: db().nfts.filter((n) => n.categoriaId === c.id).length })))
  }),
  http.get(`${API}/nfts`, async ({ request }) => {
    const f = await condicoes(); if (f) return f
    const p = new URL(request.url).searchParams
    const filtros: FiltrosCatalogo = {
      q: p.get('q') || undefined, categorias: p.getAll('categoria'), precoMin: p.get('precoMin') || undefined, precoMax: p.get('precoMax') || undefined,
      ordem: (p.get('ordem') as FiltrosCatalogo['ordem']) || 'recentes', aba: (p.get('aba') as FiltrosCatalogo['aba']) || 'todos',
      pagina: Number(p.get('pagina') || 1), porPagina: Math.min(48, Number(p.get('porPagina') || 9)),
    }
    let lista = cenario().falha === 'vazio' ? [] : [...db().nfts]
    const menorPreco = (n: Nft) => n.edicoes.reduce((m, e) => (compararEth(e.precoEth, m) < 0 ? e.precoEth : m), n.edicoes[0].precoEth)
    if (filtros.q) { const q = filtros.q.toLowerCase(); lista = lista.filter((n) => n.nome.toLowerCase().includes(q) || n.criador.toLowerCase().includes(q)) }
    if (filtros.categorias?.length) lista = lista.filter((n) => filtros.categorias!.includes(n.categoriaId))
    if (filtros.precoMin) lista = lista.filter((n) => compararEth(menorPreco(n), filtros.precoMin!) >= 0)
    if (filtros.precoMax) lista = lista.filter((n) => compararEth(menorPreco(n), filtros.precoMax!) <= 0)
    if (filtros.aba === 'novos') lista = lista.filter((n) => Date.now() - new Date(n.criadoEm).getTime() < 1e12).slice(-24)
    if (filtros.aba === 'em_alta') lista = lista.filter((n) => n.emAlta >= 500)
    const ord: Record<string, (a: Nft, b: Nft) => number> = {
      recentes: (a, b) => b.criadoEm.localeCompare(a.criadoEm), em_alta: (a, b) => b.emAlta - a.emAlta, nome: (a, b) => a.nome.localeCompare(b.nome),
      preco_asc: (a, b) => compararEth(menorPreco(a), menorPreco(b)), preco_desc: (a, b) => compararEth(menorPreco(b), menorPreco(a)),
    }
    lista.sort(ord[filtros.ordem!] || ord.recentes)
    const total = lista.length, porPagina = filtros.porPagina!, totalPaginas = Math.max(1, Math.ceil(total / porPagina))
    const pagina = Math.min(Math.max(1, filtros.pagina!), totalPaginas)
    return HttpResponse.json<Pagina<Nft>>({ itens: lista.slice((pagina - 1) * porPagina, pagina * porPagina), pagina, porPagina, total, totalPaginas })
  }),
  http.get(`${API}/nfts/:id`, async ({ params }) => {
    const f = await condicoes(); if (f) return f
    const n = db().nfts.find((x) => x.id === params.id)
    return n ? HttpResponse.json(n) : erro(404, 'NAO_ENCONTRADO', 'Esse NFT não existe ou foi removido.')
  }),
  http.get(`${API}/nfts/:id/reviews`, async ({ params }) => {
    const f = await condicoes(); if (f) return f
    if (!db().nfts.some((x) => x.id === params.id)) return erro(404, 'NAO_ENCONTRADO', 'Esse NFT não existe ou foi removido.')
    return HttpResponse.json(avaliacoesDe(String(params.id)))
  }),

  // ---- favoritos ----
  http.get(`${API}/favorites`, async ({ request }) => {
    const f = await condicoes(); if (f) return f
    const u = exigir(request); if (u instanceof Response) return u
    return HttpResponse.json(db().favoritos[u.id] || [])
  }),
  http.put(`${API}/favorites/:nftId`, async ({ request, params }) => {
    const f = await condicoes(); if (f) return f
    const u = exigir(request); if (u instanceof Response) return u
    const l = (db().favoritos[u.id] ||= []); if (!l.includes(String(params.nftId))) l.push(String(params.nftId)); salvar()
    return HttpResponse.json(l)
  }),
  http.delete(`${API}/favorites/:nftId`, async ({ request, params }) => {
    const f = await condicoes(); if (f) return f
    const u = exigir(request); if (u instanceof Response) return u
    db().favoritos[u.id] = (db().favoritos[u.id] || []).filter((x) => x !== params.nftId); salvar()
    return HttpResponse.json(db().favoritos[u.id])
  }),

  // ---- carrinho ----
  http.get(`${API}/cart`, async ({ request }) => {
    const f = await condicoes(); if (f) return f
    const c = carrinhoDoRequest(request); if (!c) return erro(403, 'SEM_PERMISSAO', 'Carrinho indisponível.')
    if (cenario().precoMudaNoCarrinho && c.itens[0] && !precoJaMudou.has(c.itens[0].edicaoId)) {
      const alvo = c.itens[0]; precoJaMudou.add(alvo.edicaoId)
      setTimeout(() => dispararMudancaDePreco(alvo.nftId, alvo.edicaoId), 6000)
    }
    salvar(); return HttpResponse.json(vistaCarrinho(c))
  }),
  http.post(`${API}/cart/items`, async ({ request }) => {
    const f = await condicoes(); if (f) return f
    const c = carrinhoDoRequest(request); if (!c) return erro(403, 'SEM_PERMISSAO', 'Carrinho indisponível.')
    const b = (await request.json()) as { nftId: string; edicaoId: string; quantidade: number }
    const n = db().nfts.find((x) => x.id === b.nftId), e = n?.edicoes.find((x) => x.id === b.edicaoId)
    if (!n || !e) return erro(404, 'NAO_ENCONTRADO', 'Esse NFT não existe mais.')
    if (!Number.isInteger(b.quantidade) || b.quantidade < 1) return erro(422, 'VALIDACAO', 'Quantidade inválida.')
    const existente = c.itens.find((i) => i.edicaoId === e.id)
    const nova = (existente?.quantidade || 0) + b.quantidade
    if (nova > e.disponivel) return erro(409, 'CONFLITO', e.disponivel ? `Só há ${e.disponivel} unidade(s) dessa edição.` : 'Essa edição esgotou.')
    if (nova > e.limitePorPedido) return erro(409, 'CONFLITO', `O limite é de ${e.limitePorPedido} por pedido.`)
    if (existente) existente.quantidade = nova
    else c.itens.push({ id: novoId('ci'), nftId: n.id, edicaoId: e.id, quantidade: b.quantidade, nome: n.nome, imagem: n.imagens[0], edicaoNome: e.nome, precoEth: e.precoEth, disponivel: e.disponivel })
    c.versao++; salvar()
    return HttpResponse.json(vistaCarrinho(c), { status: 201 })
  }),
  http.patch(`${API}/cart/items/:itemId`, async ({ request, params }) => {
    const f = await condicoes(); if (f) return f
    const c = carrinhoDoRequest(request); if (!c) return erro(403, 'SEM_PERMISSAO', 'Carrinho indisponível.')
    const i = c.itens.find((x) => x.id === params.itemId); if (!i) return erro(404, 'NAO_ENCONTRADO', 'Item não está mais no carrinho.')
    const b = (await request.json()) as { quantidade: number }
    const e = db().nfts.find((x) => x.id === i.nftId)?.edicoes.find((x) => x.id === i.edicaoId)
    if (!Number.isInteger(b.quantidade) || b.quantidade < 1) return erro(422, 'VALIDACAO', 'Quantidade inválida.')
    if (!e || b.quantidade > e.disponivel) return erro(409, 'CONFLITO', e?.disponivel ? `Só há ${e.disponivel} unidade(s).` : 'Essa edição esgotou.')
    if (b.quantidade > e.limitePorPedido) return erro(409, 'CONFLITO', `O limite é de ${e.limitePorPedido} por pedido.`)
    i.quantidade = b.quantidade; c.versao++; salvar()
    return HttpResponse.json(vistaCarrinho(c))
  }),
  http.delete(`${API}/cart/items/:itemId`, async ({ request, params }) => {
    const f = await condicoes(); if (f) return f
    const c = carrinhoDoRequest(request); if (!c) return erro(403, 'SEM_PERMISSAO', 'Carrinho indisponível.')
    c.itens = c.itens.filter((x) => x.id !== params.itemId); c.versao++; salvar()
    return HttpResponse.json(vistaCarrinho(c))
  }),
  // o usuário aceitou os valores atuais: o carrinho passa a registrar o preço vigente de cada item
  http.post(`${API}/cart/sync`, async ({ request }) => {
    const f = await condicoes(); if (f) return f
    const c = carrinhoDoRequest(request); if (!c) return erro(403, 'SEM_PERMISSAO', 'Carrinho indisponível.')
    for (const i of c.itens) {
      const e = db().nfts.find((x) => x.id === i.nftId)?.edicoes.find((x) => x.id === i.edicaoId)
      if (!e || e.disponivel === 0) continue
      i.precoEth = e.precoEth
      if (i.quantidade > e.disponivel) i.quantidade = e.disponivel
    }
    c.itens = c.itens.filter((i) => { const e = db().nfts.find((x) => x.id === i.nftId)?.edicoes.find((x) => x.id === i.edicaoId); return !!e && e.disponivel > 0 })
    c.versao++; salvar()
    return HttpResponse.json(vistaCarrinho(c))
  }),
  // ao autenticar: junta o carrinho do visitante no do usuário (respeitando estoque e limite)
  http.post(`${API}/cart/merge`, async ({ request }) => {
    const f = await condicoes(); if (f) return f
    const u = exigir(request); if (u instanceof Response) return u
    const { carrinhoVisitanteId } = (await request.json()) as { carrinhoVisitanteId: string | null }
    const visitante = carrinhoPorId(carrinhoVisitanteId)
    const destino = carrinhoDoRequest(request)!
    if (visitante && !visitante.donoId) {
      for (const it of visitante.itens) {
        const e = db().nfts.find((x) => x.id === it.nftId)?.edicoes.find((x) => x.id === it.edicaoId); if (!e) continue
        const ex = destino.itens.find((x) => x.edicaoId === it.edicaoId)
        const q = Math.min((ex?.quantidade || 0) + it.quantidade, e.disponivel, e.limitePorPedido)
        if (q < 1) continue
        if (ex) ex.quantidade = q; else destino.itens.push({ ...it, id: novoId('ci'), quantidade: q })
      }
      delete db().carrinhos[visitante.id]; destino.versao++; salvar()
    }
    return HttpResponse.json(vistaCarrinho(destino))
  }),

  // ---- cotação e pedidos ----
  // cotação vale também para visitante (o carrinho mostra o resumo); só o pedido exige conta
  http.post(`${API}/quote`, async ({ request }) => {
    const f = await condicoes(); if (f) return f
    const sess = usuarioDaSessao(request)
    if (sess === 'expirada') return erro(401, 'SESSAO_INVALIDA', 'Sua sessão expirou. Entre de novo para continuar.')
    const u = sess ?? { id: 'visitante' }
    const b = (await request.json()) as { cupom?: string | null; rede?: Rede; checkout?: boolean }
    const c = carrinhoDoRequest(request); if (!c) return erro(403, 'SEM_PERMISSAO', 'Carrinho indisponível.')
    if (b.checkout && cenario().esgotaNoCheckout && c.itens[0]) atualizarNft(c.itens[0].nftId, (n) => { const e = n.edicoes.find((x) => x.id === c.itens[0].edicaoId); if (e) e.disponivel = 0 })
    const r = cotar(c, b.cupom || null, b.rede || 'ethereum', u.id)
    return r instanceof Response ? r : HttpResponse.json(r)
  }),
  // validação isolada do cupom (o carrinho mostra o desconto antes do checkout)
  http.post(`${API}/coupons/validate`, async ({ request }) => {
    const f = await condicoes(); if (f) return f
    const { codigo } = (await request.json()) as { codigo: string }
    const cp = CUPONS[(codigo || '').trim().toUpperCase()]
    if (!cp) return erro(422, 'VALIDACAO', 'Cupom inválido.', { cupom: 'Esse código não existe.' })
    if (new Date(cp.expiraEm).getTime() < Date.now()) return erro(422, 'VALIDACAO', 'Cupom expirado.', { cupom: 'Esse código já expirou.' })
    return HttpResponse.json({ codigo: codigo.trim().toUpperCase(), percentual: cp.percentual })
  }),
  http.post(`${API}/orders`, async ({ request }) => {
    const f = await condicoes(); if (f) return f
    const u = exigir(request); if (u instanceof Response) return u
    const chave = request.headers.get('idempotency-key')
    if (!chave) return erro(422, 'VALIDACAO', 'Faltou a chave de idempotência.')
    const corpo = await request.text()
    const b = JSON.parse(corpo) as { cotacaoId: string; carteiraId: string; comprador: { nome: string; email: string } }
    const corpoHash = await hashSenha(corpo)
    const jaFeito = db().idempotencia[`${u.id}:${chave}`]
    if (jaFeito) {
      const p = db().pedidos[jaFeito]
      // mesma chave, conteúdo diferente: conflito
      if (p.corpoHash !== corpoHash) return erro(409, 'CONFLITO', 'Essa chave de idempotência já foi usada para outro pedido.')
      return HttpResponse.json(publicoPedido(p), { status: 200 })
    }
    const cot = db().cotacoes[b.cotacaoId]
    if (!cot || cot.usuarioId !== u.id) return erro(422, 'VALIDACAO', 'Cotação inválida. Revise o pedido.')
    if (new Date(cot.expiraEm).getTime() < Date.now()) return erro(409, 'CONFLITO', 'A cotação expirou. Revise o pedido.')
    // uma cotação fecha no máximo um pedido (chave nova com a mesma cotação = tentativa de compra dupla)
    if (Object.values(db().pedidos).some((x) => x.cotacaoId === cot.id && x.status !== 'recusado')) return erro(409, 'CONFLITO', 'Essa cotação já virou um pedido. Confira seus pedidos antes de comprar de novo.')
    const cart = carrinhoDoRequest(request)!
    if (cart.versao !== cot.carrinhoVersao) return erro(409, 'CONFLITO', 'Seu carrinho mudou depois da cotação. Revise o pedido.')
    for (const it of cot.itens) {
      const e = db().nfts.find((x) => x.id === it.nftId)?.edicoes.find((x) => x.id === it.edicaoId)
      if (!e || e.disponivel < it.quantidade) return erro(409, 'CONFLITO', `${it.nome} não tem mais estoque suficiente.`)
      if (compararEth(e.precoEth, it.precoUnitEth) !== 0) return erro(409, 'CONFLITO', `O preço de ${it.nome} mudou. Revise o pedido.`)
    }
    const carteira = (db().carteiras[u.id] || []).find((w: Carteira) => w.id === b.carteiraId)
    if (!carteira) return erro(422, 'VALIDACAO', 'Escolha uma carteira cadastrada.', { carteira: 'Escolha uma carteira.' })
    const p: Pedido & { usuarioId: string; corpoHash: string } = {
      id: novoId('ord'), status: 'pendente', criadoEm: new Date().toISOString(), cotacaoId: cot.id, itens: structuredClone(cot.itens),
      subtotalEth: cot.subtotalEth, descontoEth: cot.descontoEth, taxaRedeEth: cot.taxaRedeEth, totalEth: cot.totalEth, rede: cot.rede,
      carteira: { id: carteira.id, apelido: carteira.apelido, endereco: carteira.endereco }, comprador: b.comprador, transacao: null, motivoRecusa: null, versao: 1, usuarioId: u.id, corpoHash,
    }
    db().pedidos[p.id] = p; db().idempotencia[`${u.id}:${chave}`] = p.id; salvar()
    agendarResultado(p.id)
    // cenário: o pedido é criado, mas a resposta chega depois do timeout do cliente (ele tenta de novo com a mesma chave)
    if (cenario().timeoutNoPedido) await delay(15000)
    return HttpResponse.json(publicoPedido(p), { status: 201 })
  }),
  http.get(`${API}/orders/:id`, async ({ request, params }) => {
    const f = await condicoes(); if (f) return f
    const u = exigir(request); if (u instanceof Response) return u
    const p = db().pedidos[String(params.id)]
    if (!p) return erro(404, 'NAO_ENCONTRADO', 'Pedido não encontrado.')
    if (p.usuarioId !== u.id) return erro(403, 'SEM_PERMISSAO', 'Esse pedido é de outra conta.')
    return HttpResponse.json(publicoPedido(p))
  }),

  // ---- perfil ----
  http.get(`${API}/profile`, async ({ request }) => {
    const f = await condicoes(); if (f) return f
    const u = exigir(request); if (u instanceof Response) return u
    return HttpResponse.json(publico(u))
  }),
  http.patch(`${API}/profile`, async ({ request }) => {
    const f = await condicoes(); if (f) return f
    const u = exigir(request); if (u instanceof Response) return u
    const b = (await request.json()) as Partial<Usuario>
    const campos: Record<string, string> = {}
    if (b.nome !== undefined && !b.nome.trim()) campos.nome = 'Informe seu nome.'
    if (b.email !== undefined && !/^\S+@\S+\.\S+$/.test(b.email)) campos.email = 'E-mail inválido.'
    if (b.usuario !== undefined && !/^[a-z0-9_.]{3,20}$/i.test(b.usuario)) campos.usuario = 'Use de 3 a 20 letras, números, ponto ou _.'
    if (b.email && db().usuarios.some((x) => x.id !== u.id && x.email.toLowerCase() === b.email!.toLowerCase())) campos.email = 'E-mail já usado por outra conta.'
    if (b.usuario && db().usuarios.some((x) => x.id !== u.id && x.usuario.toLowerCase() === b.usuario!.toLowerCase())) campos.usuario = 'Nome de usuário em uso.'
    if (Object.keys(campos).length) return erro(422, 'VALIDACAO', 'Confira os campos destacados.', campos)
    Object.assign(u, { nome: b.nome ?? u.nome, email: b.email ?? u.email, usuario: b.usuario ?? u.usuario, bio: b.bio ?? u.bio, avatarUrl: b.avatarUrl === undefined ? u.avatarUrl : b.avatarUrl })
    salvar(); return HttpResponse.json(publico(u))
  }),
  http.post(`${API}/profile/password`, async ({ request }) => {
    const f = await condicoes(); if (f) return f
    const u = exigir(request); if (u instanceof Response) return u
    const b = (await request.json()) as { atual: string; nova: string }
    if (u.senhaHash !== (await hashSenha(b.atual || ''))) return erro(422, 'VALIDACAO', 'Senha atual incorreta.', { atual: 'Senha atual incorreta.' })
    if (!b.nova || b.nova.length < 8) return erro(422, 'VALIDACAO', 'A nova senha precisa de pelo menos 8 caracteres.', { nova: 'Mínimo de 8 caracteres.' })
    u.senhaHash = await hashSenha(b.nova); salvar()
    return new HttpResponse(null, { status: 204 })
  }),

  // ---- carteiras ----
  http.get(`${API}/wallets`, async ({ request }) => {
    const f = await condicoes(); if (f) return f
    const u = exigir(request); if (u instanceof Response) return u
    return HttpResponse.json(db().carteiras[u.id] || [])
  }),
  http.post(`${API}/wallets`, async ({ request }) => {
    const f = await condicoes(); if (f) return f
    const u = exigir(request); if (u instanceof Response) return u
    const b = (await request.json()) as Omit<Carteira, 'id'>
    const campos = validarCarteira(b); if (campos) return erro(422, 'VALIDACAO', 'Confira os campos da carteira.', campos)
    const l = (db().carteiras[u.id] ||= [])
    if (l.length >= 2) return erro(409, 'CONFLITO', 'Você já tem carteira principal e secundária. Edite uma delas.')
    if (l.some((w) => w.endereco.toLowerCase() === b.endereco.toLowerCase())) return erro(409, 'CONFLITO', 'Essa carteira já está cadastrada.', { endereco: 'Endereço já cadastrado.' })
    const w: Carteira = { ...b, id: novoId('w'), principal: l.length === 0 ? true : !!b.principal }
    if (w.principal) l.forEach((x) => (x.principal = false))
    l.push(w); salvar()
    return HttpResponse.json(w, { status: 201 })
  }),
  http.patch(`${API}/wallets/:id`, async ({ request, params }) => {
    const f = await condicoes(); if (f) return f
    const u = exigir(request); if (u instanceof Response) return u
    const l = db().carteiras[u.id] || [], w = l.find((x) => x.id === params.id)
    if (!w) return erro(404, 'NAO_ENCONTRADO', 'Carteira não encontrada.')
    const b = (await request.json()) as Partial<Carteira>
    const campos = validarCarteira({ ...w, ...b }); if (campos) return erro(422, 'VALIDACAO', 'Confira os campos da carteira.', campos)
    Object.assign(w, { apelido: b.apelido ?? w.apelido, endereco: b.endereco ?? w.endereco, rede: b.rede ?? w.rede })
    if (b.principal) { l.forEach((x) => (x.principal = false)); w.principal = true }
    salvar(); return HttpResponse.json(w)
  }),
]

function validarCarteira(b: Partial<Carteira>): Record<string, string> | null {
  const c: Record<string, string> = {}
  if (!b.apelido?.trim()) c.apelido = 'Dê um apelido para a carteira.'
  if (!b.endereco || !/^0x[a-fA-F0-9]{40}$/.test(b.endereco)) c.endereco = 'Endereço inválido: comece com 0x e use 40 caracteres hexadecimais.'
  if (!b.rede || !['ethereum', 'polygon', 'base'].includes(b.rede)) c.rede = 'Escolha uma rede.'
  return Object.keys(c).length ? c : null
}
