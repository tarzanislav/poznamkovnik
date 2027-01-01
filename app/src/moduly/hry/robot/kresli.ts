// SPDX-License-Identifier: MPL-2.0
// Ostrov videný mierne zhora. More a zem sa namaľujú raz do dvoch plátien; potom sa každý obrázok len poskladá: more, pena,
// zem, veci a robot podľa riadkov. Poloha robota sa počíta z kroku a času, kresba si nič nepamätá.

import { nahodaZo } from '../nahoda'
import { kresliRobota, kresliVec, type Nalada, type Vec } from './postava'
import { jeVoda, kusov, policko, riadkov, type Smer, type Stav, type Udalost, VPRED } from './svet'

/** Výška políčka a útesu k jeho šírke. */
const V = 0.76
const UTES = 0.36
const MAX_W = 96

export interface Miera {
  readonly w: number
  readonly h: number
  readonly d: number
  readonly x: number
  readonly y: number
}
/** Miesto na krajoch, kde na plátne ležia štítky: vľavo ostrovy, vpravo náklad robota. */
export interface Okraje {
  readonly hore: number
  readonly vlavo: number
  readonly vpravo: number
}
export const BEZ_OKRAJOV: Okraje = { hore: 0, vlavo: 0, vpravo: 0 }
/** Najväčšie políčko, pri ktorom sa ostrov zmestí. Hore treba miesto na hlavu robota a stromy, dole na útes. */
export const sirkaPolicka = (s: Stav, sirka: number, vyska: number, o: Okraje): number =>
  Math.min((sirka - o.vlavo - o.vpravo) / (s.stlpcov + 1.1), (vyska - o.hore) / (riadkov(s) * V + UTES + 0.95), MAX_W * Math.max(1, sirka / 700))
export function zmeraj(s: Stav, sirka: number, vyska: number, o: Okraje = BEZ_OKRAJOV): Miera {
  const r = riadkov(s)
  const w = sirkaPolicka(s, sirka, vyska, o)
  const h = w * V
  // Kde je miesta dosť, stojí ostrov v strede celého plátna, nie len medzi štítkami.
  const volne = (sirka - s.stlpcov * w) / 2
  const x = Math.min(Math.max(volne, o.vlavo + w * 0.3), sirka - o.vpravo - s.stlpcov * w - w * 0.3)
  return { w, h, d: w * UTES, x: o.vlavo + o.vpravo === 0 ? volne : x, y: o.hore + (vyska - o.hore - r * h - w * (UTES - 0.55)) / 2 }
}

export type Obrazky = Partial<Readonly<Record<Vec | 'hore' | 'dole' | 'vlavo' | 'vpravo', HTMLImageElement | undefined>>>
/** Čo sa práve deje s robotom: z ktorého stavu do ktorého a ako ďaleko to je (0 až 1). */
export interface Dej {
  readonly pred: Stav
  readonly stav: Stav
  readonly udalost?: Udalost | undefined
  readonly podmienka?: boolean | undefined
  readonly t: number
}
export interface Obraz {
  readonly cas: number
  readonly noc: boolean
  readonly dej: Dej
  /** Úloha je splnená: robot skáče od radosti. */
  readonly oslava?: number | undefined
}

type K = CanvasRenderingContext2D
type JeZem = (x: number, y: number) => boolean

/** Obrys zeme: vonkajšie rohy zaoblené, vnútorné vyplnené oblukom. */
function obrys(k: K, s: Stav, je: JeZem, m: Miera, r: number): void {
  k.beginPath()
  const e = 0.6
  for (let y = 0; y < riadkov(s); y++) {
    for (let x = 0; x < s.stlpcov; x++) {
      const [x0, y0, x1, y1] = [m.x + x * m.w, m.y + y * m.h, m.x + (x + 1) * m.w, m.y + (y + 1) * m.h]
      const [l, p, h, d] = [je(x - 1, y), je(x + 1, y), je(x, y - 1), je(x, y + 1)]
      if (je(x, y)) k.roundRect(x0 - (l ? e : 0), y0 - (h ? e : 0), m.w + (l ? e : 0) + (p ? e : 0), m.h + (h ? e : 0) + (d ? e : 0), [l || h ? 0 : r, h || p ? 0 : r, p || d ? 0 : r, d || l ? 0 : r])
      else {
        const q = r * 0.75
        const kut = (ax: number, ay: number, sx: number, sy: number) => {
          k.moveTo(ax - sx * e, ay - sy * e)
          k.lineTo(ax + sx * q, ay - sy * e)
          k.quadraticCurveTo(ax, ay, ax - sx * e, ay + sy * q)
          k.closePath()
        }
        if (l && h && je(x - 1, y - 1)) kut(x0, y0, 1, 1)
        if (p && h && je(x + 1, y - 1)) kut(x1, y0, -1, 1)
        if (l && d && je(x - 1, y + 1)) kut(x0, y1, 1, -1)
        if (p && d && je(x + 1, y + 1)) kut(x1, y1, -1, -1)
      }
    }
  }
}
const jeMost = (z: string) => z === '='
const zemou = (s: Stav): JeZem => (x, y) => {
  const z = policko(s, x, y)
  return !jeVoda(z) && !jeMost(z)
}

