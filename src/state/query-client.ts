import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/api/client'

// Política de cache e retries (documentada no ARCHITECTURE.md):
// - leituras: 30 s "frescas"; tentam de novo até 2 vezes só em falha transitória (rede, timeout, 503).
// - erros de regra (4xx) não são repetidos: repetir não muda a resposta.
// - mutations não repetem sozinhas: o pedido usa chave de idempotência e o usuário decide tentar de novo.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: true,
      retry: (n, e) => n < 2 && (!(e instanceof ApiError) || e.transitorio),
      retryDelay: (n) => Math.min(1000 * 2 ** n, 4000),
    },
    mutations: { retry: false },
  },
})
