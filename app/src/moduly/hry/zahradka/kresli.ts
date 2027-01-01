// SPDX-License-Identifier: MPL-2.0
// Maľovaná scéna Záhradky: obloha, kopce, domček, kríky, plot, trávnik a záhony. Kreslí sa raz do plátna (pri zmene
// veľkosti, členov alebo dennej doby), hýbu sa len prvky nad ním. Náhoda má pevný zárodok, preto je záhrada vždy tá istá.

import type { obdobie } from '../../../lib/krajina'
import { type Nahoda, nahodaZo } from '../nahoda'
import type { CastDna, Miesto } from './logika'

export type Obdobie = ReturnType<typeof obdobie>
type K = CanvasRenderingContext2D
type Tri = readonly [number, number, number]

const hsl = (h: number, s: number, l: number, a = 1): string => `hsl(${h.toFixed(0)} ${s.toFixed(0)}% ${l.toFixed(0)}% / ${a.toFixed(2)})`
const f = (t: Tri, dl = 0, a = 1): string => hsl(t[0], t[1], t[2] + dl, a)
const medzi = (r: Nahoda, a: number, b: number) => a + r() * (b - a)
const { PI } = Math

const OBLOHA: Record<CastDna, readonly [string, string, string]> = {
  den: ['#58b1ea', '#a5d8f6', '#edf8f3'],
  vecer: ['#5a63ac', '#e58f92', '#ffdf9f'],
  noc: ['#0c1740', '#223872', '#47679c'],
}
/** Tráva, lístie, vzdialené kopce a kvety podľa ročného obdobia. */
const FARBY: Record<Obdobie, { readonly trava: Tri; readonly listie: Tri; readonly kopce: Tri; readonly kvety: readonly Tri[] }> = {
  jar: { trava: [92, 55, 46], listie: [98, 48, 41], kopce: [135, 34, 62], kvety: [[338, 85, 84], [0, 0, 98], [48, 95, 66]] },
  leto: { trava: [96, 48, 41], listie: [112, 42, 33], kopce: [145, 32, 56], kvety: [[0, 0, 98], [2, 82, 62], [45, 95, 62]] },
  jesen: { trava: [84, 44, 44], listie: [32, 78, 48], kopce: [62, 34, 60], kvety: [[24, 88, 55], [44, 90, 58], [8, 74, 50]] },
  zima: { trava: [212, 20, 90], listie: [140, 24, 36], kopce: [196, 32, 78], kvety: [[205, 60, 96], [0, 0, 100], [210, 45, 92]] },
}

function prechod(k: K, y0: number, y1: number, ...farby: readonly string[]): CanvasGradient {
  const g = k.createLinearGradient(0, y0, 0, y1)
  farby.forEach((c, i) => g.addColorStop(i / (farby.length - 1), c))
  return g
}
function ziara(k: K, x: number, y: number, r: number, od: string, do_: string): void {
  const g = k.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, od)
  g.addColorStop(1, do_)
  k.fillStyle = g
  k.fillRect(x - r, y - r, 2 * r, 2 * r)
}
function elipsa(k: K, x: number, y: number, rx: number, ry: number, farba: string | CanvasGradient, otoc = 0): void {
  k.fillStyle = farba
  k.beginPath()
  k.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), otoc, 0, 2 * PI)
  k.fill()
}

// ───────── Obloha ─────────