export function namalujMore(k: K, s: Stav, m: Miera, sirka: number, vyska: number): void {
  const je = zemou(s)
  const g = k.createLinearGradient(0, 0, sirka * 0.35, vyska)
  ;['#8fe3dc', '#45bfc9', '#2493b4', '#1f76a0'].forEach((f, i) => g.addColorStop(i / 3, f))
  k.fillStyle = g
  k.fillRect(0, 0, sirka, vyska)
  const ziara = k.createRadialGradient(sirka * 0.16, 0, 0, sirka * 0.16, 0, Math.max(sirka, vyska) * 0.8)
  ziara.addColorStop(0, 'rgb(255 255 240 / 0.5)')
  ziara.addColorStop(1, 'rgb(255 255 240 / 0)')
  k.fillStyle = ziara
  k.fillRect(0, 0, sirka, vyska)
  // Plytčina okolo ostrova: čím bližšie k brehu, tým svetlejšia.
  k.save()
  k.translate(0, m.d)
  k.lineJoin = 'round'
  obrys(k, s, je, m, m.w * 0.3)
  for (let i = 0; i < 26; i++) {
    k.strokeStyle = `rgb(200 255 236 / ${0.018 + i * 0.0011})`
    k.lineWidth = m.w * (1.9 - i * 0.064)
    k.stroke()
  }
  k.restore()
  // Tieň ostrova na vode padá doprava dole.
  k.save()
  k.translate(m.w * 0.12, m.d + m.w * 0.1)
  obrys(k, s, je, m, m.w * 0.3)
  k.fillStyle = 'rgb(10 60 90 / 0.35)'
  k.fill()
  k.restore()
}

