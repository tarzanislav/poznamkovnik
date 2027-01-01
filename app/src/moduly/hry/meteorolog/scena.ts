// SPDX-License-Identifier: MPL-2.0
// Krajina s domčekom, v ktorej sa odohráva počasie. Kreslí sa celá na plátno; prechody medzi javmi sú postupné.

import { nahodaZo } from '../nahoda'
import { namalujOblak, type Oblak } from './mraky'
import type { Jav, Nastavenie } from './pocasie'

const mix = (a: readonly number[], b: readonly number[], k: number): number[] => a.map((x, i) => x + (b[i]! - x) * k)
const rgb = (a: readonly number[], o = 1) => `rgb(${a.map((x) => Math.round(x)).join(' ')} / ${o})`

interface Vzhlad {
  /** Oblak, jeho krytie, výška pásu a ako nízko siaha (podiel výšky obrázka). */
  readonly oblaky: readonly (readonly [Oblak, number, number, number])[]
  /** Koľko svetla zoberú oblaky: 0 jasno, 1 šero. */
  readonly sero: number
  readonly slnko: number
}
const VZHLAD: Readonly<Record<Jav, Vzhlad>> = {
  jasno: { oblaky: [['cirrus', 0.5, 0, 0.55]], sero: 0, slnko: 1 },
  kopy: { oblaky: [['cumulus', 1, -0.06, 0.72]], sero: 0.05, slnko: 1 },
  zamracene: { oblaky: [['altostratus', 1, 0, 0.7], ['stratocumulus', 1, 0, 0.6]], sero: 0.5, slnko: 0 },
  dazd: { oblaky: [['altostratus', 1, 0, 0.8], ['nimbostratus', 1, -0.05, 0.72]], sero: 0.72, slnko: 0 },
  sneh: { oblaky: [['altostratus', 1, 0, 0.9], ['nimbostratus', 0.55, -0.1, 0.7]], sero: 0.38, slnko: 0 },
  hmla: { oblaky: [['stratus', 1, 0, 0.9]], sero: 0.3, slnko: 0.25 },
  rosa: { oblaky: [], sero: 0, slnko: 1 },
  inovat: { oblaky: [['cirrus', 0.3, 0, 0.5]], sero: 0, slnko: 1 },
  dazdSoSnehom: { oblaky: [['altostratus', 1, 0, 0.9], ['nimbostratus', 0.85, -0.05, 0.7]], sero: 0.6, slnko: 0 },
  duha: { oblaky: [['altostratus', 0.8, 0, 0.86], ['nimbostratus', 0.9, -0.1, 0.66]], sero: 0.3, slnko: 0 },
  burka: { oblaky: [['altostratus', 0.7, 0, 0.9], ['cumulonimbus', 1, -0.05, 0.8]], sero: 0.82, slnko: 0 },
  krupy: { oblaky: [['altostratus', 0.7, 0, 0.9], ['cumulonimbus', 1, -0.05, 0.8]], sero: 0.86, slnko: 0 },
  fujavica: { oblaky: [['altostratus', 1, 0, 1], ['nimbostratus', 0.5, -0.1, 0.75]], sero: 0.45, slnko: 0 },
}
/** Koľko čoho padá: dážď, sneh, krúpy (0 až 1). */
const PADA: Readonly<Partial<Record<Jav, readonly [number, number, number]>>> = { dazd: [1, 0, 0], sneh: [0, 0.75, 0], dazdSoSnehom: [0.5, 0.45, 0], duha: [0.45, 0, 0], burka: [1, 0, 0], krupy: [0.45, 0, 1], fujavica: [0, 1, 0] }

/** Kopce s travou, ktorá podľa teploty mení farbu. */
const TRAVA = { leto: [[150, 196, 140], [112, 178, 92], [84, 158, 72]], jesen: [[176, 188, 142], [160, 166, 92], [132, 146, 70]], zima: [[166, 176, 166], [146, 150, 118], [122, 128, 94]] } as const

const sklad = new Map<string, HTMLCanvasElement>()
const obrazOblaku = (o: Oblak, noc: boolean) => {
  const k = `${o}${noc}`
  if (!sklad.has(k)) sklad.set(k, namalujOblak(o, 440, 220, { noc: noc ? 1 : 0 }))
  return sklad.get(k)!
}

