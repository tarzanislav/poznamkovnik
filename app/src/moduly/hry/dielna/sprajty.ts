// SPDX-License-Identifier: MPL-2.0
// Maľované súčiastky: každá sa nakreslí raz vo veľkosti displeja aj so svojím tieňom a pri hre sa už len kopíruje.
// Kreslí sa v jednotkách steny (100 na šírku), stred je stred súčiastky, svetlo ide zľava zhora.

import { nahodaZo } from '../nahoda'
import { DOMINO, KOSIK, LOPTA_R, ZAVAZIE_R } from './logika'
import type { Obrazky } from './obrazky'

export type Platno = CanvasRenderingContext2D
type Farby = readonly string[]
export const DUB = ['#ffdca0', '#e2a55c', '#a9662d'] as const
export const ORECH = ['#c98e62', '#8f5a37', '#57321d'] as const
const MOSADZ = ['#fff6cf', '#f0c565', '#b9812a', '#7a4f14'] as const
const OCEL = ['#ffffff', '#c3cedb', '#8492a4', '#566273'] as const
const CERVENA = ['#ff9a86', '#e5443f', '#9f1a2c'] as const
const MODRA = ['#9ad4ff', '#3d8fe0', '#1c4c99'] as const
const TYRKYS = ['#a5f0e2', '#35b3a4', '#136a68'] as const
export const OKRUHY = [CERVENA, MODRA] as const
const LAK: readonly Farby[] = [CERVENA, ['#ffd08a', '#f59331', '#b0560f'], ['#fff0a0', '#f2c22e', '#b27d0d'], ['#bdf0a0', '#55b052', '#1f6f39'], MODRA]

const TAU = Math.PI * 2
export function kruh(k: Platno, x: number, y: number, r: number): void {
  k.beginPath()
  k.arc(x, y, r, 0, TAU)
  k.fill()
}
export function prechod(k: Platno, x0: number, y0: number, x1: number, y1: number, farby: Farby): CanvasGradient {
  const g = k.createLinearGradient(x0, y0, x1, y1)
  farby.forEach((f, i) => g.addColorStop(i / (farby.length - 1), f))
  return g
}
function gula(k: Platno, x: number, y: number, r: number, farby: Farby): CanvasGradient {
  const g = k.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r * 1.08)
  farby.forEach((f, i) => g.addColorStop(i / (farby.length - 1), f))
  return g
}
export function obdlznik(k: Platno, x: number, y: number, w: number, h: number, r: number): void {
  k.beginPath()
  k.roundRect(x, y, w, h, r)
}

/** Drevená doska s letokruhmi, svetlou hranou hore a tmavou dole. */
export function drevo(k: Platno, x: number, y: number, w: number, h: number, farby: Farby = DUB, zarodok = 1, r = 0.6): void {
  const n = nahodaZo(zarodok)
  const lezi = w >= h
  k.save()
  obdlznik(k, x, y, w, h, Math.min(r, w / 2, h / 2))
  k.fillStyle = lezi ? prechod(k, 0, y, 0, y + h, farby) : prechod(k, x, 0, x + w, 0, farby)
  k.fill()
  k.clip()
  const [dlzka, hrubka] = lezi ? [w, h] : [h, w]
  const bod = (a: number, b: number): [number, number] => (lezi ? [x + a, y + b] : [x + b, y + a])
  for (let i = 0; i < 4 + hrubka * 2.2; i++) {
    const [b, prehnutie, od] = [n() * hrubka, (n() - 0.5) * 1.6, n() * dlzka * 0.4]
    k.strokeStyle = i % 3 ? `rgb(70 32 8 / ${0.1 + n() * 0.13})` : `rgb(255 240 200 / ${0.12 + n() * 0.16})`
    k.lineWidth = 0.1 + n() * 0.2
    k.beginPath()
    k.moveTo(...bod(od, b))
    k.bezierCurveTo(...bod(od + dlzka * 0.25, b + prehnutie), ...bod(od + dlzka * 0.5, b - prehnutie), ...bod(od + dlzka * (0.4 + n() * 0.6), b + prehnutie * 0.4))
    k.stroke()
  }
  for (let i = 0; i < dlzka / 22; i++) {
    const [sx, sy] = bod(n() * dlzka, hrubka * (0.3 + n() * 0.4))
    k.fillStyle = 'rgb(80 36 10 / 0.3)'
    k.beginPath()
    k.ellipse(sx, sy, lezi ? 0.75 : 0.35, lezi ? 0.35 : 0.75, 0, 0, TAU)
    k.fill()
  }
  k.fillStyle = 'rgb(255 250 225 / 0.55)'
  k.fillRect(x, y, w, 0.28)
  k.fillStyle = 'rgb(40 16 4 / 0.34)'
  k.fillRect(x, y + h - 0.34, w, 0.34)
  k.fillRect(x + w - 0.22, y, 0.22, h)
  k.restore()
}

