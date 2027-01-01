// SPDX-License-Identifier: MPL-2.0
// Kresba stehov: krížik, pletené očko, nažehľovacia korálka a kamienok mozaiky. Každá farba sa namaľuje raz a potom sa len kladie.

import { farba } from '../tvorive/farby'
import { type Material, type Praca, supis } from './mriezka'

const rgb = (h: string): readonly number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const jas = (h: string, k: number): string => `rgb(${rgb(h).map((v) => Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k)).join(' ')})`
const LATKA = { den: '#f6efe0', noc: '#262338' } as const

/** Podklad diela: plátno, podložka na korálky alebo malta pod mozaikou. */
export const podklad = (m: Material, noc: boolean): string => (m === 'mozaika' ? (noc ? '#1c1a2a' : '#d9d2c4') : m === 'koralky' ? (noc ? '#1f1d2e' : '#eef1f5') : noc ? LATKA.noc : LATKA.den)

const sklad = new Map<string, HTMLCanvasElement>()
function peciatka(f: string, m: Material, s: number): HTMLCanvasElement {
  const k = `${f}${m}${s}`
  const je = sklad.get(k)
  if (je) return je
  if (sklad.size > 400) sklad.clear()
  const p = document.createElement('canvas')
  // Očká a nite trochu presahujú svoje políčko.
  const o = Math.ceil(s * 0.3)
  p.width = p.height = s + 2 * o
  const c = p.getContext('2d')!
  c.translate(o, o)
  if (m === 'krizik') {
    c.lineCap = 'round'
    const nit = (x0: number, y0: number, x1: number, y1: number) => {
      for (const [h, q, d] of [[0.42, 0.55, 0.05], [0.36, 1, 0], [0.16, 1.28, -0.05]] as const) {
        c.strokeStyle = h === 0.42 ? 'rgb(30 16 30 / 0.34)' : jas(f, q)
        c.lineWidth = s * h
        c.beginPath()
        c.moveTo((x0 + d) * s, (y0 + d) * s)
        c.lineTo((x1 + d) * s, (y1 + d) * s)
        c.stroke()
      }
      // Skrutená priadza.
      c.strokeStyle = jas(f, 0.78)
      c.lineWidth = Math.max(0.5, s * 0.035)
      for (let i = 1; i < 5; i++) {
        const [x, y] = [(x0 + ((x1 - x0) * i) / 5) * s, (y0 + ((y1 - y0) * i) / 5) * s]
        c.beginPath()
        c.moveTo(x - s * 0.1, y)
        c.lineTo(x + s * 0.1, y + (y1 > y0 ? 1 : -1) * s * 0.02)
        c.stroke()
      }
    }
    nit(0.16, 0.84, 0.84, 0.16)
    nit(0.16, 0.16, 0.84, 0.84)
  } else if (m === 'pletenie') {
    for (const z of [0, 1]) {
      c.save()
      if (z) ((c.translate(s, 0), c.scale(-1, 1)))
      const ocko = (d: number) => {
        c.beginPath()
        c.moveTo(s * 0.5, s * (1.2 - d * 0.5))
        c.bezierCurveTo(s * 0.44, s * 0.86, s * (0.02 + d), s * 0.7, s * (0.03 + d), s * (0.16 + d))
        c.bezierCurveTo(s * 0.02, s * -0.12, s * (0.3 - d), s * -0.1, s * (0.36 - d * 0.6), s * (0.16 + d))
        c.bezierCurveTo(s * 0.4, s * 0.5, s * 0.5, s * 0.6, s * 0.5, s * (1.2 - d * 0.5))
      }
      ocko(0)
      c.fillStyle = jas(f, 0.62)
      c.fill()
      ocko(0.05)
      const g = c.createLinearGradient(0, 0, s * 0.5, s * 0.5)
      g.addColorStop(0, jas(f, 1.24))
      g.addColorStop(0.5, f)
      g.addColorStop(1, jas(f, 0.8))
      c.fillStyle = g
      c.fill()
      c.strokeStyle = jas(f, 1.3)
      c.globalAlpha = 0.5
      c.lineWidth = Math.max(0.5, s * 0.04)
      c.beginPath()
      c.moveTo(s * 0.14, s * 0.12)
      c.bezierCurveTo(s * 0.14, s * 0.5, s * 0.36, s * 0.7, s * 0.44, s * 0.9)
      c.stroke()
      c.restore()
    }
  } else if (m === 'koralky') {
    const g = c.createRadialGradient(s * 0.36, s * 0.3, s * 0.05, s * 0.5, s * 0.5, s * 0.52)
    g.addColorStop(0, jas(f, 1.55))
    g.addColorStop(0.42, f)
    g.addColorStop(1, jas(f, 0.6))
    c.fillStyle = 'rgb(20 14 30 / 0.28)'
    c.beginPath()
    c.arc(s * 0.54, s * 0.57, s * 0.47, 0, 7)
    c.fill()
    c.fillStyle = g
    c.beginPath()
    c.arc(s * 0.5, s * 0.5, s * 0.47, 0, 7)
    c.fill()
    c.fillStyle = jas(f, 0.42)
    c.beginPath()
    c.arc(s * 0.5, s * 0.5, s * 0.17, 0, 7)
    c.fill()
    c.fillStyle = jas(f, 0.24)
    c.beginPath()
    c.arc(s * 0.48, s * 0.48, s * 0.13, 0, 7)
    c.fill()
  } else {
    const r = s * 0.13
    c.fillStyle = 'rgb(20 14 30 / 0.3)'
    c.beginPath()
    c.roundRect(s * 0.08, s * 0.1, s * 0.9, s * 0.9, r)
    c.fill()
    const g = c.createLinearGradient(0, 0, s, s)
    g.addColorStop(0, jas(f, 1.28))
    g.addColorStop(0.45, f)
    g.addColorStop(1, jas(f, 0.72))
    c.fillStyle = g
    c.beginPath()
    c.roundRect(s * 0.05, s * 0.05, s * 0.9, s * 0.9, r)
    c.fill()
    c.fillStyle = 'rgb(255 255 255 / 0.42)'
    c.beginPath()
    c.moveTo(s * 0.14, s * 0.5)
    c.lineTo(s * 0.14, s * 0.18)
    c.quadraticCurveTo(s * 0.14, s * 0.13, s * 0.19, s * 0.13)
    c.lineTo(s * 0.62, s * 0.13)
    c.quadraticCurveTo(s * 0.2, s * 0.18, s * 0.14, s * 0.5)
    c.fill()
  }
  sklad.set(k, p)
  return p
}