interface Castica {
  x: number
  y: number
  z: number
  f: number
  v: number
}

export interface Blesk {
  readonly body: readonly (readonly [number, number])[]
  readonly vetvy: readonly (readonly (readonly [number, number])[])[]
}

/** Živá krajina. `krok` posunie dej, `kresli` ho nakreslí; `udri` oznámi blesk (kvôli hromu). */
export class Scena {
  private vrstvy: { kluc: string; oblak: Oblak; noc: boolean; sila: number; ciel: number; kde: number; siaha: number }[] = []
  private posun = 0
  private noc = 0
  private sero = 0
  private slnko = 1
  private vietor = 0
  private zima = 0
  private jesen = 0
  private sneh = 0
  private inovat = 0
  private rosa = 0
  private hmla = 0
  private duha = 0
  private mlaky = 0
  private pada = [0, 0, 0]
  private cas = 0
  private blesk: Blesk | undefined
  private bleskSila = 0
  private doBlesku = 1.2
  private readonly r = nahodaZo(4242)
  private readonly kvapky: Castica[] = Array.from({ length: 260 }, () => ({ x: this.r(), y: this.r(), z: 0.4 + this.r() * 0.6, f: this.r() * 6.3, v: 0 }))
  private readonly hviezdy = Array.from({ length: 90 }, () => [this.r(), this.r() * 0.55, 0.5 + this.r()] as const)
  private j: Jav = 'jasno'

  constructor(private readonly udri: () => void, private readonly pokojne: boolean) {}

  nastav(s: Nastavenie, j: Jav, hned = false): void {
    this.j = j
    this.ciele = s
    const v = VZHLAD[j]
    for (const x of this.vrstvy) x.ciel = 0
    for (const [o, sila, kde, siaha] of v.oblaky) {
      const kluc = `${o}${s.noc}${siaha}`
      const je = this.vrstvy.find((x) => x.kluc === kluc)
      if (je) je.ciel = sila
      else this.vrstvy.push({ kluc, oblak: o, noc: s.noc, sila: hned ? sila : 0, ciel: sila, kde, siaha })
    }
    if (hned) this.krok(30)
  }
  private ciele: Nastavenie = { teplota: 20, vlhkost: 50, stupa: 0, vietor: 1, noc: false }

