import { setupWorker } from 'msw/browser'
import { handlers, resolverAtrasados } from './handlers'
import { carregar } from './db'
import { socketHandler } from './socket'

export const worker = setupWorker(...handlers, socketHandler)

// pedidos que ficaram pendentes antes de um refresh voltam a andar
carregar().then(resolverAtrasados)
