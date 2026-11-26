// Sessão: recuperada no refresh (token no armazenamento + conferência na API), expiração tratada no meio da
// navegação e do checkout, e logout/troca de usuário limpando cache privado e assinaturas de tempo real.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { limparCheckoutLocal } from './checkout-local'
import { useQueryClient } from '@tanstack/react-query'
import type { Sessao, Usuario } from '@/api/contracts'
import { armazenamento } from '@/api/client'
import { api } from '@/api/endpoints'
import { chaves } from './keys'
import { tempoReal } from './tempo-real'

type Ctx = {
  usuario: Usuario | null
  carregando: boolean
  expirou: boolean
  entrar: (s: Sessao) => Promise<void>
  sair: () => Promise<void>
  atualizarUsuario: (u: Usuario) => void
  limparAvisoExpirou: () => void
}
const SessaoCtx = createContext<Ctx | null>(null)

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const [usuario, setUsuario] = useState<Usuario | null>(() => armazenamento.sessao()?.usuario ?? null)
  const [carregando, setCarregando] = useState(() => !!armazenamento.token())
  const [expirou, setExpirou] = useState(false)

  const limparPrivado = useCallback((uid: string | null) => {
    qc.cancelQueries({ queryKey: chaves.privado(uid) })
    qc.removeQueries({ queryKey: chaves.privado(uid) })
  }, [qc])

  // ao abrir: confere se o token ainda vale
  useEffect(() => {
    if (!armazenamento.token()) return
    api.sessao()
      .then((s) => { armazenamento.salvarSessao({ ...armazenamento.sessao(), usuario: s.usuario, expiraEm: s.expiraEm }); setUsuario(s.usuario) })
      .catch(() => { armazenamento.salvarSessao(null); setUsuario(null) })
      .finally(() => setCarregando(false))
  }, [])

  // a API avisou que a sessão caiu (expirou no meio da navegação ou do checkout)
  useEffect(() => {
    const aoExpirar = () => {
      const uid = armazenamento.sessao()?.usuario?.id ?? null
      armazenamento.salvarSessao(null)
      limparPrivado(uid)
      limparCheckoutLocal()
      tempoReal.autenticar(null)
      setUsuario(null)
      setExpirou(true)
    }
    window.addEventListener('jng:sessao-expirada', aoExpirar)
    return () => window.removeEventListener('jng:sessao-expirada', aoExpirar)
  }, [limparPrivado])

  useEffect(() => { tempoReal.autenticar(usuario ? armazenamento.token() : null) }, [usuario])

  const entrar = useCallback(async (s: Sessao) => {
    const anterior = armazenamento.sessao()?.usuario?.id ?? null
    if (anterior !== s.usuario.id) { if (anterior) limparPrivado(anterior); limparCheckoutLocal() } // outra pessoa: nada do checkout anterior
    const visitante = armazenamento.carrinhoVisitante()
    armazenamento.salvarSessao(s)
    setUsuario(s.usuario); setExpirou(false)
    // itens que o visitante colocou no carrinho vão junto para a conta
    try { const c = await api.juntarCarrinho(visitante); qc.setQueryData(chaves.carrinho(s.usuario.id), c) } catch { /* o carrinho recarrega sozinho */ }
    armazenamento.salvarCarrinhoVisitante(null)
    limparPrivado(null)
  }, [qc, limparPrivado])

  const sair = useCallback(async () => {
    const uid = usuario?.id ?? null
    try { await api.sair() } catch { /* sai localmente mesmo assim */ }
    armazenamento.salvarSessao(null)
    tempoReal.autenticar(null)
    limparPrivado(uid)
    limparCheckoutLocal()
    setUsuario(null)
  }, [usuario, limparPrivado])

  const valor = useMemo<Ctx>(() => ({
    usuario, carregando, expirou, entrar, sair,
    atualizarUsuario: (u) => { setUsuario(u); armazenamento.salvarSessao({ ...armazenamento.sessao(), usuario: u }) },
    limparAvisoExpirou: () => setExpirou(false),
  }), [usuario, carregando, expirou, entrar, sair])

  return <SessaoCtx.Provider value={valor}>{children}</SessaoCtx.Provider>
}

export function useSessao() {
  const c = useContext(SessaoCtx)
  if (!c) throw new Error('useSessao fora do ProvedorSessao')
  return c
}
