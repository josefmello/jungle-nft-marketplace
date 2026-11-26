// Cliente Socket.IO de verdade (socket.io-client). Eventos atualizam o cache do TanStack Query:
// - idempotência: cada evento tem id estável; repetido é ignorado
// - ordem: cada recurso tem versão; evento mais velho que o que já temos é ignorado (nunca regride)
// - reconexão: ao voltar, reconcilia os recursos ativos com a API REST (invalidateQueries)
import { io, type Socket } from 'socket.io-client'
import type { EventoAtividade, EventoNft, EventoPedido, Nft, Pagina, Pedido, Carrinho } from '@/api/contracts'
import { queryClient } from './query-client'
import { chaves } from './keys'

const URL = import.meta.env.VITE_REALTIME_URL || 'wss://tempo-real.kurio.test'

type Ouvinte = { aoNft?: (e: EventoNft) => void; aoPedido?: (e: EventoPedido) => void; aoConexao?: (online: boolean) => void; aoAtividade?: (recentes: EventoAtividade[]) => void }

class TempoReal {
  private socket: Socket | null = null
  private token: string | null = null
  private vistos = new Set<string>()
  private versaoNft = new Map<string, number>()
  private versaoPedido = new Map<string, number>()
  private ouvintes = new Set<Ouvinte>()
  online = false
  /** últimas atividades do mercado (mais recente primeiro), para a faixa ao vivo sobreviver à navegação */
  atividades: EventoAtividade[] = []

  conectar() {
    if (this.socket) return
    // só websocket: o MSW intercepta WebSocket, não o long-polling HTTP do Socket.IO
    const s = io(URL, { transports: ['websocket'], reconnectionDelay: 500, reconnectionDelayMax: 3000 })
    this.socket = s
    s.on('connect', () => {
      s.emit('auth', this.token)
      const voltou = !this.online
      this.online = true
      this.ouvintes.forEach((o) => o.aoConexao?.(true))
      // reconciliação: o que mudou enquanto estávamos fora vem pela API REST
      if (voltou) queryClient.invalidateQueries({ refetchType: 'active' })
    })
    s.on('disconnect', () => { this.online = false; this.ouvintes.forEach((o) => o.aoConexao?.(false)) })
    s.on('nft.updated', (e: EventoNft) => this.receberNft(e))
    s.on('order.updated', (e: EventoPedido) => this.receberPedido(e))
    s.on('market.activity', (e: EventoAtividade) => this.receberAtividade(e))
  }

  /** troca de usuário/logout: o socket passa a valer para o novo token (ou nenhum) */
  autenticar(token: string | null) {
    this.token = token
    this.versaoPedido.clear()
    if (this.socket?.connected) this.socket.emit('auth', token)
  }

  ouvir(o: Ouvinte) { this.ouvintes.add(o); return () => { this.ouvintes.delete(o) } }

  /** usado pelos testes e pelo painel de cenários para simular queda e volta da conexão */
  desconectar() { this.socket?.disconnect() }
  reconectar() { this.socket?.connect() }

  private novo(id: string) { if (this.vistos.has(id)) return false; this.vistos.add(id); if (this.vistos.size > 500) this.vistos.delete(this.vistos.values().next().value!); return true }

  receberNft(e: EventoNft) {
    if (!this.novo(e.id)) return
    // a maior versão conhecida vence: a do último evento ou a que a REST trouxe para o cache
    const atual = Math.max(this.versaoNft.get(e.recurso.id) ?? 0, queryClient.getQueryData<Nft>(chaves.nft(e.recurso.id))?.versao ?? 0)
    if (e.versao <= atual) return
    this.versaoNft.set(e.recurso.id, e.versao)
    queryClient.setQueryData<Nft>(chaves.nft(e.recurso.id), e.dados)
    queryClient.setQueriesData<Pagina<Nft>>({ queryKey: chaves.catalogoTodos }, (p) => p && { ...p, itens: p.itens.map((n) => (n.id === e.dados.id ? e.dados : n)) })
    // o carrinho mostra o preço atual: busca de novo para refletir preço/estoque
    queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'privado' && q.queryKey[2] === 'carrinho' && !!queryClient.getQueryData<Carrinho>(q.queryKey)?.itens.some((i) => i.nftId === e.dados.id) })
    // a cotação só precisa ser refeita se o NFT que mudou está no carrinho (senão, o mercado ao vivo
    // faria o checkout pedir cotação nova a cada poucos segundos e travar o botão de confirmar)
    const noCarrinho = queryClient.getQueriesData<Carrinho>({ predicate: (q) => q.queryKey[0] === 'privado' && q.queryKey[2] === 'carrinho' })
      .some(([, c]) => c?.itens.some((i) => i.nftId === e.dados.id))
    if (noCarrinho) queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'privado' && q.queryKey[2] === 'cotacao' })
    this.ouvintes.forEach((o) => o.aoNft?.(e))
  }

  receberAtividade(e: EventoAtividade) {
    if (!this.novo(e.id)) return
    this.atividades = [e, ...this.atividades].slice(0, 8)
    this.ouvintes.forEach((o) => o.aoAtividade?.(this.atividades))
  }

  receberPedido(e: EventoPedido) {
    if (!this.novo(e.id)) return
    const atual = this.versaoPedido.get(e.recurso.id) ?? 0
    if (e.versao <= atual) return
    this.versaoPedido.set(e.recurso.id, e.versao)
    queryClient.setQueriesData<Pedido>({ predicate: (q) => q.queryKey[2] === 'pedido' && q.queryKey[3] === e.recurso.id }, (p) => (!p || p.versao < e.versao ? e.dados : p))
    if (e.dados.status === 'confirmado') queryClient.invalidateQueries({ predicate: (q) => q.queryKey[2] === 'carrinho' })
    this.ouvintes.forEach((o) => o.aoPedido?.(e))
  }
}

export const tempoReal = new TempoReal()