/** Mosadzná skrutka. */
export function skrutka(k: Platno, x: number, y: number, r = 0.62, uhol = 0.6): void {
  k.fillStyle = 'rgb(30 14 4 / 0.4)'
  kruh(k, x + r * 0.16, y + r * 0.26, r * 1.1)
  k.fillStyle = gula(k, x, y, r, MOSADZ)
  kruh(k, x, y, r)
  k.strokeStyle = 'rgb(84 50 10 / 0.85)'
  k.lineWidth = r * 0.26
  k.beginPath()
  k.moveTo(x - Math.cos(uhol) * r * 0.66, y - Math.sin(uhol) * r * 0.66)
  k.lineTo(x + Math.cos(uhol) * r * 0.66, y + Math.sin(uhol) * r * 0.66)
  k.stroke()
}

/** Ozubené koleso s lúčmi; polomer po vrch zubov. */
function ozubene(k: Platno, r: number, zubov: number, farby: Farby, lucov = 5): void {
  const vnutri = r * 0.83
  k.fillStyle = gula(k, 0, 0, r, farby)
  k.beginPath()
  for (let i = 0; i < zubov; i++) {
    const [u, s] = [(i / zubov) * TAU, TAU / zubov]
    k.arc(0, 0, r, u - s * 0.17, u + s * 0.17)
    k.arc(0, 0, vnutri, u + s * 0.3, u + s * 0.7)
  }
  k.closePath()
  for (let i = 0; i < lucov; i++) {
    const [u, s] = [(i / lucov) * TAU, TAU / lucov]
    k.moveTo(Math.cos(u + s * 0.16) * r * 0.64, Math.sin(u + s * 0.16) * r * 0.64)
    k.arc(0, 0, r * 0.64, u + s * 0.16, u + s * 0.84)
    k.arc(0, 0, r * 0.3, u + s * 0.7, u + s * 0.3, true)
    k.closePath()
  }
  k.fill('evenodd')
  k.lineWidth = r * 0.05
  k.strokeStyle = 'rgb(70 40 8 / 0.55)'
  k.stroke()
  k.lineWidth = r * 0.07
  k.strokeStyle = 'rgb(255 250 220 / 0.6)'
  k.beginPath()
  k.arc(0, 0, r * 0.74, Math.PI * 0.95, Math.PI * 1.75)
  k.stroke()
  k.fillStyle = gula(k, 0, 0, r * 0.24, OCEL)
  kruh(k, 0, 0, r * 0.2)
}

