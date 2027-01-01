// SPDX-License-Identifier: MPL-2.0
// Spoločná stavba vtákov: telo ako rad gúľ na krivke, farebné polia, tieňovanie podľa oblosti a na koniec stovky pierok, ktoré
// preberú farbu miesta, kde rastú. Krídlo a chvost sú zložené z jednotlivých pier. Všetko je v jednotkách plochy 240 × 240,
// vták sa pozerá doľava a svetlo ide zľava hore.

import { nahodaZo, type Nahoda } from '../nahoda'

export type K = CanvasRenderingContext2D
export type Bod = readonly [number, number]
/** Stred a polomer. Poradie ide od hlavy k chvostu. */
export type Gula = readonly [number, number, number]
export const PLOCHA = 240
const TAU = Math.PI * 2

type Rgb = readonly [number, number, number]
const rgb = (h: string): Rgb => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
/** Svetlejšia (+) alebo tmavšia (−) farba; `d` je od −1 po 1. */
export function ton(h: string, d: number, a = 1): string {
  const [r, g, b] = rgb(h).map((x) => Math.round(d > 0 ? x + (255 - x) * d : x * (1 + d)))
  return `rgba(${r},${g},${b},${a})`
}

/** Hustý rad gúľ po hladkej krivke (Catmull-Rom). */
export function zahusti(g: readonly Gula[], krok = 12): Gula[] {
  if (g.length < 2) return [...g]
  const von: Gula[] = []
  for (let i = 0; i < g.length - 1; i++) {
    const [a, b, c, d] = [g[Math.max(0, i - 1)]!, g[i]!, g[i + 1]!, g[Math.min(g.length - 1, i + 2)]!]
    for (let k = 0; k < krok; k++) {
      const t = k / krok
      const s = (j: 0 | 1 | 2) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)
      von.push([s(0), s(1), Math.max(0.5, s(2))])
    }
  }
  von.push(g.at(-1)!)
  return von
}
/** Obrys tela: všetky gule naraz, bez spojov. */
export function obrys(g: readonly Gula[], mensie = 0, dx = 0, dy = 0): Path2D {
  const p = new Path2D()
  for (const [x, y, r] of g) {
    const q = r - mensie
    if (q <= 0) continue
    p.moveTo(x + dx + q, y + dy)
    p.arc(x + dx, y + dy, q, 0, TAU)
  }
  return p
}
/** Hladký uzavretý tvar cez body. */
export function tvar(b: readonly Bod[], zavri = true): Path2D {
  const p = new Path2D()
  const n = b.length
  const v = (i: number): Bod => (zavri ? b[(i + n) % n]! : b[Math.max(0, Math.min(n - 1, i))]!)
  p.moveTo(...b[0]!)
  for (let i = 0; i < (zavri ? n : n - 1); i++) {
    const [a, c, d, e] = [v(i - 1), v(i), v(i + 1), v(i + 2)]
    p.bezierCurveTo(c[0] + (d[0] - a[0]) / 6, c[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - c[0]) / 6, d[1] - (e[1] - c[1]) / 6, d[0], d[1])
  }
  if (zavri) p.closePath()
  return p
}

/** Priehľadný list, na ktorý sa maľuje jedna časť vtáka. */
export class List {
  readonly c: HTMLCanvasElement
  readonly k: K
  constructor(readonly m: number, readonly okraj = 0) {
    this.c = document.createElement('canvas')
    this.c.width = this.c.height = Math.max(8, Math.round((PLOCHA + okraj * 2) * m))
    this.k = this.c.getContext('2d')!
    this.k.scale(m, m)
    this.k.translate(okraj, okraj)
  }
  /** Len tam, kde už niečo je. */
  vnutri(co: () => void): void {
    this.k.save()
    this.k.globalCompositeOperation = 'source-atop'
    co()
    this.k.restore()
  }
  na(k: K): void {
    k.drawImage(this.c, -this.okraj, -this.okraj, PLOCHA + this.okraj * 2, PLOCHA + this.okraj * 2)
  }
}

/** Farebné pole s mäkkým okrajom. */
export interface Pole {
  readonly b: readonly Bod[]
  readonly f: string
  readonly m?: number
  /** Otvorená čiara tejto hrúbky namiesto plochy. */
  readonly s?: number
  readonly a?: number
}
export function pole(k: K, p: Pole, mier: number): void {
  k.save()
  k.globalAlpha = p.a ?? 1
  if (p.m) {
    k.shadowColor = p.f
    k.shadowBlur = p.m * mier
  }
  const t = tvar(p.b, p.s === undefined)
  if (p.s === undefined) {
    k.fillStyle = p.f
    k.fill(t)
  } else {
    k.strokeStyle = p.f
    k.lineWidth = p.s
    k.lineCap = k.lineJoin = 'round'
    k.stroke(t)
  }
  k.restore()
}

