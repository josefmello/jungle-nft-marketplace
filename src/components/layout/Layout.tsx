import { useEffect } from 'react'
import { FaixaAoVivo } from './FaixaAoVivo'
import { Outlet, useNavigate, useRouterState } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useSessao } from '@/state/sessao'
import { Cabecalho } from './Cabecalho'
import { Rodape } from './Rodape'
import { PainelCenarios } from '../PainelCenarios'
import { DialogoConta } from '../conta/DialogoConta'

export function Layout() {
  const { expirou, limparAvisoExpirou } = useSessao()
  const navegar = useNavigate()
  const href = useRouterState({ select: (s) => s.location.href })

  // sessão caiu no meio da navegação/checkout: avisa e leva ao login guardando onde a pessoa estava
  useEffect(() => {
    if (!expirou) return
    limparAvisoExpirou()
    toast.warning('Sua sessão expirou.', { description: 'Entre de novo; você volta para onde estava.' })
    const volta = href.startsWith('/?') || href === '/' ? undefined : href
    navegar({ to: '/', search: { entrar: 'login', redirect: volta } })
  }, [expirou, href, navegar, limparAvisoExpirou])

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">Pular para o conteúdo</a>
      <div className="mx-auto w-full max-w-[1440px] px-4 md:px-8 xl:px-[120px]">
        <Cabecalho />
        <FaixaAoVivo />
        <main id="conteudo" className="py-6">
          <Outlet />
        </main>
        <Rodape />
      </div>
      <DialogoConta />
      <PainelCenarios />
    </div>
  )
}