export function namalujZem(k: K, s: Stav, m: Miera): void {
  const je = zemou(s)
  const r = m.w * 0.27
  const nahoda = nahodaZo([...s.zem].reduce((n, z) => (n * 31 + z.charCodeAt(0)) >>> 0, s.stlpcov))
  const pole = [...s.zem].map((z, i) => ({ z, x: i % s.stlpcov, y: Math.floor(i / s.stlpcov) }))

  // Útes: ten istý tvar po vrstvách zdola nahor, každá vrstva má vlastný odtieň ako usadená hornina.
  const krok = Math.max(1, Math.round(m.d / 34))
  for (let o = Math.ceil(m.d); o > 0; o -= krok) {
    const p = o / m.d
    k.save()
    k.translate(0, o)
    obrys(k, s, je, m, r)
    const pas = Math.sin(o * 0.9) * 2.5 + (Math.floor(p * 7) % 2 ? -3 : 2)
    k.fillStyle = p > 0.9 ? 'oklch(46% 0.03 220)' : `oklch(${64 - p * 20 + pas}% ${0.085 - p * 0.035} ${62 - p * 14})`
    k.fill()
    k.restore()
  }
  // Čelná stena: trhliny, kamienky a previsnutá tráva.
  for (const { x, y } of pole.filter((q) => je(q.x, q.y) && !je(q.x, q.y + 1))) {
    const [x0, y0] = [m.x + x * m.w, m.y + (y + 1) * m.h]
    const [l, p] = [je(x - 1, y) ? 0 : r * 0.8, je(x + 1, y) ? 0 : r * 0.8]
    const g = k.createLinearGradient(0, y0, 0, y0 + m.d)
    g.addColorStop(0, 'rgb(40 24 10 / 0.42)')
    g.addColorStop(0.45, 'rgb(40 24 10 / 0)')
    k.fillStyle = g
    k.fillRect(x0 + l, y0, m.w - l - p, m.d)
    k.lineCap = 'round'
    for (let i = 0; i < 4; i++) {
      const kx = x0 + l + nahoda() * (m.w - l - p)
      const ky = y0 + m.d * (0.3 + nahoda() * 0.35)
      k.strokeStyle = i % 2 ? 'rgb(60 36 18 / 0.35)' : 'rgb(255 235 200 / 0.28)'
      k.lineWidth = m.w * 0.018
      k.beginPath()
      k.moveTo(kx, ky)
      k.lineTo(kx + (nahoda() - 0.5) * m.w * 0.06, ky + m.d * (0.14 + nahoda() * 0.2))
      k.stroke()
    }
  }

  // Tráva
  k.save()
  obrys(k, s, je, m, r)
  const dole = m.y + riadkov(s) * m.h
  const g = k.createLinearGradient(m.x, m.y, m.x + s.stlpcov * m.w * 0.5, dole)
  ;['#c3e87a', '#97d35f', '#71bb52'].forEach((f, i) => g.addColorStop(i / 2, f))
  k.fillStyle = g
  k.fill()
  k.clip()
  for (const { x, y } of pole) {
    if (!je(x, y)) continue
    const [x0, y0] = [m.x + x * m.w, m.y + y * m.h]
    // Políčka sa striedajú len jemne, aby sa dali spočítať.
    k.fillStyle = (x + y) % 2 ? 'rgb(28 110 50 / 0.13)' : 'rgb(255 255 200 / 0.1)'
    k.beginPath()
    k.roundRect(x0 + m.w * 0.03, y0 + m.w * 0.03, m.w * 0.94, m.h - m.w * 0.06, m.w * 0.13)
    k.fill()
    for (let i = 0; i < 5; i++) {
      const [tx, ty] = [x0 + m.w * (0.1 + nahoda() * 0.8), y0 + m.h * (0.16 + nahoda() * 0.74)]
      const v = m.w * (0.05 + nahoda() * 0.04)
      k.strokeStyle = nahoda() < 0.5 ? 'rgb(40 120 50 / 0.45)' : 'rgb(235 255 170 / 0.55)'
      k.lineWidth = m.w * 0.016
      k.lineCap = 'round'
      for (const o of [-0.55, 0, 0.55]) {
        k.beginPath()
        k.moveTo(tx + o * v * 0.35, ty)
        k.lineTo(tx + o * v, ty - v * (1 - Math.abs(o) * 0.35))
        k.stroke()
      }
    }
    if (nahoda() < 0.5) {
      const [fx, fy] = [x0 + m.w * (0.14 + nahoda() * 0.72), y0 + m.h * (nahoda() < 0.5 ? 0.17 : 0.85)]
      const farba = ['#ffffff', '#ffe066', '#ff9fb6', '#c9b2ff'][Math.floor(nahoda() * 4)]!
      const c = m.w * 0.026
      k.fillStyle = farba
      for (let i = 0; i < 5; i++) {
        k.beginPath()
        k.arc(fx + Math.cos(i * 1.257) * c, fy + Math.sin(i * 1.257) * c * 0.85, c * 0.72, 0, 7)
        k.fill()
      }
      k.fillStyle = farba === '#ffe066' ? '#e8892b' : '#ffc83d'
      k.beginPath()
      k.arc(fx, fy, c * 0.62, 0, 7)
      k.fill()
    }
  }
  // Svetlá hrana vľavo hore, tmavšia vpravo dole.
  for (const [o, farba, hrubka] of [[1, 'rgb(255 255 215 / 0.75)', 0.075], [-1, 'rgb(25 95 50 / 0.5)', 0.1]] as const) {
    k.save()
    k.translate(o * m.w * 0.018, o * m.w * 0.018)
    k.lineWidth = m.w * hrubka
    k.strokeStyle = farba
    for (const { x, y } of pole) {
      if (!je(x, y)) continue
      const [x0, y0, x1, y1] = [m.x + x * m.w, m.y + y * m.h, m.x + (x + 1) * m.w, m.y + (y + 1) * m.h]
      const [l, p, h, d] = [je(x - 1, y), je(x + 1, y), je(x, y - 1), je(x, y + 1)]
      k.beginPath()
      if (o > 0) {
        if (!h) (k.moveTo(x1 - (p ? 0 : r), y0), k.lineTo(x0 + (l ? 0 : r), y0))
        if (!h && !l) k.quadraticCurveTo(x0, y0, x0, y0 + r)
        if (!l) (k.moveTo(x0, y0 + (h ? 0 : r)), k.lineTo(x0, y1 - (d ? 0 : r)))
      } else {
        if (!d) (k.moveTo(x0 + (l ? 0 : r), y1), k.lineTo(x1 - (p ? 0 : r), y1))
        if (!d && !p) k.quadraticCurveTo(x1, y1, x1, y1 - r)
        if (!p) (k.moveTo(x1, y1 - (d ? 0 : r)), k.lineTo(x1, y0 + (h ? 0 : r)))
      }
      k.stroke()
    }
    k.restore()
  }
  k.restore()
  // Tráva previsnutá cez okraj
  for (const { x, y } of pole.filter((q) => je(q.x, q.y) && !je(q.x, q.y + 1))) {
    const [x0, y0] = [m.x + x * m.w, m.y + (y + 1) * m.h]
    const [l, p] = [je(x - 1, y) ? 0 : r * 0.7, je(x + 1, y) ? 0 : r * 0.7]
    const n = 6
    for (let i = 0; i < n; i++) {
      const c = (m.w - l - p) / n
      const vis = m.w * (0.05 + nahoda() * 0.07)
      const cx = x0 + l + c * (i + 0.5)
      k.beginPath()
      k.ellipse(cx, y0 - m.w * 0.02, c * 0.62, vis, 0, 0, Math.PI)
      k.fillStyle = i % 2 ? '#5eae48' : '#6fbd50'
      k.fill()
    }
  }
  for (const { x, y } of pole.filter((q) => jeMost(q.z))) most(k, s, m, x, y)
}