/**
 * Oblosť: tieň na odvrátenej strane a svetlo zľava hore. Hlava dostane do `g` aj kus tela a maľuje sa len do svojho obrysu
 * `len`; na krku tak nevznikne hrana.
 */
export function oblost(l: List, g: readonly Gula[], sila = 1, tien = '160,134,122', len: readonly Gula[] = g): void {
  const r = Math.max(...len.map((x) => x[2]))
  const t = new List(l.m, l.okraj)
  t.k.fillStyle = `rgba(${tien},${sila})`
  t.k.fill(obrys(len))
  t.k.globalCompositeOperation = 'destination-out'
  t.k.fillStyle = 'rgba(0,0,0,0.2)'
  for (let i = 0; i < 9; i++) t.k.fill(obrys(g, r * 0.07 * i, -r * 0.055 * i, -r * 0.075 * i))
  // Násobením ostanú farby v tieni sýte; žltá by inak zosivela.
  l.k.save()
  l.k.globalCompositeOperation = 'multiply'
  t.na(l.k)
  l.k.restore()
  l.vnutri(() => {
    l.k.fillStyle = `rgba(255,250,232,${(len === g ? 0.06 : 0.045) * sila})`
    for (let i = 4; i < 11; i++) l.k.fill(obrys(len.slice(0, Math.ceil(len.length * 0.8)), r * 0.085 * i, -r * 0.05 * i, -r * 0.066 * i))
  })
}

export interface Pierka {
  readonly n: number
  readonly d: number
  readonly s: number
  /** Ako veľmi sa pierka líšia farbou. */
  readonly rozdiel?: number
  /** Ako veľmi trčia von. */
  readonly von?: number
}
/** Pierka rastú od chvosta k hlave, aby sa prekrývali ako naozaj, a berú farbu miesta, kde začínajú. */
export function pierka(l: List, g: readonly Gula[], p: Pierka, n: Nahoda, krk = 0): void {
  const { width: w, height: h } = l.c
  const px = l.k.getImageData(0, 0, w, h).data
  const vahy: number[] = []
  let spolu = 0
  for (const x of g) vahy.push((spolu += x[2]))
  const miesta: { i: number; u: number; r: number }[] = []
  for (let j = 0; j < p.n; j++) {
    const v = n() * spolu
    miesta.push({ i: vahy.findIndex((x) => x >= v), u: n() * TAU, r: Math.sqrt(n()) * 1.01 })
  }
  miesta.sort((a, b) => b.i - a.i)
  const { k } = l
  k.save()
  const orez = obrys(g, -1.3)
  // Na krku pierka prečnievajú cez hruď.
  if (krk) orez.addPath(obrys(g.slice(-7), -krk))
  k.clip(orez)
  k.lineCap = 'round'
  for (const { i, u, r } of miesta) {
    const [cx, cy, cr] = g[i]!
    const [x, y] = [cx + Math.cos(u) * r * cr, cy + Math.sin(u) * r * cr]
    const o = (Math.round((y + l.okraj) * l.m) * w + Math.round((x + l.okraj) * l.m)) * 4
    if (!(px[o + 3]! > 200)) continue
    const [a, b] = [g[Math.max(0, i - 2)]!, g[Math.min(g.length - 1, i + 2)]!]
    const s = Math.atan2(b[1] - a[1], b[0] - a[0])
    const od = Math.atan2(y - cy, x - cx)
    const smer = s + Math.sin(od - s) * r * (p.von ?? 0.2) + (n() - 0.5) * 0.35
    const d = p.d * (0.7 + n() * 0.6)
    const j = (n() - 0.42) * (p.rozdiel ?? 0.2)
    const f = [px[o]!, px[o + 1]!, px[o + 2]!].map((q) => Math.round(j > 0 ? q + (255 - q) * j * 0.8 : q * (1 + j)))
    const [dx, dy] = [Math.cos(smer) * d, Math.sin(smer) * d]
    const ohyb = (n() - 0.5) * d * 0.24
    k.beginPath()
    k.moveTo(x, y + p.s * 0.45)
    k.quadraticCurveTo(x + dx * 0.5 - dy * 0.1, y + dy * 0.5 + ohyb + p.s * 0.45, x + dx, y + dy + p.s * 0.45)
    k.strokeStyle = `rgba(${f.map((q) => Math.round(q * 0.72)).join()},${Math.min(...f) > 190 ? 0.13 : 0.32})`
    k.lineWidth = p.s
    k.stroke()
    k.beginPath()
    k.moveTo(x, y)
    k.quadraticCurveTo(x + dx * 0.5 - dy * 0.1, y + dy * 0.5 + ohyb, x + dx * 0.94, y + dy * 0.94)
    k.strokeStyle = `rgba(${f.join()},0.82)`
    k.lineWidth = p.s * (0.7 + n() * 0.4)
    k.stroke()
  }
  k.restore()
}