function kosikSprajt(k: Platno, predok: boolean): void {
  const [hw, v] = [KOSIK.hw + KOSIK.stena, KOSIK.v]
  if (!predok) {
    k.fillStyle = prechod(k, 0, -v, 0, 0, ['#8a5a30', '#4b2b13'])
    k.beginPath()
    k.moveTo(-hw, -v)
    k.lineTo(hw, -v)
    k.lineTo(hw - 0.9, 0)
    k.lineTo(-hw + 0.9, 0)
    k.fill()
    k.fillStyle = 'rgb(20 8 2 / 0.35)'
    k.beginPath()
    k.ellipse(0, -v, hw - 0.8, 1.5, 0, 0, TAU)
    k.fill()
    k.strokeStyle = '#c08a4c'
    k.lineWidth = 0.9
    k.beginPath()
    k.ellipse(0, -v, hw - 0.5, 1.6, 0, Math.PI, TAU)
    k.stroke()
    return
  }
  // Predok je prehnutý, aby bolo loptičku v košíku vidieť.
  const kraj = () => {
    k.beginPath()
    k.moveTo(-hw, -v)
    k.quadraticCurveTo(0, -v + 7.6, hw, -v)
    k.lineTo(hw - 0.9, 0)
    k.quadraticCurveTo(0, 0.7, -hw + 0.9, 0)
    k.closePath()
  }
  k.save()
  kraj()
  k.fillStyle = prechod(k, -hw, 0, hw, 0, ['#f6cd8b', '#dca35a', '#a96b30'])
  k.fill()
  k.clip()
  // Prútie: rad nad radom, každý druhý posunutý.
  const [sirka, vyska] = [2.24, 1.42]
  for (let rad = 0; rad < 9; rad++) {
    for (let i = -5; i <= 5; i++) {
      const [x, y] = [(i + (rad % 2) * 0.5) * sirka, -rad * vyska - 0.55]
      k.fillStyle = prechod(k, 0, y - vyska * 0.6, 0, y + vyska * 0.6, ['#ffe3ae', '#dfa45a', '#8f5626'])
      k.beginPath()
      k.ellipse(x, y, sirka * 0.56, vyska * 0.5, 0, 0, TAU)
      k.fill()
      k.strokeStyle = 'rgb(84 42 10 / 0.4)'
      k.lineWidth = 0.12
      k.stroke()
    }
  }
  const stuha = -2.9
  k.fillStyle = prechod(k, -hw, 0, hw, 0, TYRKYS)
  k.fillRect(-hw, stuha - 1.15, hw * 2, 2.3)
  k.fillStyle = 'rgb(255 255 255 / 0.4)'
  k.fillRect(-hw, stuha - 1.15, hw * 2, 0.3)
  k.fillStyle = 'rgb(0 40 40 / 0.25)'
  k.fillRect(-hw, stuha + 0.85, hw * 2, 0.3)
  k.fillStyle = prechod(k, -hw, 0, hw, 0, ['rgb(255 250 220 / 0.25)', 'rgb(255 255 255 / 0)', 'rgb(50 20 0 / 0.34)'])
  k.fillRect(-hw, -v, hw * 2, v + 1)
  k.restore()
  k.lineCap = 'round'
  for (const [hrubka, farba] of [[1.5, '#7d4a1e'], [1.05, '#eab878']] as const) {
    k.strokeStyle = farba
    k.lineWidth = hrubka
    k.beginPath()
    k.moveTo(-hw + 0.3, -v)
    k.quadraticCurveTo(0, -v + 7.6, hw - 0.3, -v)
    k.stroke()
  }
}

