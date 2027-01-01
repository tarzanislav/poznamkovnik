// SPDX-License-Identifier: MPL-2.0
// Päť krajín v štyroch ročných obdobiach, namaľovaných kódom. Plocha má vždy asi 360 000 štvorcových jednotiek, preto sú
// stromy aj vtáky rovnako veľké na telefóne naležato, nastojato aj na počítači. Bidlá ležia presne na konároch a kameňoch.

import { nahodaZo, type Nahoda } from '../nahoda'
import type { Bidlo } from './scena'
import { type Bod, type K, ton, tvar, zahusti, type Gula, obrys } from './stetec'
import type { Obdobie, Prostredie } from './vtaky'

const TAU = Math.PI * 2
interface Paleta {
  readonly obloha: readonly [string, string, string]
  readonly trava: readonly [string, string, string, string]
  /** Od tieňa po svetlo; v zime listy nie sú. */
  readonly listy: readonly string[] | undefined
  readonly dialky: readonly [string, string, string]
  readonly pole: readonly [string, string]
  readonly trstina: readonly [string, string]
}
const PALETY: Readonly<Record<Obdobie, Paleta>> = {
  jar: { obloha: ['#8ccbee', '#c6e6f2', '#f6f3dc'], trava: ['#4f8a38', '#6faa45', '#93c455', '#bfe078'], listy: ['#3f7a34', '#5c9a3e', '#7fba4a', '#a6d660', '#d2ee94'], dialky: ['#a9cfd0', '#8fbf9a', '#74ab6c'], pole: ['#7fb448', '#a9d163'], trstina: ['#7d9a46', '#b4c76c'] },
  leto: { obloha: ['#62b4ea', '#a8d9f3', '#fbf0cf'], trava: ['#3d7a30', '#5a9a3a', '#7fb747', '#b2d266'], listy: ['#2c6130', '#3f7f36', '#5a9d3f', '#82bd4e', '#bfdf74'], dialky: ['#9dc6d6', '#7fb29a', '#5f9a62'], pole: ['#dca93c', '#f4d070'], trstina: ['#5f8a3c', '#97b552'] },
  jesen: { obloha: ['#8fb9d6', '#cfdfe2', '#fae3bd'], trava: ['#6f7a34', '#8f9440', '#b3ac50', '#d6c670'], listy: ['#8a3f1c', '#b9561f', '#dc7d26', '#f0a636', '#f9d36a'], dialky: ['#b0c2cc', '#b59f83', '#a9854f'], pole: ['#9a7146', '#c39a62'], trstina: ['#a88746', '#d6b76c'] },
  zima: { obloha: ['#9dbfdc', '#d3e2ee', '#f9ecdf'], trava: ['#b9cbdc', '#d5e2ec', '#e9f1f6', '#ffffff'], listy: undefined, dialky: ['#c3d3e2', '#a9bed0', '#8fa9bd'], pole: ['#dbe6ef', '#f7fafc'], trstina: ['#b99a66', '#dcc493'] },
}