/** Jedno pero od koreňa `a` po špičku `b`. */
export function pero(k: K, a: Bod, b: Bod, s: number, f: string, lem?: string, ostre = 0.5, sirkaLemu = 1, hrot?: string): void {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const d = Math.hypot(dx, dy) || 1
  k.save()
  k.translate(a[0], a[1])
  k.rotate(Math.atan2(dy, dx))
  const t = new Path2D()
  const h = s / 2
  t.moveTo(0, -h * 0.3)
  t.bezierCurveTo(d * 0.2, -h * 1.05, d * 0.62, -h * 1.1, d * (1 - ostre * 0.3), -h * 0.72)
  t.quadraticCurveTo(d * 1.0, -h * (0.62 - ostre * 0.5), d, 0)
  t.quadraticCurveTo(d * 0.99, h * 0.8, d * (1 - ostre * 0.24), h * 0.86)
  t.bezierCurveTo(d * 0.6, h * 1.1, d * 0.2, h, 0, h * 0.3)
  t.closePath()
  k.save()
  k.translate(d * 0.008 + 0.4, s * 0.16)
  k.fillStyle = 'rgba(20,12,24,0.28)'
  k.fill(t)
  k.restore()
  const g = k.createLinearGradient(0, -h, 0, h)
  g.addColorStop(0, ton(f, 0.16))
  g.addColorStop(0.45, f)
  g.addColorStop(1, ton(f, -0.2))
  k.fillStyle = g
  k.fill(t)
  k.clip(t)
  if (hrot) {
    const q = k.createLinearGradient(d * 0.52, 0, d * 0.7, 0)
    q.addColorStop(0, ton(hrot, 0, 0))
    q.addColorStop(1, hrot)
    k.fillStyle = q
    k.fillRect(0, -s, d * 1.1, s * 2)
  }
  if (lem) {
    k.strokeStyle = lem
    k.lineWidth = sirkaLemu * 2
    k.beginPath()
    k.moveTo(d * 0.2, h * 1.02)
    k.bezierCurveTo(d * 0.6, h * 1.1, d * 0.8, h * 0.98, d * (1 - ostre * 0.24), h * 0.86)
    k.quadraticCurveTo(d * 0.99, h * 0.8, d, 0)
    k.quadraticCurveTo(d, -h * 0.3, d * (1 - ostre * 0.2), -h * 0.7)
    k.stroke()
  }
  k.strokeStyle = ton(f, -0.42, 0.55)
  k.lineWidth = Math.max(0.35, s * 0.055)
  k.beginPath()
  k.moveTo(0, 0)
  k.quadraticCurveTo(d * 0.5, -h * 0.16, d * 0.97, 0)
  k.stroke()
  k.restore()
}