export function obloha(k: K, w: number, h: number, cast: CastDna): void {
  k.fillStyle = prechod(k, 0, h, ...OBLOHA[cast])
  k.fillRect(0, 0, w, h)
  const r = nahodaZo(11)
  if (cast === 'noc') {
    for (let i = 0; i < Math.min(170, w / 4); i++) {
      const [x, y] = [r() * w, r() ** 1.3 * h * 0.95]
      elipsa(k, x, y, medzi(r, 0.4, 1.3), medzi(r, 0.4, 1.3), hsl(medzi(r, 200, 250), 60, 95, medzi(r, 0.25, 0.95)))
    }
    const [x, y, m] = [w * 0.55, h * 0.3, Math.min(34, h * 0.17)]
    ziara(k, x, y, m * 5, 'rgb(214 228 255 / 0.42)', 'rgb(214 228 255 / 0)')
    const g = k.createRadialGradient(x - m * 0.35, y - m * 0.35, m * 0.1, x, y, m)
    g.addColorStop(0, '#fffdf2')
    g.addColorStop(1, '#e6e2c6')
    elipsa(k, x, y, m, m, g)
    for (const [dx, dy, v] of [[-0.3, 0.1, 0.2], [0.25, -0.3, 0.14], [0.3, 0.35, 0.17], [-0.1, -0.5, 0.1], [-0.35, 0.55, 0.11]] as const) elipsa(k, x + dx * m, y + dy * m, v * m, v * m * 0.92, 'rgb(176 172 146 / 0.38)')
    return
  }
  const [x, y] = cast === 'den' ? [w * 0.55, h * 0.27] : [w * 0.6, h * 0.8]
  const s = Math.min(34, h * 0.16)
  ziara(k, x, y, s * (cast === 'den' ? 5 : 8), cast === 'den' ? 'rgb(255 247 205 / 0.85)' : 'rgb(255 222 150 / 0.8)', 'rgb(255 236 170 / 0)')
  ziara(k, x, y, s * 1.7, 'rgb(255 250 220 / 1)', 'rgb(255 244 190 / 0)')
  elipsa(k, x, y, s * 0.86, s * 0.86, cast === 'den' ? '#fff6c9' : '#fff0b8')
}

/** Nadýchaný oblak na vlastné plátno; pláva samostatne. */
export function oblak(k: K, w: number, h: number, zarodok: number, cast: CastDna): void {
  const r = nahodaZo(zarodok)
  const [svetlo, tien] = { den: ['#ffffff', 'rgb(150 190 222 / 0.55)'], vecer: ['#ffe9dc', 'rgb(190 112 140 / 0.6)'], noc: ['#5d77ab', 'rgb(24 38 84 / 0.6)'] }[cast] as [string, string]
  // Najvyššie obláčiky by inak siahali nad plátno a mali by rovný, odrezaný vrch.
  k.save()
  k.translate(0, h * 0.19)
  k.scale(1, 0.8)
  for (let i = 0; i < 26; i++) {
    const t = r()
    const x = w * (0.14 + 0.72 * t)
    const v = h * (0.13 + 0.2 * Math.sin(PI * t)) * medzi(r, 0.75, 1.25)
    const y = h * 0.74 - Math.sin(PI * t) * h * 0.4 * r() - v * 0.35
    const g = k.createRadialGradient(x - v * 0.25, y - v * 0.35, v * 0.1, x, y, v)
    g.addColorStop(0, svetlo)
    g.addColorStop(0.72, svetlo)
    g.addColorStop(1, `${svetlo}00`)
    elipsa(k, x, y, v, v, g)
  }
  k.restore()
  k.globalCompositeOperation = 'source-atop'
  k.fillStyle = prechod(k, h * 0.3, h * 0.9, 'rgb(255 255 255 / 0)', tien)
  k.fillRect(0, 0, w, h)
  k.globalCompositeOperation = 'source-over'
}

// ───────── Zeleň ─────────

/** Ker alebo koruna: tmavý spodok, svetlé lístie zľava zhora, v ňom kvety. */
function koruna(k: K, r: Nahoda, x: number, y: number, v: number, t: Tri, o: Obdobie, kvety = 0): void {
  for (let i = 0; i < 12; i++) {
    const u = (i / 12) * 2 * PI
    elipsa(k, x + Math.cos(u) * v * 0.52, y + Math.sin(u) * v * 0.4, v * 0.56, v * 0.5, f(t, -13))
  }
  const lupen = Math.max(1.3, v * 0.085)
  for (let i = 0; i < 40 + v * 4.2; i++) {
    const [u, d] = [r() * 2 * PI, Math.sqrt(r())]
    const [dx, dy] = [Math.cos(u) * d * 0.98, Math.sin(u) * d * 0.84]
    const svetlo = -dy * 13 - dx * 7
    elipsa(k, x + dx * v, y + dy * v, lupen * medzi(r, 0.8, 1.7), lupen * medzi(r, 0.5, 1), hsl(t[0] + medzi(r, -9, 9), t[1] + medzi(r, -6, 8), t[2] + svetlo + medzi(r, -5, 6), 0.92), r() * PI)
  }
  for (let i = 0; i < kvety; i++) {
    const [u, d] = [r() * 2 * PI, Math.sqrt(r()) * 0.85]
    kvet(k, x + Math.cos(u) * d * v, y + Math.sin(u) * d * v * 0.8, Math.max(1.6, v * 0.1), FARBY[o].kvety[Math.floor(r() * 3)]!)
  }
  if (o === 'zima')
    for (let i = 0; i < 26; i++) {
      const u = medzi(r, -PI * 0.95, -PI * 0.05)
      const d = medzi(r, 0.55, 0.98)
      elipsa(k, x + Math.cos(u) * d * v, y + Math.sin(u) * d * v * 0.86, v * medzi(r, 0.1, 0.24), v * medzi(r, 0.06, 0.12), hsl(205, 55, medzi(r, 93, 99), 0.92))
    }
}
function kvet(k: K, x: number, y: number, v: number, t: Tri): void {
  for (let i = 0; i < 5; i++) {
    const u = (i / 5) * 2 * PI + x
    elipsa(k, x + Math.cos(u) * v * 0.62, y + Math.sin(u) * v * 0.55, v * 0.5, v * 0.44, f(t, i % 2 ? 0 : -4))
  }
  elipsa(k, x, y, v * 0.36, v * 0.32, t[2] > 90 ? '#ffc93f' : '#fff0b0')
}

