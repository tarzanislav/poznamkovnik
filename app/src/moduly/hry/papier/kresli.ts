// SPDX-License-Identifier: MPL-2.0
// Kresba papiera: farebná a svetlá strana, vzor, tiene medzi vrstvami, zdvihnutý roh a dozdobenie hotového modelu.

import { farba as farbaCislo } from '../tvorive/farby'
import { type Model, zaciatok } from './modely'
import { type Bod, type Krok, type Ohyb, ohni, os, type Papier, priebeh, type Ram, ram } from './sklad'

type K = CanvasRenderingContext2D
export const VZORY = ['hladky', 'bodky', 'pasiky', 'kocky'] as const
export type Vzor = (typeof VZORY)[number]
export interface Vzhlad {
  readonly farba: number
  readonly vzor: Vzor
}
const rgb = (h: string): readonly number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const ton = (h: string, k: number): string => `rgb(${rgb(h).map((v) => Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k)).join(' ')})`

function cesta(k: K, p: readonly Bod[]): void {
  k.beginPath()
  for (const [x, y] of p) k.lineTo(x, y)
  k.closePath()
}
function vzorka(k: K, v: Vzor): void {
  k.fillStyle = 'rgb(255 255 255 / 0.5)'
  if (v === 'bodky') for (let y = -10; y < 20; y++) for (let x = -12; x < 12; x++) (k.beginPath(), k.arc((x + (y % 2 ? 0.5 : 0)) * 0.1, y * 0.0866, 0.018, 0, 7), k.fill())
  else if (v === 'pasiky') for (let x = -24; x < 24; x++) k.fillRect(x * 0.08, -1.5, 0.028, 4)
  else if (v === 'kocky') for (let i = -24; i < 24; i++) ((k.globalAlpha = 0.5), k.fillRect(i * 0.1, -1.5, 0.05, 4), k.fillRect(-2, i * 0.1, 4, 0.05), (k.globalAlpha = 1))
}
/** Nakreslí kôpku vrstiev. `zdvih` 0 až 1 hovorí, ako vysoko je nad ostatnými tých `hore` navrchu. */
export function kresliPapier(k: K, papier: Papier, v: Vzhlad, mier: number, hore = 0, zdvih = 0): void {
  const hex = farbaCislo(v.farba, false)
  const [x0, y0, x1, y1] = ram(papier)
  const svetlo = (a: number, b: number) => {
    const g = k.createLinearGradient(x0, y0, x1, y1)
    g.addColorStop(0, ton(hex, a))
    g.addColorStop(1, ton(hex, b))
    return g
  }
  papier.forEach((vrstva, i) => {
    const hybe = i >= papier.length - hore
    k.save()
    cesta(k, vrstva.p)
    k.shadowColor = `rgb(38 26 62 / ${hybe ? 0.3 + 0.1 * zdvih : 0.24})`
    k.shadowBlur = mier * (hybe ? 0.03 + 0.1 * zdvih : 0.022)
    k.shadowOffsetY = mier * (hybe ? 0.01 + 0.06 * zdvih : 0.006)
    k.shadowOffsetX = mier * (hybe ? 0.03 * zdvih : 0.003)
    k.fillStyle = vrstva.lic ? svetlo(1.1, 0.9) : svetlo(1.9, 1.76)
    k.fill()
    k.restore()
    if (vrstva.lic && v.vzor !== 'hladky') {
      k.save()
      cesta(k, vrstva.p)
      k.clip()
      vzorka(k, v.vzor)
      k.restore()
    }
    cesta(k, vrstva.p)
    k.lineJoin = 'round'
    k.lineWidth = 0.004
    k.strokeStyle = vrstva.lic ? ton(hex, 0.72) : ton(hex, 1.5)
    k.stroke()
  })
}
/** Lesk na papieri, ktorý sa práve prehýba: pri ohybe svetlo, pri hrote tieň. */
export function kresliOhyb(k: K, papier: Papier, o: Ohyb, t: number, v: Vzhlad, mier: number): void {
  const { papier: p, pohyb, os: q } = ohni(papier, o, t)
  const zdvih = Math.sin(Math.PI * Math.min(1, t))
  if (o.dozadu) {
    kresliPapier(k, p, v, mier)
    return
  }
  kresliPapier(k, p, v, mier, pohyb, zdvih)
  if (zdvih < 0.02) return
  for (const vr of p.slice(p.length - pohyb).slice(-1)) {
    k.save()
    cesta(k, vr.p)
    k.clip()
    // Smer od ohybu k hrotu.
    const [nx, ny] = [-q.n[0], -q.n[1]]
    const [bx, by] = [q.n[0] * q.c, q.n[1] * q.c]
    const g = k.createLinearGradient(bx, by, bx + nx * 0.5, by + ny * 0.5)
    g.addColorStop(0, `rgb(30 16 50 / ${0.3 * zdvih})`)
    g.addColorStop(0.16, `rgb(255 255 255 / ${0.42 * zdvih})`)
    g.addColorStop(0.5, `rgb(255 255 255 / 0)`)
    g.addColorStop(1, `rgb(30 16 50 / ${0.16 * zdvih})`)
    k.fillStyle = g
    k.fillRect(-3, -3, 6, 7)
    k.restore()
  }
}
/** Čiarkovaná čiara budúceho ohybu, šípka, roh na chytenie a krúžok, kam patrí. */
export function kresliNavod(k: K, papier: Papier, o: Ohyb, t: number, mier: number, pulz: number): void {
  const q = os(o.z, o.na)
  const px = 1 / mier
  const r = ram(papier)
  // Priamka orezaná papierom.
  const body = papier.flatMap((v) => v.p.flatMap((a, i): Bod[] => {
    const b = v.p[(i + 1) % v.p.length]!
    const [sa, sb] = [q.n[0] * a[0] + q.n[1] * a[1] - q.c, q.n[0] * b[0] + q.n[1] * b[1] - q.c]
    if (sa * sb > 0 || sa === sb) return []
    const u = sa / (sa - sb)
    return [[a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]]
  }))
  if (body.length > 1) {
    const podla = (b: Bod) => -q.n[1] * b[0] + q.n[0] * b[1]
    const [od, po] = [body.reduce((a, b) => (podla(b) < podla(a) ? b : a)), body.reduce((a, b) => (podla(b) > podla(a) ? b : a))]
    k.lineCap = 'round'
    for (const [s, f] of [[6, 'rgb(255 255 255 / 0.9)'], [2.6, '#2b2350']] as const) {
      k.strokeStyle = f
      k.lineWidth = s * px
      k.setLineDash(s > 3 ? [] : [9 * px, 7 * px])
      k.beginPath()
      k.moveTo(...od)
      k.lineTo(...po)
      k.stroke()
    }
    k.setLineDash([])
  }
  const [a, b] = [o.z, o.na]
  const d = Math.hypot(b[0] - a[0], b[1] - a[1])
  // Oblúk sa vydúva preč od stredu papiera.
  const stred = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2] as const
  const kolmo: Bod = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]
  const s = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const
  const zn = (s[0] + kolmo[0] * 0.01 - stred[0]) ** 2 + (s[1] + kolmo[1] * 0.01 - stred[1]) ** 2 > (s[0] - stred[0]) ** 2 + (s[1] - stred[1]) ** 2 ? 1 : -1
  const c: Bod = [s[0] + kolmo[0] * zn * d * 0.34, s[1] + kolmo[1] * zn * d * 0.34]
  if (t < 0.05) {
    k.strokeStyle = '#2b2350'
    k.lineWidth = 3 * px
    k.lineCap = 'round'
    k.beginPath()
    k.moveTo(a[0] + (c[0] - a[0]) * 0.16, a[1] + (c[1] - a[1]) * 0.16)
    const k1: Bod = [b[0] + (c[0] - b[0]) * 0.2, b[1] + (c[1] - b[1]) * 0.2]
    k.quadraticCurveTo(c[0], c[1], ...k1)
    k.stroke()
    const u = Math.atan2(k1[1] - c[1], k1[0] - c[0])
    k.fillStyle = '#2b2350'
    k.beginPath()
    k.moveTo(k1[0] + Math.cos(u) * 9 * px, k1[1] + Math.sin(u) * 9 * px)
    for (const e of [2.5, -2.5]) k.lineTo(k1[0] + Math.cos(u + e) * 9 * px, k1[1] + Math.sin(u + e) * 9 * px)
    k.fill()
  }
  // Kam roh patrí.
  k.lineWidth = 3.5 * px
  for (const [f, w] of [['#ffffff', 7], ['#1f9d6b', 3.5]] as const) {
    k.strokeStyle = f
    k.lineWidth = w * px
    k.beginPath()
    k.arc(b[0], b[1], 11 * px, 0, 7)
    k.stroke()
  }
  const [x, y] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  k.fillStyle = `rgb(47 111 214 / ${0.28 - 0.16 * pulz})`
  k.beginPath()
  k.arc(x, y, (13 + 9 * pulz) * px, 0, 7)
  k.fill()
  for (const [f, w] of [['#ffffff', 11.5], ['#2f6fd6', 8.5]] as const) {
    k.fillStyle = f
    k.beginPath()
    k.arc(x, y, w * px, 0, 7)
    k.fill()
  }
}