export interface Kridlo {
  /** Plece a špička zloženého krídla. */
  readonly a: Bod
  readonly b: Bod
  /** Hĺbka krídla kolmo na spojnicu. */
  readonly h: number
  readonly kryt: string
  readonly velke?: string
  readonly letky: string
  readonly hroty?: string
  readonly lem: string
  readonly lemHrotov?: string
  readonly pas1?: string
  readonly pas2?: string
  /** O koľko špičky letiek vyčnievajú. */
  readonly vycnieva?: number
  readonly hrubkaLemu?: number
  /** Dokreslenie v súradniciach krídla: x od 0 po dĺžku, y od hora nadol. */
  readonly navyse?: (k: K, dlzka: number, h: number) => void
  readonly pierka?: number
}
/** Zložené krídlo: ručné letky, lakťové letky, tri rady krycích pier a plece. */
export function kridlo(l: List, w: Kridlo, n: Nahoda): void {
  const s = new List(l.m, l.okraj)
  const k = s.k
  const [dx, dy] = [w.b[0] - w.a[0], w.b[1] - w.a[1]]
  const L = Math.hypot(dx, dy)
  const { h } = w
  const v = w.vycnieva ?? 1
  const lem = w.hrubkaLemu ?? 0.9
  k.save()
  k.translate(w.a[0], w.a[1])
  k.rotate(Math.atan2(dy, dx))
  const hroty = w.hroty ?? w.letky
  for (let i = 0; i < 7; i++) pero(k, [L * 0.3, h * (0.34 + i * 0.07)], [L * (1 - i * 0.052 * v), h * (0.1 + i * 0.1)], h * 0.27, hroty, w.lemHrotov ?? ton(hroty, 0.25), 1, lem * 0.7)
  for (let i = 0; i < 6; i++) pero(k, [L * (0.2 + i * 0.01), h * (0.46 - i * 0.07)], [L * (0.79 - i * 0.07), h * (0.5 - i * 0.115)], h * 0.28, ton2(w.letky, i * 0.02), w.lem, 0.6, lem)
  const velke = w.velke ?? w.letky
  for (let i = 0; i < 8; i++) pero(k, [L * 0.16, h * (0.78 - i * 0.1)], [L * (0.46 - Math.abs(i - 3) * 0.008), h * (0.83 - i * 0.125)], h * 0.24, velke, w.pas2 ? undefined : w.lem, 0.3, lem, w.pas2)
  for (let i = 0; i < 8; i++) pero(k, [L * 0.06, h * (0.72 - i * 0.09)], [L * (0.31 - Math.abs(i - 3) * 0.008), h * (0.82 - i * 0.12)], h * 0.22, w.kryt, w.pas1 ? undefined : ton(w.kryt, 0.16), 0.2, lem * 0.7, w.pas1)
  const plece: Gula[] = [[L * 0.03, h * 0.34, h * 0.3], [L * 0.1, h * 0.33, h * 0.42], [L * 0.17, h * 0.3, h * 0.34]]
  k.fillStyle = w.kryt
  k.fill(obrys(zahusti(plece, 6)))
  k.restore()
  const otoc = ([x, y, r]: Gula): Gula => [w.a[0] + (x * dx - y * dy) / L, w.a[1] + (x * dy + y * dx) / L, r]
  pierka(s, zahusti(plece, 6).map(otoc), { n: w.pierka ?? 90, d: h * 0.17, s: h * 0.06, rozdiel: 0.24, von: 0.1 }, n)
  if (w.navyse) s.vnutri(() => {
    k.translate(w.a[0], w.a[1])
    k.rotate(Math.atan2(dy, dx))
    w.navyse!(k, L, h)
  })
  s.vnutri(() => {
    k.translate(w.a[0], w.a[1])
    k.rotate(Math.atan2(dy, dx))
    const g = k.createLinearGradient(0, -h * 0.2, 0, h)
    g.addColorStop(0, 'rgba(255,250,230,0.22)')
    g.addColorStop(0.4, 'rgba(255,250,230,0)')
    g.addColorStop(1, 'rgba(30,16,40,0.34)')
    k.fillStyle = g
    k.fillRect(-L, -h * 2, L * 3, h * 5)
  })
  l.k.save()
  l.k.shadowColor = 'rgba(30,16,30,0.5)'
  l.k.shadowBlur = h * 0.16 * l.m
  l.k.shadowOffsetY = h * 0.06 * l.m
  s.na(l.k)
  l.k.restore()
}
const ton2 = (h: string, d: number): string => {
  const c = rgb(h).map((x) => Math.round(x + (255 - x) * d).toString(16).padStart(2, '0'))
  return `#${c.join('')}`
}

export interface Chvost {
  readonly a: Bod
  /** Uhol v stupňoch; 0 je doprava, kladný dolu. */
  readonly u: number
  readonly d: number
  /** Šírka na konci a pri koreni. */
  readonly s: number
  readonly k?: number
  readonly f: string
  readonly lem?: string
  /** Farba krajných pier. */
  readonly kraj?: string
  /** Krajné perá kratšie (stupňovitý) alebo dlhšie (vidlicový). */
  readonly vidlica?: number
  readonly n?: number
  readonly konce?: string
  readonly navyse?: (k: K, d: number, s: number) => void
}
export function chvost(l: List, c: Chvost): void {
  const s = new List(l.m, l.okraj)
  const k = s.k
  const n = c.n ?? 7
  k.save()
  k.translate(...c.a)
  k.rotate((c.u / 180) * Math.PI)
  const koren = c.k ?? c.s * 0.5
  const poradie = Array.from({ length: n }, (_, i) => (i / (n - 1)) * 2 - 1).sort((a, b) => Math.abs(b) - Math.abs(a))
  for (const q of poradie) {
    const d = c.d * (1 + (c.vidlica ?? 0) * Math.abs(q) ** 1.6)
    pero(k, [0, (q * koren) / 2], [d, (q * c.s) / 2], (c.s / n) * 1.9, Math.abs(q) > 0.72 && c.kraj ? c.kraj : c.f, c.lem, 0.45, 0.8)
  }
  if (c.navyse || c.konce) s.vnutri(() => {
    if (c.konce) {
      k.fillStyle = c.konce
      k.fillRect(c.d * 0.9, -c.s, c.d, c.s * 2)
    }
    c.navyse?.(k, c.d, c.s)
  })
  s.vnutri(() => {
    const g = k.createLinearGradient(0, 0, c.d * 0.5, 0)
    g.addColorStop(0, 'rgba(24,12,30,0.42)')
    g.addColorStop(1, 'rgba(24,12,30,0)')
    k.fillStyle = g
    k.fillRect(-20, -c.s, c.d * 2, c.s * 2)
  })
  k.restore()
  s.na(l.k)
}

