// O que o checkout guarda no sessionStorage (rascunho, tentativa com chave de idempotência, cupom)
// pertence ao usuário que estava logado. Sair, expirar ou trocar de conta apaga tudo.
export const CHAVES_CHECKOUT = { rascunho: 'jng-checkout-rascunho', tentativa: 'jng-checkout-tentativa', cupom: 'jng-cupom' } as const

export function limparCheckoutLocal() {
  try { Object.values(CHAVES_CHECKOUT).forEach((k) => sessionStorage.removeItem(k)) } catch { /* ignora */ }
}
