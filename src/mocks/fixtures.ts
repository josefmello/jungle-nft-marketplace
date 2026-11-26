// Fixtures determinísticas: a mesma semente gera sempre o mesmo catálogo, então testes e demonstração batem.
import type { Carteira, Categoria, Nft } from '@/api/contracts'
import { arteFigma } from '@/lib/imagens'

export const CATEGORIAS: Omit<Categoria, 'total'>[] = [
  { id: 'arte-digital', nome: 'Arte digital' },
  { id: 'fotografia', nome: 'Fotografia' },
  { id: 'musica', nome: 'Música' },
  { id: 'arte-3d', nome: 'Arte 3D' },
  { id: 'colecionaveis', nome: 'Colecionáveis' },
  { id: 'generativa', nome: 'Generativa' },
  { id: 'jogos', nome: 'Jogos' },
  { id: 'utilidade', nome: 'Utilidade' },
]

function rng(semente: number) {
  let s = semente >>> 0
  return () => ((s = (1664525 * s + 1013904223) >>> 0) / 4294967296)
}

const ADJ = ['Neon', 'Cósmico', 'Selvagem', 'Dourado', 'Silencioso', 'Elétrico', 'Antigo', 'Lunar', 'Rubro', 'Fractal', 'Místico', 'Urbano']
const SUB = ['Primata', 'Guardião', 'Eco', 'Horizonte', 'Totem', 'Sonho', 'Pulso', 'Relíquia', 'Selva', 'Órbita', 'Eclipse', 'Raiz']
const CRIADORES = ['@marisol', '@kaoru', '@lupa.art', '@tiago3d', '@nina.gen', '@pixelmonge', '@aurora', '@baobá']

export function gerarNfts(): Nft[] {
  const r = rng(2026)
  const lista: Nft[] = []
  for (let i = 0; i < 64; i++) {
    const cat = CATEGORIAS[i % CATEGORIAS.length]
    const nEd = 1 + Math.floor(r() * 3)
    const base = 0.05 + Math.floor(r() * 300) / 100 // 0.05 a 3.05 ETH
    const edicoes = Array.from({ length: nEd }, (_, e) => ({
      id: `nft-${i + 1}-ed-${e + 1}`,
      nome: ['Edição comum', 'Edição rara', 'Edição lendária'][e],
      precoEth: (base * (1 + e * 0.8)).toFixed(3).replace(/0+$/, '').replace(/\.$/, ''),
      disponivel: e === 2 ? 1 : 2 + Math.floor(r() * 12),
      limitePorPedido: e === 2 ? 1 : 5,
    }))
    // um NFT com edição esgotada, pra exercitar o estado de indisponível
    if (i === 5) edicoes[0].disponivel = 0
    lista.push({
      id: `nft-${i + 1}`,
      nome: `${ADJ[i % ADJ.length]} ${SUB[Math.floor(i / ADJ.length) % SUB.length]} #${String(i + 1).padStart(3, '0')}`,
      criador: CRIADORES[i % CRIADORES.length],
      categoriaId: cat.id,
      imagens: [arteFigma(i), arteFigma(i), arteFigma(i)], // como no Figma: a galeria repete a mesma arte
      descricao: `Peça ${i + 1} da coleção ${cat.nome}. Arte digital única, com propriedade registrada na rede simulada.`,
      criadoEm: new Date(Date.UTC(2026, 9, 1) + i * 36e5 * 17).toISOString(),
      emAlta: Math.floor(r() * 1000),
      edicoes,
      versao: 1,
    })
  }
  return lista
}

// dois usuários fictícios; a senha fica só como hash (ver db.ts)
export const USUARIOS_SEED = [
  { id: 'u-ana', nome: 'Ana Colecionadora', email: 'ana@teste.dev', usuario: 'ana', senha: 'Senha@123', bio: 'Coleciono arte generativa.' },
  { id: 'u-bruno', nome: 'Bruno Curador', email: 'bruno@teste.dev', usuario: 'bruno', senha: 'Senha@123', bio: '' },
]

export const CARTEIRAS_SEED: Record<string, Carteira[]> = {
  'u-ana': [
    { id: 'w-ana-1', apelido: 'Principal', endereco: '0x8f3a5c2b9d4e1f6a7b8c9d0e1f2a3b4c5d6e7f80', rede: 'ethereum', principal: true },
    { id: 'w-ana-2', apelido: 'Viagem', endereco: '0x1234abcd5678ef901234abcd5678ef901234abcd', rede: 'polygon', principal: false },
  ],
  'u-bruno': [],
}

export const CUPONS: Record<string, { percentual: number; expiraEm: string }> = {
  JUNGLE10: { percentual: 10, expiraEm: '2099-12-31T00:00:00Z' },
  BEMVINDO5: { percentual: 5, expiraEm: '2099-12-31T00:00:00Z' },
  EXPIRADO: { percentual: 20, expiraEm: '2020-01-01T00:00:00Z' },
}
