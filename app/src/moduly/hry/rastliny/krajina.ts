// SPDX-License-Identifier: MPL-2.0
// Krajina na prechádzku maľovaná do plátna: obloha, diaľka, stromy, zem a popredie v samostatných vrstvách, ktoré sa pri
// posúvaní hýbu rôzne rýchlo. Každý strom má korunu svojho druhu a farbu podľa ročného obdobia.

import { type Nahoda, nahodaZo } from '../nahoda'
import type { IdStromu } from './stromy'

export const MIESTA = ['luka', 'les', 'potok', 'hory', 'zahrada'] as const
export type Miesto = (typeof MIESTA)[number]
export const OBDOBIA = ['jar', 'leto', 'jesen', 'zima'] as const
export type Obdobie = (typeof OBDOBIA)[number]
type K = CanvasRenderingContext2D
const { PI, sin, cos, max, min, abs } = Math

export interface StromVKrajine { readonly id: IdStromu; readonly x: number; readonly y: number; readonly h: number; readonly vzadu?: boolean }
/** Kde stoja stromy: x v šírke krajiny, y a výška vo výške obrazovky. */
export const STROMY_V: Readonly<Record<Miesto, readonly StromVKrajine[]>> = {
  luka: [{ id: 'lipa', x: 0.84, y: 0.6, h: 0.5 }, { id: 'breza', x: 0.13, y: 0.64, h: 0.6 }, { id: 'breza', x: 0.215, y: 0.59, h: 0.42, vzadu: true }],
  les: [{ id: 'smrek', x: 0.44, y: 0.56, h: 0.55, vzadu: true }, { id: 'smrek', x: 0.62, y: 0.57, h: 0.6, vzadu: true }, { id: 'buk', x: 0.17, y: 0.66, h: 0.92 }, { id: 'dub', x: 0.83, y: 0.67, h: 0.86 }],
  potok: [{ id: 'breza', x: 0.1, y: 0.61, h: 0.55 }, { id: 'javor', x: 0.84, y: 0.62, h: 0.56 }, { id: 'lipa', x: 0.66, y: 0.53, h: 0.26, vzadu: true }],
  hory: [{ id: 'smrek', x: 0.27, y: 0.57, h: 0.36, vzadu: true }, { id: 'smrek', x: 0.12, y: 0.65, h: 0.6 }, { id: 'smrek', x: 0.69, y: 0.56, h: 0.32, vzadu: true }, { id: 'borovica', x: 0.86, y: 0.66, h: 0.6 }],
  zahrada: [{ id: 'lipa', x: 0.13, y: 0.6, h: 0.52 }, { id: 'pagastan', x: 0.85, y: 0.62, h: 0.58 }, { id: 'javor', x: 0.6, y: 0.54, h: 0.3, vzadu: true }],
}

interface Paleta { readonly nebo: readonly [string, string, string]; readonly daleko: readonly [string, string, string]; readonly trava: readonly [string, string, string, string]; readonly svetlo: string }
const PALETY: Readonly<Record<Obdobie, Paleta>> = {
  jar: { nebo: ['#7cc3ec', '#bfe4f4', '#f2f7e4'], daleko: ['#a9cfc0', '#8fc18c', '#79b162'], trava: ['#3f8a35', '#65ad3f', '#93cf52', '#c9ea7e'], svetlo: '#fff3c0' },
  leto: { nebo: ['#4fa9e6', '#9fd6f3', '#f3f3d8'], daleko: ['#93bfc0', '#6fa878', '#589347'], trava: ['#2f7531', '#4f9639', '#7fb943', '#bfdc68'], svetlo: '#fff0b0' },
  jesen: { nebo: ['#7fb2d6', '#c9dce0', '#fbe6c0'], daleko: ['#a9b4b4', '#b9a06a', '#a8883f'], trava: ['#6a7530', '#8e9440', '#b8ac52', '#e0cd7a'], svetlo: '#ffdf9a' },
  zima: { nebo: ['#8fb6d8', '#c6dbe9', '#f8ece2'], daleko: ['#b9cbd9', '#c9d8e2', '#dbe6ee'], trava: ['#b6c8da', '#d3e0ec', '#eef4fa', '#ffffff'], svetlo: '#ffeeda' },
}
/** Koruny podľa druhu: [tieň, stred, svetlo] pre jar, leto a jeseň. */
const KORUNY: Readonly<Record<IdStromu, readonly [readonly string[], readonly string[], readonly string[]]>> = {
  dub: [['#5c7c2c', '#86a83e', '#bcd268'], ['#234f26', '#3f7a33', '#74a84a'], ['#6b3f18', '#a86a28', '#d99a46']],
  buk: [['#4f8a34', '#84bd48', '#c6e67a'], ['#255a2c', '#478a3a', '#82b951'], ['#8a3a12', '#cf6a1e', '#f5a643']],
  lipa: [['#4d8534', '#7db246', '#b9dc70'], ['#2b6130', '#4c8c3c', '#8ab856'], ['#8a6a14', '#cfa428', '#f5d85e']],
  breza: [['#5d9438', '#93c450', '#d0ea86'], ['#356f35', '#5f9c44', '#a2c964'], ['#a8790f', '#e3b424', '#fbe26a']],
  javor: [['#5a8c30', '#97c044', '#d4e87a'], ['#28602f', '#458a3a', '#7fb44e'], ['#a8420f', '#ea8a1e', '#ffc648']],
  pagastan: [['#3f7a30', '#68a440', '#a5d062'], ['#22532a', '#3c7a35', '#6ca548'], ['#6b3a14', '#a8641f', '#dc9f3e']],
  smrek: [['#1d4a33', '#2f6a42', '#5c9a5a'], ['#173f2e', '#285c3b', '#4f8a50'], ['#1b4431', '#2c613d', '#568c50']],
  borovica: [['#2c5b46', '#467f58', '#7fae74'], ['#254f3e', '#3c7150', '#73a26a'], ['#2a5440', '#427654', '#7ba66c']],
}
const KMENE: Readonly<Record<IdStromu, readonly [string, string, string]>> = {
  dub: ['#a38a6c', '#6e5740', '#3b2c1f'], buk: ['#d4d6cf', '#a0a49c', '#666b65'], lipa: ['#9c8f7c', '#6d6153', '#3f372f'], breza: ['#ffffff', '#e4e2dd', '#a3a09d'],
  javor: ['#a69a8e', '#776c61', '#453d37'], pagastan: ['#96897b', '#675b50', '#3c342d'], smrek: ['#a87a5c', '#744c38', '#3f2920'], borovica: ['#e8a064', '#b06a3c', '#5b3826'],
}

