import { useEffect, useState } from 'react'

// cupom escolhido no carrinho; acompanha o usuário até o pagamento e sobrevive a refresh
const CHAVE = 'jng-cupom'
export function useCupom() {
  const [cupom, setCupom] = useState<string | null>(() => { try { return sessionStorage.getItem(CHAVE) } catch { return null } })
  useEffect(() => { try { if (cupom) sessionStorage.setItem(CHAVE, cupom); else sessionStorage.removeItem(CHAVE) } catch { /* ignora */ } }, [cupom])
  return [cupom, setCupom] as const
}