function hrot(k: K, x: number, y: number, u: number, v: number): void {
  k.beginPath()
  k.moveTo(x + Math.cos(u) * v, y + Math.sin(u) * v)
  for (const e of [2.5, -2.5]) k.lineTo(x + Math.cos(u + e) * v, y + Math.sin(u + e) * v)
  k.fill()
}
/** Šípky pri kroku bez rohu: otočenie, otvorenie a roztiahnutie. */
export function kresliZnak(k: K, papier: Papier, krok: Exclude<Krok, Ohyb>, mier: number): void {
  const px = 1 / mier
  const [x0, y0, x1, y1] = ram(papier)
  const [cx, w] = [(x0 + x1) / 2, x1 - x0]
  k.lineCap = 'round'
  const sipka = (a: Bod, c: Bod, b: Bod) => {
    const u = Math.atan2(b[1] - c[1], b[0] - c[0])
    for (const [s, f] of [[9, '#ffffff'], [4, '#2b2350']] as const) {
      k.strokeStyle = k.fillStyle = f
      k.lineWidth = s * px
      k.beginPath()
      k.moveTo(...a)
      k.quadraticCurveTo(...c, ...b)
      k.stroke()
      hrot(k, b[0], b[1], u, (s > 5 ? 17 : 13) * px)
    }
  }
  if (krok.druh === 'otoc') sipka([cx - w * 0.3, y1 + 16 * px], [cx, y1 + 52 * px], [cx + w * 0.28, y1 + 20 * px])
  else if (krok.tah === 'dnu') for (const s of [-1, 1]) sipka([cx + s * (w / 2 + 6 * px), y1 - 6 * px], [cx + s * w * 0.38, y1 + 16 * px], [cx + s * w * 0.16, y1 - 4 * px])
  else for (const s of [-1, 1]) sipka([cx + s * 8 * px, y0 + 18 * px], [cx + s * w * 0.28, y0 - 6 * px], [cx + s * (w * 0.52), y0 + w * 0.2])
}