function kopce(k: K, w: number, y: number, vyska: number, o: Obdobie): void {
  const { kopce: t, listie } = FARBY[o]
  const r = nahodaZo(5)
  const vlna = (x: number, a: number, b: number, c: number) => Math.sin(x / a + c) * 0.5 + Math.sin(x / b + c * 2.1) * 0.5
  const pas = (od: number, sila: number, a: number, c: number, farby: readonly string[]) => {
    k.fillStyle = prechod(k, y - vyska * (od + sila), y, ...farby)
    k.beginPath()
    k.moveTo(0, y + 2)
    for (let x = 0; x <= w + 8; x += 8) k.lineTo(x, y - vyska * od - vlna(x, a, a * 0.47, c) * vyska * sila)
    k.lineTo(w, y + 2)
    k.fill()
  }
  pas(0.72, 0.24, 170, 1.2, [hsl(t[0] + 58, t[1], Math.min(92, t[2] + 13)), hsl(t[0] + 30, t[1], Math.min(94, t[2] + 21))])
  pas(0.42, 0.2, 120, 4.1, [hsl(t[0] + 22, t[1] + 4, t[2] + 2), hsl(t[0] + 5, t[1] + 4, Math.min(92, t[2] + 13))])
  // Lesík na bližšom hrebeni.
  for (let i = 0; i < w / 11; i++) {
    const x = r() * w
    const zem = y - vyska * 0.4 - vlna(x, 120, 56.4, 4.1) * vyska * 0.2
    const v = vyska * medzi(r, 0.05, 0.1)
    elipsa(k, x, zem - v * 0.5, v, v * 1.05, hsl(o === 'jesen' ? medzi(r, 24, 70) : t[0] + medzi(r, 0, 24), t[1] + 8, t[2] - medzi(r, 5, 14)))
    elipsa(k, x - v * 0.25, zem - v * 0.85, v * 0.6, v * 0.55, hsl(o === 'jesen' ? medzi(r, 28, 64) : t[0] + 8, t[1] + 8, t[2] + (o === 'zima' ? 16 : -1), 0.85))
  }
  pas(0.14, 0.12, 200, 2.4, [f(FARBY[o].trava, 10), f(FARBY[o].trava, 3)])
  for (let i = 0; i < w / 26; i++) koruna(k, r, r() * w, y - vyska * medzi(r, 0.12, 0.24), vyska * medzi(r, 0.1, 0.17), [listie[0] + medzi(r, -8, 10), listie[1], listie[2] + 5], o)
}