const platno = (w: number, h: number, d: number): { p: HTMLCanvasElement; k: K } => {
  const p = document.createElement('canvas')
  p.width = Math.round(w * d)
  p.height = Math.round(h * d)
  const k = p.getContext('2d')!
  k.scale(d, d)
  return { p, k }
}
const zvisly = (k: K, y0: number, y1: number, f: readonly string[]): CanvasGradient => {
  const g = k.createLinearGradient(0, y0, 0, y1)
  f.forEach((x, i) => g.addColorStop(i / (f.length - 1), x))
  return g
}
function ziara(k: K, x: number, y: number, r: number, f: string, o: number): void {
  const g = k.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, f)
  g.addColorStop(1, `${f}00`)
  k.globalAlpha = o
  k.fillStyle = g
  k.fillRect(x - r, y - r, r * 2, r * 2)
  k.globalAlpha = 1
}
const bodka = (k: K, x: number, y: number, a: number, b: number, u: number): void => {
  k.beginPath()
  k.ellipse(x, y, a, b, u, 0, PI * 2)
  k.fill()
}

// ── Stromy ──
function kmen(k: K, x: number, zem: number, h: number, w: number, f: readonly [string, string, string], ohyb: number): void {
  const g = k.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
  g.addColorStop(0, f[0])
  g.addColorStop(0.42, f[1])
  g.addColorStop(1, f[2])
  k.fillStyle = g
  k.beginPath()
  k.moveTo(x - w * 0.85, zem)
  k.bezierCurveTo(x - w * 0.5, zem - h * 0.08, x - w * 0.46, zem - h * 0.4, x + ohyb - w * 0.22, zem - h)
  k.lineTo(x + ohyb + w * 0.22, zem - h)
  k.bezierCurveTo(x + w * 0.46, zem - h * 0.4, x + w * 0.5, zem - h * 0.08, x + w * 0.9, zem)
  k.closePath()
  k.fill()
}
function vetva(k: K, x: number, y: number, u: number, L: number, w: number, r: Nahoda, stupen: number, f: string, previs: number): void {
  const [kx, ky] = [x + cos(u) * L, y + sin(u) * L]
  k.strokeStyle = f
  k.lineWidth = w
  k.beginPath()
  k.moveTo(x, y)
  k.quadraticCurveTo(x + cos(u) * L * 0.5 + (r() - 0.5) * L * 0.2, y + sin(u) * L * 0.5 - L * 0.05, kx, ky + previs * L * 0.2)
  k.stroke()
  if (stupen <= 0) return
  const n = stupen > 2 ? 3 : 2 + Math.round(r())
  for (let i = 0; i < n; i++) vetva(k, kx, ky + previs * L * 0.2, u + (i - (n - 1) / 2) * (0.55 + r() * 0.3) + previs * 0.25 * Math.sign(cos(u)), L * (0.62 + r() * 0.2), w * 0.62, r, stupen - 1, f, previs * 1.3)
}
/** Chumáče koruny: [x, y, polomer] v jednotkách koruny (šírka a výška 1, stred v strede). */
const TVAR: Readonly<Partial<Record<IdStromu, { readonly w: number; readonly od: number; readonly v: number; readonly n: number; readonly kus: number }>>> = {
  dub: { w: 1.02, od: 0.24, v: 0.76, n: 34, kus: 0.2 }, buk: { w: 0.78, od: 0.2, v: 0.8, n: 36, kus: 0.17 }, lipa: { w: 0.78, od: 0.17, v: 0.83, n: 36, kus: 0.17 },
  breza: { w: 0.5, od: 0.2, v: 0.8, n: 32, kus: 0.12 }, javor: { w: 0.82, od: 0.22, v: 0.78, n: 32, kus: 0.19 }, pagastan: { w: 0.84, od: 0.18, v: 0.82, n: 34, kus: 0.19 },
}
export function strom(k: K, id: IdStromu, x: number, zem: number, h: number, o: Obdobie, zarodok: number): void {
  const r = nahodaZo(zarodok)
  k.lineCap = 'round'
  // tieň na zemi doprava
  const t = k.createRadialGradient(0, 0, 0, 0, 0, h * 0.34)
  t.addColorStop(0, o === 'zima' ? 'rgb(70 100 140 / 0.4)' : 'rgb(10 34 14 / 0.42)')
  t.addColorStop(1, 'rgb(10 34 14 / 0)')
  k.save()
  k.translate(x + h * 0.1, zem)
  k.scale(1, 0.16)
  k.fillStyle = t
  k.fillRect(-h * 0.4, -h * 0.4, h * 0.8, h * 0.8)
  k.restore()
  const f = KMENE[id]
  const farby = KORUNY[id][o === 'jar' ? 0 : o === 'jesen' ? 2 : 1]!
  if (id === 'smrek') return smrek(k, x, zem, h, o, farby, r)
  if (id === 'borovica') return borovica(k, x, zem, h, o, farby, r)
  const T = TVAR[id]!
  const w = h * (id === 'breza' ? 0.035 : id === 'dub' ? 0.085 : 0.062)
  const ohyb = (r() - 0.5) * h * 0.05
  const zima = o === 'zima'
  const vrchKmena = zima ? 0.42 : 0.56
  kmen(k, x, zem, h * vrchKmena, w, f, ohyb)
  const previs = id === 'breza' ? 0.9 : 0.08
  for (let i = 0; i < (zima ? 7 : 5); i++) {
    const q = i / (zima ? 6 : 4)
    vetva(k, x + ohyb * (0.5 + q * 0.5), zem - h * (T.od + 0.06 + (vrchKmena - T.od - 0.06) * q), -PI / 2 + (i % 2 ? 1 : -1) * (1.05 - q * 0.85) * (T.w > 0.6 ? 1 : 0.7), h * (zima ? 0.23 : 0.12 * T.w + 0.05), w * 0.42, r, zima ? 5 : 1, zima ? f[id === 'breza' ? 2 : 1] : f[2], previs)
  }
  // kôra
  k.save()
  k.globalAlpha = id === 'breza' ? 0.85 : 0.35
  for (let i = 0; i < (id === 'buk' ? 8 : 22); i++) {
    const y = zem - r() * h * vrchKmena * 0.96
    const s = w * 0.42 * (1 - ((zem - y) / h) * 0.7)
    k.strokeStyle = id === 'breza' ? '#2c2725' : f[2]
    k.lineWidth = max(0.5, h * 0.0035 * (id === 'breza' ? 1.6 : 1))
    k.beginPath()
    const px = x + ohyb * ((zem - y) / h) + (r() - 0.55) * s * 1.5
    k.moveTo(px, y)
    if (id === 'breza' || id === 'buk') k.lineTo(px + s * (0.5 + r()), y + 0.6)
    else k.lineTo(px + (r() - 0.5) * 2, y - h * 0.045)
    k.stroke()
  }
  k.restore()
  if (zima) return
  const [cx, cy, W, V] = [x + ohyb, zem - h * (T.od + T.v / 2), h * T.w, h * T.v]
  const chumace = Array.from({ length: T.n }, (_, i) => {
    const a = i * 2.39996 + r() * 0.5
    const q = Math.sqrt((i + 0.5) / T.n) * 0.86
    // Lipa je dole širšia, pagaštan hore zaoblený.
    const y = sin(a) * q
    const uzsie = id === 'lipa' || id === 'breza' ? 1 - max(0, -y) * 0.45 : 1
    return { x: cx + cos(a) * q * W * 0.5 * uzsie, y: cy + y * V * 0.5, r: h * T.kus * (0.7 + r() * 0.5) }
  }).sort((a, b) => b.r - a.r)
  const dab = h * (id === 'breza' ? 0.0085 : id === 'pagastan' ? 0.0125 : 0.0105)
  for (const [vrstva, n] of [[0, 42], [1, 46], [2, 26]] as const) for (const c of chumace) {
    k.fillStyle = farby[vrstva]!
    for (let i = 0; i < n; i++) {
      const a = r() * PI * 2
      const q = Math.sqrt(r()) * c.r * (vrstva === 0 ? 0.64 : vrstva === 1 ? 0.56 : 0.38)
      const px = c.x + cos(a) * q - (vrstva === 2 ? c.r * 0.2 : vrstva === 1 ? c.r * 0.05 : -c.r * 0.07)
      const py = c.y + sin(a) * q - (vrstva === 2 ? c.r * 0.25 : vrstva === 1 ? c.r * 0.07 : -c.r * 0.1)
      // vpravo dole je koruna v tieni
      const svetlo = (px - cx) / W + (py - cy) / V
      if (vrstva === 2 && svetlo > 0.34 * r() + 0.08) continue
      if (vrstva === 1 && svetlo > 0.36 && r() < 0.6) continue
      k.globalAlpha = vrstva === 0 ? 0.95 : 0.9
      bodka(k, px, py, dab * (0.8 + r() * 0.9), dab * (0.55 + r() * 0.4), r() * PI)
    }
  }
  k.globalAlpha = 1
  if (id === 'breza') for (let i = 0; i < 26; i++) {
    const [px, py] = [cx + (r() - 0.5) * W * 0.96, cy + (r() * 0.75 - 0.1) * V * 0.5]
    for (let j = 0; j < 13; j++) {
      k.fillStyle = farby[j % 3 === 0 && px < cx ? 2 : 1]!
      bodka(k, px + sin(j * 0.6 + i) * dab * 0.8, py + j * dab * 1.9, dab * 0.7, dab, 0)
    }
  }
  // Pagaštan v máji kvitne bielymi sviecami, lipa v lete drobnými žltými kvetmi.
  if (id === 'pagastan' && o === 'jar') for (let i = 0; i < 24; i++) {
    const a = r() * PI * 2
    const q = Math.sqrt(r()) * 0.42
    const [px, py] = [cx + cos(a) * q * W, cy + sin(a) * q * V]
    for (let j = 0; j < 12; j++) {
      k.fillStyle = j % 4 === 3 ? '#ffc9c0' : '#fffaf0'
      bodka(k, px + (r() - 0.5) * (12 - j) * dab * 0.28, py - j * dab * 0.62, dab * 0.62, dab * 0.55, 0)
    }
  }
  if (id === 'lipa' && o === 'leto') for (let i = 0; i < 130; i++) {
    const a = r() * PI * 2
    const q = Math.sqrt(r()) * 0.46
    k.fillStyle = '#f2ec9c'
    bodka(k, cx + cos(a) * q * W, cy + sin(a) * q * V, dab * 0.55, dab * 0.5, 0)
  }
}
function smrek(k: K, x: number, zem: number, h: number, o: Obdobie, f: readonly string[], r: Nahoda): void {
  kmen(k, x, zem, h * 0.9, h * 0.04, KMENE.smrek, 0)
  const poschodi = 20
  for (let p = poschodi; p >= 0; p--) {
    // Od spodku hore, aby vrchné vetvy ležali na spodných.
    const t = p / poschodi
    const y = zem - h * (0.99 - t * 0.9)
    const w = h * (0.018 + t ** 0.92 * 0.235) * (0.9 + r() * 0.16)
    const n = 7 + Math.round(t * 15)
    for (const [v, farba] of f.entries()) for (let i = 0; i < n * (v === 2 ? 0.8 : 1); i++) {
      const q = (r() * 2 - 1) * (v === 2 ? 0.95 : 1)
      if (v === 2 && q > 0.25 + r() * 0.4) continue
      const [kx, ky] = [x + q * w, y + abs(q) * h * 0.05 * (0.4 + t) + h * 0.026 + (1 - abs(q)) * h * 0.018]
      k.strokeStyle = farba
      k.lineWidth = h * (v === 2 ? 0.0065 : 0.011)
      k.globalAlpha = 0.95
      k.beginPath()
      k.moveTo(x + q * w * 0.18, y)
      k.quadraticCurveTo(x + q * w * 0.7, y + h * 0.004, kx, ky - (v === 2 ? h * 0.012 : 0))
      k.stroke()
      if (v === 1) for (let j = 1; j < 4; j++) {
        const s = j / 4
        k.lineWidth = h * 0.005
        k.beginPath()
        k.moveTo(x + q * w * (0.3 + s * 0.6), y + (ky - y) * s)
        k.lineTo(x + q * w * (0.3 + s * 0.6) + (r() - 0.5) * h * 0.012, y + (ky - y) * s + h * 0.02)
        k.stroke()
      }
    }
    if (o === 'zima') for (let i = 0; i < n * 0.55; i++) {
      const q = r() * 2 - 1
      k.fillStyle = q > 0.3 ? '#c9dcee' : '#ffffff'
      k.globalAlpha = 0.94
      bodka(k, x + q * w * 0.86, y + abs(q) * h * 0.04 + h * 0.008, h * (0.011 + r() * 0.013), h * 0.0068, q * 0.45)
    }
  }
  k.globalAlpha = 1
  if (o !== 'zima') for (let i = 0; i < 9; i++) {
    // Šišky visia hore v korune.
    const [q, t] = [(r() * 2 - 1) * 0.8, 0.1 + r() * 0.22]
    k.fillStyle = '#8f5a2c'
    bodka(k, x + q * h * 0.235 * t, zem - h * (0.97 - t * 0.9) + h * 0.03, h * 0.0062, h * 0.018, 0)
  }
}
function borovica(k: K, x: number, zem: number, h: number, o: Obdobie, f: readonly string[], r: Nahoda): void {
  const ohyb = h * 0.05
  kmen(k, x, zem, h * 0.86, h * 0.05, ['#a8785a', '#7c5138', '#45291d'], ohyb)
  // Horná časť kmeňa je oranžová.
  k.save()
  k.beginPath()
  k.rect(x - h * 0.1, zem - h * 0.87, h * 0.3, h * 0.5)
  k.clip()
  kmen(k, x, zem, h * 0.86, h * 0.05, KMENE.borovica, ohyb)
  k.restore()
  const poschodia = [[0.03, 0.98, 0.13], [-0.1, 0.9, 0.12], [0.17, 0.87, 0.13], [-0.16, 0.77, 0.14], [0.06, 0.8, 0.14], [0.24, 0.72, 0.13], [-0.03, 0.67, 0.12], [-0.22, 0.62, 0.1]] as const
  for (const [a, b] of poschodia) {
    k.strokeStyle = '#8a5130'
    k.lineWidth = h * 0.011
    k.beginPath()
    k.moveTo(x + ohyb * 0.8, zem - h * (b - 0.1))
    k.quadraticCurveTo(x + a * h * 0.5, zem - h * (b - 0.02), x + a * h, zem - h * b)
    k.stroke()
  }
  for (const [v, farba] of f.entries()) for (const [a, b, q] of poschodia) for (let i = 0; i < (v === 2 ? 46 : 80); i++) {
    const [u, s] = [r() * PI * 2, Math.sqrt(r())]
    const [px, py] = [x + a * h + cos(u) * s * q * h * (v === 2 ? 0.72 : 1.02) - (v === 2 ? h * 0.018 : 0), zem - h * b + sin(u) * s * q * h * 0.46 - (v === 2 ? h * 0.024 : v === 0 ? -h * 0.012 : 0)]
    k.strokeStyle = farba
    k.lineWidth = h * 0.0034
    k.globalAlpha = 0.9
    k.beginPath()
    for (let j = 0; j < 4; j++) {
      const w = -PI / 2 + (j - 1.5) * 0.55 + (r() - 0.5) * 0.3
      k.moveTo(px, py)
      k.lineTo(px + cos(w) * h * 0.021, py + sin(w) * h * 0.021)
    }
    k.stroke()
  }
  k.globalAlpha = 1
  if (o === 'zima') for (const [a, b, q] of poschodia) for (let i = 0; i < 16; i++) {
    k.fillStyle = i % 4 ? '#ffffff' : '#d3e2f0'
    bodka(k, x + a * h + (r() - 0.5) * q * h * 1.5, zem - h * b - q * h * (0.2 + r() * 0.16), h * (0.014 + r() * 0.014), h * 0.008, (r() - 0.5) * 0.5)
  }
}

