// Valores em ETH trafegam como string decimal ("1.19") e as contas são feitas em wei (bigint, 18 casas).
// Assim nunca há erro de arredondamento de ponto flutuante (0.1 + 0.2 !== 0.3).
const DECIMAIS = 18n
const UM_ETH = 10n ** DECIMAIS

export function toWei(eth: string): bigint {
  const limpo = eth.trim()
  if (!/^\d+(\.\d+)?$/.test(limpo)) throw new Error(`Valor ETH inválido: ${eth}`)
  const [inteiro, frac = ''] = limpo.split('.')
  const fracPad = (frac + '0'.repeat(18)).slice(0, 18)
  return BigInt(inteiro) * UM_ETH + BigInt(fracPad)
}

export function fromWei(wei: bigint): string {
  const negativo = wei < 0n
  const abs = negativo ? -wei : wei
  const inteiro = abs / UM_ETH
  const frac = (abs % UM_ETH).toString().padStart(18, '0').replace(/0+$/, '')
  return (negativo ? '-' : '') + inteiro.toString() + (frac ? '.' + frac : '')
}

export const somaEth = (...vals: string[]) => fromWei(vals.reduce((s, v) => s + toWei(v), 0n))
export const multEth = (eth: string, qtd: number) => fromWei(toWei(eth) * BigInt(qtd))
/** porcentagem inteira em pontos-base (1000 = 10%) */
export const pctEth = (eth: string, basisPoints: number) => fromWei((toWei(eth) * BigInt(basisPoints)) / 10000n)
export const subEth = (a: string, b: string) => fromWei(toWei(a) - toWei(b))
export const compararEth = (a: string, b: string) => (toWei(a) === toWei(b) ? 0 : toWei(a) > toWei(b) ? 1 : -1)

/** Formata pra tela: no máximo 4 casas, sem perder valor no cálculo (só na exibição). */
export function formatEth(eth: string, casas = 4): string {
  const [i, f = ''] = eth.split('.')
  const corte = f.slice(0, casas).replace(/0+$/, '')
  const arredondou = f.length > casas && /[1-9]/.test(f.slice(casas))
  return `${i}${corte ? '.' + corte : ''}${arredondou ? '…' : ''} ETH`
}
