// SPDX-License-Identifier: MPL-2.0
import { zivaSlucka } from '../pohyb'

/** Plátno v rozlíšení displeja, ktoré sa kreslí dookola najviac `zaSekundu`-krát a po minúte bez dotyku zaspí (`bdi` ho nenechá). Vráti upratanie. */
export function ziveplatno(p: HTMLCanvasElement, kresli: (c: CanvasRenderingContext2D, w: number, h: number, dt: number) => void, bdi?: () => boolean, zaSekundu = 30): () => void {
  const c = p.getContext('2d')!
  let pred = performance.now()
  return zivaSlucka((ted) => {
    const dt = (ted - pred) / 1000
    if (dt < 0.9 / zaSekundu) return
    pred = ted
    const [w, h, m] = [p.clientWidth, p.clientHeight, Math.min(2, devicePixelRatio || 1)]
    if (!w || !h) return
    if (p.width !== Math.round(w * m) || p.height !== Math.round(h * m)) ((p.width = Math.round(w * m)), (p.height = Math.round(h * m)))
    c.setTransform(m, 0, 0, m, 0, 0)
    c.clearRect(0, 0, w, h)
    kresli(c, w, h, Math.min(0.1, dt))
  }, bdi)
}
/** Dielňa v pozadí: omietnutá stena, svetlo z okna zľava a drevený stôl od výšky `stol` (podiel). */
export function dielna(c: CanvasRenderingContext2D, w: number, h: number, stol: number, noc: boolean, stena: readonly [string, string] = ['#f3dfbf', '#cfa878']): void {
  const g = c.createLinearGradient(0, 0, w * 0.6, h)
  g.addColorStop(0, noc ? '#4a3a44' : stena[0])
  g.addColorStop(1, noc ? '#241c2a' : stena[1])
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  const s = c.createRadialGradient(w * 0.1, h * 0.06, 0, w * 0.1, h * 0.06, Math.max(w, h) * 0.8)
  s.addColorStop(0, noc ? 'rgb(255 190 110 / 0.34)' : 'rgb(255 250 226 / 0.85)')
  s.addColorStop(1, 'rgb(255 240 200 / 0)')
  c.fillStyle = s
  c.fillRect(0, 0, w, h)
  const y = h * stol
  const d = c.createLinearGradient(0, y, 0, h)
  d.addColorStop(0, noc ? '#6a4630' : '#b97f4b')
  d.addColorStop(0.08, noc ? '#563624' : '#a56c3b')
  d.addColorStop(1, noc ? '#2e1c14' : '#6e4423')
  c.fillStyle = d
  c.fillRect(0, y, w, h - y)
  c.strokeStyle = noc ? 'rgb(0 0 0 / 0.26)' : 'rgb(70 36 12 / 0.22)'
  c.lineWidth = 1
  for (let i = 0; i < 9; i++) {
    const q = y + ((i + 0.6) / 9) ** 1.4 * (h - y)
    c.beginPath()
    c.moveTo(0, q)
    for (let x = 0; x <= w; x += 24) c.lineTo(x, q + Math.sin(x * 0.012 + i * 2.1) * 2.4)
    c.stroke()
  }
  c.fillStyle = 'rgb(255 236 200 / 0.4)'
  c.fillRect(0, y, w, 1.5)
}