const prechod = (k: K, x0: number, y0: number, x1: number, y1: number, farby: readonly (readonly [number, string])[]): CanvasGradient => {
  const g = k.createLinearGradient(x0, y0, x1, y1)
  for (const [t, f] of farby) g.addColorStop(t, f)
  return g
}
function oblaky(k: K, w: number, h: number, kolko: number, n: Nahoda): void {
  for (let i = 0; i < kolko; i++) {
    const [cx, cy, s] = [n() * w, h * (0.12 + n() * 0.6), 26 + n() * 40]
    for (let j = 0; j < 16; j++) {
      const u = n() * 2 - 1
      const [x, y, r] = [cx + u * s * 1.9, cy + (1 - Math.abs(u)) * -s * 0.34 * n() + n() * 5, s * (0.28 + (1 - Math.abs(u)) * 0.4) * (0.7 + n() * 0.5)]
      const g = k.createRadialGradient(x - r * 0.2, y - r * 0.3, 0, x, y, r)
      g.addColorStop(0, 'rgba(255,255,255,0.5)')
      g.addColorStop(0.6, 'rgba(255,252,246,0.24)')
      g.addColorStop(1, 'rgba(250,246,240,0)')
      k.fillStyle = g
      k.fillRect(x - r, y - r, r * 2, r * 2)
    }
  }
}
/** Hrebeň: výška podľa súčtu vĺn, pri horách so zubmi. */
function hreben(w: number, y: number, v: number, faza: number, ostre = 0): Bod[] {
  const b: Bod[] = []
  for (let x = -12; x <= w + 12; x += 6) {
    const t = x / 130
    const vlna = Math.sin(t + faza) * 0.5 + Math.sin(t * 2.3 + faza * 1.7) * 0.3 + Math.sin(t * 5.1 + faza * 0.6) * 0.12
    const zub = ostre ? (Math.abs(((t * 1.35 + faza) % 1) - 0.5) * 2 - 0.5) * ostre + (Math.abs(((t * 3.7 + faza * 2) % 1) - 0.5) * 2 - 0.5) * ostre * 0.35 : 0
    b.push([x, y - v * (vlna + zub)])
  }
  return b
}
function vyplnHreben(k: K, b: readonly Bod[], h: number, f: CanvasGradient | string): void {
  k.beginPath()
  b.forEach(([x, y], i) => (i ? k.lineTo(x, y) : k.moveTo(x, y)))
  k.lineTo(b.at(-1)![0], h)
  k.lineTo(b[0]![0], h)
  k.closePath()
  k.fillStyle = f
  k.fill()
}
/** Listy v korune: tmavšie vpravo dolu, svetlé vľavo hore. */
function listie(k: K, cx: number, cy: number, rx: number, ry: number, f: readonly string[], kolko: number, s: number, n: Nahoda): void {
  const vsetky = Array.from({ length: kolko }, () => {
    const u = n() * TAU
    const r = Math.sqrt(n()) * (0.86 + 0.14 * Math.sin(u * 5 + cx))
    const [dx, dy] = [Math.cos(u) * r, Math.sin(u) * r]
    return { dx, dy, sv: 0.48 - dx * 0.24 - dy * 0.4 + (n() - 0.5) * 0.46, r }
  }).sort((a, b) => a.sv - b.sv)
  for (const l of vsetky) {
    k.fillStyle = f[Math.max(0, Math.min(f.length - 1, Math.floor(l.sv * f.length)))]!
    k.beginPath()
    k.ellipse(cx + l.dx * rx, cy + l.dy * ry, s * (0.7 + n() * 0.6), s * (0.34 + n() * 0.22), n() * Math.PI, 0, TAU)
    k.fill()
  }
}
/** Hrubý konár, ktorý sa zužuje; vráti stred v mieste t. */
export function konar(k: K, b: readonly Gula[], f: string, n: Nahoda, sneh = false): void {
  const usek = Math.max(...b.slice(1).map(([x, y], i) => Math.hypot(x - b[i]![0], y - b[i]![1])))
  const g = zahusti(b, Math.min(160, Math.max(14, Math.ceil(usek / (Math.min(...b.map((q) => q[2])) * 0.5)))))
  k.fillStyle = ton(f, -0.42)
  k.fill(obrys(g, -0.7, 0.5, 1))
  k.fillStyle = f
  k.fill(obrys(g))
  k.save()
  k.clip(obrys(g))
  k.lineCap = 'round'
  for (let i = 0; i < Math.max(300, g.length * 2); i++) {
    const j = Math.floor(n() * (g.length - 1))
    const [[x, y, r], [x2, y2]] = [g[j]!, g[j + 1]!]
    const q = n() * 2 - 1
    const u = Math.atan2(y2 - y, x2 - x)
    const [px, py] = [x - Math.sin(u) * q * r, y + Math.cos(u) * q * r]
    const d = r * (0.8 + n())
    k.beginPath()
    k.moveTo(px, py)
    k.lineTo(px + Math.cos(u) * d, py + Math.sin(u) * d)
    k.strokeStyle = ton(f, -q * (Math.cos(u) >= 0 ? 1 : -1) * 0.3 + (n() - 0.5) * 0.24, 0.6)
    k.lineWidth = Math.max(0.4, r * 0.16)
    k.stroke()
  }
  k.restore()
  if (!sneh) return
  k.fillStyle = '#f8fbfe'
  for (const [i, [x, y, r]] of g.entries()) {
    // Na zvislom kmeni sneh nedrží.
    const d = g[Math.min(g.length - 1, i + 2)]!
    const z = g[Math.max(0, i - 2)]!
    if (Math.abs(d[1] - z[1]) > Math.abs(d[0] - z[0]) * 1.2) continue
    k.beginPath()
    k.ellipse(x, y - r * 0.86, r * 1.2 + 1, r * 0.4 + 0.8, 0, 0, TAU)
    k.fill()
  }
}
/** Vetvičky, ktoré sa delia; na koncoch vráti miesta pre listy. */
function vetvy(k: K, x: number, y: number, u: number, d: number, s: number, f: string, n: Nahoda, sneh: boolean, konce: Bod[], hlbka = 0): void {
  const [x2, y2] = [x + Math.cos(u) * d, y + Math.sin(u) * d]
  k.beginPath()
  k.moveTo(x, y)
  k.quadraticCurveTo(x + Math.cos(u + 0.18) * d * 0.5, y + Math.sin(u + 0.18) * d * 0.5, x2, y2)
  k.lineCap = 'round'
  k.strokeStyle = ton(f, -0.1 + n() * 0.14)
  k.lineWidth = s
  k.stroke()
  if (sneh && Math.abs(Math.cos(u)) > 0.45) {
    k.save()
    k.translate(0, -s * 0.5)
    k.strokeStyle = 'rgba(250,252,255,0.95)'
    k.lineWidth = Math.max(0.6, s * 0.5)
    k.stroke()
    k.restore()
  }
  if (hlbka > 1) konce.push([x2, y2])
  if (s < 0.7 || hlbka > 6) return
  const deti = n() > 0.35 ? 2 : 3
  for (let i = 0; i < deti; i++) vetvy(k, x2, y2, u + (i - (deti - 1) / 2) * (0.62 + n() * 0.3) + (n() - 0.5) * 0.3, d * (0.68 + n() * 0.16), s * 0.64, f, n, sneh, konce, hlbka + 1)
}
function kmen(k: K, x: number, hore: number, dole: number, s: number, f: string, n: Nahoda, sneh = false, mach = true): void {
  const tv = (): void => {
    k.beginPath()
    k.moveTo(x - s * 0.44, hore)
    k.bezierCurveTo(x - s * 0.52, (hore + dole) / 2, x - s * 0.5, dole - s * 0.6, x - s * 0.92, dole + 2)
    k.lineTo(x + s * 0.96, dole + 2)
    k.bezierCurveTo(x + s * 0.5, dole - s * 0.6, x + s * 0.5, (hore + dole) / 2, x + s * 0.44, hore)
    k.closePath()
  }
  tv()
  k.fillStyle = prechod(k, x - s * 0.55, 0, x + s * 0.55, 0, [[0, ton(f, 0.3)], [0.3, ton(f, 0.1)], [0.66, ton(f, -0.2)], [1, ton(f, -0.52)]])
  k.fill()
  k.save()
  k.clip()
  for (let i = 0; i < (dole - hore) * s * 0.035; i++) {
    const [px, py, d] = [x + (n() * 2 - 1) * s * 0.7, hore + n() * (dole - hore), 5 + n() * 15]
    const q = (px - x) / (s * 0.55)
    k.beginPath()
    k.moveTo(px, py)
    k.quadraticCurveTo(px + (n() - 0.5) * 4, py + d * 0.5, px + (n() - 0.5) * 3, py + d)
    k.strokeStyle = n() > 0.5 ? ton(f, -0.5 - q * 0.2, 0.5) : ton(f, 0.36 - Math.max(0, q) * 0.4, 0.45)
    k.lineWidth = 0.8 + n() * 1.5
    k.stroke()
  }
  if (mach) for (let i = 0; i < 150; i++) {
    const t = n() ** 2
    k.fillStyle = ton(sneh ? '#eef4f9' : '#7f9f3e', (n() - 0.5) * 0.4, 0.8)
    k.beginPath()
    k.ellipse(x - s * 0.5 + n() * s * 0.34, dole - t * (dole - hore) * 0.5, 2.3, 1.5, 0, 0, TAU)
    k.fill()
  }
  k.restore()
}
function trava(k: K, x0: number, x1: number, y0: number, y1: number, f: readonly string[], kolko: number, v: number, n: Nahoda): void {
  const r = Array.from({ length: kolko }, () => [x0 + n() * (x1 - x0), y0 + n() ** 0.8 * (y1 - y0)] as const).sort((a, b) => a[1] - b[1])
  k.lineCap = 'round'
  for (const [x, y] of r) {
    const t = (y - y0) / Math.max(1, y1 - y0)
    const d = v * (0.35 + t * 0.9) * (0.6 + n() * 0.7)
    const u = (n() - 0.5) * 0.8
    k.beginPath()
    k.moveTo(x, y)
    k.quadraticCurveTo(x + u * d * 0.2, y - d * 0.6, x + u * d * 0.8, y - d)
    k.strokeStyle = ton(f[Math.floor(n() * f.length)]!, (n() - 0.5) * 0.16)
    k.lineWidth = 0.7 + t * 1.3
    k.stroke()
  }
}
function kvietky(k: K, x0: number, x1: number, y0: number, y1: number, f: readonly string[], kolko: number, n: Nahoda): void {
  for (let i = 0; i < kolko; i++) {
    const [x, y] = [x0 + n() * (x1 - x0), y0 + n() * (y1 - y0)]
    const r = 1.2 + ((y - y0) / (y1 - y0)) * 1.7
    k.fillStyle = f[i % f.length]!
    for (let j = 0; j < 5; j++) {
      k.beginPath()
      k.arc(x + Math.cos((j / 5) * TAU) * r, y + Math.sin((j / 5) * TAU) * r * 0.8, r * 0.72, 0, TAU)
      k.fill()
    }
    k.fillStyle = '#f9d64a'
    k.beginPath()
    k.arc(x, y, r * 0.6, 0, TAU)
    k.fill()
  }
}
function smrek(k: K, x: number, y: number, v: number, f: string, n: Nahoda, sneh: boolean, hmla = 0): void {
  k.fillStyle = ton('#6a4a32', hmla)
  k.fillRect(x - v * 0.02, y - v * 0.14, v * 0.04, v * 0.14)
  const R = 11
  for (let i = 0; i < R; i++) {
    const t = i / (R - 1)
    const yy = y - v * (0.1 + 0.8 * (1 - t) * 0 + 0.86 * t)
    const s = v * 0.24 * (1 - t) ** 0.85 + v * 0.016
    for (let j = 0; j < 20; j++) {
      const q = (j / 19) * 2 - 1
      k.beginPath()
      k.moveTo(x + q * s * 0.25, yy - v * 0.1)
      k.quadraticCurveTo(x + q * s * 0.7, yy - v * 0.05, x + q * s * (0.94 + n() * 0.14), yy + v * 0.02 + (1 - Math.abs(q)) * v * 0.018)
      k.strokeStyle = ton(f, hmla + 0.16 - q * 0.22 + (n() - 0.5) * 0.24)
      k.lineWidth = v * 0.024
      k.lineCap = 'round'
      k.stroke()
      if (sneh && n() > 0.45) {
        k.strokeStyle = 'rgba(248,251,255,0.92)'
        k.lineWidth = v * 0.014
        k.beginPath()
        k.moveTo(x + q * s * 0.6, yy - v * 0.05)
        k.lineTo(x + q * s * 0.95, yy + v * 0.008)
        k.stroke()
      }
    }
  }
}
/** Hranatý balvan alebo stena: plôšky s vlastným svetlom. */
function skala(k: K, b: readonly Bod[], f: string, n: Nahoda, sneh = false): void {
  const t = new Path2D()
  b.forEach(([x, y], i) => (i ? t.lineTo(x, y) : t.moveTo(x, y)))
  t.closePath()
  const xs = b.map((q) => q[0])
  const ys = b.map((q) => q[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  k.fillStyle = prechod(k, x0, y0, x1, y1, [[0, ton(f, 0.24)], [0.5, f], [1, ton(f, -0.4)]])
  k.fill(t)
  k.save()
  k.clip(t)
  const kolko = Math.min(420, ((x1 - x0) * (y1 - y0)) / 210)
  for (let i = 0; i < kolko; i++) {
    const [x, y, r] = [x0 + n() * (x1 - x0), y0 + n() * (y1 - y0), 7 + n() * 22]
    const sv = (n() - 0.5) * 0.5
    k.beginPath()
    k.moveTo(x - r * 0.6, y - r * (0.2 + n() * 0.3))
    k.lineTo(x + r * (0.3 + n() * 0.5), y - r * (0.4 + n() * 0.3))
    k.lineTo(x + r * 0.6, y + r * 0.3 * n())
    k.lineTo(x - r * 0.1, y + r * (0.3 + n() * 0.4))
    k.closePath()
    k.fillStyle = ton(f, sv, 0.34)
    k.fill()
    if (sv < -0.06) {
      k.strokeStyle = ton(f, -0.6, 0.4)
      k.lineWidth = 0.9
      k.beginPath()
      k.moveTo(x + r * 0.6, y + r * 0.1)
      k.lineTo(x - r * 0.1, y + r * 0.5)
      k.lineTo(x - r * 0.4, y + r * (0.7 + n()))
      k.stroke()
    }
    if (sneh && n() > 0.72) {
      k.fillStyle = 'rgba(250,252,255,0.9)'
      k.beginPath()
      k.ellipse(x, y - r * 0.3, r * 0.6, r * 0.16, -0.1, 0, TAU)
      k.fill()
    }
  }
  k.restore()
}
/** Rímsa, na ktorej sa dá sedieť. */
function rimsa(k: K, x: number, y: number, s: number, f: string, n: Nahoda, sneh: boolean, trs = true): void {
  skala(k, [[x - s, y + 2], [x - s * 0.5, y - 2], [x + s * 0.6, y - 1], [x + s, y + 4], [x + s * 0.7, y + 13], [x + s * 0.1, y + 20], [x - s * 0.7, y + 15]], f, n)
  k.strokeStyle = 'rgba(255,250,236,0.6)'
  k.lineWidth = 1.5
  k.beginPath()
  k.moveTo(x - s, y + 2)
  k.lineTo(x - s * 0.5, y - 2)
  k.lineTo(x + s * 0.6, y - 1)
  k.stroke()
  if (sneh) {
    k.fillStyle = '#fbfdff'
    k.beginPath()
    k.ellipse(x - s * 0.1, y - 1, s * 0.82, 3.4, 0.02, 0, TAU)
    k.fill()
  } else if (trs) trava(k, x - s * 0.9, x - s * 0.3, y, y + 3, ['#6f9440', '#98b552', '#54772f'], 26, 12, n)
}

const interpol = (b: readonly Gula[], t: number): Bod => {
  const g = zahusti(b, 14)
  const q = g[Math.round(t * (g.length - 1))]!
  return [q[0], q[1] - q[2] * 0.86]
}
/** Konáre, ktoré potrebujú poznať aj bidlá. */
const KONARE = {
  zahrada: (w: number, h: number): Gula[] => [[-16, h * 0.36, 11], [w * 0.16, h * 0.315, 8.5], [w * 0.36, h * 0.325, 6.5], [w * 0.56, h * 0.28, 4.2], [w * 0.68, h * 0.262, 2]],
  les1: (w: number, h: number): Gula[] => [[w * 0.18, h * 0.37, 10], [w * 0.34, h * 0.325, 7.5], [w * 0.5, h * 0.335, 5.5], [w * 0.66, h * 0.29, 2.4]],
  les2: (w: number, h: number): Gula[] => [[w * 0.85, h * 0.6, 9], [w * 0.7, h * 0.565, 6.5], [w * 0.56, h * 0.58, 4.4], [w * 0.44, h * 0.55, 1.8]],
  sova: (w: number, h: number): Gula[] => [[w * 0.84, h * 0.262, 8], [w * 0.74, h * 0.25, 7], [w * 0.655, h * 0.256, 4.5]],
  voda: (w: number, h: number): Gula[] => [[-14, h * 0.45, 9], [w * 0.14, h * 0.452, 7], [w * 0.27, h * 0.48, 5], [w * 0.4, h * 0.475, 2.4]],
  hory: (w: number, h: number): Gula[] => [[w * 0.6, h * 0.84, 10], [w * 0.595, h * 0.72, 7.5], [w * 0.61, h * 0.62, 5], [w * 0.6, h * 0.56, 4]],
}
const drotY = (x: number, w: number, h: number, i = 0): number => h * (0.235 + i * 0.03) + Math.sin(((x / w - 0.08) / 0.52) * Math.PI) * 17

/** Kde môže vták sedieť, stáť, plávať a lietať. */
export function bidla(p: Prostredie, w: number, h: number): readonly Bidlo[] {
  const na = (b: readonly Gula[], t: number, navyse: Partial<Bidlo> = {}): Bidlo => {
    const [x, y] = interpol(b, t)
    return { druh: 'konar', x, y, dialka: 0.34, ...navyse }
  }
  if (p === 'zahrada') {
    const b = KONARE.zahrada(w, h)
    return [
      na(b, 0.34, { volno: 8 }), na(b, 0.56, { volno: 8 }), na(b, 0.76),
      { druh: 'krmidlo', x: w * 0.76 - 27, y: h * 0.555, dialka: 0.48, volno: 7, doprava: true }, { druh: 'krmidlo', x: w * 0.76 + 27, y: h * 0.555, dialka: 0.48, volno: 7, doprava: false },
      { druh: 'konar', x: w * 0.3, y: h * 0.57 - 23, dialka: 0.72, mier: 0.84 },
      { druh: 'zem', x: w * 0.2, y: h * 0.76, dialka: 0.44, volno: 30 }, { druh: 'zem', x: w * 0.5, y: h * 0.7, dialka: 0.56, mier: 0.94, volno: 34 }, { druh: 'zem', x: w * 0.7, y: h * 0.86, dialka: 0.24, mier: 1.1, volno: 36 }, { druh: 'zem', x: w * 0.33, y: h * 0.9, dialka: 0.18, mier: 1.14, volno: 34 },
    ]
  }
  if (p === 'les') {
    return [
      na(KONARE.les1(w, h), 0.48, { volno: 6 }), na(KONARE.les1(w, h), 0.74), na(KONARE.les2(w, h), 0.42, { dialka: 0.56, volno: 6 }),
      na(KONARE.sova(w, h), 0.58, { pre: 'sova', dialka: 0.74, mier: 0.94, doprava: false }),
      { druh: 'kmen', x: w * 0.17 + 29, y: h * 0.52, dialka: 0.24, volno: 42, doprava: false, mier: 1.1 }, { druh: 'kmenDolu', x: w * 0.85 - 26, y: h * 0.4, dialka: 0.6, volno: 30, doprava: false },
      { druh: 'zem', x: w * 0.36, y: h * 0.8, dialka: 0.44, volno: 34 }, { druh: 'zem', x: w * 0.66, y: h * 0.77, dialka: 0.56, mier: 0.94, volno: 30 }, { druh: 'zem', x: w * 0.52, y: h * 0.92, dialka: 0.16, mier: 1.15, volno: 40 },
    ]
  }
  if (p === 'voda') {
    return [
      { druh: 'hladina', x: w * 0.62, y: h * 0.505, dialka: 0.78, mier: 0.76, volno: w * 0.09 }, { druh: 'hladina', x: w * 0.42, y: h * 0.7, dialka: 0.4, volno: w * 0.2 },
      { druh: 'plytcina', x: w * 0.79, y: h * 0.63, dialka: 0.56, mier: 0.94, doprava: false },
      na(KONARE.voda(w, h), 0.74, { dialka: 0.24, mier: 1.1 }),
      { druh: 'obloha', x: w * 0.5, y: h * 0.2, dialka: 0.92, volno: Math.min(w * 0.3, 150) },
    ]
  }
  if (p === 'pole') {
    return [
      ...[0.2, 0.33, 0.46].map((x, i): Bidlo => ({ druh: 'drot', x: w * x, y: drotY(w * x, w, h, i === 1 ? 1 : 0), dialka: 0.5 })),
      { druh: 'hniezdo', x: w * 0.82, y: h * 0.4 - 7, dialka: 0.66, mier: 0.95, doprava: false },
      { druh: 'obloha', x: w * 0.36, y: h * 0.12, dialka: 0.96, mier: 0.86, volno: Math.min(w * 0.22, 120) }, { druh: 'obloha', x: w * 0.68, y: h * 0.2, dialka: 0.86, volno: 74 }, { druh: 'obloha', x: w * 0.3, y: h * 0.4, dialka: 0.74, volno: 84, lenMale: true },
      { druh: 'zem', x: w * 0.2, y: h * 0.76, dialka: 0.44, volno: 30 }, { druh: 'zem', x: w * 0.5, y: h * 0.7, dialka: 0.56, mier: 0.92, volno: 34 }, { druh: 'zem', x: w * 0.72, y: h * 0.88, dialka: 0.2, mier: 1.1, volno: 36 }, { druh: 'zem', x: w * 0.36, y: h * 0.92, dialka: 0.14, mier: 1.14, volno: 36 },
    ]
  }
  return [
    { druh: 'skala', x: w * 0.25, y: h * 0.4, dialka: 0.4, doprava: true }, { druh: 'skala', x: w * 0.84, y: h * 0.5, dialka: 0.58, doprava: false },
    { druh: 'skala', x: w * 0.2, y: h * 0.7, dialka: 0.28, pre: 'vyr', doprava: true },
    { druh: 'konar', x: w * 0.6, y: h * 0.56 - 3, dialka: 0.48, lenVelke: true },
    { druh: 'obloha', x: w * 0.62, y: h * 0.13, dialka: 0.98, mier: 0.84, volno: Math.min(w * 0.26, 150) }, { druh: 'obloha', x: w * 0.47, y: h * 0.33, dialka: 0.84, volno: Math.min(w * 0.13, 78) },
  ]
}

function maluZahradu(k: K, w: number, h: number, o: Obdobie, f: Paleta, n: Nahoda): void {
  const sneh = o === 'zima'
  vyplnHreben(k, hreben(w, h * 0.42, 26, 1.1), h, f.dialky[0])
  vyplnHreben(k, hreben(w, h * 0.47, 20, 3.4), h, prechod(k, 0, h * 0.42, 0, h * 0.6, [[0, f.dialky[1]], [1, ton(f.dialky[1], 0.25)]]))
  // domček susedov
  const [dx, dy, ds] = [w * 0.5, h * 0.57, 70]
  k.fillStyle = prechod(k, dx, 0, dx + ds, 0, [[0, '#fdf3dc'], [1, '#e3cfa8']])
  k.fillRect(dx, dy - 52, ds, 54)
  k.beginPath()
  k.moveTo(dx - 9, dy - 50)
  k.lineTo(dx + 17, dy - 86)
  k.lineTo(dx + ds - 14, dy - 86)
  k.lineTo(dx + ds + 9, dy - 50)
  k.closePath()
  k.fillStyle = sneh ? '#eef4f9' : prechod(k, dx, dy - 86, dx + ds, dy - 50, [[0, '#d9693f'], [1, '#a9432a']])
  k.fill()
  if (!sneh) for (let i = 0; i < 5; i++) {
    k.strokeStyle = 'rgba(90,30,16,0.35)'
    k.lineWidth = 1
    k.beginPath()
    k.moveTo(dx - 6 + i * 5, dy - 54 - i * 7)
    k.lineTo(dx + ds + 6 - i * 4, dy - 54 - i * 7)
    k.stroke()
  }
  for (const x of [14, 42]) {
    k.fillStyle = '#6d8fa6'
    k.fillRect(dx + x, dy - 38, 13, 15)
    k.strokeStyle = '#fffaf0'
    k.lineWidth = 1.8
    k.strokeRect(dx + x, dy - 38, 13, 15)
    k.beginPath()
    k.moveTo(dx + x + 6.5, dy - 38)
    k.lineTo(dx + x + 6.5, dy - 23)
    k.stroke()
  }
  // stromy a krík za plotom
  const koruny: readonly (readonly [number, number, number])[] = [[w * 0.9, h * 0.47, 44], [w * 0.06, h * 0.5, 34], [w * 0.4, h * 0.53, 20]]
  for (const [x, y, r] of koruny) {
    const konce: Bod[] = []
    vetvy(k, x, h * 0.6, -Math.PI / 2, r * 0.62, r * 0.13, '#6b5140', n, sneh, konce)
    if (f.listy) listie(k, x, y, r * 1.12, r, f.listy, 560, r * 0.085, n)
  }
  vyplnHreben(k, hreben(w, h * 0.6, 4, 0.4), h, prechod(k, 0, h * 0.58, 0, h, [[0, f.trava[2]], [0.4, f.trava[1]], [1, f.trava[0]]]))
  // plot
  for (let x = -6; x < w + 10; x += 15) {
    const y = h * 0.57 + Math.sin(x * 0.05) * 1.2
    k.fillStyle = prechod(k, x, 0, x + 10, 0, [[0, '#fbf5e6'], [0.6, '#e6d8ba'], [1, '#b9a47e']])
    k.beginPath()
    k.moveTo(x, y + 22)
    k.lineTo(x, y - 20)
    k.lineTo(x + 5, y - 27)
    k.lineTo(x + 10, y - 20)
    k.lineTo(x + 10, y + 22)
    k.fill()
    if (sneh) {
      k.fillStyle = '#ffffff'
      k.beginPath()
      k.ellipse(x + 5, y - 24, 5, 4, 0, 0, TAU)
      k.fill()
    }
  }
  for (const y of [-10, 9]) {
    k.fillStyle = '#d3c19c'
    k.fillRect(-5, h * 0.57 + y, w + 10, 4)
    k.fillStyle = 'rgba(80,56,30,0.3)'
    k.fillRect(-5, h * 0.57 + y + 4, w + 10, 1.4)
  }
  trava(k, 0, w, h * 0.6, h, f.trava, sneh ? 260 : 2400, 15, n)
  if (o === 'jar') kvietky(k, 0, w, h * 0.66, h, ['#ffffff', '#fbe14f', '#f3b6d2', '#ffffff'], 74, n)
  if (o === 'leto') kvietky(k, 0, w, h * 0.66, h, ['#ffffff', '#f2c84a', '#e8637a'], 54, n)
  if (o === 'jesen') for (let i = 0; i < 130; i++) listie(k, n() * w, h * (0.64 + n() * 0.36), 2, 2, f.listy!, 1, 3.6, n)
  if (sneh) zaveje(k, w, h * 0.62, h, n)

  // V zime kŕmidlo so semienkami, inak napájadlo s vodou: kŕmi sa len v zime.
  const [x, y] = [w * 0.76, h * 0.555]
  tienZeme(k, x, h * 0.83, 40)
  k.fillStyle = prechod(k, x - 6, 0, x + 6, 0, [[0, '#a9764a'], [0.5, '#8a5a36'], [1, '#54331d']])
  k.fillRect(x - 5, y, 10, h * 0.28)
  if (sneh) {
    for (const q of [-40, 36]) {
      k.fillStyle = '#9a6a42'
      k.fillRect(x + q, y - 54, 4, 56)
    }
    doska(k, x - 50, y, 100, 8, '#a8754a')
    k.fillStyle = '#5b4632'
    for (let i = 0; i < 90; i++) {
      k.fillStyle = ['#3b3230', '#c99a4e', '#ece0c4', '#6a4b34'][i % 4]!
      k.beginPath()
      k.ellipse(x - 40 + n() * 80, y - n() * 2.4, 1.7, 0.9, n() * 3, 0, TAU)
      k.fill()
    }
    k.beginPath()
    k.moveTo(x - 62, y - 48)
    k.lineTo(x, y - 86)
    k.lineTo(x + 62, y - 48)
    k.lineTo(x + 56, y - 42)
    k.lineTo(x, y - 76)
    k.lineTo(x - 56, y - 42)
    k.closePath()
    k.fillStyle = prechod(k, x - 60, 0, x + 60, 0, [[0, '#b9835a'], [1, '#6f4527']])
    k.fill()
    k.beginPath()
    k.moveTo(x - 66, y - 48)
    k.quadraticCurveTo(x - 30, y - 82, x, y - 96)
    k.quadraticCurveTo(x + 30, y - 82, x + 66, y - 48)
    k.quadraticCurveTo(x + 30, y - 68, x, y - 84)
    k.quadraticCurveTo(x - 30, y - 68, x - 66, y - 48)
    k.fillStyle = prechod(k, x - 60, 0, x + 60, 0, [[0, '#ffffff'], [1, '#cfdeeb']])
    k.fill()
    // lojová guľa
    k.strokeStyle = '#7a6a50'
    k.lineWidth = 1
    k.beginPath()
    k.moveTo(x + 2, y - 74)
    k.lineTo(x + 2, y - 50)
    k.stroke()
    const g = k.createRadialGradient(x - 2, y - 46, 1, x + 2, y - 42, 9)
    g.addColorStop(0, '#f3e6c6')
    g.addColorStop(1, '#a98a58')
    k.fillStyle = g
    k.beginPath()
    k.arc(x + 2, y - 42, 8, 0, TAU)
    k.fill()
  } else {
    k.beginPath()
    k.ellipse(x, y + 1, 53, 11, 0, 0, TAU)
    k.fillStyle = prechod(k, x - 50, 0, x + 50, 0, [[0, '#dcd3c4'], [0.6, '#b3a793'], [1, '#7f7462']])
    k.fill()
    k.beginPath()
    k.moveTo(x - 52, y + 4)
    k.quadraticCurveTo(x, y + 34, x + 52, y + 4)
    k.quadraticCurveTo(x, y + 18, x - 52, y + 4)
    k.fill()
    k.beginPath()
    k.ellipse(x, y, 45, 7.5, 0, 0, TAU)
    k.fillStyle = prechod(k, 0, y - 7, 0, y + 8, [[0, '#7fc0dd'], [1, '#d5f0f6']])
    k.fill()
  }

  // jabloň vpredu
  const b = KONARE.zahrada(w, h)
  kmen(k, -14, -10, h * 0.98, 74, '#8a6a4e', n, sneh)
  if (sneh) zavej(k, 0, h * 0.98, 110)
  else trava(k, -10, 60, h * 0.95, h, f.trava, 130, 22, n)
  const konce: Bod[] = []
  for (const [t, u] of [[0.2, -1.9], [0.36, -1.2], [0.48, 0.9], [0.62, -1.3], [0.74, 0.7], [0.9, -0.9], [0.98, 0.1]] as const) {
    const [px, py] = interpol(b, t)
    vetvy(k, px, py + 4, u, 24, 3, '#7a5c42', n, sneh, konce, 1)
  }
  konar(k, b, '#8a6a4e', n, sneh)
  if (f.listy) {
    listie(k, w * 0.14, h * 0.07, w * 0.34, h * 0.13, f.listy, 1500, 7.5, n)
    listie(k, w * 0.5, h * 0.04, w * 0.24, h * 0.07, f.listy, 560, 7, n)
    for (const [x1, y1] of konce) listie(k, x1, y1, 11, 8, f.listy, 7, 6, n)
    if (o === 'jar') for (const [x1, y1] of konce) kvietky(k, x1 - 9, x1 + 9, y1 - 7, y1 + 7, ['#fff5f8', '#fbd3e2', '#ffffff'], 2, n)
    if (o === 'jesen') for (let i = 0; i < 9; i++) jablko(k, konce[Math.floor(n() * konce.length)]!)
  } else for (let i = 0; i < 7; i++) vetvy(k, w * (0.02 + i * 0.1), -4, 1.35 + n() * 0.4, 30, 3.4, '#7a5c42', n, true, konce, 1)
}
const jablko = (k: K, [x, y]: Bod): void => {
  const g = k.createRadialGradient(x - 2, y - 1, 0.5, x, y + 2, 7)
  g.addColorStop(0, '#ff9a7a')
  g.addColorStop(0.5, '#d8362c')
  g.addColorStop(1, '#86191c')
  k.fillStyle = g
  k.beginPath()
  k.arc(x, y + 3, 6, 0, TAU)
  k.fill()
}
const tienZeme = (k: K, x: number, y: number, r: number): void => {
  const g = k.createRadialGradient(0, 0, 0, 0, 0, r)
  g.addColorStop(0, 'rgba(24,32,20,0.4)')
  g.addColorStop(1, 'rgba(24,32,20,0)')
  k.save()
  k.translate(x + r * 0.3, y)
  k.scale(1, 0.24)
  k.fillStyle = g
  k.fillRect(-r, -r, r * 2, r * 2)
  k.restore()
}
function doska(k: K, x: number, y: number, w: number, h: number, f: string): void {
  k.fillStyle = prechod(k, 0, y, 0, y + h, [[0, ton(f, 0.28)], [0.35, f], [1, ton(f, -0.36)]])
  k.fillRect(x, y, w, h)
}
function zaveje(k: K, w: number, y0: number, y1: number, n: Nahoda): void {
  for (let i = 0; i < 24; i++) zavej(k, n() * w, y0 + n() * (y1 - y0), 30 + n() * 80)
}
function zavej(k: K, x: number, y: number, r: number): void {
  const g = k.createRadialGradient(x - r * 0.2, y - 5, 0, x, y, r)
  g.addColorStop(0, 'rgba(255,255,255,0.85)')
  g.addColorStop(0.7, 'rgba(214,228,240,0.35)')
  g.addColorStop(1, 'rgba(160,186,212,0)')
  k.save()
  k.translate(x, y)
  k.scale(1, 0.2)
  k.translate(-x, -y)
  k.fillStyle = g
  k.fillRect(x - r, y - r, r * 2, r * 2)
  k.restore()
}

function malujLes(k: K, w: number, h: number, o: Obdobie, f: Paleta, n: Nahoda): void {
  const sneh = o === 'zima'
  const svetlo = sneh ? '#dfe9f0' : o === 'jesen' ? '#f8dfa2' : '#e2f0b4'
  k.fillStyle = prechod(k, 0, 0, 0, h * 0.8, [[0, sneh ? '#b7cadb' : ton(f.listy![2]!, 0.3)], [0.5, svetlo], [1, sneh ? '#e6eef4' : ton(f.trava[2], 0.1)]])
  k.fillRect(0, 0, w, h)
  // hmlisté kmene vzadu
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 15 - r * 3; i++) {
      const [x, s] = [n() * w, 5 + r * 5 + n() * 4]
      k.fillStyle = ton(sneh ? '#7d8b99' : o === 'jesen' ? '#a98a63' : '#7f8f66', 0.42 - r * 0.2, 0.75)
      k.beginPath()
      k.moveTo(x - s * 0.4, -5)
      k.lineTo(x + s * 0.4, -5)
      k.lineTo(x + s * 0.6, h * (0.64 + r * 0.03))
      k.lineTo(x - s * 0.6, h * (0.64 + r * 0.03))
      k.fill()
    }
    if (f.listy) for (let i = 0; i < 9; i++) {
      k.globalAlpha = 0.5 + r * 0.18
      listie(k, n() * w, h * (0.02 + n() * 0.3), 60, 34, f.listy.map((x) => ton(x, 0.34 - r * 0.15)), 110, 6.5, n)
    }
    k.globalAlpha = 1
  }
  if (sneh) for (let i = 0; i < 4; i++) smrek(k, w * (0.3 + i * 0.13 + n() * 0.04), h * 0.68, 110 + n() * 70, '#3f6a56', n, true, 0.2)
  // lúče svetla
  for (let i = 0; i < 5; i++) {
    k.save()
    k.translate(w * (0.24 + i * 0.16), -10)
    k.rotate(-0.34)
    k.fillStyle = prechod(k, 0, 0, 0, h * 0.8, [[0, 'rgba(255,250,214,0.055)'], [1, 'rgba(255,250,214,0)']])
    const s = 26 + n() * 26
    for (let j = 0; j < 9; j++) k.fillRect(j * s * 0.05, 0, s * (1 - j * 0.1), h * 0.8)
    k.restore()
  }
  vyplnHreben(k, hreben(w, h * 0.67, 9, 2.2), h, prechod(k, 0, h * 0.64, 0, h, sneh ? [[0, '#edf3f8'], [1, '#c5d5e3']] : o === 'jesen' ? [[0, '#c98f4a'], [0.5, '#a5652e'], [1, '#6b3d1e']] : [[0, '#8fae4e'], [0.5, '#5c7f37'], [1, '#33521f']]))
  if (sneh) zaveje(k, w, h * 0.7, h, n)
  else {
    for (let i = 0; i < 620; i++) {
      // opadané lístie
      const y = h * (0.68 + n() * 0.32)
      k.fillStyle = ton(['#a8743c', '#c48a48', '#7f5228', '#d6a45a'][i % 4]!, (n() - 0.5) * 0.3, o === 'jesen' ? 0.95 : 0.5)
      k.beginPath()
      k.ellipse(n() * w, y, 4.4, 1.9, n() * 3, 0, TAU)
      k.fill()
    }
    if (o !== 'jesen') trava(k, 0, w, h * 0.69, h, f.trava, 700, 13, n)
    for (let i = 0; i < 9; i++) papradie(k, n() * w, h * (0.74 + n() * 0.26), 26 + n() * 20, o === 'jesen' ? '#b98a3c' : '#4f8f3c', n)
  }
  if (o === 'jar') kvietky(k, w * 0.1, w * 0.9, h * 0.72, h * 0.96, ['#ffffff', '#c9b2ef', '#ffffff'], 60, n)
  const konce: Bod[] = []
  for (const [b, t, u] of [[KONARE.les1(w, h), 0.3, -1.1], [KONARE.les1(w, h), 0.62, 1], [KONARE.les1(w, h), 0.86, -0.8], [KONARE.les1(w, h), 1, -0.2], [KONARE.les2(w, h), 0.25, -2], [KONARE.les2(w, h), 0.66, -2.2], [KONARE.les2(w, h), 1, 3.3], [KONARE.sova(w, h), 1, 3.4]] as const) {
    const [x, y] = interpol(b, t)
    vetvy(k, x, y + 3, u, 20, 2.6, '#7d6a58', n, sneh, konce, 1)
  }
  konar(k, KONARE.les1(w, h), '#90867a', n, sneh)
  konar(k, KONARE.les2(w, h), '#8f6c4e', n, sneh)
  konar(k, KONARE.sova(w, h), '#8f6c4e', n, sneh)
  // kmene vpredu
  kmen(k, w * 0.17, -10, h * 0.79, 58, '#9a9184', n, sneh)
  kmen(k, w * 0.85, -10, h * 0.74, 52, '#a07a58', n, sneh)
  // päty kmeňov zarastú trávou, lístím alebo snehom
  for (const [x, y, s] of [[w * 0.17, h * 0.79, 58], [w * 0.85, h * 0.74, 52]] as const) {
    tienZeme(k, x + 10, y + 3, 74)
    if (sneh) zavej(k, x, y + 2, 72)
    else if (o === 'jesen') listie(k, x, y + 3, s * 1.1, 7, f.listy!, 150, 4.6, n)
    else {
      listie(k, x, y + 3, s * 1.04, 5, ['#2f4a1f', '#466b2c', '#5f8a38'], 120, 4, n)
      trava(k, x - s * 1.1, x + s * 1.1, y - 2, y + 8, f.trava, 150, 15, n)
    }
  }
  // diery po ďatľovi
  for (const [x, y] of [[w * 0.17 + 4, h * 0.44], [w * 0.17 - 8, h * 0.6]] as const) {
    k.fillStyle = '#2a1d17'
    k.beginPath()
    k.ellipse(x, y, 5.4, 6.8, 0, 0, TAU)
    k.fill()
    k.strokeStyle = 'rgba(236,222,196,0.7)'
    k.lineWidth = 1.4
    k.beginPath()
    k.arc(x, y, 6.4, 0.4, 2.4)
    k.stroke()
  }
  if (f.listy) {
    for (const [x, y] of konce) listie(k, x, y, 12, 9, f.listy, 8, 6, n)
    listie(k, w * 0.1, h * 0.03, w * 0.3, h * 0.1, f.listy, 900, 8, n)
    listie(k, w * 0.9, h * 0.02, w * 0.26, h * 0.1, f.listy, 760, 8, n)
  }
  // peň s machom a hríby
  const [px, py] = [w * 0.86, h * 0.93]
  tienZeme(k, px, py + 2, 60)
  kmen(k, px, py - 44, py, 56, '#8a6242', n, sneh, false)
  if (!sneh) trava(k, px - 56, px + 56, py, py + 8, f.trava, 90, 13, n)
  k.fillStyle = prechod(k, px - 28, 0, px + 28, 0, [[0, '#f0d6a8'], [1, '#c69a62']])
  k.beginPath()
  k.ellipse(px, py - 44, 25, 7.5, 0, 0, TAU)
  k.fill()
  for (let i = 1; i < 5; i++) {
    k.strokeStyle = 'rgba(130,86,46,0.5)'
    k.lineWidth = 1
    k.beginPath()
    k.ellipse(px, py - 44, i * 5, i * 1.5, 0, 0, TAU)
    k.stroke()
  }
  if (sneh) {
    k.fillStyle = '#ffffff'
    k.beginPath()
    k.ellipse(px, py - 46, 25, 7, 0, 0, TAU)
    k.fill()
  } else if (o === 'jesen' || o === 'leto') for (const [x, s] of [[px - 50, 1], [px - 38, 0.7]] as const) hrib(k, x, py + 4, 15 * s)
}
function hrib(k: K, x: number, y: number, r: number): void {
  k.fillStyle = prechod(k, x - r * 0.4, 0, x + r * 0.4, 0, [[0, '#fbf1da'], [1, '#c9b189']])
  k.beginPath()
  k.moveTo(x - r * 0.3, y - r * 0.7)
  k.quadraticCurveTo(x - r * 0.6, y, x, y)
  k.quadraticCurveTo(x + r * 0.6, y, x + r * 0.3, y - r * 0.7)
  k.fill()
  k.fillStyle = prechod(k, x - r, y - r * 1.5, x + r, y - r * 0.6, [[0, '#c98a50'], [0.5, '#8f5428'], [1, '#55300f']])
  k.beginPath()
  k.ellipse(x, y - r * 0.72, r, r * 0.72, 0, Math.PI, TAU)
  k.quadraticCurveTo(x, y - r * 0.5, x - r, y - r * 0.72)
  k.fill()
}
function papradie(k: K, x: number, y: number, v: number, f: string, n: Nahoda): void {
  for (let i = 0; i < 6; i++) {
    const u = -Math.PI / 2 + (i - 2.5) * 0.4
    for (let j = 0; j < 12; j++) {
      const t = j / 12
      const [px, py] = [x + Math.cos(u) * v * t, y + Math.sin(u) * v * t + t * t * v * 0.3]
      const d = v * 0.24 * (1 - t)
      k.strokeStyle = ton(f, 0.22 - i * 0.07 + (n() - 0.5) * 0.1)
      k.lineWidth = 1.5
      k.lineCap = 'round'
      for (const s of [-1, 1]) {
        k.beginPath()
        k.moveTo(px, py)
        k.lineTo(px + Math.cos(u + s * 1.1) * d, py + Math.sin(u + s * 1.1) * d)
        k.stroke()
      }
    }
  }
}