interface Navrh {
  readonly hw: number
  readonly hh: number
  readonly kresli: (k: Platno) => void
}
/** Kresby súčiastok; rozmery sú rozmery nárazu, kresba smie o kúsok presahovať. */
const NAVRHY = {
  rampa: {
    hw: 13, hh: 1.3,
    kresli(k) {
      drevo(k, -13, -1.3, 26, 2.6, DUB, 7, 0.8)
      for (const s of [-1, 1]) {
        k.fillStyle = prechod(k, 0, -1.4, 0, 1.4, MOSADZ)
        obdlznik(k, s > 0 ? 10.9 : -13.1, -1.42, 2.2, 2.84, 0.5)
        k.fill()
        skrutka(k, s * 12, 0, 0.55, s)
      }
    },
  },
  pruzina: {
    hw: 4.6, hh: 5,
    kresli(k) {
      pruzinaSpodok(k)
      zavity(k, -3.2, 3)
      pruzinaVrch(k, -5)
    },
  },
  pruzinaSpodok: { hw: 4.6, hh: 5, kresli: pruzinaSpodok },
  pruzinaVrch: { hw: 4.6, hh: 1, kresli: (k) => pruzinaVrch(k, -1) },
  trampolina: {
    hw: 10, hh: 3,
    kresli(k) {
      trampolinaRam(k)
      blana(k, 0)
    },
  },
  trampolinaRam: { hw: 10, hh: 3, kresli: trampolinaRam },
  koleso: { hw: 3, hh: 3, kresli: (k) => ozubene(k, 3, 12, MOSADZ) },
  koliesko: { hw: 4.4, hh: 4.4, kresli: (k) => ozubene(k, 4.4, 14, OCEL, 4) },
  vetrak: { hw: 4, hh: 7, kresli: (k) => (vetrakTelo(k), lopatky(k, 0.9), vetrakKos(k)) },
  vetrakTelo: { hw: 4, hh: 7, kresli: vetrakTelo },
  vetrakKos: { hw: 4, hh: 7, kresli: vetrakKos },
  kocka: { hw: DOMINO.sirka / 2, hh: DOMINO.vyska / 2, kresli: (k) => kocka(k, 0) },
  kocka1: { hw: DOMINO.sirka / 2, hh: DOMINO.vyska / 2, kresli: (k) => kocka(k, 1) },
  kocka2: { hw: DOMINO.sirka / 2, hh: DOMINO.vyska / 2, kresli: (k) => kocka(k, 2) },
  kocka3: { hw: DOMINO.sirka / 2, hh: DOMINO.vyska / 2, kresli: (k) => kocka(k, 3) },
  kocka4: { hw: DOMINO.sirka / 2, hh: DOMINO.vyska / 2, kresli: (k) => kocka(k, 4) },
  zakladna: {
    hw: 17, hh: 0.9,
    kresli(k) {
      drevo(k, -17, -0.9, 34, 1.8, ORECH, 11, 0.7)
      for (const s of [-1, 1]) skrutka(k, s * 15.6, 0, 0.5, s)
    },
  },
  doska: {
    hw: 17, hh: 0.95,
    kresli(k) {
      for (const s of [-1, 1]) {
        k.fillStyle = prechod(k, 0, -4, 0, 1, TYRKYS)
        obdlznik(k, s * 16.4 - 0.8, -3.8, 1.6, 4.6, 0.7)
        k.fill()
      }
      drevo(k, -17.2, -0.95, 34.4, 1.9, ['#ffb39d', '#dd5147', '#96212d'], 5, 0.9)
      k.save()
      obdlznik(k, -17.2, -0.95, 34.4, 1.9, 0.9)
      k.clip()
      k.fillStyle = prechod(k, 0, -1, 0, 1, ['#fffbee', '#f3dfba', '#c6a271'])
      for (const x of [-11.5, -7.2, 5.6, 9.9]) k.fillRect(x, -1, 1.6, 2)
      k.restore()
    },
  },
  stojan: {
    hw: 4, hh: 4,
    kresli(k) {
      k.fillStyle = prechod(k, -4, 0, 4, 0, MOSADZ)
      k.beginPath()
      k.moveTo(-1, -4)
      k.lineTo(1, -4)
      k.lineTo(3.6, 3.4)
      k.lineTo(-3.6, 3.4)
      k.moveTo(0, -1.4)
      k.lineTo(-1.5, 2.4)
      k.lineTo(1.5, 2.4)
      k.fill('evenodd')
      k.strokeStyle = 'rgb(80 46 8 / 0.5)'
      k.lineWidth = 0.18
      k.stroke()
      drevo(k, -4.3, 3, 8.6, 1.1, ORECH, 3, 0.4)
    },
  },
  balonik: {
    hw: 5, hh: 5,
    kresli(k) {
      k.fillStyle = gula(k, 0, 0, 5.1, ['#ffe3f6', '#f38fd0', '#c34bb0', '#7a2a8c'])
      k.beginPath()
      k.moveTo(0, 5)
      k.bezierCurveTo(-2.4, 4.6, -4.9, 2.2, -4.9, -0.4)
      k.bezierCurveTo(-4.9, -6.5, 4.9, -6.5, 4.9, -0.4)
      k.bezierCurveTo(4.9, 2.2, 2.4, 4.6, 0, 5)
      k.fill()
      k.fillStyle = '#9a3aa0'
      k.beginPath()
      k.moveTo(0, 4.7)
      k.lineTo(-0.9, 6)
      k.lineTo(0.9, 6)
      k.fill()
      k.fillStyle = 'rgb(255 255 255 / 0.75)'
      k.beginPath()
      k.ellipse(-2, -2.6, 0.9, 1.6, 0.6, 0, TAU)
      k.fill()
      k.strokeStyle = 'rgb(255 220 250 / 0.5)'
      k.lineWidth = 0.4
      k.beginPath()
      k.arc(0, -0.4, 4.2, 0.4, 1.3)
      k.stroke()
    },
  },
  tlacidlo: { hw: 4, hh: 2, kresli: (k) => (gombik(k, CERVENA), patka(k)) },
  tlacidlo1: { hw: 4, hh: 2, kresli: (k) => (gombik(k, MODRA), patka(k)) },
  patka: { hw: 4, hh: 2, kresli: patka },
  gombik: { hw: 4, hh: 2, kresli: (k) => gombik(k, CERVENA) },
  gombik1: { hw: 4, hh: 2, kresli: (k) => gombik(k, MODRA) },
  gombikZap: { hw: 4, hh: 2, kresli: (k) => gombik(k, ['#e8ffd0', '#6fd65a', '#2a8a3a']) },
  kosik: { hw: KOSIK.hw + KOSIK.stena, hh: KOSIK.v / 2, kresli: (k) => (k.translate(0, KOSIK.v / 2), kosikSprajt(k, false), kosikSprajt(k, true)) },
  kosikZad: { hw: KOSIK.hw + KOSIK.stena, hh: KOSIK.v / 2, kresli: (k) => (k.translate(0, KOSIK.v / 2), kosikSprajt(k, false)) },
  kosikPred: { hw: KOSIK.hw + KOSIK.stena, hh: KOSIK.v / 2, kresli: (k) => (k.translate(0, KOSIK.v / 2), kosikSprajt(k, true)) },
  lopta: {
    hw: LOPTA_R, hh: LOPTA_R,
    kresli(k) {
      const r = LOPTA_R
      k.beginPath()
      k.arc(0, 0, r, 0, TAU)
      k.clip()
      k.fillStyle = '#e8413c'
      k.fillRect(-r, -r, 2 * r, 2 * r)
      k.fillStyle = '#fff3da'
      k.fillRect(-r, -0.95, 2 * r, 1.9)
      k.fillStyle = '#f5b83a'
      k.fillRect(-r, -0.95, 2 * r, 0.26)
      k.fillRect(-r, 0.69, 2 * r, 0.26)
      k.fillStyle = '#2f7fc4'
      k.beginPath()
      for (let i = 0; i < 10; i++) {
        const [u, d] = [(i * Math.PI) / 5 - Math.PI / 2, i % 2 ? 0.62 : 1.45]
        k.lineTo(Math.cos(u) * d, Math.sin(u) * d)
      }
      k.fill()
    },
  },
  /** Svetlo loptičky sa s ňou neotáča. */
  lesk: {
    hw: LOPTA_R, hh: LOPTA_R,
    kresli(k) {
      const r = LOPTA_R
      const g = k.createRadialGradient(-r * 0.35, -r * 0.42, r * 0.1, 0, 0, r)
      g.addColorStop(0, 'rgb(255 255 255 / 0.42)')
      g.addColorStop(0.4, 'rgb(255 255 255 / 0)')
      g.addColorStop(0.72, 'rgb(70 0 20 / 0.12)')
      g.addColorStop(1, 'rgb(50 0 20 / 0.55)')
      k.fillStyle = g
      kruh(k, 0, 0, r)
      k.fillStyle = 'rgb(255 255 255 / 0.9)'
      k.beginPath()
      k.ellipse(-r * 0.38, -r * 0.5, r * 0.24, r * 0.14, -0.6, 0, TAU)
      k.fill()
      k.strokeStyle = 'rgb(255 214 190 / 0.5)'
      k.lineWidth = r * 0.07
      k.beginPath()
      k.arc(0, 0, r * 0.9, 0.5, 1.5)
      k.stroke()
    },
  },
  zavazie: {
    hw: ZAVAZIE_R, hh: ZAVAZIE_R,
    kresli(k) {
      k.fillStyle = '#6d7b8e'
      kruh(k, 0, 0, ZAVAZIE_R)
      k.strokeStyle = '#aab6c4'
      k.lineWidth = 0.5
      k.beginPath()
      k.arc(0, 0, ZAVAZIE_R * 0.7, 0, TAU)
      k.stroke()
      k.fillStyle = '#465264'
      for (let i = 0; i < 6; i++) kruh(k, Math.cos((i / 6) * TAU) * ZAVAZIE_R * 0.7, Math.sin((i / 6) * TAU) * ZAVAZIE_R * 0.7, 0.45)
      k.fillStyle = '#dfe6ee'
      kruh(k, 0, 0, 1)
      k.fillStyle = '#556174'
      k.fillRect(-0.7, -0.18, 1.4, 0.36)
    },
  },
  kridlo: {
    hw: 4, hh: 1,
    kresli(k) {
      k.save()
      obdlznik(k, -4, -1, 8, 2, 0.5)
      k.fillStyle = prechod(k, 0, -1, 0, 1, OCEL)
      k.fill()
      k.clip()
      k.fillStyle = 'rgb(245 184 58 / 0.95)'
      for (let x = -6; x < 6; x += 2.4) {
        k.beginPath()
        k.moveTo(x, 1)
        k.lineTo(x + 1.5, -1)
        k.lineTo(x + 2.7, -1)
        k.lineTo(x + 1.2, 1)
        k.fill()
      }
      k.fillStyle = 'rgb(255 255 255 / 0.5)'
      k.fillRect(-4, -1, 8, 0.3)
      k.fillStyle = 'rgb(20 20 40 / 0.35)'
      k.fillRect(-4, 0.66, 8, 0.34)
      k.restore()
    },
  },
  kladka: { hw: 4, hh: 4, kresli: (k) => ozubene(k, 4, 10, MOSADZ) },
} satisfies Readonly<Record<string, Navrh>>
export type MenoSprajtu = keyof typeof NAVRHY