export type TypZobaka = 'kuzel' | 'tenky' | 'dlato' | 'dyka' | 'hak' | 'plochy' | 'labut' | 'krivy' | 'kratky' | 'kukucka' | 'drozd' | 'pinzeta'
/** Obrysy hornej a dolnej čeľuste: [dopredu, kolmo], dĺžka 1, výška pri koreni 1. */
const ZOBAKY: Readonly<Record<TypZobaka, readonly [readonly Bod[], readonly Bod[]]>> = {
  kuzel: [[[-0.1, -0.52], [0.3, -0.44], [0.72, -0.18], [1, 0.1], [0.5, 0.1], [-0.05, 0.16]], [[-0.1, 0.1], [0.5, 0.08], [0.92, 0.12], [0.55, 0.4], [0.2, 0.5], [-0.1, 0.46]]],
  tenky: [[[-0.1, -0.5], [0.3, -0.34], [0.7, -0.14], [1, 0.12], [0.5, 0.06], [-0.05, 0.08]], [[-0.1, 0.06], [0.5, 0.06], [0.94, 0.14], [0.5, 0.3], [-0.1, 0.44]]],
  pinzeta: [[[-0.1, -0.5], [0.4, -0.3], [1, 0.02], [0.5, 0.04], [-0.05, 0.04]], [[-0.1, 0.02], [0.5, 0.02], [0.97, 0.04], [0.5, 0.26], [-0.1, 0.46]]],
  drozd: [[[-0.1, -0.5], [0.35, -0.42], [0.75, -0.2], [1, 0.16], [0.5, 0.06], [-0.05, 0.06]], [[-0.1, 0.04], [0.5, 0.05], [0.93, 0.16], [0.5, 0.38], [-0.1, 0.46]]],
  dlato: [[[-0.1, -0.52], [0.4, -0.38], [0.94, -0.12], [1, 0.04], [0.5, 0.04], [-0.05, 0.04]], [[-0.1, 0.02], [0.5, 0.03], [0.98, 0.05], [0.5, 0.34], [-0.1, 0.5]]],
  dyka: [[[-0.06, -0.5], [0.3, -0.36], [0.7, -0.16], [1, 0.03], [0.5, 0.03], [-0.05, 0.03]], [[-0.06, 0.02], [0.5, 0.03], [0.98, 0.05], [0.6, 0.26], [0.2, 0.44], [-0.06, 0.5]]],
  hak: [[[-0.16, -0.46], [0.3, -0.56], [0.74, -0.36], [1, 0.16], [0.97, 0.72], [0.8, 0.3], [0.5, 0.14], [-0.1, 0.16]], [[-0.14, 0.1], [0.4, 0.14], [0.74, 0.26], [0.6, 0.48], [0.2, 0.5], [-0.14, 0.42]]],
  plochy: [[[-0.1, -0.6], [0.16, -0.5], [0.42, -0.2], [0.72, -0.1], [0.94, -0.12], [1.04, 0.1], [0.98, 0.32], [0.84, 0.36], [0.5, 0.22], [-0.05, 0.16]], [[-0.06, 0.1], [0.5, 0.2], [0.9, 0.34], [0.6, 0.5], [0.1, 0.44]]],
  labut: [[[-0.1, -0.5], [0.3, -0.34], [0.7, -0.14], [1, 0.1], [0.96, 0.3], [0.5, 0.2], [-0.05, 0.3]], [[-0.06, 0.22], [0.5, 0.18], [0.92, 0.28], [0.5, 0.42], [-0.06, 0.5]]],
  krivy: [[[-0.1, -0.5], [0.35, -0.5], [0.76, -0.28], [1, 0.16], [0.5, 0.08], [-0.05, 0.08]], [[-0.1, 0.06], [0.5, 0.07], [0.92, 0.16], [0.5, 0.42], [-0.1, 0.48]]],
  kukucka: [[[-0.1, -0.44], [0.4, -0.38], [0.8, -0.16], [1, 0.2], [0.5, 0.06], [-0.05, 0.06]], [[-0.1, 0.04], [0.5, 0.05], [0.92, 0.2], [0.5, 0.34], [-0.1, 0.42]]],
  kratky: [[[-0.3, -0.4], [0.3, -0.4], [0.8, -0.1], [1, 0.2], [0.4, 0.1], [-0.4, 0.24]], [[-0.4, 0.2], [0.4, 0.1], [0.94, 0.2], [0.4, 0.42], [-0.3, 0.44]]],
}
export interface Zobak {
  readonly t: TypZobaka
  /** Koreň zobáka a smer v stupňoch (180 je doľava). */
  readonly a: Bod
  readonly u?: number
  readonly d: number
  readonly v: number
  readonly f: string
  readonly f2?: string
  /** Tmavý koniec. */
  readonly hrot?: string
  /** Žltá koža pri koreni zobáka dravcov. */
  readonly koza?: string
}
export function zobak(k: K, z: Zobak): void {
  k.save()
  k.translate(...z.a)
  // V pôvodnej polohe smeruje doprava; preklopením ostane chrbát zobáka hore.
  k.rotate(((z.u ?? 0) / 180) * Math.PI)
  k.scale(-1, 1)
  const [hore, dole] = ZOBAKY[z.t].map((c) => tvar(c.map(([x, y]): Bod => [x * z.d, y * z.v]))) as [Path2D, Path2D]
  const diel = (p: Path2D, f: string, svetlo: boolean) => {
    const g = k.createLinearGradient(0, -z.v * 0.55, 0, z.v * 0.55)
    g.addColorStop(0, ton(f, svetlo ? 0.34 : 0.05))
    g.addColorStop(0.5, f)
    g.addColorStop(1, ton(f, -0.34))
    k.fillStyle = g
    k.fill(p)
    k.strokeStyle = ton(f, -0.55, 0.55)
    k.lineWidth = Math.max(0.35, z.v * 0.035)
    k.stroke(p)
    if (!z.hrot) return
    k.save()
    k.clip(p)
    const q = k.createLinearGradient(z.d * 0.5, 0, z.d * 0.9, 0)
    q.addColorStop(0, `${z.hrot}00`)
    q.addColorStop(1, z.hrot)
    k.fillStyle = q
    k.fillRect(0, -z.v, z.d * 1.2, z.v * 2)
    k.restore()
  }
  diel(dole, z.f2 ?? z.f, false)
  diel(hore, z.f, true)
  if (z.koza) {
    k.save()
    k.clip(hore)
    k.fillStyle = z.koza
    k.beginPath()
    k.ellipse(-z.d * 0.02, -z.v * 0.2, z.d * 0.34, z.v * 0.62, 0.1, 0, TAU)
    k.fill()
    k.fillStyle = 'rgba(255,255,255,0.3)'
    k.beginPath()
    k.ellipse(z.d * 0.04, -z.v * 0.4, z.d * 0.2, z.v * 0.1, 0.1, 0, TAU)
    k.fill()
    k.fillStyle = '#4b3417'
    k.beginPath()
    k.ellipse(z.d * 0.19, -z.v * 0.2, z.d * 0.045, z.v * 0.075, 0.4, 0, TAU)
    k.fill()
    k.restore()
    k.strokeStyle = z.koza
    k.lineWidth = z.v * 0.13
    k.lineCap = 'round'
    k.beginPath()
    k.moveTo(z.d * 0.3, z.v * 0.16)
    k.quadraticCurveTo(0, z.v * 0.14, -z.d * 0.34, z.v * 0.3)
    k.stroke()
  }
  k.restore()
}
export interface Oko {
  readonly a: Bod
  readonly r: number
  readonly duha?: string
  /** Krúžok okolo oka. */
  readonly kruh?: string
  /** Prísny pohľad dravcov: tieň nad okom. */
  readonly obocie?: string
}
export function oko(k: K, o: Oko): void {
  const [x, y] = o.a
  const kruh = (r: number, f: string | CanvasGradient, dx = 0, dy = 0) => {
    k.beginPath()
    k.arc(x + dx, y + dy, r, 0, TAU)
    k.fillStyle = f
    k.fill()
  }
  kruh(o.r * 1.34, o.kruh ?? 'rgba(20,12,16,0.34)')
  kruh(o.r * 1.08, '#120c10')
  if (o.duha) {
    const g = k.createRadialGradient(x + o.r * 0.2, y + o.r * 0.3, 0, x, y, o.r)
    g.addColorStop(0, ton(o.duha, 0.35))
    g.addColorStop(0.7, o.duha)
    g.addColorStop(1, ton(o.duha, -0.4))
    kruh(o.r * 0.96, g)
    kruh(o.r * 0.52, '#0b070a')
  } else {
    const g = k.createRadialGradient(x + o.r * 0.25, y + o.r * 0.35, 0, x, y, o.r)
    g.addColorStop(0, '#5a3a28')
    g.addColorStop(1, '#140c0e')
    kruh(o.r * 0.94, g)
  }
  kruh(o.r * 0.29, 'rgba(255,255,255,0.96)', -o.r * 0.32, -o.r * 0.36)
  kruh(o.r * 0.13, 'rgba(255,255,255,0.6)', o.r * 0.34, o.r * 0.4)
  if (o.obocie) {
    k.beginPath()
    k.moveTo(x - o.r * 1.75, y - o.r * 0.1)
    k.quadraticCurveTo(x - o.r * 0.2, y - o.r * 1.5, x + o.r * 1.7, y - o.r * 1.0)
    k.strokeStyle = o.obocie
    k.lineWidth = o.r * 0.5
    k.lineCap = 'round'
    k.stroke()
  }
}