// ── Dozdobenie ──
const D = Math.SQRT1_2
const Y = D
const oko = (k: K, x: number, y: number, r: number) => {
  k.fillStyle = '#2b2136'
  k.beginPath()
  k.ellipse(x, y, r, r * 1.2, 0, 0, 7)
  k.fill()
  k.fillStyle = '#fff'
  k.beginPath()
  k.arc(x - r * 0.3, y - r * 0.45, r * 0.36, 0, 7)
  k.fill()
}
function ciara(k: K, f: string, w: number, d: string): void {
  k.strokeStyle = f
  k.lineWidth = w
  k.lineCap = 'round'
  k.lineJoin = 'round'
  k.stroke(new Path2D(d))
}
function plocha(k: K, f: string | CanvasGradient, d: string): void {
  k.fillStyle = f
  k.fill(new Path2D(d))
}
/** Čo je za papierom a čo na ňom. */
const OZDOBY: Readonly<Record<string, { readonly pod?: (k: K, v: Vzhlad) => void; readonly nad?: (k: K, v: Vzhlad) => void; readonly ram?: Ram }>> = {
  tulipan: {
    ram: [-0.55, -0.75, 0.55, 0.72],
    pod(k) {
      const g = k.createLinearGradient(-0.03, 0, 0.03, 0)
      g.addColorStop(0, '#7ac263')
      g.addColorStop(1, '#3d8a45')
      plocha(k, g, 'M-.026-.02C-.02.25-.03.45-.022.7H.026C.02.45.03.25.026-.02Z')
      plocha(k, '#5fb356', 'M0 .6C-.05.42-.2.3-.4.2C-.4.42-.24.6 0 .66Z')
      plocha(k, '#4a9a4c', 'M0 .58C.05.36.18.2.36.1C.4.34.26.55 0 .64Z')
      ciara(k, '#3d8a45', 0.008, 'M-.02.62C-.12.46-.24.34-.36.25M.02.6C.1.42.22.28.33.17')
    },
  },
  psik: {
    nad(k) {
      oko(k, -0.14, 0.15, 0.034)
      oko(k, 0.14, 0.15, 0.034)
      plocha(k, '#2b2136', 'M-.062.3C-.07.262.07.262.062.3C.055.34.02.36 0 .362C-.02.36-.055.34-.062.3Z')
      plocha(k, '#e8647c', 'M-.032.43H.032V.47C.032.515-.032.515-.032.47Z')
      ciara(k, '#2b2136', 0.014, 'M0 .36V.405M-.075.4C-.06.445-.01.445 0 .405C.01.445.06.445.075.4')
      plocha(k, 'rgb(255 255 255 / .55)', 'M-.04.285C-.035.275-.005.275-.005.285C-.005.295-.038.297-.04.285Z')
    },
  },
  macka: {
    nad(k) {
      for (const s of [-1, 1]) {
        k.save()
        k.scale(s, 1)
        plocha(k, '#8fd16a', 'M.09-.27C.13-.33.21-.33.25-.28C.21-.235.13-.235.09-.27Z')
        plocha(k, '#2b2136', 'M.17-.315C.188-.29.188-.265.17-.242C.152-.265.152-.29.17-.315Z')
        ciara(k, '#4a3a4e', 0.008, 'M.1-.14L.4-.19M.1-.12L.4-.115M.09-.1L.36-.04')
        k.restore()
      }
      plocha(k, '#e8647c', 'M-.036-.165H.036L0-.125Z')
      ciara(k, '#4a3a4e', 0.011, 'M0-.125V-.1M-.05-.1C-.04-.07-.005-.07 0-.1C.005-.07.04-.07.05-.1')
    },
  },
  obalka: {
    nad(k) {
      k.save()
      k.translate(0, 0.1)
      k.shadowColor = 'rgb(60 10 30 / .4)'
      k.shadowBlur = 8
      k.shadowOffsetY = 3
      const g = k.createRadialGradient(-0.03, -0.04, 0.01, 0, 0, 0.11)
      g.addColorStop(0, '#ff8a9c')
      g.addColorStop(1, '#c8203f')
      plocha(k, g, 'M0 .085C-.05.045-.095.01-.095-.03C-.095-.085-.03-.1 0-.05C.03-.1.095-.085.095-.03C.095.01.05.045 0 .085Z')
      k.restore()
    },
  },
  poharik: {
    ram: [-0.5, -0.85, 0.5, 0.03],
    pod(k) {
      const g = k.createLinearGradient(0, -0.5, 0, -0.36)
      g.addColorStop(0, '#ffd166')
      g.addColorStop(1, '#f2982c')
      plocha(k, g, 'M-.27-.4C-.26-.47-.1-.49 0-.49S.26-.47.27-.4L.24-.3H-.24Z')
      ciara(k, '#ffffff', 0.042, 'M.02-.35L.13-.74L.26-.78')
      ciara(k, '#e0455a', 0.03, 'M.02-.35L.13-.74L.26-.78')
      k.setLineDash([0.03, 0.045])
      ciara(k, '#ffffff', 0.03, 'M.02-.35L.13-.74L.26-.78')
      k.setLineDash([])
    },
  },
  srdce: {
    nad(k) {
      plocha(k, 'rgb(255 255 255 / .42)', 'M-.29-.25C-.28-.32-.22-.37-.15-.36C-.2-.34-.24-.29-.245-.23C-.247-.2-.29-.2-.29-.25Z')
    },
  },
  ciapka: {
    ram: [-0.6, Y - 0.06, 0.6, Y + 0.95],
    pod(k) {
      const g = k.createRadialGradient(-0.1, Y + 0.42, 0.05, 0, Y + 0.5, 0.42)
      g.addColorStop(0, '#ffe0c2')
      g.addColorStop(1, '#eeb185')
      k.fillStyle = g
      k.beginPath()
      k.ellipse(0, Y + 0.5, 0.34, 0.38, 0, 0, 7)
      k.fill()
      for (const s of [-1, 1]) (k.beginPath(), k.ellipse(s * 0.34, Y + 0.53, 0.05, 0.075, 0, 0, 7), k.fill())
      oko(k, -0.13, Y + 0.56, 0.032)
      oko(k, 0.13, Y + 0.56, 0.032)
      k.fillStyle = 'rgb(240 110 110 / .4)'
      for (const s of [-1, 1]) (k.beginPath(), k.ellipse(s * 0.2, Y + 0.65, 0.05, 0.035, 0, 0, 7), k.fill())
      ciara(k, '#8a4a3a', 0.016, `M-.1 ${Y + 0.69}C-.05 ${Y + 0.76} .05 ${Y + 0.76} .1 ${Y + 0.69}`)
    },
    nad(k) {
      k.save()
      k.translate(0, Y + 0.19)
      k.fillStyle = '#ffcf45'
      k.shadowColor = 'rgb(60 40 10 / .4)'
      k.shadowBlur = 6
      k.beginPath()
      for (let i = 0; i < 10; i++) k.lineTo(Math.sin((i * Math.PI) / 5) * (i % 2 ? 0.028 : 0.066), -Math.cos((i * Math.PI) / 5) * (i % 2 ? 0.028 : 0.066))
      k.closePath()
      k.fill()
      k.restore()
    },
  },
  lodka: {
    ram: [-0.68, Y - 0.16, 0.68, Y + 0.78],
    pod(k) {
      ciara(k, '#8a5f3c', 0.014, `M0 ${Y + 0.02}V${Y - 0.13}`)
      plocha(k, '#e0455a', `M.006 ${Y - 0.13}C.06 ${Y - 0.15} .08 ${Y - 0.1} .15 ${Y - 0.11}V${Y - 0.03}C.08 ${Y - 0.02} .06 ${Y - 0.07} .006 ${Y - 0.05}Z`)
    },
    nad(k) {
      const y = Y + 0.44
      for (const [d, f] of [[0, '#6cc0e8'], [0.07, '#4aa8d8'], [0.15, '#3590c4']] as const) {
        let p = `M-.68 ${y + d}`
        for (let i = 0; i < 9; i++) p += `q.0378-.045 .0756 0t.0756 0`
        plocha(k, f, `${p}V${Y + 0.72}q0 .06-.06 .06H-.62q-.06 0-.06-.06Z`)
      }
    },
  },
}
/** Lietadlo v lete; zloženina sama je už len úzky pásik. */
function lietadlo(k: K, v: Vzhlad): void {
  const hex = farbaCislo(v.farba, false)
  k.save()
  k.translate(0, 0.7)
  k.setLineDash([0.03, 0.035])
  ciara(k, 'rgb(90 110 160 / .55)', 0.013, 'M-.66.52C-.4.62-.1.5-.16.3C-.2.14-.42.2-.36.36C-.32.47-.16.4-.06.2')
  k.setLineDash([])
  k.shadowColor = 'rgb(38 26 62 / .28)'
  k.shadowBlur = 16
  k.shadowOffsetY = 12
  plocha(k, ton(hex, 0.62), 'M.58-.52L-.02.16L.06.3Z')
  plocha(k, ton(hex, 0.86), 'M.58-.52L-.02.16L-.1.02Z')
  k.shadowColor = 'transparent'
  const g = k.createLinearGradient(-0.5, -0.1, 0.5, -0.4)
  g.addColorStop(0, ton(hex, 1.22))
  g.addColorStop(1, ton(hex, 1))
  plocha(k, g, 'M.58-.52L-.56-.1L-.1.02Z')
  const h = k.createLinearGradient(0, 0.3, 0.5, -0.4)
  h.addColorStop(0, ton(hex, 1.1))
  h.addColorStop(1, ton(hex, 0.9))
  plocha(k, h, 'M.58-.52L.06.12L.3.34Z')
  ciara(k, ton(hex, 1.6), 0.006, 'M.58-.52L-.1.02M.58-.52L.06.12')
  k.restore()
}
export const ramHotoveho = (m: Model, papier: Papier): Ram => (m.id === 'lietadlo' ? [-0.7, 0, 0.7, 1.36] : (OZDOBY[m.id]?.ram ?? ram(papier)))
export function kresliHotove(k: K, m: Model, papier: Papier, v: Vzhlad, mier: number): void {
  if (m.id === 'lietadlo') return lietadlo(k, v)
  OZDOBY[m.id]?.pod?.(k, v)
  kresliPapier(k, papier, v, mier)
  OZDOBY[m.id]?.nad?.(k, v)
}
/** Zmestí `r` do obdĺžnika a vráti mierku. */
export function umiestni(k: K, r: Ram, x: number, y: number, w: number, h: number, okraj = 0.08): number {
  const mier = Math.min(w / (r[2] - r[0]), h / (r[3] - r[1])) * (1 - 2 * okraj)
  k.setTransform(mier, 0, 0, mier, x + w / 2 - ((r[0] + r[2]) / 2) * mier, y + h / 2 - ((r[1] + r[3]) / 2) * mier)
  return mier
}
export function kresliUkazku(p: HTMLCanvasElement, m: Model, vzor: Vzor = 'hladky'): void {
  const k = p.getContext('2d')!
  k.setTransform(1, 0, 0, 1, 0, 0)
  k.clearRect(0, 0, p.width, p.height)
  const papier = priebeh(zaciatok(m), m.kroky).at(-1)!
  const mier = umiestni(k, ramHotoveho(m, papier), 0, 0, p.width, p.height, 0.07)
  kresliHotove(k, m, papier, { farba: m.farba, vzor }, mier)
}

