import { Link, useNavigate } from '@tanstack/react-router'
import { LogOut, MapPin, User } from 'lucide-react'
import { useSessao } from '@/state/sessao'

const FORA = ['Atividade', 'Lista de interesse', 'Ofertas', 'Arquivos baixados', 'Suporte']

export function MenuPerfil() {
  const { sair } = useSessao()
  const navegar = useNavigate()
  const cls = 'flex items-center gap-2 border-l-4 border-transparent px-3 py-2 text-sm text-text-accent [&.active]:border-primary [&.active]:bg-background/40'
  return (
    <nav aria-label="Meu perfil" className="h-fit rounded bg-card py-3">
      <h2 className="px-3 pb-2 font-bold">Meu perfil</h2>
      <Link to="/perfil" activeOptions={{ exact: true }} className={cls}><User className="size-4" /> Dados do perfil</Link>
      <Link to="/perfil/carteiras" className={cls}><MapPin className="size-4" /> Carteiras</Link>
      {FORA.map((r) => <span key={r} aria-disabled="true" title="Em breve" className="block cursor-not-allowed px-4 py-2 text-sm text-text-accent/50">{r}</span>)}
      <button onClick={() => sair().then(() => navegar({ to: '/' }))} className="mt-1 flex w-full items-center gap-2 border-t border-border px-3 pt-3 text-sm font-bold"><LogOut className="size-4" /> Sair</button>
    </nav>
  )
}
