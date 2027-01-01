// SPDX-License-Identifier: MPL-2.0
// Robot a veci na ostrove kreslené v kóde. Každá kresba je v štvorci 100 × 100, zem má v bode [50, 88] a svetlo ide zľava hore.
// Keď sú načítané maľované obrázky (hra-robot-….webp), použijú sa na tom istom mieste a v tej istej veľkosti; čo sa na nich má
// hýbať (nohy, oči, vlajka, krídla brány, kontrolka), to robia funkcie na konci súboru.

import { zmenseny } from '../zmensi'
import type { Smer } from './svet'

export type Nalada = 'pokoj' | 'rozmysla' | 'radost' | 'naraz' | 'mokry' | 'zmuri'
type K = CanvasRenderingContext2D

const prechod = (k: K, x1: number, y1: number, x2: number, y2: number, ...farby: string[]): CanvasGradient => {
  const g = k.createLinearGradient(x1, y1, x2, y2)
  farby.forEach((f, i) => g.addColorStop(i / (farby.length - 1), f))
  return g
}
const gula = (k: K, x: number, y: number, r: number, ...farby: string[]): CanvasGradient => {
  const g = k.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.08, x, y, r)
  farby.forEach((f, i) => g.addColorStop(i / (farby.length - 1), f))
  return g
}
function obly(k: K, x: number, y: number, w: number, h: number, r: number | number[], farba: string | CanvasGradient): void {
  k.beginPath()
  k.roundRect(x, y, w, h, r)
  k.fillStyle = farba
  k.fill()
}
function kruh(k: K, x: number, y: number, rx: number, farba: string | CanvasGradient, ry = rx): void {
  k.beginPath()
  k.ellipse(x, y, rx, ry, 0, 0, 7)
  k.fillStyle = farba
  k.fill()
}
function ciara(k: K, farba: string | CanvasGradient, hrubka: number, ...body: number[]): void {
  k.beginPath()
  for (let i = 0; i < body.length; i += 2) k.lineTo(body[i]!, body[i + 1]!)
  k.strokeStyle = farba
  k.lineWidth = hrubka
  k.lineCap = 'round'
  k.lineJoin = 'round'
  k.stroke()
}

const ORANZ = ['#ffc77d', '#fb9340', '#e06a22', '#b64a16'] as const
const TYRKYS = ['#a5f2e6', '#43cdbf', '#1a978f', '#0f6a6b'] as const

export interface Postoj {
  readonly smer: Smer
  readonly nalada: Nalada
  /** Fáza chôdze v radiánoch; bez chôdze 0. */
  readonly krok: number
  /** Kam sa pozerajú oči, −1 až 1. */
  readonly pohlad?: readonly [number, number]
  /** Jas lampy na anténe 0 až 1. */
  readonly lampa: number
}

function oko(k: K, x: number, y: number, r: number, p: Postoj): void {
  kruh(k, x, y, r + 2.6, gula(k, x, y, r + 3, TYRKYS[0], TYRKYS[1], TYRKYS[2]))
  kruh(k, x, y, r, '#16444a')
  const n = p.nalada
  if (n === 'radost' || n === 'zmuri') {
    k.beginPath()
    if (n === 'radost') k.arc(x, y + r * 0.35, r * 0.58, Math.PI * 1.08, Math.PI * 1.92)
    else k.arc(x, y - r * 0.3, r * 0.58, Math.PI * 0.14, Math.PI * 0.86)
    k.strokeStyle = '#ffeaa0'
    k.lineWidth = r * 0.3
    k.lineCap = 'round'
    k.stroke()
    return
  }
  kruh(k, x, y, r * 0.86, gula(k, x, y, r * 0.9, '#fffef0', '#ffeea6', '#ffc94d'))
  const [px, py] = p.pohlad ?? (n === 'rozmysla' ? [0.5, -0.8] : [0, 0.1])
  const mala = n === 'naraz' ? 0.2 : 0.42
  kruh(k, x + px * r * 0.3, y + py * r * 0.3, r * mala, '#1d2f3a')
  kruh(k, x + px * r * 0.3 - r * 0.14, y + py * r * 0.3 - r * 0.18, r * 0.14, '#fff')
  if (n === 'mokry') {
    k.save()
    k.beginPath()
    k.arc(x, y, r, 0, 7)
    k.clip()
    k.fillStyle = TYRKYS[2]
    k.fillRect(x - r, y - r, r * 2, r * 0.95)
    k.restore()
  }
}