/** Celý postup na jednom liste, aby sa dal vytlačiť a skladať podľa neho naozaj. */
export function postup(m: Model, v: Vzhlad, nadpis: string, podnadpis: string, vety: readonly string[]): HTMLCanvasElement {
  const papiere = priebeh(zaciatok(m), m.kroky)
  const [W, okraj, medzera] = [1654, 84, 36]
  const stlpcov = m.kroky.length < 6 ? 2 : 3
  const sirka = (W - 2 * okraj - (stlpcov - 1) * medzera) / stlpcov
  const vyska = sirka * 0.82 + 150
  const riadkov = Math.ceil((m.kroky.length + 1) / stlpcov)
  const o = document.createElement('canvas')
  o.width = W
  o.height = Math.round(230 + riadkov * (vyska + medzera) + 30)
  const k = o.getContext('2d')!
  k.fillStyle = '#ffffff'
  k.fillRect(0, 0, o.width, o.height)
  k.fillStyle = '#231c36'
  k.font = '700 72px system-ui, sans-serif'
  k.fillText(nadpis, okraj, 126)
  k.fillStyle = '#5a5470'
  k.font = '36px system-ui, sans-serif'
  k.fillText(podnadpis, okraj, 182)
  for (let i = 0; i <= m.kroky.length; i++) {
    const [x, y] = [okraj + (i % stlpcov) * (sirka + medzera), 226 + Math.floor(i / stlpcov) * (vyska + medzera)]
    k.setTransform(1, 0, 0, 1, 0, 0)
    k.fillStyle = '#f2f5f3'
    k.beginPath()
    k.roundRect(x, y, sirka, vyska, 30)
    k.fill()
    const [pole, krok] = [sirka * 0.82, m.kroky[i] as Krok | undefined]
    const p = papiere[i]!
    k.save()
    if (!krok) {
      const mier = umiestni(k, ramHotoveho(m, p), x, y, sirka, pole, 0.07)
      kresliHotove(k, m, p, v, mier)
    } else {
      const dalsi = krok.druh === 'ohni' ? papiere[i + 1]! : p
      const mier = umiestni(k, ram(p, dalsi), x, y + 20, sirka, pole - 20, 0.13)
      kresliPapier(k, p, v, mier)
      if (krok.druh === 'ohni') kresliNavod(k, p, krok, 0, mier * 0.55, 0)
      else kresliZnak(k, p, krok, mier * 0.55)
    }
    k.restore()
    k.setTransform(1, 0, 0, 1, 0, 0)
    k.fillStyle = '#23573f'
    k.beginPath()
    k.arc(x + 44, y + 44, 28, 0, 7)
    k.fill()
    k.fillStyle = '#ffffff'
    k.font = '700 32px system-ui, sans-serif'
    k.textAlign = 'center'
    k.fillText(krok ? String(i + 1) : '✓', x + 44, y + 55)
    k.textAlign = 'left'
    k.fillStyle = '#231c36'
    const velkost = stlpcov === 2 ? 32 : 28
    k.font = `${velkost}px system-ui, sans-serif`
    let riadok = ''
    let n = 0
    for (const slovo of (vety[i] ?? '').split(' ')) {
      if (riadok && k.measureText(`${riadok} ${slovo}`).width > sirka - 56) ((k.fillText(riadok, x + 28, y + pole + 34 + n * velkost * 1.25), (riadok = slovo), n++))
      else riadok = riadok ? `${riadok} ${slovo}` : slovo
    }
    k.fillText(riadok, x + 28, y + pole + 34 + n * velkost * 1.25)
  }
  return o
}
