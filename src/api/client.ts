// Cliente HTTP único (Axios). Não contém nenhuma resposta fictícia: quem responde é o MSW, na camada de rede.
import axios, { AxiosError } from 'axios'
import type { ErroApi } from './contracts'

const CHAVE_SESSAO = 'jng-sessao'
const CHAVE_CARRINHO = 'jng-carrinho-visitante'

export const armazenamento = {
  token: (): string | null => { try { return JSON.parse(localStorage.getItem(CHAVE_SESSAO) || 'null')?.token ?? null } catch { return null } },
  sessao: () => { try { return JSON.parse(localStorage.getItem(CHAVE_SESSAO) || 'null') } catch { return null } },
  salvarSessao: (s: unknown) => { try { if (s) localStorage.setItem(CHAVE_SESSAO, JSON.stringify(s)); else localStorage.removeItem(CHAVE_SESSAO) } catch { /* ignora */ } },
  carrinhoVisitante: (): string | null => { try { return localStorage.getItem(CHAVE_CARRINHO) } catch { return null } },
  salvarCarrinhoVisitante: (id: string | null) => { try { if (id) localStorage.setItem(CHAVE_CARRINHO, id); else localStorage.removeItem(CHAVE_CARRINHO) } catch { /* ignora */ } },
}

export const http = axios.create({ baseURL: '/api', timeout: 8000 })

http.interceptors.request.use((cfg) => {
  const token = armazenamento.token()
  if (token) cfg.headers.set('Authorization', `Bearer ${token}`)
  else { const c = armazenamento.carrinhoVisitante(); if (c) cfg.headers.set('X-Cart-Id', c) }
  return cfg
})

/** Erro normalizado para a interface (mensagem em português e campos por formulário). */
export class ApiError extends Error {
  status: number
  codigo: ErroApi['codigo'] | 'REDE' | 'TIMEOUT'
  campos?: Record<string, string>
  constructor(status: number, codigo: ErroApi['codigo'] | 'REDE' | 'TIMEOUT', mensagem: string, campos?: Record<string, string>) {
    super(mensagem); this.status = status; this.codigo = codigo; this.campos = campos
  }
  get transitorio() { return this.codigo === 'REDE' || this.codigo === 'TIMEOUT' || this.codigo === 'FALHA_TRANSITORIA' }
}

http.interceptors.response.use(
  // a API sempre responde JSON. Qualquer outra coisa (ex.: a página HTML do site quando a chamada não
  // chega ao servidor) vira erro tratado, em vez de dado "válido" que quebra a tela adiante
  (r) => {
    const tipo = String(r.headers['content-type'] ?? '')
    if (r.status !== 204 && r.data !== '' && r.data !== undefined && !tipo.includes('json'))
      return Promise.reject(new ApiError(r.status, 'FALHA_TRANSITORIA', 'O servidor respondeu algo inesperado. Tente de novo.'))
    return r
  },
  (e: AxiosError<ErroApi>) => {
    if (axios.isCancel(e)) return Promise.reject(e)
    if (e.code === 'ECONNABORTED' || e.code === 'ETIMEDOUT') return Promise.reject(new ApiError(0, 'TIMEOUT', 'O servidor demorou para responder.'))
    if (!e.response) return Promise.reject(new ApiError(0, 'REDE', 'Sem conexão. Verifique sua internet e tente de novo.'))
    const d = e.response.data
    const err = new ApiError(e.response.status, d?.codigo ?? 'FALHA_TRANSITORIA', d?.mensagem ?? 'Algo deu errado.', d?.campos)
    if (err.codigo === 'SESSAO_INVALIDA' && armazenamento.token()) window.dispatchEvent(new CustomEvent('jng:sessao-expirada'))
    return Promise.reject(err)
  },
)