function malujVodu(k: K, w: number, h: number, o: Obdobie, f: Paleta, n: Nahoda): void {
  const sneh = o === 'zima'
  const br = h * 0.415
  vyplnHreben(k, hreben(w, h * 0.33, 26, 0.7), br + 3, f.dialky[0])
  vyplnHreben(k, hreben(w, h * 0.37, 13, 2.9), br + 3, f.dialky[1])
  const stromy = Array.from({ length: 13 }, (_, i) => [w * ((i + n() * 0.8) / 12.5), 17 + n() * 20] as const)
  const breh = (zrk: boolean): void => {
    for (const [x, r] of stromy) {
      if (f.listy) listie(k, x, br - r * 0.9, r * 0.9, r, f.listy.map((c) => ton(c, zrk ? -0.1 : 0.12)), 190, 3.6, nahodaZo(x * 7))
      else vetvy(k, x, br, -Math.PI / 2, r * 0.6, 2.4, '#7d7f86', nahodaZo(x * 7), !zrk, [], 1)
    }
  }
  breh(false)
  // hladina s odrazom brehu
  k.fillStyle = prechod(k, 0, br, 0, h, sneh ? [[0, '#a9c4d8'], [0.4, '#7fa3bf'], [1, '#3f6685']] : o === 'jesen' ? [[0, '#c9c6a4'], [0.35, '#7fa2a8'], [1, '#2f5f74']] : [[0, '#a8cfc4'], [0.35, '#5fa6b8'], [1, '#1f5f80']])
  k.fillRect(0, br, w, h)
  k.save()
  k.beginPath()
  k.rect(0, br, w, h * 0.2)
  k.clip()
  k.globalAlpha = 0.34
  k.translate(0, br * 2)
  k.scale(1, -1)
  breh(true)
  k.restore()
  for (let i = 0; i < 420; i++) {
    const t = n() ** 0.8
    const y = br + 2 + t * (h - br)
    const d = 8 + t * 44 * (0.4 + n())
    k.beginPath()
    const x = n() * w
    k.moveTo(x - d / 2, y)
    k.quadraticCurveTo(x, y - 0.6 - t * 1.6, x + d / 2, y)
    k.strokeStyle = i % 3 ? `rgba(255,255,255,${0.1 + n() * 0.22})` : `rgba(16,52,78,${0.08 + n() * 0.16})`
    k.lineWidth = 0.6 + t * 1.3
    k.lineCap = 'round'
    k.stroke()
  }
  // plytčina a breh vpravo
  const [vx, vy] = [w * 0.8, h * 0.63]
  k.beginPath()
  k.moveTo(w + 5, h * 0.53)
  k.bezierCurveTo(w * 0.9, h * 0.55, w * 0.7, h * 0.585, w * 0.64, h * 0.625)
  k.bezierCurveTo(w * 0.66, h * 0.66, w * 0.9, h * 0.68, w + 5, h * 0.72)
  k.closePath()
  k.fillStyle = prechod(k, w * 0.64, 0, w, 0, [[0, 'rgba(196,172,120,0.25)'], [0.5, sneh ? '#c9d3da' : '#b59c68'], [1, sneh ? '#eef4f8' : '#8f8a48']])
  k.fill()
  for (let i = 0; i < 16; i++) {
    const [x, y, r] = [vx + (n() - 0.3) * w * 0.3, vy + (n() - 0.4) * 30, 3 + n() * 5]
    k.fillStyle = prechod(k, x - r, y - r, x + r, y + r, [[0, '#d9d3c6'], [1, '#7c766a']])
    k.beginPath()
    k.ellipse(x, y, r, r * 0.55, 0, 0, TAU)
    k.fill()
  }
  trstina(k, w * 0.88, w * 1.04, h * 0.62, 118, 62, f.trstina, n, sneh)
  // lekná v lete
  if (o === 'leto' || o === 'jar') for (let i = 0; i < 8; i++) {
    const [x, y, r] = [w * (0.02 + n() * 0.3), h * (0.6 + n() * 0.16), 9 + n() * 7]
    k.fillStyle = prechod(k, x - r, y, x + r, y, [[0, '#8fc25a'], [1, '#3f7a3a']])
    k.beginPath()
    k.ellipse(x, y, r, r * 0.34, 0, 0.3, TAU - 0.1)
    k.lineTo(x, y)
    k.fill()
    if (o === 'leto' && i % 2) for (let j = 0; j < 7; j++) {
      k.fillStyle = j % 2 ? '#fffafc' : '#f6d3e0'
      k.beginPath()
      k.ellipse(x + (j - 3) * 1.7, y - 4, 1.6, 4.6, (j - 3) * 0.3, 0, TAU)
      k.fill()
    }
  }
  // vŕba vľavo
  const b = KONARE.voda(w, h)
  const konce: Bod[] = []
  kmen(k, -20, -10, h * 0.99, 62, '#7f6a4c', n, sneh)
  for (const [t, u] of [[0.4, 1.2], [0.62, 1.4], [0.9, 1.1], [1, 0.3]] as const) {
    const [x, y] = interpol(b, t)
    vetvy(k, x, y + 4, u, 15, 2, '#7a6446', n, sneh, konce, 2)
  }
  konar(k, b, '#85704f', n, sneh)
  for (let i = 0; i < 26; i++) {
    // previsnuté prúty
    const x = -6 + i * w * 0.021
    const d = h * (0.1 + 0.19 * n()) * (1 - i / 44)
    k.beginPath()
    k.moveTo(x, -5)
    k.quadraticCurveTo(x + 12, d * 0.5, x + 8 + n() * 9, d)
    k.strokeStyle = '#8f8a4a'
    k.lineWidth = 1.1
    k.stroke()
    if (f.listy) for (let j = 0; j < 15; j++) {
      const t = j / 15
      k.fillStyle = ton(f.listy[1 + (j % 4)]!, 0.06)
      k.beginPath()
      k.ellipse(x + 10 * t + (j % 2 ? 3 : -3), d * t, 1.5, 5.6, j % 2 ? -0.5 : 0.5, 0, TAU)
      k.fill()
    }
  }
  if (f.listy) for (const [x, y] of konce) listie(k, x, y, 7, 8, f.listy, 4, 4.6, n)
  // spodný breh
  vyplnHreben(k, hreben(w, h * 0.93, 9, 5), h + 5, prechod(k, 0, h * 0.9, 0, h, [[0, f.trava[1]], [1, f.trava[0]]]))
  trava(k, 0, w, h * 0.92, h + 6, f.trava, sneh ? 120 : 640, 26, n)
  trstina(k, w * 0.03, w * 0.26, h * 0.99, 130, 36, f.trstina, n, sneh)
  trstina(k, w * 0.6, w * 0.76, h * 1.0, 84, 22, f.trstina, n, sneh)
}
function trstina(k: K, x0: number, x1: number, y: number, v: number, kolko: number, f: readonly [string, string], n: Nahoda, sneh: boolean): void {
  for (let i = 0; i < kolko; i++) {
    const [x, d, u] = [x0 + n() * (x1 - x0), v * (0.6 + n() * 0.5), (n() - 0.5) * 0.5]
    const yy = y + n() * 12
    k.beginPath()
    k.moveTo(x, yy)
    k.quadraticCurveTo(x + u * d * 0.15, yy - d * 0.6, x + u * d * 0.5, yy - d)
    k.strokeStyle = ton(n() > 0.5 ? f[0] : f[1], (n() - 0.6) * 0.3)
    k.lineWidth = 1.3 + n() * 2
    k.lineCap = 'round'
    k.stroke()
    if (i % 5 !== 0) continue
    // pálka
    const [px, py] = [x + u * d * 0.5, yy - d]
    k.strokeStyle = '#8f6a3c'
    k.lineWidth = 1
    k.beginPath()
    k.moveTo(px, py)
    k.lineTo(px + 1, py - 9)
    k.stroke()
    k.strokeStyle = '#6a3f22'
    k.lineWidth = 5.6
    k.beginPath()
    k.moveTo(px - 0.4, py + 2)
    k.lineTo(px - 1.6, py + 19)
    k.stroke()
    k.strokeStyle = 'rgba(214,160,110,0.6)'
    k.lineWidth = 1.5
    k.beginPath()
    k.moveTo(px - 1.8, py + 3)
    k.lineTo(px - 3, py + 18)
    k.stroke()
    if (sneh) {
      k.fillStyle = '#ffffff'
      k.beginPath()
      k.ellipse(px, py - 0.5, 3.4, 2.2, 0, 0, TAU)
      k.fill()
    }
  }
}

