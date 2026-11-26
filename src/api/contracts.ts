// Contratos tipados entre transporte (REST/Socket.IO), estado (TanStack Query) e interface.
// Os mesmos tipos são usados pelos handlers do MSW, então mock e app não divergem.

export type Eth = string // decimal em string, ex.: "1.19"

export type Categoria = { id: string; nome: string; total: number }

export type Edicao = {
  id: string
  nome: string // ex.: "Edição 1 de 10"
  precoEth: Eth
  disponivel: number // unidades ainda à venda
  limitePorPedido: number
}

export type Nft = {
  id: string
  nome: string
  criador: string
  categoriaId: string
  imagens: string[]
  descricao: string
  criadoEm: string // ISO
  emAlta: number // pontuação de tendência
  edicoes: Edicao[]
  versao: number // sobe a cada mudança de preço/disponibilidade
}

export type Avaliacao = { id: string; autor: string; nota: 1 | 2 | 3 | 4 | 5; texto: string; criadoEm: string }
export type Avaliacoes = { media: number; total: number; itens: Avaliacao[] } // média com 1 casa; itens mais recentes primeiro

export type Ordenacao = 'recentes' | 'preco_asc' | 'preco_desc' | 'em_alta' | 'nome'
export type Aba = 'todos' | 'novos' | 'em_alta'

export type FiltrosCatalogo = {
  q?: string
  categorias?: string[]
  precoMin?: string
  precoMax?: string
  ordem?: Ordenacao
  aba?: Aba
  pagina?: number
  porPagina?: number
}

export type Pagina<T> = { itens: T[]; pagina: number; porPagina: number; total: number; totalPaginas: number }

export type Usuario = { id: string; nome: string; email: string; usuario: string; avatarUrl: string | null; bio: string }
export type Sessao = { token: string; expiraEm: string; usuario: Usuario }

export type ItemCarrinho = {
  id: string
  nftId: string
  edicaoId: string
  quantidade: number
  // espelho atual do catálogo, para a tela; o preço que vale é sempre o da cotação
  nome: string
  imagem: string
  edicaoNome: string
  precoEth: Eth
  disponivel: number
}
export type Carrinho = { id: string; itens: ItemCarrinho[]; versao: number }

export type AvisoCotacao =
  | { tipo: 'preco_mudou'; itemId: string; de: Eth; para: Eth }
  | { tipo: 'indisponivel'; itemId: string; disponivel: number }

export type Cotacao = {
  id: string
  itens: { itemId: string; nftId: string; edicaoId: string; nome: string; quantidade: number; precoUnitEth: Eth; totalEth: Eth }[]
  subtotalEth: Eth
  descontoEth: Eth
  taxaRedeEth: Eth
  totalEth: Eth
  cupom: { codigo: string; percentual: number } | null
  rede: Rede
  avisos: AvisoCotacao[]
  expiraEm: string
}

export type Rede = 'ethereum' | 'polygon' | 'base'
export type Carteira = { id: string; apelido: string; endereco: string; rede: Rede; principal: boolean }

export type StatusPedido = 'pendente' | 'confirmado' | 'recusado'
export type Pedido = {
  id: string
  status: StatusPedido
  criadoEm: string
  cotacaoId: string
  // snapshot congelado: mudanças posteriores no catálogo não alteram o recibo
  itens: Cotacao['itens']
  subtotalEth: Eth
  descontoEth: Eth
  taxaRedeEth: Eth
  totalEth: Eth
  rede: Rede
  carteira: { id: string; apelido: string; endereco: string }
  comprador: { nome: string; email: string }
  transacao: { hash: string; exploradorUrl: string } | null
  motivoRecusa: string | null
  versao: number
}

export type CodigoErro = 'VALIDACAO' | 'SESSAO_INVALIDA' | 'SEM_PERMISSAO' | 'NAO_ENCONTRADO' | 'CONFLITO' | 'FALHA_TRANSITORIA'
export type ErroApi = { codigo: CodigoErro; mensagem: string; campos?: Record<string, string> }

// ---- eventos em tempo real (Socket.IO) ----
// identidade estável (id), recurso afetado e versão: o cliente descarta duplicatas e eventos antigos
export type EventoNft = { id: string; tipo: 'nft.updated'; recurso: { tipo: 'nft'; id: string }; versao: number; dados: Nft; em: string }
// Atividade do mercado (faixa "ao vivo"): informativo, sem versão. A mudança de dado em si vem no nft.updated.
export type EventoAtividade = {
  id: string; tipo: 'market.activity'; em: string
  acao: 'venda' | 'preco'; nftId: string; nftNome: string
  comprador?: string; quantidade?: number // venda
  antesEth?: Eth; depoisEth?: Eth // preço
}

export type EventoPedido = { id: string; tipo: 'order.updated'; recurso: { tipo: 'order'; id: string }; versao: number; dados: Pedido; usuarioId: string; em: string }
