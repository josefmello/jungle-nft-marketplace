import { useEffect } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { Toaster } from '@/components/ui/sonner'
import { queryClient } from '@/state/query-client'
import { ProvedorSessao, useSessao } from '@/state/sessao'
import { tempoReal } from '@/state/tempo-real'
import { router } from './router'

function ComRoteador() {
  const sessao = useSessao()
  useEffect(() => { tempoReal.conectar() }, [])
  useEffect(() => { router.invalidate() }, [sessao.usuario])
  return <RouterProvider router={router} context={{ sessao }} />
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ProvedorSessao>
        <ComRoteador />
        <Toaster position="bottom-right" richColors closeButton />
      </ProvedorSessao>
    </QueryClientProvider>
  )
}