// ── Zem ──
function trs(k: K, x: number, y: number, v: number, f: string, r: Nahoda, n = 5): void {
  k.strokeStyle = f
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1 || 1) - 0.5) * 1.3 + (r() - 0.5) * 0.4
    const L = v * (0.65 + r() * 0.5)
    k.lineWidth = max(0.6, v * 0.075)
    k.beginPath()
    k.moveTo(x + (i - n / 2) * v * 0.08, y)
    k.quadraticCurveTo(x + u * L * 0.25, y - L * 0.6, x + u * L * 0.75, y - L * cos(u * 0.6))
    k.stroke()
  }
}
function oblak(k: K, x: number, y: number, m: number, r: Nahoda, f: string): void {
  for (let i = 0; i < 15; i++) {
    const a = (i / 14) * 2 - 1
    ziara(k, x + a * 70 * m, y - (1 - a * a) * 24 * m * r() + 4 * m, (20 + (1 - a * a) * 26) * m, f, 0.5)
  }
}
const KVIETKY: Readonly<Record<Obdobie, readonly string[]>> = { jar: ['#ffe14a', '#ffffff', '#c9a2ef', '#ffb3cf'], leto: ['#ffffff', '#f05a48', '#8a7be0', '#ffd23f', '#f09ac0'], jesen: ['#d9b56a', '#c68ad0', '#e9d79a'], zima: [] }

