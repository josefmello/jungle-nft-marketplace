import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { Carteira, Rede } from '@/api/contracts'
import { ApiError } from '@/api/client'
import { api } from '@/api/endpoints'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { MenuPerfil } from '@/components/conta/MenuPerfil'
import { useCarteiras } from '@/state/hooks'
import { chaves } from '@/state/keys'
import { useSessao } from '@/state/sessao'

type Form = { apelido: string; endereco: string; rede: Rede }
const vazio: Form = { apelido: '', endereco: '', rede: 'ethereum' }

function FormCarteira({ titulo, descricao, inicial, existente }: { titulo: string; descricao: string; inicial?: Carteira; existente: boolean }) {
  const qc = useQueryClient()
  const { usuario } = useSessao()
  const [aberto, setAberto] = useState(!!inicial)
  const [f, setF] = useState<Form>(inicial ? { apelido: inicial.apelido, endereco: inicial.endereco, rede: inicial.rede } : vazio)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)
  const id = titulo.includes('principal') ? 'cp' : 'cs'

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (!f.apelido.trim()) er.apelido = 'Dê um apelido para a carteira.'
    if (!/^0x[a-fA-F0-9]{40}$/.test(f.endereco)) er.endereco = 'Endereço inválido: comece com 0x e use 40 caracteres hexadecimais.'
    setErros(er); if (Object.keys(er).length) return
    setSalvando(true)
    try {
      if (inicial) await api.salvarCarteira(inicial.id, f)
      else await api.criarCarteira({ ...f, principal: titulo.includes('principal') })
      await qc.invalidateQueries({ queryKey: chaves.carteiras(usuario?.id ?? null) })
      toast.success('Carteira salva.')
    } catch (err) { if (err instanceof ApiError) { setErros(err.campos ?? {}); toast.error(err.message) } }
    finally { setSalvando(false) }
  }

  return (
    <section className="mb-8" aria-labelledby={`${id}-titulo`}>
      <div className="flex items-start justify-between gap-2">
        <div><h2 id={`${id}-titulo`} className="font-bold">{titulo}</h2><p className="text-xs text-muted-foreground">{descricao}</p></div>
        {!aberto && <Button variant="link" className="text-text-accent" onClick={() => setAberto(true)} disabled={!existente && titulo.includes('secundária') && false}>Adicionar</Button>}
      </div>
      {aberto && (
        <form onSubmit={salvar} noValidate className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-apelido`} className="text-sm">Apelido da carteira<span aria-hidden className="text-destructive">*</span></label>
            <input id={`${id}-apelido`} value={f.apelido} onChange={(e) => setF({ ...f, apelido: e.target.value })} aria-invalid={!!erros.apelido} aria-describedby={erros.apelido ? `${id}-apelido-erro` : undefined} className="mt-1 h-10 w-full rounded border border-input bg-background px-3 text-sm" />
            {erros.apelido && <p id={`${id}-apelido-erro`} className="mt-1 text-xs text-destructive">{erros.apelido}</p>}
          </div>
          <div>
            <label htmlFor={`${id}-rede`} className="text-sm">Rede<span aria-hidden className="text-destructive">*</span></label>
            <select id={`${id}-rede`} value={f.rede} onChange={(e) => setF({ ...f, rede: e.target.value as Rede })} className="mt-1 h-10 w-full rounded border border-input bg-background px-2 text-sm">
              <option value="ethereum">Ethereum</option><option value="polygon">Polygon</option><option value="base">Base</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor={`${id}-endereco`} className="text-sm">Endereço da carteira<span aria-hidden className="text-destructive">*</span></label>
            <input id={`${id}-endereco`} value={f.endereco} onChange={(e) => setF({ ...f, endereco: e.target.value.trim() })} placeholder="Endereço 0x da carteira" spellCheck={false} aria-invalid={!!erros.endereco} aria-describedby={erros.endereco ? `${id}-endereco-erro` : undefined} className="mt-1 h-10 w-full rounded border border-input bg-background px-3 font-mono text-sm" />
            {erros.endereco && <p id={`${id}-endereco-erro`} className="mt-1 text-xs text-destructive">{erros.endereco}</p>}
          </div>
          <div className="sm:col-span-2"><Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar carteira'}</Button></div>
        </form>
      )}
    </section>
  )
}

export function PaginaCarteiras() {
  const carteiras = useCarteiras()
  const principal = carteiras.data?.find((w) => w.principal)
  const secundaria = carteiras.data?.find((w) => !w.principal)
  return (
    <div className="grid gap-8 md:grid-cols-[210px_1fr]">
      <MenuPerfil />
      <div>
        <h1 className="sr-only">Carteiras</h1>
        {carteiras.isPending ? <Skeleton className="shimmer h-64 w-full" /> : carteiras.isError ? <p role="alert" className="text-destructive">{carteiras.error.message} <button className="underline" onClick={() => carteiras.refetch()}>Tentar de novo</button></p> : (
          <>
            <FormCarteira key={principal?.id ?? 'nova-p'} titulo="Carteira principal" descricao="Estas carteiras ficam disponíveis no pagamento e para receber NFTs comprados." inicial={principal} existente={!!principal} />
            <FormCarteira key={secundaria?.id ?? 'nova-s'} titulo="Carteira secundária" descricao={secundaria ? 'Usada como alternativa no pagamento.' : 'Você ainda não adicionou uma carteira secundária.'} inicial={secundaria} existente={!!principal} />
          </>
        )}
      </div>
    </div>
  )
}