function domcek(k: K, x: number, y: number, v: number, o: Obdobie): void {
  const sirka = v * 0.86
  const [lavy, pravy, strop] = [x - sirka / 2, x + sirka / 2, y - v * 0.62]
  k.fillStyle = prechod(k, strop, y, '#d39a5f', '#b47a44')
  k.fillRect(lavy, strop, sirka, y - strop)
  k.beginPath()
  k.moveTo(lavy, strop + 1)
  k.lineTo(x, y - v)
  k.lineTo(pravy, strop + 1)
  k.fill()
  k.strokeStyle = 'rgb(92 52 22 / 0.35)'
  k.lineWidth = Math.max(0.7, v * 0.012)
  for (let i = 1; i < 9; i++) {
    const px = lavy + (sirka * i) / 9
    const hore = strop - (v * 0.38 - Math.abs(px - x) * (0.38 / 0.43))
    k.beginPath()
    k.moveTo(px, hore)
    k.lineTo(px, y)
    k.stroke()
  }
  k.fillStyle = 'rgb(60 30 10 / 0.16)'
  k.fillRect(x + sirka * 0.2, strop, sirka * 0.3, y - strop)
  // Strecha s presahom, hrebeňom a svetlou hranou.
  const strecha = (posun: number, farba: string, hrubka: number) => {
    k.strokeStyle = farba
    k.lineWidth = hrubka
    k.lineJoin = 'round'
    k.lineCap = 'round'
    k.beginPath()
    k.moveTo(lavy - v * 0.1, strop + v * 0.09 + posun)
    k.lineTo(x, y - v - v * 0.02 + posun)
    k.lineTo(pravy + v * 0.1, strop + v * 0.09 + posun)
    k.stroke()
  }
  strecha(v * 0.03, '#7d2f2a', v * 0.13)
  strecha(0, o === 'zima' ? '#f4faff' : '#c9524a', v * 0.09)
  strecha(-v * 0.028, o === 'zima' ? '#ffffff' : '#e4796b', v * 0.022)
  k.fillStyle = '#6f4322'
  k.fillRect(x - sirka * 0.34, y - v * 0.42, sirka * 0.27, v * 0.42)
  k.fillStyle = '#8f5c33'
  k.fillRect(x - sirka * 0.31, y - v * 0.39, sirka * 0.21, v * 0.39)
  elipsa(k, x - sirka * 0.14, y - v * 0.2, v * 0.017, v * 0.017, '#f2cf7a')
  const [ox, oy, os] = oknoDomceka(x, y, v)
  k.fillStyle = '#fff4df'
  k.fillRect(ox - os * 0.62, oy - os * 0.62, os * 1.24, os * 1.24)
  k.fillStyle = '#8cc4dc'
  k.fillRect(ox - os / 2, oy - os / 2, os, os)
  k.fillStyle = '#fff4df'
  k.fillRect(ox - os * 0.05, oy - os / 2, os * 0.1, os)
  k.fillRect(ox - os / 2, oy - os * 0.05, os, os * 0.1)
}
const oknoDomceka = (x: number, y: number, v: number) => [x + v * 0.2, y - v * 0.34, v * 0.2] as const

function plot(k: K, w: number, y: number, v: number, o: Obdobie): void {
  const krok = v * 0.36
  const lat = krok * 0.68
  // Tieň plota na tráve.
  for (let x = -krok; x < w + krok; x += krok) {
    k.fillStyle = 'rgb(30 60 20 / 0.13)'
    k.beginPath()
    k.moveTo(x, y)
    k.lineTo(x + lat, y)
    k.lineTo(x + lat + v * 0.3, y + v * 0.24)
    k.lineTo(x + v * 0.3, y + v * 0.24)
    k.fill()
  }
  for (const p of [0.33, 0.72]) {
    k.fillStyle = prechod(k, y - v * p - v * 0.05, y - v * p + v * 0.06, '#f4ecdc', '#cdbfa6')
    k.fillRect(0, y - v * p - v * 0.05, w, v * 0.11)
  }
  const r = nahodaZo(3)
  for (let x = -krok * 0.4; x < w + krok; x += krok) {
    const hore = y - v * (0.96 + medzi(r, -0.02, 0.03))
    const g = k.createLinearGradient(x, 0, x + lat, 0)
    g.addColorStop(0, '#fffdf7')
    g.addColorStop(0.62, '#f6eedf')
    g.addColorStop(1, '#d5c8b0')
    k.fillStyle = g
    k.beginPath()
    k.moveTo(x, y + v * 0.02)
    k.lineTo(x, hore + lat * 0.55)
    k.quadraticCurveTo(x + lat * 0.08, hore + lat * 0.12, x + lat / 2, hore)
    k.quadraticCurveTo(x + lat * 0.92, hore + lat * 0.12, x + lat, hore + lat * 0.55)
    k.lineTo(x + lat, y + v * 0.02)
    k.fill()
    k.fillStyle = 'rgb(120 96 60 / 0.1)'
    k.fillRect(x + lat * medzi(r, 0.3, 0.5), hore + lat * 0.7, 1, v * medzi(r, 0.4, 0.7))
    for (const p of [0.33, 0.72]) elipsa(k, x + lat / 2, y - v * p, Math.max(0.7, v * 0.016), Math.max(0.7, v * 0.016), '#a8977a')
    if (o === 'zima') {
      elipsa(k, x + lat / 2, hore + lat * 0.13, lat * 0.46, lat * 0.26, '#ffffff')
      elipsa(k, x + lat / 2, hore + lat * 0.25, lat * 0.36, lat * 0.1, 'rgb(190 214 236 / 0.55)')
    }
  }
}