export type TypNohy = 'konar' | 'brod' | 'splh' | 'plav' | 'pazur' | 'mala'
export interface Noha {
  readonly t: TypNohy
  /** Kde vychádza z peria, kĺb a chodidlo. */
  readonly a: Bod
  readonly z?: Bod
  readonly b: Bod
  readonly s: number
  readonly f: string
  /** Operené stehno. */
  readonly stehno?: readonly [string, number]
  /** Vzdialenejšia noha je tmavšia. */
  readonly vzadu?: boolean
}
export function noha(k: K, o: Noha): void {
  const f = o.vzadu ? ton2tmav(o.f) : o.f
  const ciara = (b: readonly Bod[], s: number) => {
    const t = tvar(b, false)
    k.lineCap = k.lineJoin = 'round'
    k.strokeStyle = ton(f, -0.5)
    k.lineWidth = s * 1.3
    k.stroke(t)
    k.strokeStyle = f
    k.lineWidth = s
    k.stroke(t)
    k.save()
    k.translate(-s * 0.2, -s * 0.12)
    k.strokeStyle = ton(f, 0.36, 0.75)
    k.lineWidth = s * 0.3
    k.stroke(t)
    k.restore()
  }
  const [x, y] = o.b
  const { s } = o
  const pazur = (px: number, py: number, u: number, d: number) => {
    k.save()
    k.translate(px, py)
    k.rotate(u)
    k.fillStyle = '#241b1a'
    k.beginPath()
    k.moveTo(-d * 0.1, -s * 0.34)
    k.quadraticCurveTo(d * 0.8, -s * 0.5, d, s * 0.7)
    k.quadraticCurveTo(d * 0.5, s * 0.1, -d * 0.1, s * 0.34)
    k.fill()
    k.restore()
  }
  if (o.t === 'plav') {
    k.beginPath()
    k.moveTo(x + s, y - s)
    k.lineTo(x - s * 6.4, y + s * 0.2)
    k.quadraticCurveTo(x - s * 5, y + s * 1.2, x - s * 4.2, y + s * 1.9)
    k.quadraticCurveTo(x - s * 2.6, y + s * 1.4, x - s * 1, y + s * 2.2)
    k.closePath()
    k.fillStyle = ton(f, -0.12)
    k.fill()
    for (const [a, b] of [[-6.4, 0.2], [-4.2, 1.9], [-1, 2.2]] as const) ciara([[x, y], [x + a * s, y + b * s]], s * 0.6)
  }
  ciara(o.z ? [o.a, o.z, o.b] : [o.a, o.b], s)
  if (o.z) {
    k.beginPath()
    k.arc(o.z[0], o.z[1], s * 0.8, 0, TAU)
    k.fillStyle = f
    k.fill()
  }
  if (o.t === 'konar' || o.t === 'mala') {
    const d = o.t === 'mala' ? 3 : 4.4
    for (const [q, z] of [[1, 0.5], [0.72, 1], [0.3, 1.2]] as const) {
      ciara([[x, y], [x - d * s * q * 0.6, y - s * 0.3 + z * s * 0.4], [x - d * s * q, y + z * s]], s * 0.72)
      pazur(x - d * s * q, y + z * s, Math.PI * 0.72, s * 1.3)
    }
    ciara([[x, y], [x + s * 1.6, y + s * 0.2], [x + s * 2.3, y + s * 1.2]], s * 0.72)
    pazur(x + s * 2.3, y + s * 1.2, Math.PI * 0.4, s * 1.3)
  } else if (o.t === 'brod') {
    for (const [a, b] of [[-6.2, 0.6], [-4.6, 1.9], [-1.8, 2.5], [3.4, 0.9]] as const) ciara([[x, y], [x + a * s * 0.5, y + b * s * 0.3], [x + a * s, y + b * s]], s * 0.62)
  } else if (o.t === 'splh') {
    // Dva prsty hore, dva dolu: tak sa drží kmeňa.
    for (const [a, b, u] of [[-2.2, -3.6, -2.2], [-3, -2, -2.6], [-2.4, 2.6, 2.2], [-1, 3.2, 1.9]] as const) {
      ciara([[x, y], [x + a * s * 0.7, y + b * s * 0.5], [x + a * s, y + b * s]], s * 0.72)
      pazur(x + a * s, y + b * s, u, s * 1.6)
    }
  } else if (o.t === 'pazur') {
    for (const [a, b] of [[-3.4, 0.5], [-2.2, 1.3], [-0.6, 1.5]] as const) {
      ciara([[x, y], [x + a * s * 0.6, y - s * 0.5], [x + a * s, y + b * s]], s * 0.95)
      pazur(x + a * s, y + b * s, Math.PI * 0.66, s * 2.1)
    }
    ciara([[x, y], [x + s * 1.4, y - s * 0.1], [x + s * 2, y + s * 1]], s * 0.95)
    pazur(x + s * 2, y + s * 1, Math.PI * 0.4, s * 2.1)
  }
}
const ton2tmav = (h: string): string => `#${rgb(h).map((x) => Math.round(x * 0.72).toString(16).padStart(2, '0')).join('')}`