function pruzinaSpodok(k: Platno): void {
  drevo(k, -4.6, 2.9, 9.2, 2.2, ORECH, 9, 0.6)
  for (const s of [-1, 1]) skrutka(k, s * 3.5, 4, 0.42, s)
}
function pruzinaVrch(k: Platno, y: number): void {
  k.fillStyle = prechod(k, 0, y, 0, y + 2, CERVENA)
  obdlznik(k, -4.6, y, 9.2, 1.9, [0.95, 0.95, 0.5, 0.5] as unknown as number)
  k.fill()
  k.fillStyle = 'rgb(255 255 255 / 0.5)'
  obdlznik(k, -3.9, y + 0.25, 7.4, 0.35, 0.17)
  k.fill()
}
/** Závity pružiny medzi dvoma výškami: najprv zadné, potom predné. */
export function zavity(k: Platno, hore: number, dole: number): void {
  const n = 4
  const v = (dole - hore) / n
  k.lineCap = 'round'
  for (const [posun, farba, hrubka] of [[0, '#59657a', 0.95], [1, '#4a5568', 1.25], [1, '#aebccb', 0.9], [1, '#f6f9fc', 0.3]] as const) {
    k.strokeStyle = farba
    k.lineWidth = hrubka
    k.beginPath()
    for (let i = 0; i < n; i++) {
      const y = hore + v * i
      if (posun) {
        k.moveTo(-3.2, y + v * 0.2)
        k.quadraticCurveTo(0, y + v * 0.75, 3.2, y + v * 0.7)
      } else {
        k.moveTo(3.2, y + v * 0.7)
        k.quadraticCurveTo(0, y + v * 0.9, -3.2, y + v * 1.2)
      }
    }
    k.stroke()
  }
}

