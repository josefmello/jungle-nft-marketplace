import { useState } from 'react'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { LogIn, Menu, Search, ShoppingCart, User } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useCarrinho } from '@/state/hooks'
import { useSessao } from '@/state/sessao'

const NAV = [
  { rotulo: 'Início', to: '/' as const, ativo: true },
  { rotulo: 'Mercado', to: '/' as const, ativo: true },
  { rotulo: 'Criadores', to: null, ativo: false },
  { rotulo: 'Aprenda', to: null, ativo: false },
]

export function Cabecalho() {
  const { usuario, sair } = useSessao()
  const carrinho = useCarrinho()
  const navegar = useNavigate()
  const caminho = useRouterState({ select: (s) => s.location.pathname })
  const [busca, setBusca] = useState('')
  const [buscaAberta, setBuscaAberta] = useState(false)
  const qtd = carrinho.data?.itens.reduce((s, i) => s + i.quantidade, 0) ?? 0
  // o selo dá um pulinho quando entra item (não no primeiro carregamento nem quando sai)
  const [qtdVista, setQtdVista] = useState<number | null>(null) // null = carrinho ainda não carregou
  const [pulo, setPulo] = useState(0)
  if (carrinho.isFetched && qtd !== qtdVista) { if (qtdVista !== null && qtd > qtdVista) setPulo(pulo + 1); setQtdVista(qtd) }

  const buscar = (e: React.FormEvent) => {
    e.preventDefault()
    navegar({ to: '/', search: { q: busca.trim() || undefined }, hash: 'catalogo' })
    setBuscaAberta(false)
  }

  const itensNav = NAV.map((n, i) => n.to ? (
    <Link key={n.rotulo} to={n.to} hash={i === 1 ? 'catalogo' : undefined}
      className={`border-b-2 pb-1 text-base font-bold transition-colors ${(i === 0 ? caminho === '/' : caminho.startsWith('/nft') || caminho === '/carrinho') ? 'border-primary text-text-accent' : 'border-transparent text-foreground hover:text-text-accent'}`}>
      {n.rotulo}
    </Link>
  ) : (
    // fora do escopo: visível, mas sem fingir que funciona
    <span key={n.rotulo} aria-disabled="true" title="Em breve" className="cursor-not-allowed pb-1 text-base font-bold text-foreground/50">{n.rotulo}<span className="sr-only"> (em breve)</span></span>
  ))

  return (
    <header className="flex items-center justify-between gap-4 border-b border-border py-4">
      <Link to="/" className="text-sm font-bold tracking-[0.1em]" aria-label="Kurio, página inicial">KURIO</Link>

      <nav aria-label="Principal" className="hidden items-center gap-7 md:flex">{itensNav}</nav>

      <div className="flex items-center gap-2">
        {buscaAberta ? (
          <form onSubmit={buscar} role="search" className="flex items-center gap-1">
            <label htmlFor="busca-topo" className="sr-only">Buscar NFTs</label>
            <input id="busca-topo" autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} onBlur={() => !busca && setBuscaAberta(false)}
              placeholder="Buscar NFTs..." className="h-8 w-40 rounded border border-input bg-background px-2 text-sm md:w-56" />
          </form>
        ) : (
          <Button variant="ghost" size="icon" aria-label="Buscar NFTs" onClick={() => setBuscaAberta(true)}><Search className="size-5" /></Button>
        )}
        <Link to="/carrinho" aria-label={`Carrinho, ${qtd} ${qtd === 1 ? 'item' : 'itens'}`} className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'relative' })}>
          <ShoppingCart className="size-5" />
          {qtd > 0 && <span key={pulo} aria-hidden className={`${pulo ? 'selo-pulo ' : ''}absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground`}>{qtd}</span>}
        </Link>
        {usuario ? (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="sm" aria-label={`Conta de ${usuario.nome}`} className="gap-2" />}>
              {usuario.avatarUrl ? <img src={usuario.avatarUrl} alt="" className="size-5 rounded-full object-cover" /> : <User className="size-4" />}
              <span className="hidden max-w-28 truncate sm:inline">{usuario.usuario}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem render={<Link to="/perfil" />}>Meu perfil</DropdownMenuItem>
              <DropdownMenuItem render={<Link to="/perfil/carteiras" />}>Carteiras</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => sair().then(() => navegar({ to: '/' }))}>Sair</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Button size="sm" onClick={() => navegar({ to: '/', search: (s) => ({ ...s, entrar: 'login' as const, redirect: caminho === '/' ? undefined : caminho }) })} className="gap-1">
            <LogIn className="size-4" /> Entrar
          </Button>
        )}
        <Sheet>
          <SheetTrigger render={<Button variant="ghost" size="icon" className="md:hidden" aria-label="Abrir menu" />}><Menu className="size-5" /></SheetTrigger>
          <SheetContent side="right" className="bg-card">
            <SheetHeader><SheetTitle>Menu</SheetTitle></SheetHeader>
            <nav aria-label="Principal (celular)" className="flex flex-col gap-4 px-4">{itensNav}</nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  )
}