function most(k: K, s: Stav, m: Miera, x: number, y: number): void {
  const vodorovne = !jeVoda(policko(s, x - 1, y)) || !jeVoda(policko(s, x + 1, y))
  const [x0, y0] = [m.x + x * m.w, m.y + y * m.h]
  const dosky = vodorovne ? 5 : 4
  k.fillStyle = 'rgb(8 50 80 / 0.34)'
  k.fillRect(x0 + (vodorovne ? 0 : m.w * 0.16), y0 + m.d * 0.9 + (vodorovne ? m.h * 0.14 : 0), vodorovne ? m.w : m.w * 0.72, vodorovne ? m.h * 0.66 : m.h)
  const drevo = (ax: number, ay: number, w: number, h: number, sv: number, zvislo = false) => {
    const g = zvislo ? k.createLinearGradient(ax, 0, ax + w, 0) : k.createLinearGradient(0, ay, 0, ay + h)
    g.addColorStop(0, `oklch(${78 + sv}% 0.085 70)`)
    g.addColorStop(0.5, `oklch(${67 + sv}% 0.095 63)`)
    g.addColorStop(1, `oklch(${50 + sv}% 0.085 55)`)
    k.fillStyle = 'rgb(70 38 16 / 0.9)'
    k.beginPath()
    k.roundRect(ax, ay + m.w * 0.07, w, h, m.w * 0.03)
    k.fill()
    k.fillStyle = g
    k.beginPath()
    k.roundRect(ax, ay, w, h, m.w * 0.03)
    k.fill()
  }
  const n = nahodaZo(x * 91 + y * 17 + 5)
  for (let i = 0; i < dosky; i++) {
    const sv = (n() - 0.5) * 7
    if (vodorovne) drevo(x0 + (i * m.w) / dosky + m.w * 0.012, y0 + m.h * (0.13 + n() * 0.03), m.w / dosky - m.w * 0.024, m.h * 0.68, sv, true)
    else drevo(x0 + m.w * (0.14 + n() * 0.03), y0 + (i * m.h) / dosky + m.w * 0.01, m.w * 0.72, m.h / dosky - m.w * 0.03, sv)
  }
  // Povraz na kolíkoch
  const kolik = (kx: number, ky: number) => {
    k.fillStyle = '#6c4020'
    k.beginPath()
    k.roundRect(kx - m.w * 0.035, ky - m.w * 0.2, m.w * 0.07, m.w * 0.26, m.w * 0.03)
    k.fill()
    k.fillStyle = '#d9a468'
    k.beginPath()
    k.ellipse(kx, ky - m.w * 0.2, m.w * 0.036, m.w * 0.024, 0, 0, 7)
    k.fill()
  }
  k.lineWidth = m.w * 0.03
  k.strokeStyle = '#e8cf9e'
  for (const o of [0, 1]) {
    const [ax, ay, bx, by] = vodorovne ? [x0, y0 + m.h * (o ? 0.86 : 0.14), x0 + m.w, y0 + m.h * (o ? 0.86 : 0.14)] : [x0 + m.w * (o ? 0.88 : 0.12), y0, x0 + m.w * (o ? 0.88 : 0.12), y0 + m.h]
    k.beginPath()
    k.moveTo(ax, ay - m.w * 0.15)
    k.quadraticCurveTo((ax + bx) / 2 , (ay + by) / 2 - m.w * 0.09, bx, by - m.w * 0.15)
    k.stroke()
    kolik(ax, ay)
    kolik(bx, by)
  }
}

// ───────── Skladanie obrazu ─────────

const plynulo = (t: number) => t * t * (3 - 2 * t)
const obluk = (t: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, t)))

interface Poza {
  x: number
  y: number
  /** Výška nad zemou v šírkach políčka. */
  z: number
  sx: number
  sy: number
  naklon: number
  smer: Smer
  krok: number
  nalada: Nalada
  /** Ako hlboko je vo vode, 0 až 1. */
  voda: number
}

export function poza({ dej, cas, oslava }: Obraz): Poza {
  const { pred, stav, udalost, podmienka, t } = dej
  const p: Poza = { x: stav.x, y: stav.y, z: 0, sx: 1, sy: 1, naklon: 0, smer: stav.smer, krok: 0, nalada: 'pokoj', voda: 0 }
  const [dx, dy] = VPRED[pred.smer]!
  const kmit = Math.sin(t * Math.PI * 6) * (1 - t)
  const chod = (q: number) => {
    p.x = pred.x + (stav.x - pred.x) * q
    p.y = pred.y + (stav.y - pred.y) * q
  }
  switch (udalost) {
    case 'krok':
      chod(t)
      p.krok = t * Math.PI * 2
      p.z = Math.abs(Math.sin(t * Math.PI * 2)) * 0.05
      break
    case 'otoc': {
      // Otočka: postava sa zúži, vymení sa smer a znova sa rozšíri.
      const c = Math.abs(Math.cos(Math.PI * t))
      p.sx = 0.35 + 0.65 * c
      p.smer = t < 0.5 ? pred.smer : stav.smer
      p.z = obluk(t) * 0.07
      break
    }
    case 'vezmi':
    case 'kluc':
      p.sy = 1 - obluk(Math.min(1, t * 2)) * 0.16
      p.sx = 1 + obluk(Math.min(1, t * 2)) * 0.08
      p.z = obluk((t - 0.5) * 2) * 0.16
      if (t > 0.35) p.nalada = 'radost'
      break
    case 'vloz':
      p.naklon = -obluk(t) * 0.1 * (dx || 1)
      p.z = obluk(t) * 0.06
      break
    case 'otvor':
      p.z = obluk(t * 1.4) * 0.12
      if (t > 0.5) p.nalada = 'radost'
      break
    case 'naraz': {
      const q = t < 0.25 ? t / 0.25 : Math.max(0, 1 - (t - 0.25) / 0.2)
      p.x += dx * 0.24 * q
      p.y += dy * 0.2 * q
      if (t > 0.25) p.naklon = kmit * 0.16
      p.krok = t < 0.25 ? t * 12 : 0
      p.nalada = t < 0.22 ? 'pokoj' : 'naraz'
      break
    }
    case 'voda':
      chod(plynulo(Math.min(1, t / 0.4)) * (dx ? 0.74 : 0.9))
      p.z = t < 0.4 ? obluk(t / 0.4) * 0.24 : 0
      p.voda = t < 0.4 ? 0 : Math.min(1, (t - 0.4) / 0.14) * (0.9 + Math.sin(cas * 3) * 0.06)
      p.nalada = t < 0.3 ? 'pokoj' : 'mokry'
      break
    case 'kaluz':
      chod(Math.min(1, t / 0.4))
      p.krok = t < 0.4 ? t * 15 : 0
      p.nalada = t < 0.4 ? 'pokoj' : 'mokry'
      if (t > 0.4) p.naklon = Math.sin(t * 60) * 0.05 * (1 - t)
      break
    case 'nicTu': case 'nicMas': case 'bezDebny': case 'bezBrany': case 'bezKluca':
      p.sy = 1 - obluk(Math.min(1, t * 2.5)) * 0.1
      p.naklon = kmit * 0.08
      p.nalada = t < 0.2 ? 'pokoj' : 'naraz'
      break
    case undefined:
      if (podmienka !== undefined) {
        p.nalada = 'rozmysla'
        p.naklon = obluk(t) * 0.07
      }
  }
  if (oslava !== undefined) {
    const o = oslava * 1.7
    p.nalada = 'radost'
    p.smer = 2
    p.z = oslava < 3 ? Math.abs(Math.sin(o * Math.PI)) * 0.34 : 0
    const dopad = oslava < 3 ? Math.max(0, 1 - Math.abs(Math.sin(o * Math.PI)) * 4) : 0
    p.sy = 1 - dopad * 0.14
    p.sx = 1 + dopad * 0.1
    p.naklon = oslava < 3 ? Math.sin(o * Math.PI) * 0.06 : 0
  } else if (dej.t >= 1 && p.nalada === 'pokoj') {
    p.sy = 1 + Math.sin(cas * 2.1) * 0.012
    if (cas % 4.3 < 0.13) p.nalada = 'zmuri'
  }
  return p
}