function malujPole(k: K, w: number, h: number, o: Obdobie, f: Paleta, n: Nahoda): void {
  const sneh = o === 'zima'
  vyplnHreben(k, hreben(w, h * 0.47, 30, 2.1), h, f.dialky[0])
  vyplnHreben(k, hreben(w, h * 0.51, 16, 4.4), h, f.dialky[1])
  // dedina
  for (let i = 0; i < 9; i++) {
    const [x, y, s] = [w * (0.32 + i * 0.042 + n() * 0.02), h * (0.525 + n() * 0.012), 11 + n() * 7]
    k.fillStyle = ['#fbf2dc', '#f2e2c0', '#efe7d8'][i % 3]!
    k.fillRect(x, y - s * 0.5, s, s * 0.56)
    k.fillStyle = sneh ? '#f6fafd' : ['#c9583a', '#b2492f', '#d57a4a'][i % 3]!
    k.beginPath()
    k.moveTo(x - 2, y - s * 0.48)
    k.lineTo(x + s * 0.5, y - s * 1.02)
    k.lineTo(x + s + 2, y - s * 0.48)
    k.fill()
  }
  const kx = w * 0.5
  k.fillStyle = '#fdf6e6'
  k.fillRect(kx, h * 0.528 - 34, 9, 34)
  k.fillStyle = '#7d4a3a'
  k.beginPath()
  k.moveTo(kx - 2, h * 0.528 - 33)
  k.lineTo(kx + 4.5, h * 0.528 - 52)
  k.lineTo(kx + 11, h * 0.528 - 33)
  k.fill()
  for (let i = 0; i < 16; i++) if (f.listy) listie(k, w * (0.28 + n() * 0.5), h * 0.532, 8, 7, f.listy, 44, 2.4, n)
  // pásy polí
  for (let i = 0; i < 4; i++) {
    const y = h * (0.535 + i * 0.045)
    const c = i % 2 ? f.pole[0] : f.trava[2]
    vyplnHreben(k, hreben(w, y, 6 + i * 2, i * 1.9 + 0.6), h, prechod(k, 0, y, 0, y + h * 0.16, [[0, ton(c, 0.18)], [1, c]]))
  }
  const y0 = h * 0.655
  vyplnHreben(k, hreben(w, y0, 6, 0.9), h, prechod(k, 0, y0, 0, h, [[0, f.pole[1]], [0.45, f.pole[0]], [1, ton(f.pole[0], -0.3)]]))
  // brázdy smerujú do diaľky
  for (let i = -16; i < 17; i++) {
    k.beginPath()
    k.moveTo(w * 0.55 + i * 11, y0 + 5)
    k.lineTo(w * 0.55 + i * 62, h + 5)
    k.strokeStyle = sneh ? 'rgba(150,176,204,0.32)' : 'rgba(92,56,18,0.2)'
    k.lineWidth = 2.2
    k.stroke()
  }
  if (sneh) zaveje(k, w, h * 0.68, h, n)
  else if (o === 'jar') {
    trava(k, 0, w, h * 0.665, h, f.trava, 2000, 15, n)
    kvietky(k, 0, w, h * 0.7, h, ['#ffffff', '#f9dc4a', '#9fb4f2'], 62, n)
  } else {
    trava(k, 0, w, h * 0.665, h, o === 'leto' ? ['#c98f2c', '#e6b84a', '#f6d988', '#b67c22'] : ['#8a6238', '#b08a50', '#cfae72'], o === 'leto' ? 2300 : 900, o === 'leto' ? 21 : 9, n)
    if (o === 'leto') for (let i = 0; i < 26; i++) {
      const [x, y] = [n() * w, h * (0.74 + n() * 0.26)]
      k.fillStyle = i % 3 ? '#e2342e' : '#3f6fd0'
      for (let j = 0; j < 4; j++) {
        k.beginPath()
        k.ellipse(x + Math.cos(j * 1.57) * 2.4, y + Math.sin(j * 1.57) * 2, 2.8, 2.3, 0, 0, TAU)
        k.fill()
      }
      k.fillStyle = '#22161a'
      k.beginPath()
      k.arc(x, y, 1.2, 0, TAU)
      k.fill()
    }
    if (o === 'jesen') for (const [x, y, r] of [[w * 0.56, h * 0.69, 15], [w * 0.92, h * 0.72, 19]] as const) balik(k, x, y, r, n)
  }
  // stĺpy s drôtmi
  for (const x of [w * 0.08, w * 0.6]) {
    tienZeme(k, x, h * 0.7, 30)
    k.fillStyle = prechod(k, x - 4, 0, x + 4, 0, [[0, '#b28a62'], [0.5, '#8a6443'], [1, '#4e3421']])
    k.fillRect(x - 3.6, h * 0.2, 7.2, h * 0.5)
    k.fillRect(x - 20, h * 0.222, 40, 5)
    for (const q of [-17, 0, 17]) {
      k.fillStyle = '#e9f0ee'
      k.fillRect(x + q - 2, h * 0.222 - 6, 4, 6)
    }
  }
  k.strokeStyle = '#3c3a40'
  k.lineWidth = 1.5
  for (const i of [0, 1]) {
    k.beginPath()
    for (let x = w * 0.08; x <= w * 0.6; x += 6) k.lineTo(x, drotY(x, w, h, i))
    k.lineTo(w * 0.6, drotY(w * 0.6, w, h, i))
    k.stroke()
    k.beginPath()
    k.moveTo(w * 0.6, h * 0.235)
    k.quadraticCurveTo(w * 0.82, h * (0.3 + i * 0.02), w + 9, h * 0.25)
    k.moveTo(-5, h * 0.25)
    k.lineTo(w * 0.08, drotY(w * 0.08, w, h, i))
    k.stroke()
  }
  // bocianie hniezdo
  const [hx, hy] = [w * 0.82, h * 0.4]
  tienZeme(k, hx, h * 0.76, 42)
  k.fillStyle = prechod(k, hx - 6, 0, hx + 6, 0, [[0, '#bcb6aa'], [0.5, '#918b80'], [1, '#55514a']])
  k.fillRect(hx - 5.5, hy, 11, h * 0.36)
  k.fillStyle = '#4a4540'
  k.fillRect(hx - 30, hy + 7, 60, 4)
  k.lineCap = 'round'
  for (let i = 0; i < 260; i++) {
    const [x, y, u] = [hx + (n() * 2 - 1) * 36, hy - 9 + n() * 19, (n() - 0.5) * 0.9]
    const d = 8 + n() * 13
    if (Math.abs(x - hx) > 34 - (y - hy + 9) * 0.7) continue
    k.beginPath()
    k.moveTo(x - Math.cos(u) * d, y - Math.sin(u) * d * 0.4)
    k.lineTo(x + Math.cos(u) * d, y + Math.sin(u) * d * 0.4)
    k.strokeStyle = ton(['#7d5c3c', '#a27c50', '#5c412a', '#c7a06c'][i % 4]!, (n() - 0.5) * 0.2)
    k.lineWidth = 1 + n() * 1.2
    k.stroke()
  }
  if (sneh) {
    k.fillStyle = '#ffffff'
    k.beginPath()
    k.ellipse(hx, hy - 9, 36, 5, 0, 0, TAU)
    k.fill()
  }
}
function balik(k: K, x: number, y: number, r: number, n: Nahoda): void {
  tienZeme(k, x, y + r * 0.9, r * 2)
  k.fillStyle = prechod(k, x - r, y - r, x + r * 2, y + r, [[0, '#f4d68a'], [0.5, '#d2a550'], [1, '#85602a']])
  k.beginPath()
  k.ellipse(x + r * 1.1, y, r * 0.8, r, 0, 0, TAU)
  k.rect(x, y - r, r * 1.1, r * 2)
  k.fill()
  k.fillStyle = '#f7dfa0'
  k.beginPath()
  k.ellipse(x, y, r * 0.8, r, 0, 0, TAU)
  k.fill()
  k.strokeStyle = 'rgba(138,96,36,0.6)'
  k.lineWidth = 1
  for (let i = 1; i < 5; i++) {
    k.beginPath()
    k.ellipse(x + n() * 0.6, y, r * 0.17 * i, r * 0.21 * i, 0, 0, TAU)
    k.stroke()
  }
}

