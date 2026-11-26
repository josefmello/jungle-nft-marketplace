// Tempo real simulado: o MSW intercepta o WebSocket e o @mswjs/socket.io-binding fala o protocolo do Socket.IO.
// O app usa o socket.io-client de verdade (com transporte só websocket, ver ARCHITECTURE.md).
import { ws } from 'msw'
import { toSocketIo } from '@mswjs/socket.io-binding'
import { carregar, db, ouvir, simularMercado } from './db'

export const URL_TEMPO_REAL = 'wss://tempo-real.kurio.test'
// o socket.io-client abre wss://.../socket.io/?EIO=4&transport=websocket (a query não faz parte do caminho)
// (o padrão com /* casa com a query; o caminho exato e regex não casam nesta versão do MSW, testado)
const link = ws.link(`${URL_TEMPO_REAL}/*`)

export const socketHandler = link.addEventListener('connection', async (connection) => {
  await carregar()
  const io = toSocketIo(connection)
  let usuarioId: string | null = null

  // o cliente se identifica com o token; pedidos só vão para o dono (nunca vazam entre usuários)
  io.client.on('auth', (_ev, token: string | null) => {
    const s = token ? db().sessoes[token] : null
    usuarioId = s && new Date(s.expiraEm).getTime() > Date.now() ? s.usuarioId : null
    io.client.emit('auth:ok', { autenticado: !!usuarioId })
  })

  const parar = ouvir({
    aoNft: (ev) => io.client.emit('nft.updated', ev),
    aoAtividade: (ev) => io.client.emit('market.activity', ev),
    aoPedido: (ev) => { if (usuarioId && ev.usuarioId === usuarioId) { const { usuarioId: _u, ...semDono } = ev; io.client.emit('order.updated', semDono) } },
  })
  // um movimento a cada 6–12 s enquanto a conexão estiver aberta
  let timer = 0
  const agendar = () => { timer = window.setTimeout(() => { simularMercado(); agendar() }, 6000 + Math.random() * 6000) }
  agendar()
  connection.client.addEventListener('close', () => { parar(); clearTimeout(timer) })
})