// ───────── Trávnik a záhony ─────────

function travnik(k: K, w: number, y0: number, h: number, o: Obdobie): void {
  const { trava: t, kvety } = FARBY[o]
  const r = nahodaZo(21)
  const vyska = h - y0
  k.fillStyle = prechod(k, y0, h, f(t, 13), f(t, 5), f(t, -3))
  k.fillRect(0, y0, w, vyska)
  // Pokosené pásy sa zbiehajú k plotu.
  const [stred, pasov] = [w * 0.5, 9]
  for (let i = -pasov; i < pasov; i += 2) {
    const x = (n: number, b: number) => stred + n * (w / pasov) * b
    k.fillStyle = f(t, 13, 0.16)
    k.beginPath()
    k.moveTo(x(i, 0.62), y0)
    k.lineTo(x(i + 1, 0.62), y0)
    k.lineTo(x(i + 1, 1.5), h)
    k.lineTo(x(i, 1.5), h)
    k.fill()
  }
  for (let i = 0; i < 16; i++) {
    const [x, y, v] = [r() * w, y0 + r() * vyska, medzi(r, 0.1, 0.26) * w]
    k.save()
    k.translate(x, y)
    k.scale(1, 0.34)
    ziara(k, 0, 0, v, i % 2 ? f([t[0] - 14, t[1] + 14, t[2] + 18], 0, 0.3) : f([t[0] + 12, t[1], t[2] - 10], 0, 0.16), f(t, 0, 0))
    k.restore()
  }
  k.lineCap = 'round'
  const stebiel = Math.min(6500, (w * vyska) / 46)
  for (let i = 0; i < stebiel; i++) {
    const d = i / stebiel
    const [x, y, v] = [r() * w, y0 + d * vyska, 2.4 + 9 * d]
    k.strokeStyle = hsl(t[0] + medzi(r, -14, 12), t[1] + medzi(r, -8, 14), t[2] + medzi(r, -13, 17), 0.5)
    k.lineWidth = 0.6 + d * 1.1
    k.beginPath()
    k.moveTo(x, y)
    k.quadraticCurveTo(x + medzi(r, -1, 1), y - v * 0.6, x + medzi(r, -0.45, 0.45) * v, y - v)
    k.stroke()
  }
  // Sneh: malé záveje, pri krajoch viac než uprostred, a poprašok na tráve.
  if (o === 'zima') {
    for (let i = 0; i < 30; i++) {
      const d = i / 30
      const kraj = r() < 0.75 ? (i % 2 ? r() * 0.2 : 1 - r() * 0.2) : r()
      zavej(k, r, kraj * w, y0 + d * vyska, (13 + 40 * d) * medzi(r, 0.6, 1.25))
    }
    for (let i = 0; i < 700; i++) elipsa(k, r() * w, y0 + r() * vyska, medzi(r, 0.5, 1.4), medzi(r, 0.4, 0.9), hsl(205, 50, 99, 0.85))
  }
  for (let i = 0; i < Math.min(120, w / 6); i++) {
    const d = r()
    const [x, y, v] = [r() * w, y0 + vyska * (0.03 + 0.95 * d), 1.5 + 4 * d]
    if (o === 'zima' && i % 5) continue
    if (o === 'jesen' && i % 3) {
      elipsa(k, x, y, v * 1.5, v * 0.7, hsl(medzi(r, 12, 48), 80, medzi(r, 44, 60)), r() * PI)
      continue
    }
    k.strokeStyle = f(t, -14)
    k.lineWidth = 0.8
    k.beginPath()
    k.moveTo(x, y + v * 1.8)
    k.lineTo(x, y)
    k.stroke()
    kvet(k, x, y, v, kvety[Math.floor(r() ** 1.6 * 3)]!)
  }
}

