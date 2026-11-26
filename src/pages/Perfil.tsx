import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Eye, EyeOff, ImageIcon } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError } from '@/api/client'
import { api } from '@/api/endpoints'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { MenuPerfil } from '@/components/conta/MenuPerfil'
import { usePerfil } from '@/state/hooks'
import { chaves } from '@/state/keys'
import { useSessao } from '@/state/sessao'

type C = Record<string, string>

function Campo({ id, rotulo, valor, erro, aoMudar, tipo = 'text', obrigatorio = true }: { id: string; rotulo: string; valor: string; erro?: string; aoMudar: (v: string) => void; tipo?: string; obrigatorio?: boolean }) {
  const [ver, setVer] = useState(false)
  return (
    <div>
      <label htmlFor={id} className="text-sm">{rotulo}{obrigatorio && <span aria-hidden className="text-destructive">*</span>}</label>
      <div className="relative mt-1">
        <input id={id} type={tipo === 'password' && ver ? 'text' : tipo} value={valor} onChange={(e) => aoMudar(e.target.value)} aria-invalid={!!erro} aria-describedby={erro ? `${id}-erro` : undefined}
          className="h-10 w-full rounded border border-input bg-background px-3 pr-10 text-sm" />
        {tipo === 'password' && <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? 'Esconder senha' : 'Mostrar senha'} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground">{ver ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>}
      </div>
      {erro && <p id={`${id}-erro`} className="mt-1 text-xs text-destructive">{erro}</p>}
    </div>
  )
}

export function PaginaPerfil() {
  const perfil = usePerfil()
  const { usuario, atualizarUsuario } = useSessao()
  const qc = useQueryClient()
  const [d, setD] = useState<C>({})
  const [erros, setErros] = useState<C>({})
  const [salvando, setSalvando] = useState(false)
  const [s, setS] = useState<C>({})
  const [errosS, setErrosS] = useState<C>({})
  const arquivo = useRef<HTMLInputElement>(null)

  // quando o perfil chega (ou muda no servidor), o formulário assume os dados: ajuste no render, sem efeito
  const [perfilVisto, setPerfilVisto] = useState<typeof perfil.data>(undefined)
  if (perfil.data && perfil.data !== perfilVisto) {
    setPerfilVisto(perfil.data)
    setD({ nome: perfil.data.nome, usuario: perfil.data.usuario, email: perfil.data.email, bio: perfil.data.bio, avatarUrl: perfil.data.avatarUrl ?? '' })
  }

  const salvar = async (patch: C) => {
    setSalvando(true); setErros({})
    try {
      const u = await api.salvarPerfil({ ...patch, avatarUrl: patch.avatarUrl === '' ? null : patch.avatarUrl })
      qc.setQueryData(chaves.perfil(usuario?.id ?? null), u); atualizarUsuario(u)
      toast.success('Perfil salvo.')
    } catch (e) { if (e instanceof ApiError) { setErros(e.campos ?? {}); toast.error(e.message) } }
    finally { setSalvando(false) }
  }

  const escolherAvatar = (f: File | undefined) => {
    if (!f) return
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { toast.error('Use uma imagem PNG, JPG ou WEBP.'); return }
    if (f.size > 1_000_000) { toast.error('A imagem precisa ter até 1 MB.'); return }
    const r = new FileReader(); r.onload = () => { const url = String(r.result); setD((x) => ({ ...x, avatarUrl: url })); salvar({ avatarUrl: url }) }; r.readAsDataURL(f)
  }

  const trocarSenha = async (e: React.FormEvent) => {
    e.preventDefault()
    const er: C = {}
    if (!s.atual) er.atual = 'Digite a senha atual.'
    if (!s.nova || s.nova.length < 8) er.nova = 'A nova senha precisa de pelo menos 8 caracteres.'
    if (s.nova !== s.confirmar) er.confirmar = 'As senhas não são iguais.'
    setErrosS(er); if (Object.keys(er).length) return
    try { await api.trocarSenha({ atual: s.atual, nova: s.nova }); setS({}); toast.success('Senha alterada.') }
    catch (err) { if (err instanceof ApiError) { setErrosS(err.campos ?? {}); toast.error(err.message) } }
  }

  return (
    <div className="grid gap-8 md:grid-cols-[210px_1fr]">
      <MenuPerfil />
      <section aria-labelledby="perfil-titulo">
        <h1 id="perfil-titulo" className="mb-4 font-bold">Perfil do colecionador</h1>
        {perfil.isPending ? <Skeleton className="shimmer h-64 w-full" /> : perfil.isError ? <p role="alert" className="text-destructive">{perfil.error.message} <button className="underline" onClick={() => perfil.refetch()}>Tentar de novo</button></p> : (
          <>
            <form onSubmit={(e) => { e.preventDefault(); salvar({ nome: d.nome, usuario: d.usuario, email: d.email, bio: d.bio }) }} noValidate className="grid gap-4 sm:grid-cols-2">
              <Campo id="pf-nome" rotulo="Nome de exibição" valor={d.nome ?? ''} erro={erros.nome} aoMudar={(x) => setD({ ...d, nome: x })} />
              <Campo id="pf-usuario" rotulo="Nome de usuário" valor={d.usuario ?? ''} erro={erros.usuario} aoMudar={(x) => setD({ ...d, usuario: x })} />
              <Campo id="pf-email" rotulo="E-mail" tipo="email" valor={d.email ?? ''} erro={erros.email} aoMudar={(x) => setD({ ...d, email: x })} />
              <div>
                <span className="text-sm">Avatar</span>
                <div className="mt-1 flex items-center gap-3">
                  {d.avatarUrl ? <img src={d.avatarUrl} alt="Seu avatar" className="size-10 rounded-full object-cover" /> : <span className="grid size-10 place-items-center rounded-full bg-card" aria-hidden><ImageIcon className="size-4" /></span>}
                  <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" id="pf-avatar" onChange={(e) => escolherAvatar(e.target.files?.[0])} />
                  <Button type="button" size="sm" onClick={() => arquivo.current?.click()}>Alterar</Button>
                  {d.avatarUrl && <Button type="button" size="sm" variant="ghost" onClick={() => { setD({ ...d, avatarUrl: '' }); salvar({ avatarUrl: '' }) }}>Remover</Button>}
                </div>
              </div>
              <div className="sm:col-span-2"><Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</Button></div>
            </form>
            <form onSubmit={trocarSenha} noValidate className="mt-8 grid max-w-md gap-4">
              <h2 className="font-bold">Alterar senha</h2>
              <Campo id="pf-atual" rotulo="Senha atual" tipo="password" valor={s.atual ?? ''} erro={errosS.atual} aoMudar={(x) => setS({ ...s, atual: x })} />
              <Campo id="pf-nova" rotulo="Nova senha" tipo="password" valor={s.nova ?? ''} erro={errosS.nova} aoMudar={(x) => setS({ ...s, nova: x })} />
              <Campo id="pf-confirmar" rotulo="Confirmar nova senha" tipo="password" valor={s.confirmar ?? ''} erro={errosS.confirmar} aoMudar={(x) => setS({ ...s, confirmar: x })} />
              <div><Button type="submit">Salvar senha</Button></div>
            </form>
          </>
        )}
      </section>
    </div>
  )
}
