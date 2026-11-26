import { Link } from '@tanstack/react-router'
import { buttonVariants } from '@/components/ui/button'

export function PaginaNaoEncontrada() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="text-5xl font-bold text-text-accent">404</p>
      <h1 className="mt-4 text-xl font-bold">Página não encontrada</h1>
      <p className="mt-2 text-sm text-muted-foreground">Esse endereço não existe no Kurio.</p>
      <Link to="/" className={buttonVariants({ className: 'mt-6' })}>Voltar ao início</Link>
    </div>
  )
}