export function kresliRobota(k: K, p: Postoj): void {
  const bok = p.smer === 1 || p.smer === 3
  const vzad = p.smer === 0
  /** Pohľad doľava je zrkadlový tvar, ale svetlo ostáva vľavo hore. */
  const X = (x: number, w = 0) => (p.smer === 3 ? 100 - x - w : x)
  const noha = Math.sin(p.krok)

  // nohy
  for (const s of [0, 1]) {
    const z = s === 0 ? noha : -noha
    const [x, y] = bok ? [X(s ? 54 : 46) + (p.smer === 3 ? -1 : 1) * z * 8, 85 - Math.max(0, -z) * 2.5] : [s ? 63 : 37, 85 - Math.max(0, z) * 5]
    obly(k, x - 5, 72, 10, y - 73, 4, TYRKYS[3])
    kruh(k, x + (bok ? (p.smer === 3 ? -2 : 2) : 0), y, bok ? 12 : 11, gula(k, x, y, 12, TYRKYS[0], TYRKYS[1], TYRKYS[2], TYRKYS[3]), 6.5)
  }
  const ruka = (x: number, mavnutie: number, von: number) => {
    const y = 74 + Math.abs(mavnutie) * -3
    const [rx, ry] = p.nalada === 'radost' ? [x + von * 9, 46] : [x + von * 4 + mavnutie * 7, y + 5]
    ciara(k, ORANZ[3], 9.5, x, 62, rx, ry)
    ciara(k, prechod(k, x - 5, 58, x + 5, 78, ORANZ[0], ORANZ[1], ORANZ[2]), 7.5, x, 62, rx, ry)
    kruh(k, rx, ry, 6, gula(k, rx, ry, 6.5, TYRKYS[0], TYRKYS[1], TYRKYS[2]))
    kruh(k, rx + von * 1.5, ry + 1.5, 2.3, TYRKYS[3])
  }
  if (!bok) {
    ruka(22, noha, -1)
    ruka(78, -noha, 1)
  }

  // trup
  if (bok) {
    obly(k, X(22, 14), 54, 14, 22, 6, prechod(k, 20, 54, 40, 78, TYRKYS[0], TYRKYS[1], TYRKYS[3]))
    obly(k, X(30, 42), 48, 42, 34, 15, prechod(k, 28, 46, 74, 86, ...ORANZ))
    obly(k, X(34, 30), 50, 30, 7, 4, 'rgb(255 255 255 / 0.25)')
  } else {
    obly(k, 24, 48, 52, 35, 15, prechod(k, 24, 46, 72, 88, ...ORANZ))
    obly(k, 30, 50, 34, 6, 4, 'rgb(255 255 255 / 0.28)')
    if (vzad) {
      obly(k, 33, 55, 34, 22, 7, prechod(k, 33, 54, 66, 78, TYRKYS[0], TYRKYS[1], TYRKYS[2], TYRKYS[3]))
      for (const y of [61, 66, 71]) ciara(k, TYRKYS[3], 2.4, 40, y, 60, y)
      ciara(k, 'rgb(255 255 255 / 0.5)', 1.4, 37, 57.5, 55, 57.5)
    } else {
      obly(k, 35, 57, 30, 18, 7, prechod(k, 35, 56, 64, 76, TYRKYS[0], TYRKYS[1], TYRKYS[2]))
      obly(k, 38, 60, 24, 12, 4.5, '#16444a')
      const svetla = ['#ffd75e', '#8ff0b0', '#ff9a8a']
      svetla.forEach((f, i) => kruh(k, 43.5 + i * 6.5, 66, 2.3, f))
    }
  }
  if (bok) ruka(X(50), noha * (p.smer === 3 ? -1 : 1), 0)

  // krk a hlava
  obly(k, 41, 43, 18, 8, 3, TYRKYS[3])
  ciara(k, TYRKYS[3], 3.2, 50, 12, 50, 4)
  const a = p.lampa
  if (a > 0.05) kruh(k, 50, 2, 9, `rgb(160 255 225 / ${0.35 * a})`)
  kruh(k, 50, 2, 4.6, gula(k, 50, 2, 5, '#eafff8', a > 0.5 ? '#7df5d2' : TYRKYS[1], TYRKYS[2]))
  if (bok) {
    obly(k, X(21, 58), 10, 58, 37, 17, prechod(k, 22, 8, 76, 52, ...ORANZ))
    obly(k, X(28, 36), 12.5, 36, 7, 4, 'rgb(255 255 255 / 0.34)')
    const [u, o] = [X(38), X(67)]
    // Ucho je plochá skrutka, aby si ho nikto nepomýlil s okom.
    kruh(k, u, 32, 7, gula(k, u, 32, 8, TYRKYS[1], TYRKYS[2], TYRKYS[3]))
    ciara(k, TYRKYS[0], 2, u - 2.6, 33.5, u + 2.6, 30.5)
    k.save()
    k.translate(o, 29)
    k.scale(0.82, 1)
    oko(k, 0, 0, 10, { ...p, pohlad: p.pohlad ?? (p.nalada === 'rozmysla' ? [p.smer === 3 ? -0.5 : 0.5, -0.8] : [p.smer === 3 ? -0.9 : 0.9, 0.1]) })
    k.restore()
    k.beginPath()
    k.arc(X(66), 41, 4, 0.15 * Math.PI, 0.85 * Math.PI)
    k.strokeStyle = '#8c3a10'
    k.lineWidth = 2
    k.stroke()
  } else {
    for (const x of [18, 82]) kruh(k, x, 30, 6, gula(k, x, 30, 7.5, TYRKYS[0], TYRKYS[1], TYRKYS[2], TYRKYS[3]), 9)
    obly(k, 20, 10, 60, 38, 18, prechod(k, 22, 8, 76, 54, ...ORANZ))
    obly(k, 28, 12.5, 38, 7, 4, 'rgb(255 255 255 / 0.34)')
    if (vzad) {
      obly(k, 34, 24, 32, 13, 6, prechod(k, 34, 24, 64, 38, ORANZ[2], ORANZ[3]))
      for (const x of [41, 47, 53, 59]) ciara(k, ORANZ[1], 1.8, x, 27.5, x, 33.5)
    } else {
      oko(k, 36.5, 28, 10, p)
      oko(k, 63.5, 28, 10, p)
      k.beginPath()
      if (p.nalada === 'naraz' || p.nalada === 'mokry') k.ellipse(50, 42, 3, 2.3, 0, 0, 7)
      else k.arc(50, 38.5, 5, 0.18 * Math.PI, 0.82 * Math.PI)
      k.strokeStyle = '#8c3a10'
      k.lineWidth = 2.1
      k.lineCap = 'round'
      k.stroke()
    }
  }
}