  krok(dt: number): void {
    const s = this.ciele
    const v = VZHLAD[this.j]
    const ku = (a: number, b: number, za: number) => a + (b - a) * (1 - Math.exp((-dt / za) * 2.5))
    this.cas += Math.min(dt, 1)
    this.noc = ku(this.noc, s.noc ? 1 : 0, 1.2)
    this.sero = ku(this.sero, v.sero, 1.4)
    this.slnko = ku(this.slnko, v.slnko, 1)
    this.vietor = ku(this.vietor, s.vietor, 1)
    this.zima = ku(this.zima, s.teplota <= 4 ? 1 : 0, 2)
    this.jesen = ku(this.jesen, s.teplota <= 13 ? 1 : 0, 2)
    const p = PADA[this.j] ?? [0, 0, 0]
    this.pada = this.pada.map((x, i) => ku(x, p[i]!, 1))
    this.sneh = s.teplota <= 1 ? Math.min(1, this.sneh + dt * 0.3 * p[1]) : s.teplota > 2 ? Math.max(0, this.sneh - dt * 0.05 * s.teplota) : this.sneh
    this.mlaky = Math.min(1, Math.max(0, this.mlaky + dt * (p[0] * 0.14 - 0.05)))
    this.inovat = ku(this.inovat, this.j === 'inovat' || (this.j === 'hmla' && s.teplota < 0) ? 1 : 0, 2)
    this.rosa = ku(this.rosa, this.j === 'rosa' ? 1 : 0, 2)
    this.hmla = ku(this.hmla, this.j === 'hmla' ? 1 : this.j === 'fujavica' ? 0.5 : 0, 2)
    this.duha = ku(this.duha, this.j === 'duha' ? 1 : 0, 2.4)
    for (const x of this.vrstvy) x.sila = ku(x.sila, x.ciel, 1.1)
    this.vrstvy = this.vrstvy.filter((x) => x.ciel > 0 || x.sila > 0.02)
    this.posun += Math.min(dt, 1) * (0.006 + this.vietor * 0.018)
    const [dazd, snehu, krup] = this.pada as [number, number, number]
    for (const [i, k] of this.kvapky.entries()) {
      const druh = i % 10
      const jeSneh = snehu > dazd * 0.9 || (snehu > 0.1 && druh < 5)
      const jeKrupa = krup > 0.3 && druh < 4
      const rych = jeKrupa ? 1.5 : jeSneh ? 0.13 + k.z * 0.1 : 1.35 + k.z * 0.7
      k.y += Math.min(dt, 0.1) * rych
      k.x += Math.min(dt, 0.1) * (this.vietor * (jeSneh ? 0.16 : 0.13) * (0.6 + k.z * 0.6) + (jeSneh ? Math.sin(this.cas * 1.3 + k.f) * 0.03 : 0))
      if (k.y > 1) ((k.y -= 1 + this.r() * 0.1), (k.x = this.r() * 1.3 - 0.3))
      if (k.x > 1.05) k.x -= 1.1
    }
    this.bleskSila = Math.max(0, this.bleskSila - dt * 3.2)
    if (this.j === 'burka' || this.j === 'krupy') {
      this.doBlesku -= Math.min(dt, 0.1)
      if (this.doBlesku <= 0) {
        this.doBlesku = 3.4 + this.r() * 3.5
        this.blesk = this.novyBlesk()
        this.bleskSila = 1
        this.udri()
      }
    } else this.doBlesku = 1.2
  }
  private novyBlesk(): Blesk {
    const ciara = (x: number, y: number, kam: number, sirka: number): (readonly [number, number])[] => {
      const b: [number, number][] = [[x, y]]
      while (y < kam) ((y += 0.025 + this.r() * 0.03), (x += (this.r() - 0.5) * sirka), b.push([x, Math.min(kam, y)]))
      return b
    }
    const body = ciara(0.24 + this.r() * 0.34, 0.44, 0.69, 0.07)
    return { body, vetvy: [3, 6].flatMap((i) => (body[i] ? [ciara(body[i]![0], body[i]![1], body[i]![1] + 0.1 + this.r() * 0.08, 0.13)] : [])) }
  }

