import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { Carrinho, FiltrosCatalogo, Rede } from '@/api/contracts'
import { ApiError, armazenamento } from '@/api/client'
import { api } from '@/api/endpoints'
import { chaves } from './keys'
import { useSessao } from './sessao'

// ---------- catálogo ----------
export function useCategorias() {
  return useQuery({ queryKey: chaves.categorias, queryFn: ({ signal }) => api.categorias(signal), staleTime: 5 * 60_000 })
}
export function useCatalogo(f: FiltrosCatalogo) {
  // a chave inclui todos os parâmetros: cada combinação tem seu cache; o signal cancela a resposta velha
  // (resposta fora de ordem nunca sobrescreve a atual, porque cada chave só recebe a sua própria resposta)
  return useQuery({ queryKey: chaves.catalogo(f), queryFn: ({ signal }) => api.nfts(f, signal), placeholderData: keepPreviousData })
}
export function useAvaliacoes(id: string) {
  return useQuery({ queryKey: chaves.avaliacoes(id), queryFn: ({ signal }) => api.avaliacoes(id, signal), staleTime: 5 * 60_000 })
}
export function useNft(id: string) {
  return useQuery({ queryKey: chaves.nft(id), queryFn: ({ signal }) => api.nft(id, signal), retry: (n, e) => n < 2 && e instanceof ApiError && e.transitorio })
}

// ---------- favoritos (atualização otimista com rollback) ----------
export function useFavoritos() {
  const { usuario } = useSessao()
  return useQuery({ queryKey: chaves.favoritos(usuario?.id ?? null), queryFn: api.favoritos, enabled: !!usuario })
}
export function useAlternarFavorito() {
  const qc = useQueryClient()
  const { usuario } = useSessao()
  const chave = chaves.favoritos(usuario?.id ?? null)
  const aplicar = (nftId: string, favoritar: boolean) =>
    qc.setQueryData<string[]>(chave, (l = []) => (favoritar ? [...new Set([...l, nftId])] : l.filter((x) => x !== nftId)))
  return useMutation({
    mutationKey: ['favoritar'],
    mutationFn: ({ nftId, favoritar }: { nftId: string; favoritar: boolean }) => (favoritar ? api.favoritar(nftId) : api.desfavoritar(nftId)),
    onMutate: async ({ nftId, favoritar }) => {
      await qc.cancelQueries({ queryKey: chave })
      aplicar(nftId, favoritar)
    },
    // desfaz só ESTE clique (não restaura uma foto antiga, que apagaria outros cliques em andamento)
    onError: (e, { nftId, favoritar }) => { aplicar(nftId, !favoritar); toast.error('Não deu para salvar o favorito.', { description: (e as Error).message }) },
    // só confere com o servidor quando o último clique terminar; antes disso o refetch traria um estado intermediário
    onSettled: () => { if (qc.isMutating({ mutationKey: ['favoritar'] }) === 1) qc.invalidateQueries({ queryKey: chave }) },
  })
}

// ---------- carrinho ----------
export function useCarrinho() {
  const { usuario } = useSessao()
  return useQuery({
    queryKey: chaves.carrinho(usuario?.id ?? null),
    queryFn: async () => {
      const c = await api.carrinho()
      if (!usuario) armazenamento.salvarCarrinhoVisitante(c.id) // visitante: guarda o id para sobreviver ao refresh
      return c
    },
  })
}
function useMutacaoCarrinho<V>(fn: (v: V) => Promise<Carrinho>, msgErro: string) {
  const qc = useQueryClient()
  const { usuario } = useSessao()
  return useMutation({
    mutationFn: fn,
    onSuccess: (c) => { qc.setQueryData(chaves.carrinho(usuario?.id ?? null), c); if (!usuario) armazenamento.salvarCarrinhoVisitante(c.id) },
    onError: (e) => { toast.error(msgErro, { description: (e as Error).message }); qc.invalidateQueries({ queryKey: chaves.carrinho(usuario?.id ?? null) }) },
  })
}
export const useAdicionarAoCarrinho = () => useMutacaoCarrinho((v: { nftId: string; edicaoId: string; quantidade: number }) => api.adicionarItem(v), 'Não deu para adicionar ao carrinho.')
export const useAlterarQuantidade = () => useMutacaoCarrinho((v: { itemId: string; quantidade: number }) => api.alterarItem(v.itemId, v.quantidade), 'Não deu para mudar a quantidade.')
export const useRemoverItem = () => useMutacaoCarrinho((v: { itemId: string }) => api.removerItem(v.itemId), 'Não deu para remover o item.')

// ---------- cotação, pedido ----------
// a chave inclui a versão do carrinho: mudou o carrinho (ou chegou evento de preço), a cotação é refeita
export function useCotacao(cupom: string | null, rede: Rede, versaoCarrinho: number | undefined, checkout = false) {
  const { usuario } = useSessao()
  return useQuery({
    queryKey: [...chaves.privado(usuario?.id ?? null), 'cotacao', cupom, rede, versaoCarrinho, checkout],
    queryFn: () => api.cotar({ cupom, rede, checkout }),
    enabled: versaoCarrinho !== undefined, staleTime: 0, retry: false, placeholderData: keepPreviousData,
  })
}
export function usePedido(id: string) {
  const { usuario } = useSessao()
  return useQuery({
    queryKey: chaves.pedido(usuario?.id ?? null, id),
    queryFn: () => api.pedido(id),
    enabled: !!usuario,
    // enquanto pendente, confere a cada 4 s (rede de segurança se o evento em tempo real se perder)
    refetchInterval: (q) => (q.state.data?.status === 'pendente' ? 4000 : false),
  })
}

// ---------- perfil e carteiras ----------
export function usePerfil() {
  const { usuario } = useSessao()
  return useQuery({ queryKey: chaves.perfil(usuario?.id ?? null), queryFn: api.perfil, enabled: !!usuario })
}
export function useCarteiras() {
  const { usuario } = useSessao()
  return useQuery({ queryKey: chaves.carteiras(usuario?.id ?? null), queryFn: api.carteiras, enabled: !!usuario })
}