/** Závej: mäkký modrý tieň a na ňom niekoľko bielych kopčekov. */
function zavej(k: K, r: Nahoda, x: number, y: number, v: number): void {
  const kopcek = (kx: number, ky: number, s: number, plny: string, okraj: string) => {
    k.save()
    k.translate(kx, ky)
    k.scale(1, 0.34)
    const g = k.createRadialGradient(0, 0, 0, 0, 0, s)
    g.addColorStop(0, plny)
    g.addColorStop(0.74, plny)
    g.addColorStop(1, okraj)
    elipsa(k, 0, 0, s, s, g)
    k.restore()
  }
  const kopceky = Array.from({ length: 5 }, () => [x + medzi(r, -1, 1) * v, y + medzi(r, -0.14, 0.14) * v, v * medzi(r, 0.45, 0.95)] as const)
  for (const [kx, ky, s] of kopceky) kopcek(kx + s * 0.05, ky + s * 0.1, s * 1.05, 'rgb(126 160 182 / 0.42)', 'rgb(126 160 182 / 0)')
  for (const [kx, ky, s] of kopceky) kopcek(kx, ky, s, '#f3f9fd', 'rgb(243 249 253 / 0)')
  for (const [kx, ky, s] of kopceky.slice(0, 2)) kopcek(kx - s * 0.15, ky - s * 0.07, s * 0.55, 'rgb(255 255 255 / 0.9)', 'rgb(255 255 255 / 0)')
}

/** Trs trávy, ktorý prekryje spodok kameňov a stĺpikov. */
function trs(k: K, r: Nahoda, x: number, y: number, v: number, t: Tri): void {
  for (let i = 0; i < 9; i++) {
    k.strokeStyle = hsl(t[0] + medzi(r, -10, 10), t[1] + 6, t[2] + medzi(r, -14, 10))
    k.lineWidth = Math.max(0.8, v * 0.12)
    k.beginPath()
    k.moveTo(x + medzi(r, -0.35, 0.35) * v, y)
    k.quadraticCurveTo(x + medzi(r, -0.3, 0.3) * v, y - v * 0.6, x + medzi(r, -0.9, 0.9) * v, y - v * medzi(r, 0.6, 1.15))
    k.stroke()
  }
}