  kresli(c: CanvasRenderingContext2D, w: number, h: number): void {
    const [dazd, snehu, krup] = this.pada as [number, number, number]
    // ── Obloha ──
    const g = c.createLinearGradient(0, 0, 0, h * 0.72)
    const hore = mix(mix([54, 132, 214], [112, 124, 142], this.sero), [8, 13, 38], this.noc)
    const dolu = mix(mix([206, 234, 250], [176, 186, 198], this.sero), [44, 58, 104], this.noc * 0.94)
    g.addColorStop(0, rgb(hore))
    g.addColorStop(1, rgb(dolu))
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    if (this.noc > 0.3)
      for (const [x, y, q] of this.hviezdy) {
        c.fillStyle = `rgb(240 244 255 / ${(this.noc - 0.3) * (1 - this.sero * 1.2) * (0.35 + q * 0.3)})`
        c.fillRect(x * w, y * h, q * 1.4, q * 1.4)
      }
    // Na telefóne je hore lístok s názvom, preto je slnko nižšie.
    const [sx, sy, sr] = [w * 0.2, h * (h > w * 0.95 && w < 500 ? 0.37 : 0.24), Math.min(w, h) * 0.072]
    if (this.slnko > 0.03) {
      const z = c.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * 5.5)
      const f = mix([255, 226, 130], [214, 222, 246], this.noc)
      z.addColorStop(0, rgb(f, 0.6 * this.slnko))
      z.addColorStop(0.3, rgb(f, 0.2 * this.slnko))
      z.addColorStop(1, rgb(f, 0))
      c.fillStyle = z
      c.fillRect(0, 0, w, h)
      c.globalAlpha = this.slnko
      const t = c.createRadialGradient(sx - sr * 0.3, sy - sr * 0.3, sr * 0.1, sx, sy, sr)
      t.addColorStop(0, rgb(mix([255, 252, 222], [255, 254, 246], this.noc)))
      t.addColorStop(1, rgb(mix([255, 200, 60], [206, 210, 222], this.noc)))
      c.fillStyle = t
      c.beginPath()
      c.arc(sx, sy, sr, 0, 7)
      c.fill()
      c.globalAlpha = 1
    }
    // ── Oblaky ──
    for (const v of this.vrstvy) {
      const o = obrazOblaku(v.oblak, v.noc)
      const vys = h * v.siaha
      const sir = Math.ceil(Math.max(vys * 2, w))
      const x = -Math.round((this.posun * (v.oblak === 'cirrus' ? 0.4 : 1) * h) % sir)
      c.globalAlpha = v.sila
      // Búrkový mrak je jeden a stojí, ostatné sa opakujú bez švu.
      if (v.oblak === 'cumulonimbus') c.drawImage(o, w / 2 - sir * 0.53, h * v.kde, sir, vys)
      else for (let q = x; q < w; q += sir) c.drawImage(o, 1, 0, o.width - 2, o.height, q, h * v.kde, sir, vys)
      c.globalAlpha = 1
    }
    // ── Dúha: je vždy oproti slnku, preto slnko na obrázku nie je ──
    if (this.duha > 0.02) {
      const [dx, dy, dr] = [w * 0.5, h * 0.76, Math.min(w * 0.47, h * 0.62)]
      c.lineWidth = dr * 0.021
      ;['#e8403a', '#f5903a', '#f7dc4a', '#56c46a', '#3aa6e8', '#4a5fd8', '#8a4cc8'].forEach((f, i) => {
        c.strokeStyle = f
        c.globalAlpha = this.duha * 0.55
        c.beginPath()
        c.arc(dx, dy, dr * (1 - i * 0.02), Math.PI, 0)
        c.stroke()
      })
      c.globalAlpha = 1
    }
    if (this.blesk && this.bleskSila > 0) {
      const s = this.pokojne ? 0.7 : this.bleskSila
      if (!this.pokojne) ((c.fillStyle = `rgb(226 232 255 / ${s * 0.24})`), c.fillRect(0, 0, w, h * 0.8))
      const tah = (b: readonly (readonly [number, number])[], hr: number) => {
        c.beginPath()
        b.forEach(([x, y], i) => (i ? c.lineTo(x * w, y * h) : c.moveTo(x * w, y * h)))
        for (const [q, a] of [[hr * 5, 0.2], [hr * 2.2, 0.45], [hr, 1]] as const) ((c.strokeStyle = `rgb(${a === 1 ? '255 255 255' : '170 190 255'} / ${a * s})`), (c.lineWidth = q), c.stroke())
      }
      c.lineJoin = 'round'
      tah(this.blesk.body, 2.6)
      for (const v of this.blesk.vetvy) tah(v, 1.3)
    }
    // ── Krajina ──
    const trava = [0, 1, 2].map((i) => mix(mix(TRAVA.leto[i]!, TRAVA.jesen[i]!, this.jesen), TRAVA.zima[i]!, this.zima))
    const svetlo = (f: readonly number[], k = 1) => mix(mix(f, [70, 78, 92], this.sero * 0.34), [14, 24, 48], this.noc * 0.74 * k)
    const biela = Math.max(this.sneh, this.inovat * 0.5)
    const kopec = (i: number, y: number, a: number, per: number, f: number) => {
      const v = (x: number) => h * y + Math.sin((x / w) * per + f) * h * a + Math.sin((x / w) * per * 2.3 + f * 2) * h * a * 0.35
      const t = c.createLinearGradient(0, h * (y - a), 0, h * (y + 0.26))
      const zaklad = mix(trava[i]!, [244, 249, 255], biela * 0.94)
      t.addColorStop(0, rgb(svetlo(mix(zaklad, [255, 255, 255], 0.1))))
      t.addColorStop(1, rgb(svetlo(mix(zaklad, biela > 0.4 ? [196, 212, 232] : [40, 84, 52], 0.34))))
      c.fillStyle = t
      c.beginPath()
      c.moveTo(0, h)
      for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, v(x))
      c.lineTo(w, h)
      c.fill()
      return v
    }
    kopec(0, 0.66, 0.035, 5, 0.6)
    const k1 = kopec(1, 0.72, 0.03, 4, 2.4)
    for (let i = 0; i < 9; i++) {
      const x = w * (0.03 + ((i * 0.117 + (i % 3) * 0.02) % 1))
      if (x > w * 0.56 && x < w * 0.84) continue
      this.smrek(c, x, k1(x) + h * 0.008, h * (0.055 + (i % 4) * 0.011), svetlo, biela)
    }
    const k2 = kopec(2, 0.8, 0.018, 3.4, 4.2)
    this.dom(c, w * 0.7, k2(w * 0.7) + h * 0.012, Math.min(w * 0.26, h * 0.2), svetlo)
    this.strom(c, w * 0.26, k2(w * 0.26) + h * 0.03, h * 0.24, svetlo, biela)
    // Mláky a krúžky po kvapkách.
    if (this.mlaky > 0.05)
      for (const [x, y, a] of [[0.46, 0.91, 0.1], [0.12, 0.95, 0.08], [0.86, 0.945, 0.09]] as const) {
        c.fillStyle = rgb(mix(dolu, [70, 90, 120], 0.35), 0.85 * this.mlaky)
        c.beginPath()
        c.ellipse(x * w, y * h, a * w * this.mlaky, a * w * 0.18 * this.mlaky, 0, 0, 7)
        c.fill()
        if (dazd > 0.2)
          for (let i = 0; i < 3; i++) {
            const k = (this.cas * 1.3 + i * 0.37 + x) % 1
            c.strokeStyle = `rgb(255 255 255 / ${0.6 * (1 - k)})`
            c.lineWidth = 1.2
            c.beginPath()
            c.ellipse((x + (i - 1) * a * 0.5) * w, (y + Math.sin(i * 4) * 0.004) * h, k * a * w * 0.28, k * a * w * 0.06, 0, 0, 7)
            c.stroke()
          }
      }
    // Steblá, rosa a inovať v popredí.
    for (let i = 0; i < 70; i++) {
      const [x, y] = [((i * 61.8) % 100) / 100, 0.86 + (((i * 37) % 100) / 100) * 0.14]
      const vys = h * 0.022 * (0.7 + (i % 5) * 0.16)
      const ohyb = this.vietor * vys * 0.3 + Math.sin(this.cas * (1.5 + this.vietor) + i) * vys * 0.1 * (0.4 + this.vietor)
      c.strokeStyle = rgb(svetlo(mix(mix(trava[2]!, [30, 90, 40], 0.3), [250, 253, 255], Math.max(biela * 0.9, this.inovat))))
      c.lineWidth = 1.6
      c.beginPath()
      for (const q of [-0.5, 0, 0.5]) (c.moveTo(x * w, y * h), c.quadraticCurveTo(x * w + q * vys * 0.5, y * h - vys * 0.7, x * w + q * vys + ohyb, y * h - vys))
      c.stroke()
      const lesk = Math.max(this.rosa, this.inovat * 0.9)
      if (lesk > 0.05) {
        const b = 0.35 + 0.65 * Math.abs(Math.sin(this.cas * 1.1 + i * 1.7))
        c.fillStyle = this.inovat > this.rosa ? `rgb(255 255 255 / ${lesk * b})` : `rgb(205 232 255 / ${lesk * b})`
        c.beginPath()
        c.arc(x * w + ohyb, y * h - vys, 1.5 + (i % 3) * 0.5, 0, 7)
        c.fill()
      }
    }
    // ── Čo padá ──
    const spolu = Math.min(1, dazd + snehu + krup)
    if (spolu > 0.02) {
      const pocet = Math.round(this.kvapky.length * Math.min(1, Math.max(dazd, snehu, krup) * (w > 700 ? 1 : 0.85)))
      for (let i = 0; i < pocet; i++) {
        const k = this.kvapky[i]!
        const druh = i % 10
        const [x, y] = [k.x * w, (0.24 + k.y * 0.76) * h]
        if (krup > 0.3 && druh < 4) {
          const q = 2 + k.z * 2.6
          c.fillStyle = 'rgb(238 246 255 / 0.95)'
          c.beginPath()
          c.arc(x, y, q, 0, 7)
          c.fill()
        } else if (snehu > dazd * 0.9 || (snehu > 0.1 && druh < 5)) {
          c.fillStyle = `rgb(255 255 255 / ${0.5 + k.z * 0.5})`
          c.beginPath()
          c.arc(x, y, 1 + k.z * 2.2, 0, 7)
          c.fill()
        } else {
          const d = h * (0.022 + k.z * 0.026)
          c.strokeStyle = `rgb(214 230 250 / ${0.24 + k.z * 0.42})`
          c.lineWidth = 0.9 + k.z * 0.8
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(x - this.vietor * d * 0.13, y - d)
          c.stroke()
        }
      }
    }
    if (this.hmla > 0.02) {
      const f = mix(mix([232, 238, 244], [150, 162, 180], this.sero * 0.5), [66, 80, 108], this.noc * 0.8)
      for (const [y, a] of [[0.5, 0.55], [0.68, 0.78], [0.84, 0.6]] as const) {
        const z = c.createLinearGradient(0, h * (y - 0.3), 0, h * (y + 0.3))
        z.addColorStop(0, rgb(f, 0))
        z.addColorStop(0.5, rgb(f, a * this.hmla))
        z.addColorStop(1, rgb(f, 0.1 * this.hmla))
        c.fillStyle = z
        c.save()
        c.translate(Math.sin(this.cas * 0.2 + y * 9) * w * 0.06, Math.sin(this.cas * 0.13 + y * 5) * h * 0.02)
        c.fillRect(-w * 0.1, h * (y - 0.3), w * 1.2, h * 0.6)
        c.restore()
      }
    }
  }

  private smrek(c: CanvasRenderingContext2D, x: number, y: number, v: number, svetlo: (f: readonly number[]) => number[], biela: number): void {
    for (const [o, s] of [[0, 1], [0.27, 0.78], [0.54, 0.54]] as const) {
      c.fillStyle = rgb(svetlo(mix([46, 104, 74], [240, 247, 255], biela * (0.35 + o * 0.5))))
      c.beginPath()
      c.moveTo(x, y - v * (o + 0.48))
      c.lineTo(x + v * 0.27 * s, y - v * o)
      c.lineTo(x - v * 0.27 * s, y - v * o)
      c.fill()
    }
  }
  private dom(c: CanvasRenderingContext2D, x: number, y: number, v: number, svetlo: (f: readonly number[], k?: number) => number[]): void {
    const [s, st] = [v * 0.62, v * 0.5]
    // Dym ukazuje, odkiaľ fúka.
    for (let i = 0; i < 16; i++) {
      const k = (this.cas * 0.13 + i / 16) % 1
      const [dx, dy, q] = [x + s * 0.34 + this.vietor * k ** 1.15 * v * 0.78 + Math.sin(k * 6 + i * 1.7) * v * 0.035, y - v * 1.02 - k ** 0.8 * v * (0.74 - this.vietor * 0.17), v * (0.05 + k * 0.17)]
      const z = c.createRadialGradient(dx, dy, 0, dx, dy, q)
      z.addColorStop(0, `rgb(238 242 247 / ${0.34 * (1 - k) * (1 - this.noc * 0.45)})`)
      z.addColorStop(1, 'rgb(238 242 247 / 0)')
      c.fillStyle = z
      c.fillRect(dx - q, dy - q, 2 * q, 2 * q)
    }
    c.fillStyle = rgb(svetlo([156, 92, 76]))
    c.fillRect(x + s * 0.26, y - v * 1.0, v * 0.11, v * 0.3)
    const g = c.createLinearGradient(x - s / 2, 0, x + s / 2, 0)
    g.addColorStop(0, rgb(svetlo([255, 244, 222])))
    g.addColorStop(1, rgb(svetlo([224, 204, 172])))
    c.fillStyle = g
    c.fillRect(x - s / 2, y - st, s, st)
    c.fillStyle = rgb(svetlo(mix([196, 88, 62], [250, 252, 255], this.sneh * 0.92)))
    c.beginPath()
    c.moveTo(x - s * 0.62, y - st)
    c.lineTo(x, y - v)
    c.lineTo(x + s * 0.62, y - st)
    c.fill()
    c.fillStyle = 'rgb(40 20 20 / 0.16)'
    c.beginPath()
    c.moveTo(x, y - v)
    c.lineTo(x + s * 0.62, y - st)
    c.lineTo(x + s * 0.1, y - st)
    c.fill()
    c.fillStyle = rgb(svetlo([122, 82, 58]))
    c.fillRect(x - v * 0.08, y - st * 0.62, v * 0.16, st * 0.62)
    const svieti = Math.max(this.noc, this.sero * 0.8)
    for (const k of [-1, 1]) {
      c.fillStyle = rgb(mix([150, 196, 226], [255, 214, 120], svieti))
      c.fillRect(x + k * s * 0.32 - v * 0.065, y - st * 0.66, v * 0.13, v * 0.14)
      c.strokeStyle = rgb(svetlo([255, 255, 255]))
      c.lineWidth = 1.4
      c.strokeRect(x + k * s * 0.32 - v * 0.065, y - st * 0.66, v * 0.13, v * 0.14)
    }
  }
  private strom(c: CanvasRenderingContext2D, x: number, y: number, v: number, svetlo: (f: readonly number[]) => number[], biela: number): void {
    const o = this.vietor * v * 0.07 + Math.sin(this.cas * (1 + this.vietor * 1.3)) * v * 0.008 * (0.5 + this.vietor)
    const [kx, ky] = [x + o, y - v * 0.62]
    c.strokeStyle = rgb(svetlo([118, 82, 56]))
    c.lineCap = 'round'
    c.lineWidth = v * 0.06
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(x, y - v * 0.3, kx, ky)
    c.stroke()
    // Holé konáre, keď je zima.
    c.lineWidth = v * 0.018
    for (const [a, d] of [[-2.5, 0.3], [-2.05, 0.36], [-1.6, 0.38], [-1.15, 0.35], [-0.7, 0.3]] as const) {
      const [q, z] = [kx + Math.cos(a) * v * d + o * 0.8, ky + Math.sin(a) * v * d]
      c.beginPath()
      c.moveTo(kx - o * 0.2, ky + v * 0.06)
      c.quadraticCurveTo(kx + Math.cos(a) * v * d * 0.4, ky + Math.sin(a) * v * d * 0.6, q, z)
      for (const b of [-0.5, 0.45]) (c.moveTo((kx + q) / 2, (ky + z) / 2), c.lineTo((kx + q) / 2 + Math.cos(a + b) * v * 0.12, (ky + z) / 2 + Math.sin(a + b) * v * 0.12))
      c.stroke()
    }
    const listie = 1 - this.zima
    if (listie > 0.03) {
      c.globalAlpha = Math.min(1, listie * 1.4)
      const f = mix([92, 172, 82], [224, 146, 54], this.jesen)
      for (const [dx, dy, q, t] of [[-0.16, 0, 0.2, 0], [0.17, 0.01, 0.19, 0], [0, -0.14, 0.23, 0.1], [-0.1, -0.06, 0.15, 0.3], [0.08, -0.17, 0.13, 0.42]] as const) {
        c.fillStyle = rgb(svetlo(mix(f, [255, 250, 210], t)))
        c.beginPath()
        c.arc(kx + dx * v * listie + o * (1 - dy * 3), ky + dy * v - v * 0.05, q * v * (0.6 + listie * 0.4), 0, 7)
        c.fill()
      }
      c.globalAlpha = 1
    }
    if (biela > 0.1 && this.zima > 0.5) {
      c.strokeStyle = `rgb(250 253 255 / ${biela * 0.9})`
      c.lineWidth = v * 0.012
      for (const [a, d] of [[-2.5, 0.3], [-2.05, 0.36], [-1.6, 0.38], [-1.15, 0.35], [-0.7, 0.3]] as const) {
        c.beginPath()
        c.moveTo(kx + Math.cos(a) * v * d * 0.3, ky + Math.sin(a) * v * d * 0.34 - v * 0.008)
        c.lineTo(kx + Math.cos(a) * v * d + o * 0.8, ky + Math.sin(a) * v * d - v * 0.01)
        c.stroke()
      }
    }
  }
}
