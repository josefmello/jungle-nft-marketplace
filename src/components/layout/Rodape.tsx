import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

const VANTAGENS = [
  { letra: 'W', titulo: 'Segurança da carteira', texto: 'Proteja sua carteira e colecione arte digital verificada com confiança.' },
  { letra: 'C', titulo: 'Criadores em destaque', texto: 'Conheça artistas, estúdios e comunidades que moldam a cultura digital na rede.' },
  { letra: 'D', titulo: 'Alertas de lançamentos', texto: 'Receba calendários de cunhagem, novidades de listas de acesso e análises do mercado.' },
]
const COLUNAS = [
  { titulo: 'Meu perfil', links: [{ r: 'Meu perfil', to: '/perfil' }, { r: 'Carteiras', to: '/perfil/carteiras' }, { r: 'Atividade' }, { r: 'Lista de interesse' }] },
  { titulo: 'Central de ajuda', links: [{ r: 'Central de ajuda' }, { r: 'Como comprar NFTs' }, { r: 'Carteira e segurança' }, { r: 'Política do mercado' }] },
  { titulo: 'Coleções', links: [{ r: 'Arte digital', cat: 'arte-digital' }, { r: 'Fotografia', cat: 'fotografia' }, { r: 'Música', cat: 'musica' }, { r: 'Arte 3D', cat: 'arte-3d' }] },
]

export function Rodape() {
  const [email, setEmail] = useState('')
  const [erro, setErro] = useState('')
  const inscrever = (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email)) { setErro('Digite um e-mail válido.'); return }
    setErro('')
    // fora do escopo do desafio: não finge sucesso de envio real
    toast.info('Newsletter em breve.', { description: 'O cadastro de alertas ainda não está disponível nesta demonstração.' })
  }
  return (
    <footer className="mt-16 rounded bg-card text-sm">
      <div className="grid gap-6 p-6 sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.3fr)] lg:divide-x lg:divide-border">
        {VANTAGENS.map((v) => (
          <div key={v.letra} className="lg:px-4">
            <span aria-hidden className="mb-3 grid size-12 place-items-center rounded-full bg-primary text-lg font-bold text-primary-foreground">{v.letra}</span>
            <h2 className="font-bold">{v.titulo}</h2>
            <p className="mt-1 text-muted-foreground">{v.texto}</p>
          </div>
        ))}
        <form onSubmit={inscrever} className="min-w-0 lg:px-4" noValidate>
          <h2 className="font-bold">Antecipe-se ao próximo lançamento</h2>
          <div className="mt-3 flex">
            <label htmlFor="news" className="sr-only">Seu e-mail</label>
            <input id="news" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="digite seu e-mail..." aria-invalid={!!erro} aria-describedby={erro ? 'news-erro' : undefined}
              className="h-9 min-w-0 flex-1 rounded-l border border-input bg-background px-2" />
            <Button type="submit" className="rounded-l-none">Enviar</Button>
          </div>
          {erro && <p id="news-erro" role="alert" className="mt-1 text-destructive">{erro}</p>}
          <p className="mt-2 text-muted-foreground">Receba lançamentos selecionados, histórias de criadores e novidades do mercado.</p>
        </form>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 bg-band px-6 py-4">
        <span className="font-bold tracking-[0.1em]">KURIO</span>
        <span>Feito para colecionadores, criadores e cultura</span>
        <span>contato@kurio.test</span>
      </div>
      <div className="grid gap-6 p-6 sm:grid-cols-2 md:grid-cols-4">
        {COLUNAS.map((c) => (
          <nav key={c.titulo} aria-label={c.titulo}>
            <h2 className="mb-2 font-bold">{c.titulo}</h2>
            <ul className="space-y-1 text-muted-foreground">
              {c.links.map((l) => (
                <li key={l.r}>
                  {'to' in l && l.to ? <Link to={l.to} className="hover:text-text-accent">{l.r}</Link>
                    : 'cat' in l && l.cat ? <Link to="/" search={{ categoria: [l.cat] }} hash="catalogo" className="hover:text-text-accent">{l.r}</Link>
                    : <span aria-disabled="true" title="Em breve" className="cursor-not-allowed opacity-60">{l.r}</span>}
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <div>
          <h2 className="mb-2 font-bold">Carteiras compatíveis</h2>
          <p className="text-muted-foreground">MetaMask · WalletConnect · Coinbase</p>
        </div>
      </div>
      <p className="border-t border-border p-4 text-center text-muted-foreground">© 2026 Kurio. Propriedade digital para todos.</p>
    </footer>
  )
}
