// Artes do Figma do desafio (4 personagens, repetidos pelo catálogo como no próprio Figma).
export const ARTES_FIGMA = ['/nfts/macaco-jaqueta.webp', '/nfts/gorila-moletom.webp', '/nfts/gorila-gola-alta.webp', '/nfts/orangotango-fone.webp'] as const
export const arteFigma = (i: number) => ARTES_FIGMA[((i % 4) + 4) % 4]
