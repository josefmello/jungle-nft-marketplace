import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { EventoAtividade } from '@/api/contracts'
import { compararEth, formatEth } from '@/lib/eth'
import { tempoReal } from '@/state/tempo-real'

// Faixa "ao vivo": o que outros colecionadores estão fazendo agora, vindo pelo socket.
// Ocupa altura fixa desde o primeiro render (sem empurrar a página quando o 1º evento chega).
// Não é região aria-live: avisos a cada poucos segundos atrapalhariam quem usa leitor de tela.
export function FaixaAoVivo() {
  const [itens, setItens] = useState<EventoAtividade[]>(() => tempoReal.atividades)
  const [online, setOnline] = useState(() => tempoReal.online)
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => tempoReal.ouvir({ aoAtividade: setItens, aoConexao: setOnline }), [])
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 5000); return () => clearInterval(t) }, [])

  return (
    <section aria-label="Atividade do mercado ao vivo" className="mb-6 flex h-10 items-center gap-4 overflow-hidden rounded bg-band px-4 text-xs">
      <span className="flex shrink-0 items-center gap-2 font-bold tracking-[0.1em] text-text-accent">
        <span aria-hidden className={`size-2 rounded-full ${online ? 'ao-vivo-ponto bg-primary' : 'bg-muted-foreground'}`} />
        {online ? 'AO VIVO' : 'RECONECTANDO'}
      </span>
      {itens.length === 0 ? (
        <span className="truncate text-muted-foreground">Acompanhando o mercado em tempo real…</span>
      ) : (
        <ol className="flex min-w-0 gap-6" aria-label="Últimas atividades">
          {itens.slice(0, 3).map((e, i) => (
            <li key={e.id} className={`ao-vivo-item flex min-w-0 shrink-0 items-center gap-1 whitespace-nowrap ${i > 0 ? 'hidden md:flex' : ''} ${i > 1 ? 'md:hidden xl:flex' : ''}`}>
              <Descricao e={e} />
              <span className="text-muted-foreground">· {ha(agora, e.em)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function Descricao({ e }: { e: EventoAtividade }) {
  const nft = <Link to="/nft/$id" params={{ id: e.nftId }} className="truncate font-bold hover:text-text-accent">{e.nftNome}</Link>
  if (e.acao === 'venda') return <><span className="text-muted-foreground">{e.comprador} comprou</span> {nft}</>
  const subiu = compararEth(e.depoisEth!, e.antesEth!) > 0
  // só para exibir: a porcentagem não entra em conta de dinheiro
  const pct = Math.round((Math.abs(Number(e.depoisEth) - Number(e.antesEth)) / Number(e.antesEth)) * 100)
  return (
    <>
      {nft}
      <span className={subiu ? 'text-text-accent' : 'text-[#8fc79a]'}>{subiu ? '↑ subiu' : '↓ caiu'} {pct}%</span>
      <span className="text-muted-foreground">para {formatEth(e.depoisEth!)}</span>
    </>
  )
}

function ha(agora: number, iso: string) {
  const s = Math.max(0, Math.round((agora - new Date(iso).getTime()) / 1000))
  if (s < 10) return 'agora'
  if (s < 60) return `há ${s} s`
  return `há ${Math.floor(s / 60)} min`
}
