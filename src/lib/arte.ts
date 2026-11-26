// Arte gerada em SVG, determinística por semente. Substitui as imagens do Figma (não exportáveis sem
// permissão de edição) e é leve para o Lighthouse. Ver ARCHITECTURE.md > Assets.
function rng(semente: number) {
  let s = semente >>> 0
  return () => ((s = (1664525 * s + 1013904223) >>> 0) / 4294967296)
}

export function arteSvg(seed: number, variante = 0): string {
  const r = rng(seed * 31 + variante * 7 + 1)
  const h = Math.floor(r() * 360)
  const c1 = `hsl(${h} 55% 55%)`, c2 = `hsl(${(h + 40) % 360} 60% 35%)`, c3 = `hsl(${(h + 200) % 360} 45% 70%)`
  const formas = Array.from({ length: 6 }, (_, i) => {
    const x = Math.floor(r() * 300), y = Math.floor(r() * 300), t = 30 + Math.floor(r() * 90)
    return i % 2 ? `<circle cx="${x}" cy="${y}" r="${t / 2}" fill="${c3}" opacity=".55"/>` : `<rect x="${x}" y="${y}" width="${t}" height="${t}" rx="12" fill="${c1}" opacity=".6" transform="rotate(${Math.floor(r() * 90)} ${x} ${y})"/>`
  }).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c2}"/><stop offset="1" stop-color="#1b1311"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/>${formas}</svg>`
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg)
}