/** Celé dielo do štvorca so stranou `S`. */
export function kresliPracu(c: CanvasRenderingContext2D, p: Praca, m: Material, noc: boolean, S: number, mriezka = true): void {
  const s = S / p.n
  const q = Math.max(4, Math.round(s))
  const o = Math.ceil(q * 0.3)
  const latka = noc ? LATKA.noc : LATKA.den
  c.fillStyle = podklad(m, noc)
  c.fillRect(0, 0, S, S)
  if (m === 'krizik') {
    // Kanava: riedke plátno s dierkami v rohoch políčok.
    c.fillStyle = noc ? 'rgb(255 255 255 / 0.05)' : 'rgb(120 90 50 / 0.07)'
    for (let i = 0; i < p.n * 2; i++) if (i % 2) (c.fillRect(0, (i * s) / 2, S, s * 0.2), c.fillRect((i * s) / 2, 0, s * 0.2, S))
    c.fillStyle = noc ? 'rgb(0 0 0 / 0.55)' : 'rgb(90 60 30 / 0.34)'
    for (let y = 0; y <= p.n; y++) for (let x = 0; x <= p.n; x++) (c.beginPath(), c.arc(x * s, y * s, s * 0.085, 0, 7), c.fill())
  } else if (m === 'koralky') {
    c.fillStyle = noc ? 'rgb(255 255 255 / 0.1)' : 'rgb(70 84 110 / 0.16)'
    for (let y = 0; y < p.n; y++) for (let x = 0; x < p.n; x++) (c.beginPath(), c.arc((x + 0.5) * s, (y + 0.5) * s, s * 0.13, 0, 7), c.fill())
  } else if (m === 'mozaika') {
    c.fillStyle = noc ? 'rgb(255 255 255 / 0.045)' : 'rgb(255 255 255 / 0.36)'
    for (let y = 0; y < p.n; y++) for (let x = 0; x < p.n; x++) c.fillRect((x + 0.06) * s, (y + 0.06) * s, s * 0.88, s * 0.88)
  }
  if (mriezka) {
    // Každá desiata čiara, aby sa dalo rátať.
    c.fillStyle = noc ? 'rgb(255 255 255 / 0.16)' : 'rgb(90 60 110 / 0.16)'
    for (let i = (p.n / 2) % 10; i < p.n; i += 10) (c.fillRect(i * s - 0.5, 0, 1, S), c.fillRect(0, i * s - 0.5, S, 1))
  }
  const polozky = (y: number) => {
    for (let x = 0; x < p.n; x++) {
      const b = p.bunky[y * p.n + x]!
      if (!b && m !== 'pletenie') continue
      c.drawImage(peciatka(b ? farba(b, noc) : latka, m, q), (x - o / q) * s, (y - o / q) * s, ((q + 2 * o) / q) * s, ((q + 2 * o) / q) * s)
    }
  }
  // Pletené očká idú zdola: horný rad vždy vychádza spod spodného.
  if (m === 'pletenie') for (let y = p.n - 1; y >= 0; y--) polozky(y)
  else for (let y = 0; y < p.n; y++) polozky(y)
}
export function obraz(p: Praca, m: Material, noc: boolean): HTMLCanvasElement {
  const o = document.createElement('canvas')
  o.width = o.height = Math.ceil(1536 / p.n) * p.n
  kresliPracu(o.getContext('2d')!, p, m, noc, o.width, false)
  return o
}