// ───────── Veci ─────────

export type Vec = 'strom' | 'strom2' | 'skala' | 'kaluz' | 'kluc' | 'brana' | 'debna' | 'ciel' | 'nabijacka' | 'suciastka'

const KRESBY: Readonly<Record<Vec, (k: K, cas: number, kolko: number) => void>> = {
  strom(k) {
    kruh(k, 50, 88, 22, gula(k, 50, 88, 22, '#b98a55', '#8d6237', '#6b4727'), 7)
    obly(k, 44.5, 62, 11, 26, 4, prechod(k, 44, 0, 57, 0, '#b07c49', '#8a5a31', '#5f3c20'))
    const listie: readonly (readonly [number, number, number])[] = [[32, 52, 19], [68, 53, 18], [50, 57, 20], [38, 33, 19], [63, 34, 18], [50, 22, 17]]
    for (const [x, y, r] of listie) kruh(k, x + 2, y + 3, r, '#2c7a3c')
    for (const [x, y, r] of listie) kruh(k, x, y, r, gula(k, x, y, r, '#b6e873', '#68bd4b', '#37924a'))
    for (const [x, y] of [[33, 25], [44, 14], [24, 46], [56, 30]] as const) kruh(k, x, y, 3.4, 'rgb(240 255 190 / 0.55)', 2.3)
  },
  strom2(k) {
    kruh(k, 50, 88, 18, gula(k, 50, 88, 18, '#b98a55', '#8d6237', '#6b4727'), 6)
    obly(k, 45.5, 70, 9, 18, 3, prechod(k, 45, 0, 55, 0, '#a87443', '#7d5029', '#56351a'))
    for (const [y, r] of [[74, 27], [54, 22], [35, 16]] as const) {
      k.beginPath()
      k.moveTo(50, y - r * 1.5)
      k.quadraticCurveTo(50 + r * 0.55, y - r * 0.5, 50 + r, y)
      k.quadraticCurveTo(50, y + r * 0.42, 50 - r, y)
      k.quadraticCurveTo(50 - r * 0.55, y - r * 0.5, 50, y - r * 1.5)
      k.fillStyle = prechod(k, 50 - r, y - r, 50 + r, y, '#8bdc8a', '#3aa468', '#1c6b52')
      k.fill()
    }
  },
  skala(k) {
    const t = (...b: number[]) => {
      k.beginPath()
      for (let i = 0; i < b.length; i += 2) k.lineTo(b[i]!, b[i + 1]!)
      k.closePath()
    }
    k.lineJoin = 'round'
    k.lineWidth = 8
    for (const [b, f] of [[[22, 84, 27, 56, 46, 42, 68, 48, 80, 66, 79, 84], prechod(k, 24, 42, 78, 88, '#dfe3e6', '#a3adb5', '#687682')], [[28, 78, 32, 58, 47, 48, 54, 62, 46, 78], '#e9ecee']] as const) {
      t(...b)
      k.fillStyle = f
      k.strokeStyle = f
      if (typeof f === 'string') k.globalAlpha = 0.5
      k.fill()
      k.stroke()
      k.globalAlpha = 1
    }
    for (const [x, y, r] of [[34, 52, 6], [44, 46, 5], [70, 82, 7], [26, 82, 6]] as const) kruh(k, x, y, r, '#7fbf57', r * 0.5)
  },
  kaluz(k, cas) {
    kruh(k, 50, 52, 41, '#7a6a45', 25)
    kruh(k, 50, 53, 38, prechod(k, 20, 30, 78, 78, '#a9ecf6', '#4db4d8', '#2779ad'), 22)
    for (const i of [0, 1]) {
      const f = (cas * 0.35 + i * 0.5) % 1
      k.beginPath()
      k.ellipse(56, 55, 6 + f * 24, 3.5 + f * 13, 0, 0, 7)
      k.strokeStyle = `rgb(255 255 255 / ${0.55 * (1 - f)})`
      k.lineWidth = 2
      k.stroke()
    }
    kruh(k, 36, 44, 10, 'rgb(255 255 255 / 0.55)', 3.6)
  },
  kluc(k, cas) {
    const z = prechod(k, 34, 18, 66, 84, '#fff2b0', '#f8c63c', '#d08d12')
    k.save()
    k.translate(0, Math.sin(cas * 2.2) * 2.5)
    k.lineWidth = 9
    for (const [f, o] of [['#a8690a', 2.5], [z, 0]] as const) {
      k.strokeStyle = f
      k.beginPath()
      k.arc(50 + o * 0.5, 34 + o, 12.5, 0, 7)
      k.stroke()
      ciara(k, f, 9, 50 + o * 0.5, 47 + o, 50 + o * 0.5, 80 + o)
      ciara(k, f, 8, 52 + o * 0.5, 78 + o, 64 + o * 0.5, 78 + o)
      ciara(k, f, 8, 52 + o * 0.5, 65 + o, 61 + o * 0.5, 65 + o)
    }
    k.beginPath()
    k.arc(50, 34, 13, Math.PI * 1.05, Math.PI * 1.5)
    k.strokeStyle = 'rgb(255 255 255 / 0.85)'
    k.lineWidth = 2.6
    k.stroke()
    k.restore()
  },
  brana(k, _cas, otvorenie) {
    for (const x of [10, 90]) {
      obly(k, x - 7, 26, 14, 62, 4, prechod(k, x - 8, 0, x + 8, 0, '#eadfcb', '#b9a98f', '#7f705b'))
      obly(k, x - 9, 19, 18, 10, 4, prechod(k, x - 9, 18, x + 9, 30, '#fff5e2', '#cbbb9f', '#8d7c64'))
    }
    // Krídla sa otvoria dozadu: zúžia sa k stĺpom.
    const w = 33 * (1 - otvorenie * 0.84)
    for (const s of [0, 1]) {
      const x0 = s ? 83 - w : 17
      obly(k, x0, 36, w, 50, [s ? 3 : 14, s ? 14 : 3, 2, 2], prechod(k, x0, 36, x0 + w, 88, '#d99a5b', '#b06f36', '#824c22'))
      for (const i of [1, 2, 3]) ciara(k, '#77431c', 1.5, x0 + (w * i) / 4, 40, x0 + (w * i) / 4, 84)
      for (const y of [47, 74]) obly(k, x0, y, w, 5, 2, prechod(k, 0, y, 0, y + 5, '#8d98a3', '#56616d'))
    }
    if (otvorenie < 0.3) {
      obly(k, 41, 56, 18, 16, 4, prechod(k, 41, 55, 59, 73, '#fff0a8', '#f4bd33', '#bd7c0d'))
      k.beginPath()
      k.arc(50, 56, 6, Math.PI, 0)
      k.strokeStyle = '#c98d17'
      k.lineWidth = 3.4
      k.stroke()
      kruh(k, 50, 63, 2.4, '#5c3a08')
    }
  },
  debna(k, _cas, kolko) {
    obly(k, 13, 46, 74, 42, 5, prechod(k, 14, 46, 86, 90, '#e0a765', '#bd7c3d', '#875022'))
    for (const y of [60, 74]) ciara(k, '#85501f', 2, 17, y, 83, y)
    // vnútro
    k.beginPath()
    k.moveTo(20, 30)
    k.lineTo(80, 30)
    k.lineTo(87, 48)
    k.lineTo(13, 48)
    k.closePath()
    k.fillStyle = '#5b351a'
    k.fill()
    k.save()
    k.clip()
    for (let i = 0; i < Math.min(9, kolko); i++) {
      k.save()
      k.translate(28 + (i % 5) * 11, 43 - Math.floor(i / 5) * 6)
      k.scale(0.24, 0.2)
      k.translate(-50, -50)
      ozubene(k, i * 0.7)
      k.restore()
    }
    k.restore()
    k.strokeStyle = prechod(k, 13, 30, 87, 48, '#f0c084', '#c68746')
    k.lineWidth = 5
    k.lineJoin = 'round'
    k.stroke()
    for (const x of [14, 77]) obly(k, x, 47, 9, 41, 3, prechod(k, x, 0, x + 9, 0, '#eab677', '#a9692f'))
  },
  ciel(k, cas) {
    kruh(k, 50, 84, 36, '#8a8172', 13)
    kruh(k, 50, 79, 36, prechod(k, 20, 66, 80, 92, '#f7f0e2', '#d6cab4', '#a89a82'), 13)
    kruh(k, 50, 78.5, 27, 'rgb(120 104 80 / 0.28)', 9)
    kruh(k, 50, 79, 24.5, prechod(k, 28, 70, 74, 88, '#efe5d2', '#cdbfa6'), 7.6)
    ciara(k, prechod(k, 28, 0, 34, 0, '#f3e3c3', '#a98757'), 4.6, 31, 78, 31, 10)
    kruh(k, 31, 8, 4, gula(k, 31, 8, 4.5, '#fff6cf', '#f0bf45', '#b57f14'))
    // Vlajka sa vlní po stĺpcoch.
    const vlna = (x: number) => Math.sin(cas * 3 - x * 0.11) * (x / 52) * 3.4
    for (let s = 0; s < 6; s++) {
      for (let r = 0; r < 4; r++) {
        const [x1, x2] = [s * 8.7, (s + 1) * 8.7 + 0.3]
        const y = 13 + r * 8
        k.beginPath()
        k.moveTo(33 + x1, y + vlna(x1))
        k.lineTo(33 + x2, y + vlna(x2))
        k.lineTo(33 + x2, y + 8.2 + vlna(x2))
        k.lineTo(33 + x1, y + 8.2 + vlna(x1))
        k.fillStyle = (s + r) % 2 ? '#fff6df' : '#3fa66a'
        k.fill()
        const tien = Math.cos(cas * 3 - x1 * 0.11)
        k.fillStyle = tien > 0 ? `rgb(20 60 40 / ${0.2 * tien})` : `rgb(255 255 255 / ${-0.18 * tien})`
        k.fill()
      }
    }
  },
  nabijacka(k, cas) {
    kruh(k, 50, 84, 36, TYRKYS[3], 12)
    kruh(k, 50, 79, 36, prechod(k, 18, 66, 82, 92, TYRKYS[0], TYRKYS[1], TYRKYS[2]), 12)
    kruh(k, 50, 79, 26, '#16444a', 7.5)
    const d = (Math.sin(cas * 2.4) + 1) / 2
    k.beginPath()
    k.ellipse(50, 79, 20, 5.6, 0, 0, 7)
    k.strokeStyle = `rgb(140 255 170 / ${0.45 + d * 0.5})`
    k.lineWidth = 2.4
    k.stroke()
    obly(k, 62, 20, 25, 58, 9, prechod(k, 62, 20, 90, 80, TYRKYS[0], TYRKYS[1], TYRKYS[2], TYRKYS[3]))
    obly(k, 66, 27, 17, 17, 5, '#16444a')
    k.beginPath()
    for (const [x, y] of [[76.5, 28.5], [69.5, 37], [74, 37], [72, 43], [79.5, 34], [75, 34]] as const) k.lineTo(x, y)
    k.closePath()
    k.fillStyle = `rgb(170 255 150 / ${0.6 + d * 0.4})`
    k.fill()
    kruh(k, 74.5, 15, 8 + d * 2, `rgb(130 255 150 / ${0.22 + d * 0.2})`)
    kruh(k, 74.5, 17, 4.8, gula(k, 74.5, 17, 5, '#f0fff0', '#77ec86', '#2aa54e'))
    k.beginPath()
    k.moveTo(64, 56)
    k.bezierCurveTo(44, 50, 46, 74, 32, 70)
    k.strokeStyle = '#24505a'
    k.lineWidth = 4
    k.lineCap = 'round'
    k.stroke()
    kruh(k, 31, 70, 4.5, gula(k, 31, 70, 5, '#ffe3a6', '#f0a63c', '#b56e14'))
  },
  suciastka(k, cas, kolko) {
    const n = Math.max(1, Math.min(4, kolko))
    for (let i = 0; i < n; i++) {
      k.save()
      k.translate(50 + (n > 1 ? [0, -15, 15, 0][i]! : 0), 62 + (n > 1 ? [14, 2, 0, -16][i]! : 0) + Math.sin(cas * 2 + i) * 1.6)
      k.scale(n > 1 ? 0.62 : 0.86, (n > 1 ? 0.62 : 0.86) * 0.86)
      k.translate(-50, -50)
      ozubene(k, Math.sin(cas * 0.7 + i * 1.3) * 0.35)
      k.restore()
    }
  },
}