export interface Krajina {
  /** Od najvzdialenejšej; `rychlost` je, ako rýchlo sa vrstva hýbe proti zemi. */
  readonly vrstvy: readonly { readonly p: HTMLCanvasElement; readonly rychlost: number; readonly w: number }[]
  readonly popredie: { readonly p: HTMLCanvasElement; readonly rychlost: number; readonly w: number }
}
/** `w` je šírka okna, `W` celej krajiny; vzdialené vrstvy sú užšie, lebo sa hýbu pomalšie. */
export function maluj(miesto: Miesto, o: Obdobie, w: number, W: number, h: number, d: number): Krajina {
  const P = PALETY[o]
  const r = nahodaZo(MIESTA.indexOf(miesto) * 31 + OBDOBIA.indexOf(o) * 7 + 5)
  const obzor = h * (miesto === 'les' ? 0.5 : 0.46)
  const sirka = (q: number): number => w + (W - w) * q
  const les = miesto === 'les'

  // Obloha a diaľka
  const wa = sirka(0.18)
  const a = platno(wa, h, d)
  a.k.fillStyle = zvisly(a.k, 0, obzor * 1.15, P.nebo)
  a.k.fillRect(0, 0, wa, h)
  ziara(a.k, wa * 0.2, h * 0.06, h * 0.52, P.svetlo, 0.95)
  ziara(a.k, wa * 0.2, h * 0.06, h * 0.12, '#ffffff', 0.9)
  for (const [x, y, m] of [[0.62, 0.15, 1], [0.95, 0.08, 0.8], [0.4, 0.26, 0.6], [0.08, 0.3, 0.5]] as const) oblak(a.k, wa * x, h * y, m * (h / 460), r, o === 'jesen' ? '#fff1de' : '#ffffff')
  const hreben = (k: K, sir: number, y: number, v: number, f: readonly string[], n: number, ostre = false): void => {
    k.fillStyle = zvisly(k, y - v, y + v * 1.2, f)
    k.beginPath()
    k.moveTo(-10, h)
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * sir
      const z = ostre ? abs(((i * 0.37 + r() * 0.4) % 1) - 0.5) * 2 : 0.5 + sin(i * 0.9 + v) * 0.35 + r() * 0.1
      k.lineTo(x, y - z * v)
    }
    k.lineTo(sir + 10, h)
    k.closePath()
    k.fill()
  }
  if (miesto === 'hory') {
    // Štíty so svetlou a tienistou stranou
    const stit = (x: number, y: number, s: number, v: number, f: readonly [string, string, string]): void => {
      const body = [[x - s, y], [x - s * 0.55, y - v * 0.42], [x - s * 0.3, y - v * 0.5], [x - s * 0.08, y - v * 0.96], [x, y - v], [x + s * 0.16, y - v * 0.72], [x + s * 0.34, y - v * 0.6], [x + s * 0.62, y - v * 0.3], [x + s, y]] as const
      a.k.fillStyle = f[0]
      a.k.beginPath()
      body.forEach(([p, q], i) => (i ? a.k.lineTo(p, q) : a.k.moveTo(p, q)))
      a.k.fill()
      a.k.fillStyle = f[1]
      a.k.beginPath()
      a.k.moveTo(x, y - v)
      for (const [p, q] of [[0.05, 0.7], [-0.06, 0.52], [0.1, 0.3], [0, 0.12], [0.06, 0]] as const) a.k.lineTo(x + p * s, y - q * v)
      for (const [p, q] of body.slice(5).reverse()) a.k.lineTo(p, q)
      a.k.fill()
      a.k.strokeStyle = f[2]
      a.k.lineWidth = h * 0.006
      a.k.globalAlpha = 0.55
      for (let i = 0; i < 12; i++) {
        const q = 0.1 + r() * 0.7
        const px = x + (r() - 0.55) * s * (1 - q) * 1.3
        a.k.beginPath()
        a.k.moveTo(px, y - v * q)
        a.k.lineTo(px + (r() - 0.3) * s * 0.1, y - v * (q - 0.13))
        a.k.stroke()
      }
      a.k.globalAlpha = 1
      // sneh vo vrcholových žľaboch
      a.k.fillStyle = '#ffffff'
      a.k.globalAlpha = o === 'leto' ? 0.5 : 0.95
      const sn = o === 'zima' ? 0.5 : o === 'leto' ? 0.9 : 0.74
      a.k.beginPath()
      a.k.moveTo(x, y - v)
      for (const [p, q] of [[-0.075, 0.95], [-0.1, sn + 0.06], [-0.04, sn + 0.1], [-0.02, sn], [0.04, sn + 0.09], [0.1, sn + 0.02], [0.13, 0.8]] as const) a.k.lineTo(x + p * s, y - min(0.97, q) * v)
      a.k.fill()
      a.k.globalAlpha = 1
    }
    const m: readonly [string, string, string] = o === 'zima' ? ['#dfe8f2', '#a9bcd2', '#8fa4bd'] : ['#b3bccb', '#8490a6', '#77839a']
    stit(wa * 0.86, obzor + h * 0.05, h * 0.42, h * 0.3, ['#c3ccd8', '#a2adbf', '#9aa6b8'])
    stit(wa * 0.16, obzor + h * 0.05, h * 0.44, h * 0.27, ['#c3ccd8', '#a2adbf', '#9aa6b8'])
    stit(wa * 0.52, obzor + h * 0.06, h * 0.52, h * 0.4, m)
    ziara(a.k, wa * 0.5, obzor + h * 0.02, h * 0.5, o === 'jesen' ? '#fbeed6' : '#f2f8fa', 0.55)
  } else {
    hreben(a.k, wa, obzor - h * 0.05, h * 0.1, [P.daleko[0], P.daleko[0]], 9)
    hreben(a.k, wa, obzor, h * 0.07, [P.daleko[1], P.daleko[1]], 12)
    ziara(a.k, wa * 0.3, obzor, h * 0.45, P.svetlo, 0.4)
  }

  // Stredná vrstva: pás lesa v diaľke, zadné stromy, v lese kmene v hmle
  const wb = sirka(0.55)
  const b = platno(wb, h, d)
  const KOR = (i: number): readonly string[] => KORUNY[(['buk', 'dub', 'lipa', 'breza'] as const)[i % 4]!][o === 'jar' ? 0 : o === 'jesen' ? 2 : 1]!
  if (les) {
    const g = zvisly(b.k, 0, obzor + h * 0.1, o === 'zima' ? ['#9db4c8', '#c9d8e2', '#eef2f2'] : o === 'jesen' ? ['#8d6d34', '#cda45a', '#f2dca6'] : ['#3d7a45', '#86b76c', '#dcebb0'])
    b.k.globalAlpha = 0.9
    b.k.fillStyle = g
    b.k.fillRect(0, 0, wb, obzor + h * 0.12)
    b.k.globalAlpha = 1
    ziara(b.k, wb * 0.34, h * 0.16, h * 0.55, P.svetlo, 0.95)
    for (const [n, ton, sir] of [[26, 0.34, 0.011], [17, 0.6, 0.019]] as const) for (let i = 0; i < n; i++) {
      const x = ((i + r() * 0.8) / n) * wb
      b.k.fillStyle = o === 'zima' ? '#6f8296' : o === 'jesen' ? '#7a5730' : '#35583a'
      b.k.globalAlpha = ton
      b.k.fillRect(x, 0, h * sir * (0.6 + r() * 0.8), obzor + h * 0.07)
    }
    if (o !== 'zima') for (let i = 0; i < 620; i++) {
      const [x, y] = [r() * wb, r() ** 1.6 * obzor * 0.82]
      b.k.fillStyle = KOR(i)[x < wb * 0.5 && r() < 0.5 ? 2 : 1]!
      b.k.globalAlpha = 0.36
      bodka(b.k, x, y, h * 0.011, h * 0.007, r() * 3)
    }
    b.k.globalAlpha = 1
  } else {
    for (let i = 0; i < 46; i++) {
      const [x, v] = [(i / 45) * wb + (r() - 0.5) * 12, h * (0.035 + r() * 0.045)]
      const f = miesto === 'hory' ? [o === 'zima' ? '#8ba0ac' : '#2f5f45', '#3f7552', '#5d8f62'] : o === 'zima' ? ['#a3b2bf', '#b9c6d0', '#dfe8ee'] : KOR(i)
      const y = obzor + h * 0.015 + sin(x / 60) * h * 0.008
      if (miesto === 'hory') {
        b.k.fillStyle = f[0]!
        for (let j = 0; j < 5; j++) {
          b.k.beginPath()
          b.k.moveTo(x, y - v * (1.9 - j * 0.12))
          b.k.lineTo(x - v * (0.14 + j * 0.1), y - v * (1.35 - j * 0.34))
          b.k.lineTo(x + v * (0.14 + j * 0.1), y - v * (1.35 - j * 0.34))
          b.k.fill()
        }
      } else for (const [q, c] of [[0, 0], [0.16, 1], [0.3, 2]] as const) for (let j = 0; j < 12; j++) {
        b.k.fillStyle = f[c]!
        b.k.globalAlpha = 0.85
        bodka(b.k, x + (r() - 0.5) * v * (1.5 - q * 2) - q * v * 0.6, y - v * (0.5 + q * 0.7) + (r() - 0.5) * v * (0.9 - q), v * 0.24, v * 0.19, 0)
      }
    }
    b.k.globalAlpha = 1
    // vzdušná hmla na obzore
    b.k.fillStyle = zvisly(b.k, obzor - h * 0.1, obzor + h * 0.05, [`${P.nebo[2]}00`, `${P.nebo[2]}88`, `${P.nebo[2]}00`])
    b.k.fillRect(0, obzor - h * 0.1, wb, h * 0.15)
  }

  // Zem so stromami
  const c = platno(W, h, d)
  const k = c.k
  const kraj = (x: number): number => obzor + h * 0.02 + sin(x / (h * 0.55) + 1) * h * 0.016
  const T = les && o !== 'zima' ? (o === 'jesen' ? (['#5f3f1e', '#8d5d28', '#bd8440', '#e6b766'] as const) : (['#2f5a2b', '#4e7c34', '#7c9d45', '#b5c46c'] as const)) : P.trava
  k.fillStyle = zvisly(k, obzor, h, [T[2], T[1], T[0]])
  k.beginPath()
  k.moveTo(0, h)
  for (let x = 0; x <= W + 20; x += 20) k.lineTo(x, kraj(x))
  k.lineTo(W, h)
  k.fill()
  ziara(k, W * 0.3, obzor + h * 0.12, h * 0.5, P.svetlo, o === 'zima' ? 0.5 : 0.42)
  // vlny terénu
  for (const [y, v] of [[0.14, 0.2], [0.3, 0.24]] as const) {
    k.globalAlpha = 0.35
    k.fillStyle = zvisly(k, obzor + h * y, obzor + h * (y + v), [T[3], `${T[1]}00`])
    k.beginPath()
    k.moveTo(0, obzor + h * (y + 0.05))
    for (let x = 0; x <= W; x += 24) k.lineTo(x, obzor + h * y + sin(x / (h * 0.4) + y * 20) * h * 0.02)
    k.lineTo(W, obzor + h * (y + v))
    k.lineTo(0, obzor + h * (y + v))
    k.fill()
  }
  k.globalAlpha = 1
  if (miesto === 'zahrada') zahrada(k, W, h, obzor, o, r)
  for (const s of STROMY_V[miesto]) if (s.vzadu) strom(k, s.id, s.x * W, s.y * h, s.h * h, o, 17 + Math.round(s.x * 100))
  if (miesto === 'potok') potok(k, W, h, obzor, o, r)
  // tráva od diaľky dopredu
  const riedko = les ? 0.5 : 1
  const radov = 30
  for (let j = 0; j < radov; j++) {
    const t = j / (radov - 1)
    const y = obzor + h * 0.045 + (h * 0.5 * t ** 1.3)
    const v = h * (0.012 + t * 0.05)
    const n = Math.round((W / (v * 1.5)) * (o === 'zima' ? 0.16 : riedko))
    for (const s of STROMY_V[miesto]) if (!s.vzadu && s.y * h > y - h * 0.02 && s.y * h <= y) strom(k, s.id, s.x * W, s.y * h, s.h * h, o, 17 + Math.round(s.x * 100))
    for (let i = 0; i < n; i++) {
      const x = r() * W
      if (miesto === 'potok' && vPotoku(x / W, y / h, 0.02)) continue
      if (les && r() < 0.45) {
        // lístie a mach na lesnej zemi
        k.fillStyle = o === 'zima' ? '#a8b9c8' : o === 'jesen' ? ['#c8742a', '#e0a040', '#a34f1c', '#d9b04c'][i % 4]! : ['#6d8f3c', '#8a7440', '#4f7a34', '#a08a4c'][i % 4]!
        k.globalAlpha = 0.75
        bodka(k, x, y + r() * v, v * 0.34, v * 0.16, r() * 3)
        k.globalAlpha = 1
      } else {
        k.globalAlpha = 0.5 + t * 0.4
        trs(k, x, y + v * 0.3, v, o === 'zima' ? '#a89f86' : T[1 + Math.floor(r() * 2.99)]!, r, 4)
        k.globalAlpha = 1
      }
      if (!les && r() < 0.05 && KVIETKY[o].length) {
        k.fillStyle = KVIETKY[o][Math.floor(r() * KVIETKY[o].length)]!
        for (let q = 0; q < 3; q++) bodka(k, x + (r() - 0.5) * v * 1.6, y - v * (0.5 + r() * 0.5), v * 0.15, v * 0.12, 0)
      }
    }
  }
  for (const s of STROMY_V[miesto]) if (!s.vzadu && o !== 'zima') for (let i = 0; i < 14; i++) trs(k, s.x * W + (r() - 0.5) * s.h * h * 0.24, s.y * h + h * 0.012, h * 0.03, T[1 + (i % 3)]!, r, 4)
  if (o === 'zima') for (let i = 0; i < 12; i++) {
    // záveje
    const [x, y] = [r() * W, obzor + h * (0.1 + r() * 0.42)]
    k.fillStyle = zvisly(k, y - h * 0.03, y + h * 0.05, ['#ffffff', '#dfeaf400'])
    k.globalAlpha = 0.9
    k.beginPath()
    k.ellipse(x, y + h * 0.03, h * (0.16 + r() * 0.16), h * 0.06, 0, PI, 0)
    k.fill()
    k.globalAlpha = 1
  }
  if (les) {
    // Lúče medzi stromami
    k.save()
    k.globalCompositeOperation = 'screen'
    for (let i = 0; i < 6; i++) {
      const x = W * (0.2 + i * 0.11)
      const g = k.createLinearGradient(x, 0, x + h * 0.34, h * 0.78)
      g.addColorStop(0, 'rgb(255 244 196 / 0.34)')
      g.addColorStop(1, 'rgb(255 244 196 / 0)')
      k.fillStyle = g
      k.beginPath()
      k.moveTo(x, -4)
      k.lineTo(x + h * (0.03 + r() * 0.05), -4)
      k.lineTo(x + h * (0.5 + r() * 0.06), h * 0.82)
      k.lineTo(x + h * 0.36, h * 0.82)
      k.fill()
    }
    k.restore()
  }

  // Popredie: veľké steblá a listy na okrajoch, mierne rozostrené
  const we = sirka(1.28)
  const e = platno(we, h * 0.34, d * 0.5)
  for (let i = 0; i < we / 9; i++) {
    const x = r() * we
    const okraj = abs(x / we - 0.5) * 2
    const v = h * (0.03 + okraj ** 2 * 0.13 * r() + 0.025 * r())
    trs(e.k, x, h * 0.345, v, les && o === 'jesen' ? ['#6a4a1e', '#8b6a2a', '#54401c'][i % 3]! : o === 'zima' ? ['#dfeaf4', '#ffffff', '#c3d4e4'][i % 3]! : P.trava[i % 2]!, r, 4)
  }
  return { vrstvy: [{ p: a.p, rychlost: 0.18, w: wa }, { p: b.p, rychlost: 0.55, w: wb }, { p: c.p, rychlost: 1, w: W }], popredie: { p: e.p, rychlost: 1.28, w: we } }
}

