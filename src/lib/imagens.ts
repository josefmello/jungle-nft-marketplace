// Artes dos NFTs: 4 do Figma do desafio + 12 feitas no mesmo estilo (mesmo enquadramento, luz e fundo),
// para o catálogo não repetir o mesmo personagem a cada 4 cards.
export const ARTES = [
  'macaco-jaqueta', 'gorila-moletom', 'gorila-gola-alta', 'orangotango-fone', // Figma
  'chimpanze-leopardo', 'gorila-gorro', 'orangotango-havaiana', 'mandril-couro',
  'chimpanze-suspensorio', 'gorila-capa-roxa', 'macaco-dread-fone', 'gorila-monoculo',
  'chimpanze-cowboy', 'gorila-capa-chuva', 'chimpanze-boina-perolas', 'macaco-astronauta',
].map((n) => `/nfts/${n}.webp`)
export const arteFigma = (i: number) => ARTES[((i % ARTES.length) + ARTES.length) % ARTES.length]