/** Mosadzné koliesko so skrutkou, stred [50, 50], polomer 36. */
function ozubene(k: K, uhol: number): void {
  const tvar = (r1: number, r2: number) => {
    k.beginPath()
    for (let i = 0; i < 32; i++) {
      const u = uhol + ((i + (i % 4 < 2 ? 0.14 : -0.14)) * Math.PI) / 16
      const r = i % 4 === 0 || i % 4 === 1 ? r1 : r2
      k.lineTo(50 + Math.cos(u) * r, 50 + Math.sin(u) * r)
    }
    k.closePath()
  }
  k.save()
  k.translate(1.5, 6)
  tvar(36, 27)
  k.fillStyle = '#8d5a10'
  k.fill()
  k.restore()
  tvar(36, 27)
  k.fillStyle = prechod(k, 22, 18, 78, 84, '#fff0b5', '#f0b93f', '#c07f1a')
  k.fill()
  kruh(k, 50, 50, 20, prechod(k, 34, 34, 66, 68, '#c98a20', '#f3c455', '#ffe9a0'))
  kruh(k, 50, 50, 12, gula(k, 50, 50, 12, '#cfe9ff', '#5fa8e8', '#2a68b4'))
  ciara(k, '#1d4b85', 3, 50 - 6.5 * Math.cos(uhol), 50 - 6.5 * Math.sin(uhol), 50 + 6.5 * Math.cos(uhol), 50 + 6.5 * Math.sin(uhol))
}

