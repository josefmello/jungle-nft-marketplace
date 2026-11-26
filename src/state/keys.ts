import type { FiltrosCatalogo } from '@/api/contracts'

// Chaves de cache. Tudo que é privado leva o id do usuário na chave: dados de uma conta nunca aparecem na outra.
export const chaves = {
  categorias: ['categorias'] as const,
  catalogo: (f: FiltrosCatalogo) => ['catalogo', f] as const,
  catalogoTodos: ['catalogo'] as const,
  nft: (id: string) => ['nft', id] as const,
  avaliacoes: (id: string) => ['nft', id, 'avaliacoes'] as const,
  sessao: ['sessao'] as const,
  privado: (uid: string | null) => ['privado', uid ?? 'visitante'] as const,
  favoritos: (uid: string | null) => ['privado', uid ?? 'visitante', 'favoritos'] as const,
  carrinho: (uid: string | null) => ['privado', uid ?? 'visitante', 'carrinho'] as const,
  pedido: (uid: string | null, id: string) => ['privado', uid ?? 'visitante', 'pedido', id] as const,
  perfil: (uid: string | null) => ['privado', uid ?? 'visitante', 'perfil'] as const,
  carteiras: (uid: string | null) => ['privado', uid ?? 'visitante', 'carteiras'] as const,
}