function malujHory(k: K, w: number, h: number, o: Obdobie, f: Paleta, n: Nahoda): void {
  const sneh = o === 'zima'
  // štíty
  const stity = (y: number, v: number, faza: number, a: string, b: string, snehPo: number): void => {
    const c = hreben(w, y, v, faza, 1.25)
    vyplnHreben(k, c, h, prechod(k, 0, y - v, 0, y + v * 1.3, [[0, a], [1, b]]))
    k.save()
    k.beginPath()
    c.forEach(([px, py], i) => (i ? k.lineTo(px, py) : k.moveTo(px, py)))
    k.lineTo(w + 12, h)
    k.lineTo(-12, h)
    k.clip()
    for (let i = 1; i < c.length; i++) {
      const [[x1, y1], [x2, y2]] = [c[i - 1]!, c[i]!]
      // odvrátené svahy sú v tieni, na privrátených leží sneh
      k.fillStyle = y2 > y1 ? 'rgba(40,58,90,0.26)' : 'rgba(255,246,226,0.16)'
      k.beginPath()
      k.moveTo(x1, y1)
      k.lineTo(x2, y2)
      k.lineTo(x2 + 16 + n() * 12, y2 + v * 0.8)
      k.lineTo(x1 - 6, y1 + v * 0.8)
      k.fill()
      const vys = y + v * 0.1 - y1
      if (vys > v * (1 - snehPo) * 0.7 - 6) {
        k.fillStyle = y2 > y1 ? 'rgba(206,222,240,0.8)' : 'rgba(255,255,255,0.94)'
        const d = (vys + 8) * (0.24 + n() * 0.42)
        k.beginPath()
        k.moveTo(x1 - 1, y1 - 1)
        k.lineTo(x2 + 1, y2 - 1)
        k.lineTo(x2 + (n() - 0.3) * 6, y2 + d)
        k.lineTo((x1 + x2) / 2, Math.max(y1, y2) + d * 0.4)
        k.lineTo(x1 - n() * 3, y1 + d * 0.8)
        k.fill()
      }
    }
    k.restore()
  }
  const malo = o === 'leto' ? 0.35 : o === 'jesen' ? 0.5 : o === 'jar' ? 0.8 : 1.2
  stity(h * 0.38, 62, 0.3, '#9db2cc', '#c9d7e2', malo + 0.1)
  k.fillStyle = prechod(k, 0, h * 0.36, 0, h * 0.52, [[0, 'rgba(236,243,246,0)'], [1, 'rgba(236,243,246,0.75)']])
  k.fillRect(0, h * 0.36, w, h * 0.18)
  stity(h * 0.49, 52, 1.42, '#7f93ab', '#a9bac4', malo - 0.15)
  // lesy pod štítmi
  for (let r = 0; r < 3; r++) {
    const y = h * (0.575 + r * 0.05)
    vyplnHreben(k, hreben(w, y + 6, 13, 2 + r * 1.9), h, ton(sneh ? '#9db4c4' : ['#8fae9a', '#6a946f', '#4b7a50'][r]!, sneh ? 0.1 : 0))
    for (let i = 0; i < 24 - r * 4; i++) smrek(k, n() * w, y + 9 + n() * 9 - 4, 24 + r * 11 + n() * 15, ['#7fa08e', '#56806a', '#3b6650'][r]!, n, sneh, 0.16 - r * 0.08)
  }
  const zem = h * 0.74
  vyplnHreben(k, hreben(w, zem, 11, 4.1), h, prechod(k, 0, zem, 0, h, [[0, f.trava[2]], [0.5, f.trava[1]], [1, f.trava[0]]]))
  trava(k, 0, w, h * 0.75, h, f.trava, sneh ? 200 : 1700, 15, n)
  if (sneh) zaveje(k, w, h * 0.77, h, n)
  if (o === 'leto' || o === 'jar') kvietky(k, 0, w, h * 0.79, h, ['#6f7fe0', '#ffffff', '#e08ad0'], 66, n)
  for (let i = 0; i < 6; i++) {
    const [x, y, r] = [w * (0.34 + n() * 0.66), h * (0.8 + n() * 0.18), 9 + n() * 17]
    tienZeme(k, x, y + r * 0.5, r * 1.7)
    skala(k, [[x - r, y + r * 0.5], [x - r * 0.8, y - r * 0.2], [x - r * 0.1, y - r * 0.7], [x + r * 0.7, y - r * 0.4], [x + r, y + r * 0.5]], '#a39a8c', n, sneh)
  }
  // skalná stena vľavo a bralo vpravo
  const s = '#a89c8a'
  skala(k, [[-10, h * 0.12], [w * 0.08, h * 0.17], [w * 0.13, h * 0.27], [w * 0.22, h * 0.34], [w * 0.25, h * 0.46], [w * 0.21, h * 0.55], [w * 0.26, h * 0.63], [w * 0.29, h * 0.76], [w * 0.24, h * 0.95], [w * 0.2, h + 9], [-10, h + 9]], s, n, sneh)
  skala(k, [[w + 10, h * 0.33], [w * 0.94, h * 0.37], [w * 0.9, h * 0.45], [w * 0.8, h * 0.52], [w * 0.79, h * 0.63], [w * 0.74, h * 0.72], [w * 0.77, h * 0.86], [w + 10, h * 0.93]], '#9c9182', n, sneh)
  // výklenok pre výra
  const [vx, vy] = [w * 0.185, h * 0.7]
  const g = k.createRadialGradient(vx + 4, vy - 24, 6, vx, vy - 24, 46)
  g.addColorStop(0, '#2b241f')
  g.addColorStop(0.75, '#4c4238')
  g.addColorStop(1, 'rgba(90,78,64,0)')
  k.fillStyle = g
  k.fill(tvar([[vx - 40, vy + 2], [vx - 44, vy - 26], [vx - 24, vy - 56], [vx + 6, vy - 62], [vx + 34, vy - 46], [vx + 44, vy - 14], [vx + 40, vy + 4]]))
  rimsa(k, w * 0.2, h * 0.7, 46, s, n, sneh, false)
  rimsa(k, w * 0.25, h * 0.4, 40, s, n, sneh)
  rimsa(k, w * 0.84, h * 0.5, 40, '#9c9182', n, sneh)
  // suchý smrekovec
  const konce: Bod[] = []
  const b = KONARE.hory(w, h)
  tienZeme(k, w * 0.6, h * 0.845, 40)
  for (const [t, u] of [[0.35, -0.5], [0.45, 3.6], [0.58, -0.4], [0.7, 3.5], [0.84, -0.3]] as const) {
    const [x, y] = interpol(b, t)
    vetvy(k, x, y + 4, u, 20, 2.6, '#8d7f70', n, sneh, konce, 3)
  }
  konar(k, b, '#9a8b79', n, sneh)
  if (sneh) zavej(k, w * 0.6, h * 0.855, 46)
  else trava(k, w * 0.6 - 20, w * 0.6 + 20, h * 0.85, h * 0.868, f.trava, 90, 18, n)
  for (let i = 0; i < 3; i++) smrek(k, w * [0.44, 0.7, 0.51][i]!, h * [0.87, 0.9, 0.97][i]!, [74, 60, 88][i]!, '#35644a', n, sneh)
}