/** `kolko`: kusov v kope alebo v debne, pri bráne otvorenie 0 až 1. */
export const kresliVec = (k: K, v: Vec, cas: number, kolko = 1): void => {
  k.save()
  KRESBY[v](k, cas, kolko)
  k.restore()
}

// ───────── Maľované obrázky ─────────

export const MALBY = ['hore', 'dole', 'vlavo', 'vpravo', 'strom', 'skala', 'kaluz', 'kluc', 'brana', 'brana-stlpy', 'brana-kridla', 'debna', 'ciel', 'nabijacka', 'suciastka'] as const
export type Malba = (typeof MALBY)[number]
/** Všetky obrázky, alebo žiadny: maľované a kreslené veci sa na ostrove nemiešajú. */
export type Obrazky = Readonly<Record<Malba, HTMLImageElement>>
const NA_SMER = ['hore', 'vpravo', 'dole', 'vlavo'] as const

/** Výrez obrázka (v stotinách) na to isté miesto posunutý o [dx, dy]. */
function vyrez(k: K, o: HTMLCanvasElement | HTMLImageElement, x: number, y: number, w: number, h: number, dx = 0, dy = 0, sirka = w): void {
  const m = o.width / 100
  k.drawImage(o, x * m, y * m, w * m, h * m, x + dx, y + dy, sirka, h)
}
function ziara(k: K, x: number, y: number, r: number, farba: string, alfa: number): void {
  const g = k.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgb(${farba} / ${alfa})`)
  g.addColorStop(1, `rgb(${farba} / 0)`)
  kruh(k, x, y, r, g)
}

/** Oči na obrazovke robota pri inej nálade, než je namaľovaná. */
function vyraz(k: K, x: number, y: number, r: number, sirka: number, n: Nalada, smer: Smer): void {
  kruh(k, x, y, (r + 2.8) * sirka, '#0b3b47', r + 2.8)
  k.save()
  k.translate(x, y)
  k.scale(sirka, 1)
  k.strokeStyle = '#ffe06a'
  k.lineWidth = 2.6
  k.lineCap = 'round'
  k.beginPath()
  if (n === 'radost') k.arc(0, r * 0.45, r * 0.85, Math.PI * 1.08, Math.PI * 1.92)
  else if (n === 'zmuri') (k.moveTo(-r * 0.8, 0.5), k.lineTo(r * 0.8, 0.5))
  else if (n === 'naraz') for (const s of [-1, 1]) (k.moveTo(-r * 0.6, -r * 0.6 * s), k.lineTo(r * 0.6, r * 0.6 * s))
  if (n === 'radost' || n === 'zmuri' || n === 'naraz') k.stroke()
  else {
    // Mokrý má viečka dolu, rozmýšľajúci sa pozerá hore.
    const [ox, oy] = n === 'rozmysla' ? [smer === 3 ? -1.8 : 1.8, -2.6] : [0, 0]
    k.beginPath()
    if (n === 'mokry') k.ellipse(0, 0, r, r, 0, 0.08 * Math.PI, 0.92 * Math.PI)
    else k.arc(ox, oy, r * 0.8, 0, 7)
    k.fillStyle = gula(k, ox, oy, r, '#fffbe0', '#ffe27a', '#f6bd2e')
    k.fill()
  }
  k.restore()
}

/** Maľovaný robot v štvorci 100 × 100; `strana` je jeho veľkosť v bodoch plátna. */
export function kresliMalovanehoRobota(k: K, obr: Obrazky, p: Postoj, strana: number): void {
  const o = zmenseny(obr[NA_SMER[p.smer]!], strana)
  const noha = Math.sin(p.krok)
  if (p.krok === 0) k.drawImage(o, 0, 0, 100, 100)
  else if (p.smer === 1 || p.smer === 3) {
    // Zboku sa striedajú dve nohy: jedna ide dopredu, druhá dozadu.
    for (const z of [-noha, noha]) vyrez(k, o, 32, 86, 36, 14, z * 7, -Math.max(0, z) * 2.5)
    vyrez(k, o, 0, 0, 100, 87)
  } else {
    vyrez(k, o, 24, 80, 25.5, 20, 0, -Math.max(0, noha) * 5)
    vyrez(k, o, 49.5, 80, 25.5, 20, 0, -Math.max(0, -noha) * 5)
    vyrez(k, o, 0, 0, 100, 83.5)
  }
  if (p.lampa > 0.05) ziara(k, p.smer === 1 ? 49 : p.smer === 3 ? 51.6 : 50.5, 6.5, 12, '255 236 150', 0.6 * p.lampa)
  if (p.nalada === 'pokoj' || p.smer === 0) return
  if (p.smer === 2) for (const x of [41.7, 59.4]) vyraz(k, x, 40.4, 5.6, 1, p.nalada, 2)
  else vyraz(k, p.smer === 1 ? 72.7 : 26.2, 39.3, 6, 0.55, p.nalada, p.smer)
}

/** Kde na políčku ležia kusy kopy, aby sa dali spočítať. */
const KOPA: Readonly<Record<number, readonly (readonly [number, number])[]>> = { 2: [[-19, 4], [19, 4]], 3: [[0, -15], [-20, 12], [20, 12]], 4: [[-18, -15], [18, -15], [-20, 15], [20, 15]] }

/** Maľovaná vec v štvorci 100 × 100; `kolko` ako pri `kresliVec`. */
export function kresliMalovanuVec(k: K, obr: Obrazky, v: Vec, cas: number, kolko: number, strana: number): void {
  const o = zmenseny(obr[v === 'strom2' ? 'strom' : v], strana)
  switch (v) {
    case 'kluc':
      return k.drawImage(o, 0, Math.sin(cas * 2.2) * 2.5, 100, 100)
    case 'suciastka': {
      const kopa = KOPA[Math.min(4, kolko)]
      if (!kopa) return k.drawImage(o, 10, 14 + Math.sin(cas * 2) * 1.6, 80, 80)
      const maly = zmenseny(obr.suciastka, strana * 0.46)
      return kopa.forEach(([x, y], i) => k.drawImage(maly, 27 + x, 33 + y + Math.sin(cas * 2 + i) * 1.6, 46, 46))
    }
    case 'debna': {
      k.drawImage(o, 0, 0, 100, 100)
      // Čo v nej je, vykúka spod prednej laty.
      const maly = zmenseny(obr.suciastka, strana * 0.24)
      k.save()
      k.beginPath()
      for (const [x, y] of [[24.5, 24.4], [40, 10.5], [40, -30], [92, -30], [78.5, 14.4], [67.4, 29]] as const) k.lineTo(x, y)
      k.closePath()
      k.clip()
      for (let i = 0; i < Math.min(9, kolko); i++) {
        const [r, s] = i < 4 ? [0, i] : i < 7 ? [1, i - 4] : [2, i - 7]
        k.drawImage(maly, 27 + s * 10.5 + r * 5.5, 9 + s * 1.1 - r * 6, 24, 20)
      }
      return k.restore()
    }
    case 'brana': {
      if (kolko < 0.02) return k.drawImage(o, 0, 0, 100, 100)
      // Krídla sa otvoria dozadu: zúžia sa k stĺpom a stmavnú.
      const kridla = zmenseny(obr['brana-kridla'], strana)
      const w = 1 - kolko * 0.82
      const m = kridla.width / 100
      k.drawImage(kridla, 18.4 * m, 0, 32 * m, 100 * m, 18.4, 0, 32 * w, 100)
      k.drawImage(kridla, 50.3 * m, 0, 32.7 * m, 100 * m, 83 - 32.7 * w, 0, 32.7 * w, 100)
      return k.drawImage(zmenseny(obr['brana-stlpy'], strana), 0, 0, 100, 100)
    }
    case 'ciel': {
      // Vlajka sa vlní po stĺpcoch, žrď a podstavec stoja.
      vyrez(k, o, 0, 0, 39, 100)
      vyrez(k, o, 39, 61, 61, 39)
      for (let x = 39; x < 99; x += 3) vyrez(k, o, x, 0, 3.1, 61, 0, Math.sin(cas * 3 - x * 0.11) * ((x - 39) / 58) * 2.6, 3.4)
      return
    }
    case 'nabijacka':
      k.drawImage(o, 0, 0, 100, 100)
      return ziara(k, 34, 31.7, 15, '170 255 120', 0.25 + 0.4 * ((Math.sin(cas * 2.4) + 1) / 2))
    case 'kaluz': {
      k.drawImage(o, 0, 0, 100, 100)
      for (const i of [0, 1]) {
        const f = (cas * 0.35 + i * 0.5) % 1
        k.beginPath()
        k.ellipse(51, 54, 5 + f * 22, 2.5 + f * 9, 0, 0, 7)
        k.strokeStyle = `rgb(255 255 255 / ${0.5 * (1 - f)})`
        k.lineWidth = 2
        k.stroke()
      }
      return
    }
    default:
      k.drawImage(o, 0, 0, 100, 100)
  }
}