const NA_SMER = ['hore', 'vpravo', 'dole', 'vlavo'] as const

export class Kreslic {
  readonly #more = document.createElement('canvas')
  readonly #zem = document.createElement('canvas')
  readonly #svetlo = document.createElement('canvas')
  #m: Miera = { w: 1, h: 1, d: 1, x: 0, y: 0 }
  #sirka = 0
  #vyska = 0
  obrazky: Obrazky = {}

  /** Nový ostrov alebo iná veľkosť: more a zem sa namaľujú nanovo. */
  priprav(s: Stav, sirka: number, vyska: number, okraje: Okraje = BEZ_OKRAJOV): void {
    this.#sirka = sirka
    this.#vyska = vyska
    this.#m = zmeraj(s, sirka, vyska, okraje)
    for (const p of [this.#more, this.#zem]) ((p.width = sirka), (p.height = vyska))
    this.#svetlo.width = Math.ceil(sirka / 4)
    this.#svetlo.height = Math.ceil(vyska / 4)
    namalujMore(this.#more.getContext('2d')!, s, this.#m, sirka, vyska)
    namalujZem(this.#zem.getContext('2d')!, s, this.#m)
  }
  /** Stred políčka v bodoch plátna. */
  stred(x: number, y: number): readonly [number, number] {
    return [this.#m.x + (x + 0.5) * this.#m.w, this.#m.y + (y + 0.5) * this.#m.h]
  }

  kresli(k: K, o: Obraz): void {
    const m = this.#m
    const { pred, stav, udalost, t } = o.dej
    k.setTransform(1, 0, 0, 1, 0, 0)
    k.globalCompositeOperation = 'source-over'
    k.drawImage(this.#more, 0, 0)
    this.#vlny(k, stav, o.cas)
    k.drawImage(this.#zem, 0, 0)

    const p = poza(o)
    // Čo robot práve berie, letí k nemu; na zemi už nie je. Preto sa kreslí stav po kroku.
    for (let y = 0; y < riadkov(stav); y++) {
      for (let x = 0; x < stav.stlpcov; x++) this.#policko(k, stav, x, y, o)
      if (Math.round(p.y) === y) this.#robot(k, p, o)
    }
    if (Math.round(p.y) >= riadkov(stav) || Math.round(p.y) < 0) this.#robot(k, p, o)

    if (udalost === 'vezmi' || udalost === 'kluc') {
      const [x, y] = this.stred(pred.x, pred.y)
      const q = plynulo(Math.min(1, t * 1.25))
      if (t < 0.9) this.#vec(k, udalost === 'kluc' ? 'kluc' : 'suciastka', x, y - m.w * (0.1 + q * 0.95), 0.72 * (1 - Math.max(0, t - 0.6) * 2), o.cas, 1, false)
    }
    if (udalost === 'vloz' && t < 0.95) {
      const [dx, dy] = VPRED[pred.smer]!
      const [x, y] = this.stred(pred.x + dx * (0.2 + 0.8 * t), pred.y + dy * (0.2 + 0.8 * t))
      this.#vec(k, 'suciastka', x, y - m.w * (0.3 + obluk(t) * 0.55 - t * 0.1), 0.6, o.cas, 1, false)
    }
    this.#ucinky(k, p, o)
    if (o.noc) this.#noc(k, p, o)
  }

  #vlny(k: K, s: Stav, cas: number): void {
    const m = this.#m
    const je = zemou(s)
    k.save()
    k.translate(0, m.d)
    k.lineJoin = 'round'
    for (const [i, zaklad] of [[0, 0.13], [1, 0.3]] as const) {
      const dych = (Math.sin(cas * 1.1 + i * 2.2) + 1) / 2
      obrys(k, s, je, m, m.w * 0.3)
      k.strokeStyle = `rgb(255 255 255 / ${i ? 0.1 + 0.16 * (1 - dych) : 0.5 + dych * 0.25})`
      k.lineWidth = m.w * (zaklad + dych * 0.07)
      k.stroke()
      if (i === 1) {
        // Vnútro druhého prúžku zoslabí voda, aby ostal len tenký pás peny.
        k.strokeStyle = 'rgb(120 225 220 / 0.25)'
        k.lineWidth = m.w * (zaklad - 0.05 + dych * 0.07)
        k.stroke()
      }
    }
    k.restore()
    const n = nahodaZo(s.zem.length * 7 + 3)
    k.lineCap = 'round'
    for (let i = 0; i < 22; i++) {
      const [x, y, faza] = [n() * this.#sirka, n() * this.#vyska, n() * 7]
      const a = Math.sin(cas * 0.9 + faza)
      if (a < 0) continue
      const c = m.w * (0.1 + n() * 0.08)
      k.strokeStyle = `rgb(255 255 255 / ${a * 0.42})`
      k.lineWidth = m.w * 0.022
      k.beginPath()
      const px = x + Math.sin(cas * 0.4 + faza) * m.w * 0.1
      k.moveTo(px - c, y)
      k.quadraticCurveTo(px - c * 0.5, y - c * 0.5, px, y)
      k.quadraticCurveTo(px + c * 0.5, y - c * 0.5, px + c, y)
      k.stroke()
    }
  }

  #policko(k: K, s: Stav, x: number, y: number, o: Obraz): void {
    const z = policko(s, x, y)
    const [sx, sy] = this.stred(x, y)
    const daj = (v: Vec, velkost: number, kolko = 1, posun = 0) => this.#vec(k, v, sx, sy + posun * this.#m.w, velkost, o.cas, kolko, true)
    switch (z) {
      case 'T': return daj((x * 7 + y * 3) % 3 === 1 && !this.obrazky.strom ? 'strom2' : 'strom', 0.88 + ((x * 5 + y * 11) % 4) * 0.03)
      case 'R': return daj('skala', 0.86)
      case 'o': return daj('kaluz', 0.98)
      case 'k': return daj('kluc', 0.66)
      case 'D': return daj('debna', 0.84, s.vDebne - (o.dej.udalost === 'vloz' && o.dej.t < 0.9 ? 1 : 0))
      case 'C': return daj('ciel', 0.94, 1, -0.03)
      case 'N': return daj('nabijacka', 0.94, 1, -0.03)
      case 'B': return daj('brana', 1.02, 0)
      case 'b': {
        const prave = o.dej.udalost === 'otvor' && policko(o.dej.pred, x, y) === 'B'
        return daj('brana', 1.02, prave ? plynulo(o.dej.t) : 1)
      }
      default: if (kusov(z) > 0) daj('suciastka', 0.74, kusov(z))
    }
  }

  #vec(k: K, v: Vec, x: number, y: number, velkost: number, cas: number, kolko: number, sTienom: boolean): void {
    const c = this.#m.w * velkost
    const obr = this.obrazky[v]
    const zem = this.#m.h * 0.3
    if (sTienom && v !== 'kaluz') this.#tien(k, x + c * 0.07, y + zem, c * (v === 'kluc' || v === 'suciastka' ? 0.26 : v === 'brana' ? 0.48 : 0.38))
    k.save()
    if (v === 'kaluz') {
      k.translate(x - c / 2, y - c * 0.52)
      k.scale(c / 100, c / 100)
    } else {
      k.translate(x - c / 2, y + zem - c * 0.88)
      k.scale(c / 100, c / 100)
    }
    if (obr) {
      if (v === 'brana') {
        // Maľovaná brána sa po otvorení ponorí do zeme.
        k.beginPath()
        k.rect(-10, -30, 120, 122)
        k.clip()
        k.translate(0, kolko * 78)
      }
      if (v === 'suciastka' && kolko > 1) for (const [px, py] of ([[0, 12], [-16, 0], [16, 0], [0, -16]] as const).slice(0, kolko)) k.drawImage(obr, 22 + px, 30 + py, 56, 56)
      else k.drawImage(obr, 0, v === 'kluc' || v === 'suciastka' ? Math.sin(cas * 2.2) * 2.5 : 0, 100, 100)
    } else kresliVec(k, v, cas, kolko)
    k.restore()
  }
  #tien(k: K, x: number, y: number, r: number, alfa = 0.3): void {
    if (r <= 0) return
    k.save()
    k.translate(x, y)
    k.scale(1, 0.42)
    const g = k.createRadialGradient(0, 0, r * 0.25, 0, 0, r)
    g.addColorStop(0, `rgb(18 62 30 / ${alfa * 1.35})`)
    g.addColorStop(1, 'rgb(18 62 30 / 0)')
    k.fillStyle = g
    k.fillRect(-r, -r, r * 2, r * 2)
    k.restore()
  }

  #robot(k: K, p: Poza, o: Obraz): void {
    const m = this.#m
    const c = m.w * 1.06
    const [x, y0] = this.stred(p.x, p.y)
    // Hladina je nižšie než tráva; kto spadne za ostrov, tomu ju zakryje jeho breh, preto tam robot ostane vyššie.
    const y = y0 + (p.smer === 0 ? 0 : Math.min(1, p.voda) * m.d * 0.6)
    const zem = y + m.h * 0.27
    if (p.voda === 0) this.#tien(k, x + m.w * 0.06, zem, m.w * (0.42 - p.z * 0.3), 0.36 - p.z * 0.3)
    k.save()
    const hladina = zem + m.w * 0.1
    if (p.voda > 0) {
      k.beginPath()
      k.rect(x - c, zem - c * 2, c * 2, c * 2 - m.w * 0.02 + m.w * 0.1)
      k.clip()
    }
    k.translate(x, zem - p.z * m.w + p.voda * c * 0.5)
    k.rotate(p.naklon)
    k.scale((c / 100) * p.sx, (c / 100) * p.sy)
    k.translate(-50, -90)
    const obr = this.obrazky[NA_SMER[p.smer]!]
    if (obr) k.drawImage(obr, 0, -4, 100, 100)
    else kresliRobota(k, { smer: p.smer, nalada: p.nalada, krok: p.krok, lampa: p.nalada === 'rozmysla' ? 1 : (Math.sin(o.cas * 3) + 1) / 2 })
    k.restore()
    if (p.voda > 0) {
      for (const i of [0, 1]) {
        const f = (o.cas * 0.6 + i * 0.5) % 1
        k.strokeStyle = `rgb(255 255 255 / ${0.75 * (1 - f)})`
        k.lineWidth = m.w * 0.03
        k.beginPath()
        k.ellipse(x, hladina, m.w * (0.3 + f * 0.3), m.w * (0.1 + f * 0.11), 0, 0, 7)
        k.stroke()
      }
    }
  }

  /** Kvapky, hviezdičky nárazu a bublina myšlienky. Bez písmen, rozumie im každý. */
  #ucinky(k: K, p: Poza, o: Obraz): void {
    const m = this.#m
    const { udalost, podmienka, t } = o.dej
    const [x, y] = this.stred(p.x, p.y)
    if ((udalost === 'voda' || udalost === 'kaluz') && t > 0.4 && t < 1) {
      const q = (t - 0.4) / 0.6
      const n = udalost === 'voda' ? 14 : 9
      for (let i = 0; i < n; i++) {
        const u = (i / n) * Math.PI * 2
        const [vx, vy] = [Math.cos(u) * (0.5 + (i % 3) * 0.16), 0.75 + (i % 4) * 0.2]
        const [kx, ky] = [x + vx * q * m.w, y + m.w * 0.2 + (Math.sin(u) * 0.12 - vy * q * 1.5 + 2.1 * q * q) * m.w * 0.75]
        k.fillStyle = i % 3 ? 'rgb(190 240 255 / 0.95)' : '#fff'
        k.beginPath()
        k.ellipse(kx, ky, m.w * 0.04 * (1 - q * 0.5), m.w * 0.055 * (1 - q * 0.5), 0, 0, 7)
        k.fill()
      }
    }
    if (udalost === 'kaluz' && t > 0.45) {
      // Iskierky skratu
      k.strokeStyle = '#ffe96b'
      k.lineWidth = m.w * 0.03
      k.lineJoin = 'round'
      for (const i of [0, 1, 2]) {
        const a = Math.sin(o.cas * 21 + i * 2)
        if (a < 0.1) continue
        const [bx, by] = [x + (i - 1) * m.w * 0.42, y - m.w * (0.35 + (i % 2) * 0.25)]
        k.beginPath()
        k.moveTo(bx, by)
        k.lineTo(bx + m.w * 0.06, by + m.w * 0.07)
        k.lineTo(bx - m.w * 0.02, by + m.w * 0.1)
        k.lineTo(bx + m.w * 0.05, by + m.w * 0.19)
        k.stroke()
      }
    }
    if (udalost === 'naraz' && t > 0.24) {
      for (let i = 0; i < 4; i++) {
        const u = o.cas * 4 + (i * Math.PI) / 2
        const [hx, hy] = [x + Math.cos(u) * m.w * 0.42, y - m.w * 0.78 + Math.sin(u) * m.w * 0.13]
        hviezda(k, hx, hy, m.w * (0.075 + Math.sin(u) * 0.015), i % 2 ? '#ffd84d' : '#fff3b8')
      }
    }
    const nevie = udalost === 'nicTu' || udalost === 'nicMas' || udalost === 'bezDebny' || udalost === 'bezBrany' || udalost === 'bezKluca'
    if (udalost === undefined && podmienka !== undefined && o.oslava === undefined) this.#bublina(k, x, y, t < 0.4 ? 'otazka' : podmienka ? 'ano' : 'nie', Math.min(1, t * 5))
    else if (nevie && t > 0.15) this.#bublina(k, x, y, 'otazka', Math.min(1, (t - 0.15) * 6))
  }
  #bublina(k: K, x: number, y: number, co: 'otazka' | 'ano' | 'nie', rast: number): void {
    const m = this.#m
    const r = m.w * 0.27 * rast
    const vpravo = x + m.w * 0.95 < this.#sirka
    const [bx, by] = [x + (vpravo ? 1 : -1) * m.w * 0.58, Math.max(r + 4, y - m.w * 0.92)]
    k.save()
    k.shadowColor = 'rgb(10 40 60 / 0.35)'
    k.shadowBlur = m.w * 0.1
    k.shadowOffsetY = m.w * 0.04
    k.fillStyle = co === 'ano' ? '#2fa45f' : co === 'nie' ? '#d9623f' : '#fffdf6'
    k.beginPath()
    k.arc(bx, by, r, 0, 7)
    k.fill()
    for (const [q, v] of [[0.66, 0.24], [0.9, 0.14]] as const) {
      k.beginPath()
      k.arc(bx + (x - bx) * q * 0.8, by + m.w * 0.42 * q, r * v, 0, 7)
      k.fill()
    }
    k.restore()
    k.save()
    k.translate(bx, by)
    k.scale(r / 10, r / 10)
    k.strokeStyle = co === 'otazka' ? '#1a7f80' : '#fff'
    k.lineWidth = 2.5
    k.lineCap = 'round'
    k.lineJoin = 'round'
    k.beginPath()
    if (co === 'ano') (k.moveTo(-4.4, 0.4), k.lineTo(-1.2, 3.6), k.lineTo(4.6, -3.4))
    else if (co === 'nie') (k.moveTo(-3.4, -3.4), k.lineTo(3.4, 3.4), k.moveTo(3.4, -3.4), k.lineTo(-3.4, 3.4))
    else {
      k.arc(0, -2, 3, Math.PI, Math.PI * 2.28)
      k.quadraticCurveTo(0, 0.8, 0, 2.2)
    }
    k.stroke()
    if (co === 'otazka') {
      k.fillStyle = '#1a7f80'
      k.beginPath()
      k.arc(0, 5.6, 1.5, 0, 7)
      k.fill()
    }
    k.restore()
  }

  /** Noc: obraz sa vynásobí mapou svetla. Kde svieti lampa, sú farby ako vo dne, inde je modrošero. */
  #noc(k: K, p: Poza, o: Obraz): void {
    const m = this.#m
    const mapa = this.#svetlo.getContext('2d')!
    const z = 0.25
    mapa.setTransform(z, 0, 0, z, 0, 0)
    mapa.globalCompositeOperation = 'source-over'
    const g = mapa.createLinearGradient(0, 0, this.#sirka * 0.4, this.#vyska)
    g.addColorStop(0, '#93a2dd')
    g.addColorStop(1, '#6273ba')
    mapa.fillStyle = g
    mapa.fillRect(0, 0, this.#sirka, this.#vyska)
    mapa.globalCompositeOperation = 'lighter'
    const svetlo = (x: number, y: number, r: number, farba: string, alfa: number) => {
      const s = mapa.createRadialGradient(x, y, 0, x, y, r)
      s.addColorStop(0, `rgb(${farba} / ${alfa})`)
      s.addColorStop(0.45, `rgb(${farba} / ${alfa * 0.5})`)
      s.addColorStop(1, `rgb(${farba} / 0)`)
      mapa.fillStyle = s
      mapa.fillRect(x - r, y - r, r * 2, r * 2)
    }
    const [x, y] = this.stred(p.x, p.y)
    const [dx, dy] = VPRED[p.smer]!
    if (p.voda === 0) {
      svetlo(x + dx * m.w * 0.85, y + dy * m.h * 0.85, m.w * 1.5, '190 140 60', 0.95)
      svetlo(x, y - m.w * 0.3 - p.z * m.w, m.w * 1.15, '190 150 90', 0.95)
    }
    const s = o.dej.stav
    for (let i = 0; i < s.zem.length; i++) {
      const c = s.zem[i]!
      const [zx, zy] = this.stred(i % s.stlpcov, Math.floor(i / s.stlpcov))
      if (c === 'N') svetlo(zx, zy - m.w * 0.15, m.w * 1.35, '60 190 90', 0.85 + Math.sin(o.cas * 2.4) * 0.12)
      else if (c === 'C') svetlo(zx, zy - m.w * 0.15, m.w * 1.2, '170 150 90', 0.8)
      else if (c === 'k' || kusov(c) > 0) svetlo(zx, zy, m.w * 0.72, '180 140 50', 0.7)
    }
    k.save()
    k.globalCompositeOperation = 'multiply'
    k.drawImage(this.#svetlo, 0, 0, this.#sirka, this.#vyska)
    k.restore()
  }
}

function hviezda(k: K, x: number, y: number, r: number, farba: string): void {
  k.beginPath()
  for (let i = 0; i < 10; i++) {
    const u = (i * Math.PI) / 5 - Math.PI / 2
    const d = i % 2 ? r * 0.46 : r
    k.lineTo(x + Math.cos(u) * d, y + Math.sin(u) * d)
  }
  k.closePath()
  k.fillStyle = farba
  k.fill()
}