function trampolinaRam(k: Platno): void {
  k.lineCap = 'round'
  for (const [hrubka, farba] of [[1.15, '#4d596b'], [0.7, '#b6c2d0'], [0.24, '#f7fafc']] as const) {
    k.strokeStyle = farba
    k.lineWidth = hrubka
    k.beginPath()
    for (const s of [-1, 1]) {
      k.moveTo(s * 8.4, -1.6)
      k.lineTo(s * 9.3, 2.5)
      k.moveTo(s * 8.4, -1.6)
      k.lineTo(s * 5.4, 2.5)
    }
    k.moveTo(-9.3, 2.5)
    k.lineTo(9.3, 2.5)
    k.stroke()
  }
  for (const s of [-1, 1]) {
    k.fillStyle = prechod(k, 0, -3, 0, -0.6, MODRA)
    obdlznik(k, s * 8.7 - 1.45, -3.05, 2.9, 2.2, 1)
    k.fill()
    k.fillStyle = 'rgb(255 255 255 / 0.5)'
    obdlznik(k, s * 8.7 - 1, -2.8, 2, 0.36, 0.18)
    k.fill()
  }
}
/** Blana trampolíny, prehnutá o `p` jednotiek. */
export function blana(k: Platno, p: number): void {
  k.lineCap = 'round'
  for (const [hrubka, farba, y] of [[1.5, '#172a4d', 0.12], [1, '#3b62a8', 0], [0.28, '#bcd6ff', -0.34]] as const) {
    k.strokeStyle = farba
    k.lineWidth = hrubka
    k.beginPath()
    k.moveTo(-7.7, -2.35 + y)
    k.quadraticCurveTo(0, -2.35 + y + p * 2, 7.7, -2.35 + y)
    k.stroke()
  }
}