/** Roztiahnuté krídlo: koreň v [0, 0], rozpätie hore (záporné y), perá dozadu (kladné x). */
export interface LetKridlo {
  readonly d: number
  readonly s: number
  readonly kryt: string
  readonly letky: string
  readonly hroty?: string
  readonly lem?: string
  /** 1 špicaté ako lastovička, 0 široké s prstami ako orol. */
  readonly ostre: number
  readonly pas?: string
  readonly navyse?: (k: K, d: number, s: number) => void
}
export function letKridlo(k: K, w: LetKridlo, n: Nahoda): void {
  const zap: Bod = [-w.s * (0.16 + 0.1 * w.ostre), -w.d * (0.44 - 0.06 * w.ostre)]
  const lem = w.lem ?? ton(w.letky, 0.14)
  // Ručné letky: pri širokých krídlach sú špičky roztiahnuté ako prsty, pri špicatých idú dozadu.
  const R = 10
  for (let i = 0; i < R; i++) {
    const t = i / (R - 1)
    const u = -Math.PI / 2 + (1 - t) ** 1.3 * 1.35 + w.ostre * 0.52
    const dl = w.d * (w.ostre > 0.4 ? 0.3 + 0.36 * t ** 0.9 : 0.34 + 0.24 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5))
    const od: Bod = [zap[0] * (0.7 + 0.3 * t), zap[1] * (0.86 + 0.14 * t)]
    pero(k, od, [od[0] + Math.cos(u) * dl, od[1] + Math.sin(u) * dl], w.s * (0.25 - w.ostre * 0.04), w.hroty ?? w.letky, ton(w.hroty ?? w.letky, 0.16), 0.75, 0.6)
  }
  const L = 12
  for (let i = L - 1; i >= 0; i--) {
    const t = i / (L - 1)
    const [x, y] = [zap[0] * t, zap[1] * (0.02 + t * 0.94)]
    pero(k, [x, y], [x + w.s * (0.9 - 0.12 * t), y - w.d * 0.012 + w.s * 0.05], (w.d * 0.44 * 1.9) / L, w.letky, lem, 0.3, 0.6)
  }
  for (let i = L; i >= 0; i--) {
    const t = i / L
    const [x, y] = [zap[0] * t, zap[1] * (0.02 + t * 1.08)]
    pero(k, [x - w.s * 0.05, y], [x + w.s * 0.5, y - w.d * 0.004], (w.d * 0.44 * 1.9) / L, w.kryt, w.pas ? undefined : ton(w.kryt, 0.12), 0.2, 0.6, w.pas)
  }
  const ruka: Gula[] = zahusti([[w.s * 0.14, 0, w.s * 0.17], [zap[0] * 0.5 + w.s * 0.1, zap[1] * 0.5, w.s * 0.16], [zap[0] + w.s * 0.1, zap[1], w.s * 0.14], [zap[0] + w.s * (0.16 + 0.1 * w.ostre), zap[1] - w.d * 0.16, w.s * 0.07]], 8)
  k.fillStyle = w.kryt
  k.fill(obrys(ruka))
  k.lineCap = 'round'
  for (let i = 0; i < 90; i++) {
    const g = ruka[Math.floor(n() * ruka.length)]!
    const [x, y] = [g[0] + (n() * 1.7 - 0.9) * g[2], g[1] + (n() * 2 - 1) * g[2]]
    k.beginPath()
    k.moveTo(x, y)
    k.lineTo(x + w.s * 0.1, y + 0.6)
    k.strokeStyle = ton(w.kryt, (n() - 0.55) * 0.4, 0.6)
    k.lineWidth = w.s * 0.045
    k.stroke()
  }
  w.navyse?.(k, w.d, w.s)
}

export const nahodaMena = (meno: string): Nahoda => nahodaZo([...meno].reduce((a, z) => (a * 31 + z.charCodeAt(0)) >>> 0, 7))