/** Záhon: hlina v obrube z okruhliakov. `x`, `y` je stred, `rx` polovica šírky. */
function zahon(k: K, x: number, y: number, rx: number, o: Obdobie, zarodok: number): void {
  const r = nahodaZo(zarodok)
  const ry = rx * 0.4
  const { trava: t } = FARBY[o]
  k.save()
  k.translate(x, y + ry * 0.35)
  k.scale(1, 0.44)
  ziara(k, 0, 0, rx * 1.42, 'rgb(22 44 12 / 0.55)', 'rgb(22 44 12 / 0)')
  k.restore()
  const kamene = Array.from({ length: 21 }, (_, i) => ({ u: (i / 21) * 2 * PI + medzi(r, -0.05, 0.05), v: medzi(r, 0.85, 1.18), h: medzi(r, 22, 48), l: medzi(r, 62, 78) })).sort((a, b) => Math.sin(a.u) - Math.sin(b.u))
  const kamen = ({ u, v, h, l }: (typeof kamene)[number]) => {
    const [kx, ky] = [x + Math.cos(u) * rx, y + Math.sin(u) * ry]
    const s = rx * 0.158 * v * (1 + Math.sin(u) * 0.16)
    elipsa(k, kx + s * 0.1, ky + s * 0.42, s * 1.04, s * 0.62, 'rgb(30 34 14 / 0.4)')
    const g = k.createRadialGradient(kx - s * 0.35, ky - s * 0.45, s * 0.08, kx, ky, s * 1.05)
    g.addColorStop(0, hsl(h, 20, l + 18))
    g.addColorStop(0.55, hsl(h, 14, l))
    g.addColorStop(1, hsl(h + 12, 16, l - 30))
    elipsa(k, kx, ky, s, s * 0.76, g, Math.cos(u) * 0.12)
    elipsa(k, kx - s * 0.32, ky - s * 0.36, s * 0.26, s * 0.12, 'rgb(255 255 255 / 0.4)', -0.4)
    if (o === 'zima') elipsa(k, kx, ky - s * 0.44, s * 0.74, s * 0.27, 'rgb(250 253 255 / 0.95)')
    else if (r() < 0.3) elipsa(k, kx + s * 0.25, ky + s * 0.3, s * 0.42, s * 0.2, f(t, -6, 0.6))
  }
  kamene.filter((s) => Math.sin(s.u) < 0).forEach(kamen)
  const g = k.createRadialGradient(x, y - ry * 0.3, rx * 0.08, x, y, rx)
  g.addColorStop(0, '#8d5331')
  g.addColorStop(0.7, '#74401f')
  g.addColorStop(1, '#4e2812')
  elipsa(k, x, y, rx * 0.97, ry * 0.95, g)
  // Hrudky: tmavá spodná strana, svetlá horná.
  for (let i = 0; i < 90; i++) {
    const [u, d] = [r() * 2 * PI, Math.sqrt(r()) * 0.88]
    const [hx, hy, s] = [x + Math.cos(u) * d * rx, y + Math.sin(u) * d * ry, rx * medzi(r, 0.028, 0.075)]
    const l = medzi(r, 26, 38)
    elipsa(k, hx, hy + s * 0.22, s, s * 0.56, hsl(20, 55, l - 11, 0.75))
    elipsa(k, hx, hy, s * 0.94, s * 0.48, hsl(21, 52, l, 0.95))
    elipsa(k, hx - s * 0.2, hy - s * 0.13, s * 0.46, s * 0.17, hsl(24, 48, l + 14, 0.6))
  }
  kamene.filter((s) => Math.sin(s.u) >= 0).forEach(kamen)
  for (let i = 0; i < 9; i++) {
    const u = medzi(r, 0.06, 0.94) * PI
    trs(k, r, x + Math.cos(u) * rx * 1.13, y + Math.sin(u) * ry * 1.3 + rx * 0.05, rx * medzi(r, 0.1, 0.17), t)
  }
}

export interface Rozmery {
  /** Kde sa končí obloha a začína trávnik. */
  readonly obzor: number
  /** Výška plota. */
  readonly plot: number
}
export const rozmery = (w: number, h: number): Rozmery => ({ obzor: h * (w > h ? 0.36 : 0.31), plot: Math.min(66, h * 0.085 + 8) })

/** Všetko pod oblohou. Večer a noc sú tá istá záhrada pod farebným svetlom, svietiace okno sa dokreslí nakoniec. */
export function zem(k: K, w: number, h: number, cast: CastDna, o: Obdobie, zahony: readonly { readonly x: number; readonly y: number; readonly rx: number }[]): void {
  const { obzor: y, plot: v } = rozmery(w, h)
  const r = nahodaZo(8)
  const { listie } = FARBY[o]
  const vyska = Math.min(y * 0.62, 210)
  kopce(k, w, y, vyska, o)
  const dom = [Math.max(v * 1.15, w * 0.13), y - v * 0.18, Math.min(v * 2.1, y * 0.5)] as const
  koruna(k, r, dom[0] - dom[2] * 0.62, dom[1] - dom[2] * 0.5, dom[2] * 0.42, listie, o, o === 'zima' ? 0 : 8)
  domcek(k, ...dom, o)
  for (let x = dom[0] + dom[2] * 0.66; x < w + v; x += v * medzi(r, 0.8, 1.7)) {
    const s = v * medzi(r, 0.42, 0.78)
    koruna(k, r, x, y - v * 0.5 - s * 0.35, s, [listie[0] + medzi(r, -10, 12), listie[1] + medzi(r, -4, 8), listie[2] + medzi(r, -4, 6)], o, o === 'zima' ? 0 : Math.round(medzi(r, 0, 11)))
  }
  travnik(k, w, y - 1, h, o)
  plot(k, w, y + v * 0.16, v, o)
  const t = FARBY[o].trava
  for (let x = 0; x < w; x += v * medzi(r, 0.14, 0.5)) trs(k, r, x, y + v * 0.22, v * medzi(r, 0.14, 0.26), t)
  for (const [i, z] of zahony.entries()) zahon(k, z.x, z.y, z.rx, o, 40 + i)
  if (cast === 'den') return
  const svetlo = document.createElement('canvas')
  svetlo.width = k.canvas.width
  svetlo.height = k.canvas.height
  const s = svetlo.getContext('2d')!
  s.drawImage(k.canvas, 0, 0)
  k.globalCompositeOperation = 'multiply'
  k.fillStyle = cast === 'noc' ? (o === 'zima' ? prechod(k, 0, h, '#6a7bab', '#7687b4', '#8093bd') : prechod(k, 0, h, '#6078bd', '#6a83c4', '#7089c6')) : prechod(k, 0, h, '#ffc9a8', '#ffdcb4', '#f1c4b4')
  k.fillRect(0, 0, w, h)
  // Obloha má svoje plátno, preto sa farba nechá len tam, kde je zem.
  k.globalCompositeOperation = 'destination-in'
  k.setTransform(1, 0, 0, 1, 0, 0)
  k.drawImage(svetlo, 0, 0)
  k.setTransform(k.canvas.width / w, 0, 0, k.canvas.height / h, 0, 0)
  k.globalCompositeOperation = 'source-over'
  const [ox, oy, os] = oknoDomceka(...dom)
  k.fillStyle = '#ffd978'
  k.fillRect(ox - os / 2, oy - os / 2, os, os)
  k.fillStyle = '#b77a35'
  k.fillRect(ox - os * 0.05, oy - os / 2, os * 0.1, os)
  k.fillRect(ox - os / 2, oy - os * 0.05, os, os * 0.1)
  k.globalCompositeOperation = 'lighter'
  ziara(k, ox, oy, os * 3.4, `rgb(255 190 90 / ${cast === 'noc' ? 0.5 : 0.26})`, 'rgb(255 170 60 / 0)')
  k.globalCompositeOperation = 'source-over'
}