function vetrakTelo(k: Platno): void {
  k.fillStyle = prechod(k, 0, -3, 0, 3, TYRKYS)
  obdlznik(k, -4, -2.7, 4.6, 5.4, [2.2, 0.6, 0.6, 2.2] as unknown as number)
  k.fill()
  k.fillStyle = 'rgb(255 255 255 / 0.5)'
  obdlznik(k, -3.2, -2.2, 3.4, 0.5, 0.25)
  k.fill()
  k.strokeStyle = 'rgb(0 50 50 / 0.5)'
  k.lineWidth = 0.28
  for (let i = 0; i < 3; i++) {
    k.beginPath()
    k.moveTo(-3.2 + i * 0.9, -0.6)
    k.lineTo(-3.2 + i * 0.9, 1.5)
    k.stroke()
  }
  k.strokeStyle = '#8d6420'
  k.lineWidth = 0.5
  k.beginPath()
  k.ellipse(1.1, 0, 1.3, 6.9, 0, Math.PI / 2, Math.PI * 1.5)
  k.stroke()
}
/** Lopatky videné zboku: pri otáčaní sa skracujú a predlžujú. */
export function lopatky(k: Platno, faza: number, rozmazane = 0): void {
  if (rozmazane > 0) {
    k.fillStyle = `rgb(255 236 190 / ${0.34 * rozmazane})`
    k.beginPath()
    k.ellipse(1.5, 0, 1, 6, 0, 0, TAU)
    k.fill()
  }
  for (let i = 0; i < 3; i++) {
    const u = faza + (i * TAU) / 3
    const [v, hlbka] = [Math.sin(u) * 5.9, Math.cos(u)]
    k.fillStyle = prechod(k, 0, 0, 0, v || 0.01, hlbka > 0 ? ['#d99a3a', '#ffe7a6'] : ['#8f5c18', '#d3a04a'])
    k.globalAlpha = 1 - rozmazane * 0.35
    k.beginPath()
    k.ellipse(1.5 + hlbka * 0.25, v / 2, 0.5 + Math.abs(hlbka) * 0.5, Math.abs(v) / 2 + 0.3, 0, 0, TAU)
    k.fill()
    k.globalAlpha = 1
  }
}
function vetrakKos(k: Platno): void {
  k.fillStyle = gula(k, 1.9, 0, 1.5, MOSADZ)
  kruh(k, 1.9, 0, 1.25)
  k.lineWidth = 0.26
  for (const s of [0.4, 0.75]) {
    k.strokeStyle = 'rgb(255 240 190 / 0.9)'
    k.beginPath()
    k.ellipse(1.5, 0, 2.3, 6.8 * s, 0, -Math.PI / 2, Math.PI / 2)
    k.stroke()
  }
  for (const [hrubka, farba] of [[0.95, '#85591a'], [0.6, '#f2ca6c'], [0.18, '#fffbe6']] as const) {
    k.strokeStyle = farba
    k.lineWidth = hrubka
    k.beginPath()
    k.ellipse(1.1, 0, 1.5, 6.7, 0, 0, TAU)
    k.stroke()
    k.beginPath()
    k.moveTo(1.3, -6.7)
    k.quadraticCurveTo(5.4, 0, 1.3, 6.7)
    k.stroke()
  }
}

function kocka(k: Platno, ktora: number): void {
  const [w, h] = [DOMINO.sirka, DOMINO.vyska]
  k.fillStyle = prechod(k, -w / 2, 0, w / 2, 0, LAK[ktora]!)
  obdlznik(k, -w / 2, -h / 2, w, h, 0.5)
  k.fill()
  k.fillStyle = 'rgb(255 255 255 / 0.55)'
  obdlznik(k, -w / 2 + 0.22, -h / 2 + 0.4, 0.3, h - 0.9, 0.15)
  k.fill()
  k.fillStyle = 'rgb(40 16 0 / 0.35)'
  k.fillRect(-w / 2 + 0.3, -0.12, w - 0.6, 0.24)
  k.fillStyle = '#fffaf0'
  for (const y of ktora % 2 ? [-3.2, -1.5, 2.3] : [-2.3, 1.5, 3.2]) kruh(k, 0.1, y, 0.4)
}

