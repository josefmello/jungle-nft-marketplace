import { useState } from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { Eye, EyeOff } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError } from '@/api/client'
import { api } from '@/api/endpoints'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useSessao } from '@/state/sessao'

type Campos = Record<string, string>

export function DialogoConta() {
  const busca = useRouterState({ select: (s) => s.location.search as { entrar?: 'login' | 'cadastro'; redirect?: string } })
  const caminho = useRouterState({ select: (s) => s.location.pathname })
  const navegar = useNavigate()
  const { entrar } = useSessao()
  const aberto = caminho === '/' && !!busca.entrar
  const modo = busca.entrar ?? 'login'
  const [v, setV] = useState<Campos>({})
  const [erros, setErros] = useState<Campos>({})
  const [enviando, setEnviando] = useState(false)
  const [verSenha, setVerSenha] = useState(false)

  const fechar = () => navegar({ to: '/', search: (s: Record<string, unknown>) => ({ ...s, entrar: undefined, redirect: undefined }) })
  const trocar = (m: 'login' | 'cadastro') => { setErros({}); navegar({ to: '/', search: (s: Record<string, unknown>) => ({ ...s, entrar: m }) }) }

  const validar = (): Campos => {
    const e: Campos = {}
    if (modo === 'cadastro') {
      if (!v.nome?.trim()) e.nome = 'Informe seu nome.'
      if (!v.usuario || !/^[a-z0-9_.]{3,20}$/i.test(v.usuario)) e.usuario = 'Use de 3 a 20 letras, números, ponto ou _.'
    }
    if (!v.email || !/^\S+@\S+\.\S+$/.test(v.email)) e.email = 'Digite um e-mail válido.'
    if (!v.senha || (modo === 'cadastro' && v.senha.length < 8)) e.senha = modo === 'cadastro' ? 'A senha precisa de pelo menos 8 caracteres.' : 'Digite sua senha.'
    if (modo === 'cadastro' && v.senha !== v.confirmar) e.confirmar = 'As senhas não são iguais.'
    return e
  }

  const enviar = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const e = validar(); setErros(e)
    if (Object.keys(e).length) { document.getElementById(`conta-${Object.keys(e)[0]}`)?.focus(); return }
    setEnviando(true)
    try {
      const s = modo === 'login' ? await api.entrar({ email: v.email, senha: v.senha }) : await api.cadastrar({ nome: v.nome, email: v.email, usuario: v.usuario, senha: v.senha })
      await entrar(s)
      toast.success(modo === 'login' ? `Bem-vindo de volta, ${s.usuario.nome.split(' ')[0]}!` : 'Conta criada!')
      setV({})
      const destino = busca.redirect
      if (destino) navegar({ to: destino }); else fechar()
    } catch (err) {
      if (err instanceof ApiError) { setErros(err.campos ?? { geral: err.message }); if (!err.campos) toast.error(err.message) }
    } finally { setEnviando(false) }
  }

  const campo = (id: string, rotulo: string, tipo = 'text', auto?: string) => (
    <div>
      <label htmlFor={`conta-${id}`} className="sr-only">{rotulo}</label>
      <div className="relative">
        <input id={`conta-${id}`} type={tipo === 'password' && verSenha ? 'text' : tipo} autoComplete={auto} placeholder={rotulo} value={v[id] ?? ''} onChange={(e) => setV({ ...v, [id]: e.target.value })}
          aria-invalid={!!erros[id]} aria-describedby={erros[id] ? `conta-${id}-erro` : undefined}
          className="h-10 w-full rounded border border-input bg-background px-3 pr-10 text-sm" />
        {tipo === 'password' && id === 'senha' && (
          <button type="button" onClick={() => setVerSenha(!verSenha)} aria-label={verSenha ? 'Esconder senha' : 'Mostrar senha'} className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center text-muted-foreground">
            {verSenha ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </div>
      {erros[id] && <p id={`conta-${id}-erro`} className="mt-1 text-xs text-destructive">{erros[id]}</p>}
    </div>
  )

  return (
    <Dialog open={aberto} onOpenChange={(o) => !o && fechar()}>
      <DialogContent className="border-border bg-card sm:max-w-sm">
        <div className="flex justify-center gap-2 text-base" role="tablist" aria-label="Acesso à conta">
          <button role="tab" aria-selected={modo === 'login'} onClick={() => trocar('login')} className={modo === 'login' ? 'font-bold text-text-accent' : ''}>Entrar</button>
          <span aria-hidden>|</span>
          <button role="tab" aria-selected={modo === 'cadastro'} onClick={() => trocar('cadastro')} className={modo === 'cadastro' ? 'font-bold text-text-accent' : ''}>Criar conta</button>
        </div>
        <DialogTitle className="sr-only">{modo === 'login' ? 'Entrar' : 'Criar conta'}</DialogTitle>
        <DialogDescription className="text-center text-xs">{modo === 'login' ? 'Entre para gerenciar sua carteira, coleção e perfil de criador.' : 'Crie seu perfil de colecionador e conecte uma carteira quando quiser.'}</DialogDescription>
        <form onSubmit={enviar} noValidate className="space-y-3">
          {modo === 'cadastro' && campo('nome', 'Nome de exibição', 'text', 'name')}
          {modo === 'cadastro' && campo('usuario', 'Nome de usuário', 'text', 'username')}
          {campo('email', 'Digite seu e-mail', 'email', 'email')}
          {campo('senha', 'Senha', 'password', modo === 'login' ? 'current-password' : 'new-password')}
          {modo === 'cadastro' && campo('confirmar', 'Confirmar senha', 'password', 'new-password')}
          {erros.geral && <p role="alert" className="text-xs text-destructive">{erros.geral}</p>}
          {modo === 'login' && <p className="text-right text-xs"><span aria-disabled="true" title="Em breve" className="cursor-not-allowed text-text-accent/60">Esqueceu a senha?</span></p>}
          <Button type="submit" className="w-full" disabled={enviando}>{enviando ? 'Aguarde…' : modo === 'login' ? 'Entrar' : 'Criar conta'}</Button>
        </form>
        <p className="text-center text-[11px] text-muted-foreground">Contas de teste: ana@teste.dev ou bruno@teste.dev, senha Senha@123</p>
      </DialogContent>
    </Dialog>
  )
}
