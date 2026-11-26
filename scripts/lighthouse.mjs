// Mede o build de produção com o Lighthouse: 3 rodadas por perfil (mobile e desktop), fica a mediana.
// Uso: npm run build && npm run lighthouse   (relatórios em lighthouse/)
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import lighthouse from 'lighthouse'
import * as chromeLauncher from 'chrome-launcher'

const PORTA = 4179
const URL = `http://localhost:${PORTA}/`
const RODADAS = 3
const CATEGORIAS = ['performance', 'accessibility', 'best-practices', 'seo']

const servidor = spawn('npx', ['vite', 'preview', '--port', String(PORTA), '--strictPort'], { shell: true, stdio: 'ignore' })
const esperar = async () => { for (let i = 0; i < 60; i++) { try { if ((await fetch(URL)).ok) return } catch { /* subindo */ } await new Promise((r) => setTimeout(r, 500)) } throw new Error('preview não subiu') }

const mediana = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] }
mkdirSync('lighthouse', { recursive: true })
const resumo = {}
try {
  await esperar()
  const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless=new', '--no-sandbox'] })
  try {
    for (const perfil of ['mobile', 'desktop']) {
      const notas = Object.fromEntries(CATEGORIAS.map((c) => [c, []]))
      const lcp = [], cls = [], tbt = []
      for (let i = 1; i <= RODADAS; i++) {
        const r = await lighthouse(URL, { port: chrome.port, output: 'html', onlyCategories: CATEGORIAS, ...(perfil === 'desktop' ? { preset: 'desktop', formFactor: 'desktop', screenEmulation: { mobile: false, width: 1440, height: 900, deviceScaleFactor: 1, disabled: false }, throttlingMethod: 'simulate' } : {}) },
          perfil === 'desktop' ? (await import('lighthouse/core/config/desktop-config.js')).default : undefined)
        for (const c of CATEGORIAS) notas[c].push(Math.round(r.lhr.categories[c].score * 100))
        lcp.push(r.lhr.audits['largest-contentful-paint'].numericValue); cls.push(r.lhr.audits['cumulative-layout-shift'].numericValue); tbt.push(r.lhr.audits['total-blocking-time'].numericValue)
        writeFileSync(`lighthouse/${perfil}-${i}.html`, r.report)
      }
      resumo[perfil] = { ...Object.fromEntries(CATEGORIAS.map((c) => [c, mediana(notas[c])])), lcpMs: Math.round(mediana(lcp)), cls: +mediana(cls).toFixed(3), tbtMs: Math.round(mediana(tbt)), rodadas: notas }
    }
  } finally { await chrome.kill() }
} finally { servidor.kill() }
writeFileSync('lighthouse/resumo.json', JSON.stringify(resumo, null, 2) + '\n')
console.log(JSON.stringify(resumo, null, 2))
process.exit(0)