/** Stred a polovica šírky potoka v danej hĺbke; všetko v podieloch obrazovky. */
const tok = (y: number): readonly [number, number] => {
  const t = max(0, (y - 0.49) / 0.51)
  return [0.55 - t * 0.1 + sin(t * 5.2) * 0.055, 0.008 + t ** 1.25 * 0.13]
}
export function vPotoku(x: number, y: number, rezerva = 0): boolean {
  if (y < 0.49) return false
  const [s, w] = tok(y)
  return abs(x - s) < w + rezerva
}
function potok(k: K, W: number, h: number, obzor: number, o: Obdobie, r: Nahoda): void {
  const breh = (rez: number): void => {
    k.beginPath()
    for (let i = 0; i <= 30; i++) {
      const y = 0.49 + (i / 30) * 0.53
      const [s, w] = tok(y)
      k.lineTo((s - w - rez * (0.3 + i / 40)) * W, y * h)
    }
    for (let i = 30; i >= 0; i--) {
      const y = 0.49 + (i / 30) * 0.53
      const [s, w] = tok(y)
      k.lineTo((s + w + rez * (0.3 + i / 40)) * W, y * h)
    }
    k.closePath()
  }
  breh(0.018)
  k.fillStyle = o === 'zima' ? '#a9bccd' : '#7b6a48'
  k.fill()
  breh(0)
  k.fillStyle = zvisly(k, obzor, h, o === 'zima' ? ['#d8ebf6', '#9cc3dd', '#5d8fb5'] : ['#cdeaf4', '#6fb6d6', '#2f7ba6'])
  k.fill()
  k.save()
  breh(0)
  k.clip()
  for (let i = 0; i < 90; i++) {
    const y = 0.5 + r() ** 0.8 * 0.5
    const [s, w] = tok(y)
    const L = w * W * (0.2 + r() * 0.5)
    k.strokeStyle = r() < 0.6 ? '#ffffff' : '#1f6590'
    k.globalAlpha = r() < 0.6 ? 0.45 : 0.22
    k.lineWidth = h * (0.002 + (y - 0.49) * 0.008)
    k.beginPath()
    const x = (s + (r() - 0.5) * 2 * w) * W
    k.moveTo(x - L / 2, y * h)
    k.quadraticCurveTo(x, y * h + h * 0.006, x + L / 2, y * h)
    k.stroke()
  }
  k.restore()
  k.globalAlpha = 1
  for (let i = 0; i < 26; i++) {
    const y = 0.52 + (i / 26) * 0.46
    const [s, w] = tok(y)
    const z = i % 2 ? 1 : -1
    const v = h * (0.008 + (y - 0.49) * 0.07) * (0.7 + r() * 0.7)
    const x = (s + z * (w + 0.004) * (i % 5 === 0 ? 0.55 : 1)) * W
    k.fillStyle = 'rgb(20 50 70 / 0.35)'
    bodka(k, x + v * 0.2, y * h + v * 0.35, v * 1.25, v * 0.6, 0)
    const g = k.createRadialGradient(x - v * 0.4, y * h - v * 0.4, 0, x, y * h, v * 1.3)
    g.addColorStop(0, '#f1ede4')
    g.addColorStop(0.5, '#b3aca0')
    g.addColorStop(1, '#6a665f')
    k.fillStyle = g
    bodka(k, x, y * h, v * 1.15, v * 0.72, (r() - 0.5) * 0.4)
    if (o === 'zima') {
      k.fillStyle = '#ffffff'
      bodka(k, x - v * 0.05, y * h - v * 0.36, v * 0.95, v * 0.36, 0)
    }
  }
}
function zahrada(k: K, W: number, h: number, obzor: number, o: Obdobie, r: Nahoda): void {
  // Domček, plot a hriadky
  const [x, y, s] = [W * 0.36, obzor + h * 0.085, h * 0.2]
  k.fillStyle = 'rgb(20 40 20 / 0.25)'
  bodka(k, x + s * 0.72, y, s * 0.82, s * 0.07, 0)
  const g = k.createLinearGradient(x, 0, x + s * 1.2, 0)
  g.addColorStop(0, '#fff6e2')
  g.addColorStop(1, '#dcc6a2')
  k.fillStyle = g
  k.fillRect(x, y - s * 0.62, s * 1.2, s * 0.62)
  k.fillStyle = '#e9d6b2'
  k.beginPath()
  k.moveTo(x, y - s * 0.62)
  k.lineTo(x + s * 0.3, y - s * 1.06)
  k.lineTo(x + s * 0.62, y - s * 0.62)
  k.fill()
  k.fillStyle = zvisly(k, y - s * 1.12, y - s * 0.56, o === 'zima' ? ['#ffffff', '#cfdfec'] : ['#e2764a', '#a8432a'])
  k.beginPath()
  k.moveTo(x + s * 0.28, y - s * 1.12)
  k.lineTo(x + s * 1.06, y - s * 1.12)
  k.lineTo(x + s * 1.32, y - s * 0.56)
  k.lineTo(x + s * 0.58, y - s * 0.56)
  k.fill()
  k.strokeStyle = o === 'zima' ? '#ffffff' : '#8d3a24'
  k.lineWidth = s * 0.05
  k.beginPath()
  k.moveTo(x - s * 0.08, y - s * 0.52)
  k.lineTo(x + s * 0.29, y - s * 1.1)
  k.lineTo(x + s * 0.58, y - s * 0.56)
  k.stroke()
  for (const [a, b] of [[0.2, 0.36], [0.74, 0.4], [1.0, 0.4]] as const) {
    k.fillStyle = '#8a5b36'
    k.fillRect(x + s * (a - 0.02), y - s * (b + 0.02), s * 0.18, s * 0.24)
    k.fillStyle = '#8fc4dc'
    k.fillRect(x + s * a, y - s * b, s * 0.14, s * 0.2)
  }
  const plot = obzor + h * 0.115
  for (let i = 0; i < W / (h * 0.034); i++) {
    const [px, v] = [i * h * 0.034, h * 0.072]
    k.fillStyle = i % 2 ? '#d9b483' : '#c79d68'
    k.beginPath()
    k.moveTo(px, plot)
    k.lineTo(px, plot - v)
    k.lineTo(px + h * 0.009, plot - v * 1.18)
    k.lineTo(px + h * 0.018, plot - v)
    k.lineTo(px + h * 0.018, plot)
    k.fill()
    k.fillStyle = 'rgb(70 40 10 / 0.3)'
    k.fillRect(px + h * 0.013, plot - v, h * 0.005, v)
  }
  k.fillStyle = '#b3854f'
  k.fillRect(0, plot - h * 0.054, W, h * 0.011)
  k.fillRect(0, plot - h * 0.022, W, h * 0.011)
  for (const [a, b, q] of [[0.3, 0.2, 0.2], [0.56, 0.19, 0.2]] as const) {
    const [hx, hy, w] = [W * a, obzor + h * b, W * q]
    k.fillStyle = o === 'zima' ? '#e3ecf4' : zvisly(k, hy - h * 0.02, hy + h * 0.04, ['#8a5f3c', '#5a3a22'])
    k.beginPath()
    k.ellipse(hx + w / 2, hy, w / 2, h * 0.032, 0, 0, PI * 2)
    k.fill()
    if (o !== 'zima') for (let i = 0; i < 16; i++) {
      const px = hx + w * (0.08 + (i / 15) * 0.84)
      trs(k, px, hy + sin(i * 2) * h * 0.01, h * 0.03, o === 'jesen' ? '#9aa044' : ['#4f9a3c', '#7cc04c'][i % 2]!, r, 5)
      k.fillStyle = o === 'jesen' ? '#e58a2c' : ['#ff6f8d', '#ffd24a', '#b48af0'][i % 3]!
      if (i % 2) bodka(k, px, hy - h * 0.026, h * 0.008, h * 0.007, 0)
    }
  }
}