function patka(k: Platno): void {
  k.fillStyle = prechod(k, 0, -0.8, 0, 2, OCEL)
  obdlznik(k, -4, -0.9, 8, 2.9, [0.9, 0.9, 0.3, 0.3] as unknown as number)
  k.fill()
  k.fillStyle = 'rgb(20 30 50 / 0.3)'
  k.fillRect(-4, 1.6, 8, 0.4)
  for (const s of [-1, 1]) skrutka(k, s * 3.1, 0.6, 0.42, s)
}
function gombik(k: Platno, farby: Farby): void {
  k.fillStyle = prechod(k, 0, -3.1, 0, 0, farby)
  obdlznik(k, -2.9, -3, 5.8, 3, [1.7, 1.7, 0, 0] as unknown as number)
  k.fill()
  k.fillStyle = 'rgb(255 255 255 / 0.65)'
  obdlznik(k, -2, -2.65, 3.2, 0.5, 0.25)
  k.fill()
}

export interface Sprajt {
  readonly telo: HTMLCanvasElement
  readonly tien: HTMLCanvasElement
  /** Polovica strany plátna v jednotkách steny. */
  readonly px: number
  readonly py: number
  readonly maObrazok: boolean
}
/** Presah kresby za rozmer nárazu. */
const PRESAH = 2.4

export class Sprajty {
  readonly #hotove = new Map<MenoSprajtu, Sprajt>()
  constructor(
    /** Koľko bodov plátna má jednotka steny. */
    readonly mierka: number,
    readonly obrazky: Obrazky,
  ) {}

  daj(meno: MenoSprajtu): Sprajt {
    const hotovy = this.#hotove.get(meno)
    if (hotovy) return hotovy
    const { hw, hh, kresli } = NAVRHY[meno] as Navrh
    const [px, py, M] = [hw + PRESAH, hh + PRESAH, this.mierka]
    const nove = () => {
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.ceil(px * 2 * M))
      c.height = Math.max(1, Math.ceil(py * 2 * M))
      return c
    }
    const telo = nove()
    const k = telo.getContext('2d')!
    k.scale(M, M)
    k.translate(px, py)
    const o = this.obrazky.get(meno)
    if (o) {
      // Šírka sadne presne, výška sa smie trochu natiahnuť; čo je vyššie, presahuje dole, vrch drží hranu nárazu.
      const mx = (hw * 2) / o.w
      const my = Math.max(mx * 0.75, Math.min(mx * 1.35, (hh * 2) / o.h))
      k.drawImage(o.o, o.x, o.y, o.w, o.h, -hw, -hh, hw * 2, o.h * my)
    } else kresli(k)
    const tien = nove()
    const t = tien.getContext('2d')!
    // Tieň je len obrys: kresba ide mimo plátna a vrhá ho dnu. Takto ho vie aj prehliadač bez filtrov.
    t.shadowColor = 'rgb(22 14 30 / 0.5)'
    t.shadowBlur = 1.5 * M
    t.shadowOffsetX = telo.width * 2
    t.drawImage(telo, -telo.width * 2, 0)
    const s: Sprajt = { telo, tien, px, py, maObrazok: o !== undefined }
    this.#hotove.set(meno, s)
    return s
  }

  /** Nakreslí sprajt; `k` je v jednotkách steny. */
  kresli(k: Platno, meno: MenoSprajtu, x: number, y: number, uhol = 0, sx = 1, sy = 1): void {
    const { telo, px, py } = this.daj(meno)
    k.save()
    k.translate(x, y)
    if (uhol) k.rotate(uhol)
    if (sx !== 1 || sy !== 1) k.scale(sx, sy)
    k.drawImage(telo, -px, -py, px * 2, py * 2)
    k.restore()
  }
  tien(k: Platno, meno: MenoSprajtu, x: number, y: number, uhol = 0, daleko = 1): void {
    const { tien, px, py } = this.daj(meno)
    k.save()
    k.translate(x + 1 * daleko, y + 1.7 * daleko)
    if (uhol) k.rotate(uhol)
    k.drawImage(tien, -px, -py, px * 2, py * 2)
    k.restore()
  }
}