const ZNAKY = ['●', '▲', '■', '✚', '◆', '★', '♥', '✕', '○', '△', '□', '◇', '☆', '♣', '♠', '▼', '◐', '✿', '♪', '◧']
/** Predloha na vyšívanie: mriežka so značkami, čísla po okraji a súpis farieb s počtom stehov. */
export function predloha(p: Praca, popis: (n: number) => string): HTMLCanvasElement {
  const farby = supis(p)
  const [s, kraj] = [Math.round(1560 / p.n), 70]
  const S = s * p.n
  const naRiadok = 4
  const riadkov = Math.ceil(farby.length / naRiadok)
  const o = document.createElement('canvas')
  o.width = S + 2 * kraj
  o.height = S + 2 * kraj + riadkov * 64 + 20
  const c = o.getContext('2d')!
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, o.width, o.height)
  const znak = new Map(farby.map(([f], i) => [f, ZNAKY[i % ZNAKY.length]!]))
  const tmave = (h: string) => { const [r, g, b] = rgb(h); return r! * 0.3 + g! * 0.59 + b! * 0.11 < 140 }
  const pole = (x: number, y: number, v: number, f: number) => {
    const h = farba(f, false)
    c.fillStyle = h
    c.fillRect(x, y, v, v)
    c.fillStyle = tmave(h) ? '#ffffff' : '#1c1830'
    c.font = `${Math.round(v * 0.58)}px system-ui, sans-serif`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(znak.get(f)!, x + v / 2, y + v / 2 + v * 0.04)
  }
  for (let y = 0; y < p.n; y++) for (let x = 0; x < p.n; x++) if (p.bunky[y * p.n + x]) pole(kraj + x * s, kraj + y * s, s, p.bunky[y * p.n + x]!)
  for (let i = 0; i <= p.n; i++) {
    const hrube = i % 10 === 0
    c.fillStyle = hrube ? '#1c1830' : '#9a95a8'
    const h = hrube ? 4 : 1.5
    c.fillRect(kraj + i * s - h / 2, kraj, h, S)
    c.fillRect(kraj, kraj + i * s - h / 2, S, h)
    if (hrube && i) {
      c.font = '600 28px system-ui, sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(String(i), kraj + i * s, kraj / 2)
      c.fillText(String(i), kraj / 2, kraj + i * s)
    }
  }
  const sir = (o.width - 2 * kraj) / naRiadok
  farby.forEach(([f, n], i) => {
    const [x, y] = [kraj + (i % naRiadok) * sir, S + kraj + 40 + Math.floor(i / naRiadok) * 64]
    pole(x, y, 46, f)
    c.fillStyle = '#1c1830'
    c.font = '28px system-ui, sans-serif'
    c.textAlign = 'left'
    c.fillText(popis(n), x + 60, y + 25)
  })
  return o
}