/** Konár z horného rohu; hojdá sa samostatne. */
export function konar(k: K, w: number, h: number, cast: CastDna, o: Obdobie): void {
  const r = nahodaZo(17)
  const bod = (t: number): readonly [number, number] => [w * (1.02 - 0.86 * t), h * (0.02 + 0.42 * t + 0.14 * Math.sin(t * 3))]
  k.lineCap = 'round'
  for (const [posun, farba] of [[1.4, '#5b3a21'], [0, '#83583a']] as const)
    for (let i = 0; i < 20; i++) {
      k.strokeStyle = farba
      k.lineWidth = Math.max(1.4, h * 0.062 * (1 - i / 21))
      k.beginPath()
      k.moveTo(bod(i / 20)[0], bod(i / 20)[1] + posun)
      k.lineTo(bod((i + 1) / 20)[0], bod((i + 1) / 20)[1] + posun)
      k.stroke()
    }
  const { listie: t, kvety } = FARBY[o]
  for (let i = 0; i < (o === 'zima' ? 26 : 96); i++) {
    const p = r() ** 0.75
    const [x, y] = bod(p)
    // Lístie visí v chumáčoch, medzi nimi vidno konár.
    const chumac = Math.round(p * 6) / 6 - p
    const [lx, ly, v] = [x + (medzi(r, -0.09, 0.09) - chumac * 0.5) * w, y + medzi(r, -0.08, 0.26 - 0.1 * p) * h, h * medzi(r, 0.042, 0.07)]
    if (o === 'zima') elipsa(k, x, y - h * 0.03 * (1 - p), v * 1.2, v * 0.42, hsl(205, 50, medzi(r, 94, 100)), -0.35)
    else if (o === 'jar' && i % 3 === 0) kvet(k, lx, ly, v * 0.82, kvety[r() < 0.75 ? 0 : 1]!)
    else {
      const u = medzi(r, 0.5, 2.4)
      elipsa(k, lx, ly, v * 1.15, v * 0.46, hsl(t[0] + medzi(r, -10, 14), t[1] + 6, t[2] + medzi(r, -7, 15)), u)
      elipsa(k, lx - v * 0.1, ly - v * 0.06, v * 0.8, v * 0.1, hsl(t[0], t[1], t[2] + 22, 0.5), u)
    }
  }
  if (cast === 'den') return
  k.globalCompositeOperation = 'source-atop'
  k.fillStyle = cast === 'noc' ? 'rgb(22 34 86 / 0.62)' : 'rgb(196 96 84 / 0.24)'
  k.fillRect(0, 0, w, h)
  k.globalCompositeOperation = 'source-over'
}
