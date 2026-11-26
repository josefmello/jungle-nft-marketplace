import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

// Os mocks (MSW) ligam por configuração: VITE_MOCKS=off desliga. Ficam ligados também no build de demonstração.
async function prepararMocks() {
  if (import.meta.env.VITE_MOCKS === 'off') return
  const { worker } = await import('./mocks/browser')
  await worker.start({ onUnhandledRequest: 'bypass', quiet: import.meta.env.PROD })
}

prepararMocks().then(async () => {
  const { App } = await import('./app/App')
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
})