/** Namaľuje celú krajinu; tá istá krajina vyzerá vždy rovnako. */
export function malujKrajinu(k: K, p: Prostredie, o: Obdobie, w: number, h: number): void {
  const n = nahodaZo([...p].reduce((a, z) => a * 33 + z.charCodeAt(0), 5) % 99991)
  const f = PALETY[o]
  k.fillStyle = prechod(k, 0, 0, 0, h * 0.6, [[0, f.obloha[0]], [0.55, f.obloha[1]], [1, f.obloha[2]]])
  k.fillRect(0, 0, w, h)
  if (p !== 'les') oblaky(k, w, h * 0.4, o === 'zima' ? 7 : 5, n)
  ;({ zahrada: maluZahradu, les: malujLes, voda: malujVodu, pole: malujPole, hory: malujHory })[p](k, w, h, o, f, n)
  // jemné svetlo zľava hore a tmavšie rohy
  const g = k.createRadialGradient(w * 0.2, 0, 0, w * 0.2, 0, Math.hypot(w, h))
  g.addColorStop(0, 'rgba(255,246,216,0.13)')
  g.addColorStop(0.5, 'rgba(255,244,206,0)')
  g.addColorStop(1, 'rgba(20,20,52,0.2)')
  k.fillStyle = g
  k.fillRect(0, 0, w, h)
}
