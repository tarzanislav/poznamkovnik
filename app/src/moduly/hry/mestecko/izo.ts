// SPDX-License-Identifier: MPL-2.0
// Izometrické štetce Mestečka: steny, strechy, veže, stromy, skaly a tiene. Svetlo ide zľava hore, ľavé steny sú svetlé, pravé
// v tieni. Súradnice sú zlomky políčka, výška 1 je polovica jeho šírky na obrazovke.

import { obal, zrno } from '../stavby/logika'
import type { Obdobie } from './logika'

export type K = CanvasRenderingContext2D
export type B3 = readonly [number, number, number]
export type Stena = 'l' | 'p'
export interface Kvader {
  readonly a0: number
  readonly a1: number
  readonly b0: number
  readonly b1: number
  readonly z0: number
  readonly z1: number
}
export const kv = (a0: number, a1: number, b0: number, b1: number, z0: number, z1: number): Kvader => ({ a0, a1, b0, b1, z0, z1 })

const farby = new Map<string, string>()
/** Farba so svetlom `q`; v noci zmodrie a stmavne. */
export function odtien(hex: string, q: number, noc: boolean, alfa = 1): string {
  const kl = `${hex}${q}${noc ? 'n' : ''}${alfa}`
  const je = farby.get(kl)
  if (je) return je
  let v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).map((c) => (q > 1 ? c + (255 - c) * (q - 1) : c * q))
  if (noc) v = v.map((c, i) => c * 0.44 + [16, 22, 58][i]! * 0.56)
  const f = `rgb(${v.map((c) => Math.round(c)).join(' ')} / ${alfa})`
  farby.set(kl, f)
  return f
}

export class Izo {
  private oa = 0
  private ob = 0
  /** Komíny, z ktorých ide dym, a svetlá, ktoré sa v noci dokreslia. */
  readonly dym: [number, number][] = []
  readonly svetla: [number, number, number][] = []
  constructor(
    readonly k: K,
    readonly m: number,
    public x0: number,
    public y0: number,
    readonly noc: boolean,
    readonly obd: Obdobie,
  ) {}
  na(a: number, b: number): this {
    this.oa = a
    this.ob = b
    return this
  }
  P(a: number, b: number, z: number): [number, number] {
    const [x, y] = [a + this.oa, b + this.ob]
    return [((x - y) / 2) * this.m + this.x0, ((x + y) / 4 - z / 2) * this.m + this.y0]
  }
  f(hex: string, q = 1, alfa = 1): string {
    return odtien(hex, q, this.noc, alfa)
  }
  /** Náhoda 0 až 1, pre to isté políčko vždy rovnaká. */
  h(...n: readonly number[]): number {
    return zrno(Math.round(this.oa), Math.round(this.ob), ...n)
  }
  zrus(): void {
    this.k.setTransform(1, 0, 0, 1, 0, 0)
  }
  plocha(farba: string | CanvasGradient, body: readonly B3[]): void {
    const { k } = this
    this.zrus()
    k.beginPath()
    for (const [a, b, z] of body) k.lineTo(...this.P(a, b, z))
    k.closePath()
    k.fillStyle = farba
    k.fill()
    // Vlasová medzera medzi susednými plochami.
    k.strokeStyle = farba
    k.lineWidth = 0.6
    k.stroke()
  }
  /** Rovina v priestore: počiatok a dva smery; kreslí sa v nej obyčajnými súradnicami. */
  rovina(o: B3, u: B3, v: B3): K {
    const [x, y] = this.P(...o)
    const s = (d: B3): [number, number] => [((d[0] - d[1]) / 2) * this.m, ((d[0] + d[1]) / 4 - d[2] / 2) * this.m]
    this.k.setTransform(...s(u), ...s(v), x, y)
    return this.k
  }
  /** Rovná sústava obrazovky so stredom v bode, jednotka je šírka políčka. */
  rovno(a: number, b: number, z: number): K {
    this.k.setTransform(this.m, 0, 0, this.m, ...this.P(a, b, z))
    return this.k
  }
  zem(): K {
    return this.rovina([0, 0, 0], [1, 0, 0], [0, 1, 0])
  }
  /** Stena kvádra: u zľava doprava v políčkach, v zhora nadol vo výškach. */
  stena(s: Stena, q: Kvader): readonly [K, number, number] {
    const k = s === 'l' ? this.rovina([q.a0, q.b1, q.z1], [1, 0, 0], [0, 0, -1]) : this.rovina([q.a1, q.b1, q.z1], [0, -1, 0], [0, 0, -1])
    return [k, s === 'l' ? q.a1 - q.a0 : q.b1 - q.b0, q.z1 - q.z0]
  }
  /** Mäkký tieň telesa na zemi: padá doprava. */
  tien(q: Pick<Kvader, 'a0' | 'a1' | 'b0' | 'b1'>, h: number, sila = 1): void {
    const { k } = this
    const rohy = [[q.a0, q.b0], [q.a1, q.b0], [q.a1, q.b1], [q.a0, q.b1]] as const
    this.zrus()
    for (const [o, d] of [[0.035, 1], [0.015, 0.94], [-0.005, 0.88]] as const) {
      const body = rohy.flatMap(([a, b]) => {
        const [p, r] = [a + (a === q.a0 ? -o : o), b + (b === q.b0 ? -o : o)]
        return [[p, r], [p + h * 0.42 * d, r - h * 0.16 * d]] as const
      })
      k.beginPath()
      for (const [a, b] of obal(body)) k.lineTo(...this.P(a, b, 0))
      k.closePath()
      k.fillStyle = this.noc ? `rgb(4 6 26 / ${0.15 * sila})` : `rgb(38 32 66 / ${0.095 * sila})`
      k.fill()
    }
  }
  kvader(q: Kvader, hex: string, textura?: (k: K, w: number, h: number, s: Stena) => void, vrch: string | null = hex): void {
    const { a0, a1, b0, b1, z0, z1 } = q
    for (const s of ['l', 'p'] as const) {
      this.plocha(this.f(hex, s === 'l' ? 1 : 0.76), s === 'l' ? [[a0, b1, z1], [a1, b1, z1], [a1, b1, z0], [a0, b1, z0]] : [[a1, b1, z1], [a1, b0, z1], [a1, b0, z0], [a1, b1, z0]])
      const [k, w, h] = this.stena(s, q)
      k.save()
      k.beginPath()
      k.rect(0, 0, w, h)
      k.clip()
      textura?.(k, w, h, s)
      // Pri zemi je stena tmavšia, hore svetlejšia.
      const g = k.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, 'rgb(255 255 255 / 0.1)')
      g.addColorStop(0.45, 'rgb(255 255 255 / 0)')
      g.addColorStop(1, 'rgb(30 20 50 / 0.2)')
      k.fillStyle = g
      k.fillRect(0, 0, w, h)
      k.restore()
    }
    if (vrch) this.plocha(this.f(vrch, 1.12), [[a0, b0, z1], [a1, b0, z1], [a1, b1, z1], [a0, b1, z1]])
  }

  // ── Steny ──
  kamen(hex = '#b9b0a2', v = 0.095): (k: K, w: number, h: number, s: Stena) => void {
    return (k, w, h, s) => {
      const t = s === 'l' ? 1 : 0.76
      for (let j = 0; j * v < h; j++) for (let i = -1; i * 0.15 < w; i++) {
        const r = this.h(i + 31, j + 7, s === 'l' ? 1 : 2)
        k.fillStyle = this.f(hex, t * (0.86 + r * 0.28))
        k.beginPath()
        k.roundRect(i * 0.15 + (j % 2) * 0.07 + 0.006, j * v + 0.006, 0.138, v - 0.014, 0.016)
        k.fill()
      }
    }
  }
  brvna(hex = '#9a6a3e', v = 0.082): (k: K, w: number, h: number, s: Stena) => void {
    return (k, w, h, s) => {
      const t = s === 'l' ? 1 : 0.76
      for (let j = 0; j * v < h; j++) {
        const g = k.createLinearGradient(0, j * v, 0, (j + 1) * v)
        g.addColorStop(0, this.f(hex, t * 0.8))
        g.addColorStop(0.35, this.f(hex, t * 1.16))
        g.addColorStop(1, this.f(hex, t * 0.62))
        k.fillStyle = g
        k.fillRect(0, j * v, w, v)
      }
    }
  }
  hrazdenie(hex = '#6b4226'): (k: K, w: number, h: number, s: Stena) => void {
    return (k, w, h, s) => {
      k.strokeStyle = this.f(hex, s === 'l' ? 1 : 0.76)
      k.lineWidth = 0.03
      k.beginPath()
      for (const y of [0.015, h - 0.015]) (k.moveTo(0, y), k.lineTo(w, y))
      for (const x of [0.015, w / 2, w - 0.015]) (k.moveTo(x, 0), k.lineTo(x, h))
      k.moveTo(0.02, h)
      k.lineTo(w * 0.2, h * 0.5)
      k.moveTo(w - 0.02, h)
      k.lineTo(w * 0.8, h * 0.5)
      k.stroke()
    }
  }
  okno(s: Stena, q: Kvader, u: number, v: number, w: number, h: number, ram = '#fffaf0', obluk = false): void {
    const [k] = this.stena(s, q)
    const t = s === 'l' ? 1 : 0.8
    const tvar = (o: number) => {
      k.beginPath()
      k.roundRect(u - o, v - o, w + 2 * o, h + 2 * o, obluk ? [w / 2 + o, w / 2 + o, 0.006, 0.006] : 0.006)
    }
    k.fillStyle = 'rgb(30 20 50 / 0.22)'
    k.fillRect(u - 0.01, v + h + 0.018, w + 0.03, 0.02)
    tvar(0.02)
    k.fillStyle = this.f(ram, t)
    k.fill()
    tvar(0)
    if (this.noc) k.fillStyle = '#ffd47c'
    else {
      const g = k.createLinearGradient(u, v, u + w, v + h)
      g.addColorStop(0, odtien('#cfe9f7', t, false))
      g.addColorStop(0.5, odtien('#7fb0d2', t, false))
      g.addColorStop(1, odtien('#4c7ba3', t, false))
      k.fillStyle = g
    }
    k.fill()
    k.fillStyle = this.noc ? '#a8671f' : this.f(ram, t)
    k.fillRect(u + w / 2 - 0.006, v, 0.012, h)
    k.fillRect(u, v + h * 0.46, w, 0.012)
    k.fillStyle = this.f(ram, t * 0.92)
    k.fillRect(u - 0.028, v + h + 0.01, w + 0.056, 0.016)
    if (this.noc) {
      const M = k.getTransform()
      this.svetla.push([M.a * (u + w / 2) + M.c * (v + h / 2) + M.e, M.b * (u + w / 2) + M.d * (v + h / 2) + M.f, Math.max(w, h) * 1.5])
    }
  }
  dvere(s: Stena, q: Kvader, u: number, w: number, h: number, hex: string, obluk = true): void {
    const [k, , H] = this.stena(s, q)
    const t = s === 'l' ? 1 : 0.78
    const tvar = (o: number) => (k.beginPath(), k.roundRect(u - o, H - h - o, w + 2 * o, h + o, obluk ? [w / 2 + o, w / 2 + o, 0, 0] : 0.005))
    tvar(0.022)
    k.fillStyle = this.f('#e9dcc2', t)
    k.fill()
    tvar(0)
    k.fillStyle = this.f(hex, t)
    k.fill()
    k.fillStyle = 'rgb(20 10 20 / 0.28)'
    for (const x of [0.33, 0.66]) k.fillRect(u + w * x - 0.003, H - h * 0.92, 0.006, h * 0.92)
    k.fillStyle = '#f3cf6a'
    k.beginPath()
    k.arc(u + w * 0.82, H - h * 0.45, 0.011, 0, 7)
    k.fill()
  }

  // ── Strechy ──
  /** Jedna strana strechy: o je hrebeň vľavo, u ide po hrebeni, v dolu k odkvapu. */
  private krytina(o: B3, u: B3, v: B3, hex: string, t: number, dlzka: number, radov: number): void {
    const body: B3[] = [o, [o[0] + u[0], o[1] + u[1], o[2] + u[2]], [o[0] + u[0] + v[0], o[1] + u[1] + v[1], o[2] + u[2] + v[2]], [o[0] + v[0], o[1] + v[1], o[2] + v[2]]]
    this.plocha(this.f(hex, t), body)
    const k = this.rovina(o, u, v)
    k.save()
    k.beginPath()
    k.rect(0, 0, 1, 1)
    k.clip()
    const n = Math.max(3, Math.round(dlzka / 0.075))
    for (let j = 0; j < radov; j++) {
      for (let i = -1; i < n + 1; i++) {
        const r = this.h(i + 3, j + 11, Math.round(t * 100))
        k.fillStyle = this.f(hex, t * (0.9 + r * 0.24))
        k.beginPath()
        k.roundRect((i + (j % 2) / 2) / n, j / radov - 0.02, 0.94 / n, 1.02 / radov, [0, 0, 0.45 / n, 0.45 / n])
        k.fill()
      }
      k.fillStyle = 'rgb(30 10 30 / 0.17)'
      k.fillRect(0, (j + 1) / radov - 0.03, 1, 0.03)
    }
    const g = k.createLinearGradient(0, 0, 0, 1)
    g.addColorStop(0, 'rgb(255 255 255 / 0.2)')
    g.addColorStop(0.4, 'rgb(255 255 255 / 0)')
    g.addColorStop(1, 'rgb(30 10 40 / 0.14)')
    k.fillStyle = g
    k.fillRect(0, 0, 1, 1)
    if (this.obd === 'zima') {
      k.fillStyle = this.f('#f7fbff', t > 0.95 ? 1 : 0.9, 0.94)
      k.beginPath()
      k.moveTo(0, 0)
      k.lineTo(1, 0)
      k.lineTo(1, 0.8)
      for (let i = n; i >= 0; i--) k.quadraticCurveTo((i + 0.5) / n, 0.8 + 0.16 * this.h(i, 5), i / n, 0.78 + 0.1 * this.h(i, 9))
      k.fill()
    }
    k.restore()
  }
  /** Sedlová strecha s hrebeňom pozdĺž osi; štít dostane farbu steny. */
  sedlova(q: Kvader, vyska: number, hex: string, stena: string, os: 'a' | 'b', o = 0.055, radov = 6): void {
    const { a0, a1, b0, b1, z1: z } = q
    const c = z + vyska
    const hrubka = 0.045
    if (os === 'a') {
      const s = (b0 + b1) / 2
      const zs = z - (o / (b1 - s)) * vyska
      this.plocha(this.f(stena, 0.76), [[a1, b1, z], [a1, b0, z], [a1, s, c]])
      this.plocha(this.f('#7a4f33', 0.62), [[a1 + o, b0 - o, zs], [a1 + o, s, c], [a1 + o, b1 + o, zs], [a1 + o, b1 + o, zs - hrubka], [a1 + o, s, c - hrubka - 0.02], [a1 + o, b0 - o, zs - hrubka]])
      this.krytina([a0 - o, s, c], [a1 - a0 + 2 * o, 0, 0], [0, b1 + o - s, zs - c], hex, 1.02, a1 - a0 + 2 * o, radov)
      this.plocha(this.f(hex, 0.6), [[a0 - o, b1 + o, zs], [a1 + o, b1 + o, zs], [a1 + o, b1 + o, zs - hrubka], [a0 - o, b1 + o, zs - hrubka]])
    } else {
      const s = (a0 + a1) / 2
      const zs = z - (o / (a1 - s)) * vyska
      this.plocha(this.f(stena, 1), [[a0, b1, z], [a1, b1, z], [s, b1, c]])
      this.plocha(this.f('#7a4f33', 0.95), [[a0 - o, b1 + o, zs], [s, b1 + o, c], [a1 + o, b1 + o, zs], [a1 + o, b1 + o, zs - hrubka], [s, b1 + o, c - hrubka - 0.02], [a0 - o, b1 + o, zs - hrubka]])
      this.krytina([s, b1 + o, c], [0, -(b1 - b0 + 2 * o), 0], [a1 + o - s, 0, zs - c], hex, 0.8, b1 - b0 + 2 * o, radov)
      this.plocha(this.f(hex, 0.5), [[a1 + o, b1 + o, zs], [a1 + o, b0 - o, zs], [a1 + o, b0 - o, zs - hrubka], [a1 + o, b1 + o, zs - hrubka]])
    }
  }
  /** Štvorhranná strecha do špice. */
  ihlan(q: Kvader, vyska: number, hex: string, o = 0.05): void {
    const { a0, a1, b0, b1, z1: z } = q
    const [sa, sb, c] = [(a0 + a1) / 2, (b0 + b1) / 2, z + vyska]
    for (const [t, p, r] of [[1.02, [a0 - o, b1 + o, z], [a1 + o, b1 + o, z]], [0.76, [a1 + o, b1 + o, z], [a1 + o, b0 - o, z]]] as const) {
      this.plocha(this.f(hex, t), [p, r, [sa, sb, c]])
      const { k } = this
      this.zrus()
      k.strokeStyle = 'rgb(30 10 30 / 0.2)'
      k.lineWidth = this.m * 0.008
      for (let i = 1; i < 6; i++) {
        const d = i / 6
        const bod = (q2: B3): [number, number] => this.P(q2[0] + (sa - q2[0]) * d, q2[1] + (sb - q2[1]) * d, q2[2] + (c - q2[2]) * d)
        k.beginPath()
        k.moveTo(...bod(p))
        k.lineTo(...bod(r))
        k.stroke()
      }
      if (this.obd === 'zima') {
        const d = 0.3
        const bod = (q2: B3): B3 => [q2[0] + (sa - q2[0]) * d, q2[1] + (sb - q2[1]) * d, q2[2] + (c - q2[2]) * d]
        this.plocha(this.f('#f7fbff', t > 1 ? 1 : 0.88), [bod(p), bod(r), [sa, sb, c]])
      }
      this.plocha(this.f(hex, t * 0.62), [p, r, [r[0], r[1], r[2] - 0.035], [p[0], p[1], p[2] - 0.035]])
    }
  }
  /** Okrúhla veža: telo s tieňovaním, voliteľne zúžené nahor. */
  valec(a: number, b: number, z0: number, z1: number, r0: number, r1: number, hex: string, vrch = true): void {
    const { k, m } = this
    this.zrus()
    const [x, y0] = this.P(a, b, z0)
    const [, y1] = this.P(a, b, z1)
    const [R0, R1] = [r0 * m * 0.707, r1 * m * 0.707]
    const g = k.createLinearGradient(x - R0, 0, x + R0, 0)
    g.addColorStop(0, this.f(hex, 0.92))
    g.addColorStop(0.28, this.f(hex, 1.1))
    g.addColorStop(0.62, this.f(hex, 0.88))
    g.addColorStop(1, this.f(hex, 0.6))
    k.beginPath()
    k.ellipse(x, y0, R0, R0 / 2, 0, 0, Math.PI)
    k.lineTo(x - R1, y1)
    k.ellipse(x, y1, R1, R1 / 2, 0, Math.PI, 0, true)
    k.closePath()
    k.fillStyle = g
    k.fill()
    if (!vrch) return
    k.beginPath()
    k.ellipse(x, y1, R1, R1 / 2, 0, 0, 7)
    k.fillStyle = this.f(hex, 1.16)
    k.fill()
  }
  kuzel(a: number, b: number, z: number, vyska: number, r: number, hex: string): void {
    const { k, m } = this
    this.zrus()
    const [x, y] = this.P(a, b, z)
    const [, v] = this.P(a, b, z + vyska)
    const R = r * m * 0.707
    const g = k.createLinearGradient(x - R, 0, x + R, 0)
    g.addColorStop(0, this.f(hex, 0.95))
    g.addColorStop(0.32, this.f(hex, 1.16))
    g.addColorStop(0.65, this.f(hex, 0.84))
    g.addColorStop(1, this.f(hex, 0.55))
    const tvar = (q: number) => {
      k.beginPath()
      k.moveTo(x, v)
      k.lineTo(x + R * q, v + (y - v) * q)
      k.ellipse(x, v + (y - v) * q, R * q, (R * q) / 2, 0, 0, Math.PI)
      k.closePath()
    }
    tvar(1)
    k.fillStyle = g
    k.fill()
    k.strokeStyle = 'rgb(30 10 30 / 0.18)'
    k.lineWidth = m * 0.008
    for (let i = 1; i < 6; i++) {
      const q = i / 6
      k.beginPath()
      k.ellipse(x, v + (y - v) * q, R * q, (R * q) / 2, 0, 0.1, Math.PI - 0.1)
      k.stroke()
    }
    if (this.obd === 'zima') {
      tvar(0.72)
      const s = k.createLinearGradient(x - R, 0, x + R, 0)
      s.addColorStop(0, this.f('#ffffff'))
      s.addColorStop(1, this.f('#c3d3ea'))
      k.fillStyle = s
      k.fill()
    }
  }
  komin(a: number, b: number, z0: number, z1: number, hex = '#a5523c'): void {
    this.kvader(kv(a - 0.04, a + 0.04, b - 0.04, b + 0.04, z0, z1), hex, undefined, this.obd === 'zima' ? '#ffffff' : '#5b3a30')
    const [x, y] = this.P(a, b, z1)
    this.dym.push([x, y])
  }
  vlajka(a: number, b: number, z: number, vyska: number, hex: string): void {
    const k = this.rovno(a, b, z)
    k.strokeStyle = this.f('#8a6a48')
    k.lineWidth = 0.016
    k.beginPath()
    k.moveTo(0, 0)
    k.lineTo(0, -vyska)
    k.stroke()
    const g = k.createLinearGradient(0, 0, 0.17, 0)
    g.addColorStop(0, this.f(hex, 1))
    g.addColorStop(0.45, this.f(hex, 1.22))
    g.addColorStop(0.7, this.f(hex, 0.82))
    g.addColorStop(1, this.f(hex, 1.05))
    k.fillStyle = g
    k.beginPath()
    k.moveTo(0.005, -vyska)
    k.bezierCurveTo(0.06, -vyska - 0.035, 0.1, -vyska + 0.03, 0.17, -vyska)
    k.lineTo(0.17, -vyska + 0.1)
    k.bezierCurveTo(0.1, -vyska + 0.13, 0.06, -vyska + 0.065, 0.005, -vyska + 0.1)
    k.closePath()
    k.fill()
  }

  // ── Príroda ──
  gula(x: number, y: number, r: number, hex: string): void {
    const { k } = this
    const g = k.createRadialGradient(x - r * 0.38, y - r * 0.45, r * 0.08, x, y, r * 1.02)
    g.addColorStop(0, this.f(hex, 1.3))
    g.addColorStop(0.45, this.f(hex, 1))
    g.addColorStop(1, this.f(hex, 0.62))
    k.fillStyle = g
    k.beginPath()
    k.arc(x, y, r, 0, 7)
    k.fill()
  }
  private kmen(k: K, h: number, w: number): void {
    const g = k.createLinearGradient(-w, 0, w, 0)
    g.addColorStop(0, this.f('#9a7048', 1.1))
    g.addColorStop(1, this.f('#5f4029', 0.8))
    k.fillStyle = g
    k.beginPath()
    k.moveTo(-w * 1.5, 0.006)
    k.quadraticCurveTo(-w * 0.8, -h * 0.3, -w * 0.7, -h)
    k.lineTo(w * 0.7, -h)
    k.quadraticCurveTo(w * 0.8, -h * 0.3, w * 1.5, 0.006)
    k.fill()
  }
  tienStromu(a: number, b: number, v: number): void {
    const k = this.rovina([a + 0.1 * v, b - 0.04 * v, 0], [1, 0, 0], [0, 1, 0])
    const g = k.createRadialGradient(0, 0, 0.02 * v, 0, 0, 0.24 * v)
    g.addColorStop(0, this.noc ? 'rgb(4 6 26 / 0.4)' : 'rgb(38 32 66 / 0.3)')
    g.addColorStop(1, 'rgb(38 32 66 / 0)')
    k.fillStyle = g
    k.fillRect(-0.3, -0.3, 0.6, 0.6)
  }
  listnac(a: number, b: number, v: number, n: number): void {
    const k = this.rovno(a, b, 0)
    k.scale(v, v)
    const r = (i: number) => this.h(n, i + 40)
    if (this.obd === 'zima') {
      this.kmen(k, 0.2, 0.02)
      k.strokeStyle = this.f('#6d4c33')
      k.lineCap = 'round'
      for (const [x, y, w] of [[-0.12, -0.36, 0.016], [0.13, -0.34, 0.016], [-0.05, -0.43, 0.014], [0.06, -0.45, 0.014], [-0.16, -0.27, 0.011], [0.17, -0.25, 0.011]] as const) {
        k.lineWidth = w
        k.beginPath()
        k.moveTo(0, -0.15)
        k.quadraticCurveTo(x * 0.25, y * 0.75, x, y)
        k.stroke()
        k.strokeStyle = this.f('#f5faff')
        k.lineWidth = w * 0.7
        k.beginPath()
        k.moveTo(x * 0.45, y * 0.8 - 0.012)
        k.lineTo(x, y - 0.012)
        k.stroke()
        k.strokeStyle = this.f('#6d4c33')
      }
      return
    }
    const LIST = { jar: ['#8ccf5c', '#a5da6c', '#7cc35a'], leto: ['#4da24a', '#5fae4b', '#3f9150'], jesen: ['#e28b2d', '#d3552f', '#e9b938', '#c9762a'], zima: ['#ffffff'] }[this.obd]
    const hex = LIST[Math.floor(r(1) * LIST.length)]!
    this.kmen(k, 0.2, 0.024)
    for (const [x, y, q] of [[0.06, -0.24, 0.125], [-0.08, -0.25, 0.125], [0.005, -0.33, 0.145], [-0.06, -0.37, 0.095], [0.075, -0.37, 0.085]] as const) this.gula(x + (r(2) - 0.5) * 0.02, y, q, hex)
    // Listy, kvety alebo ovocie na korune.
    const kvitne = this.obd === 'jar' && r(3) > 0.55
    const plody = this.obd === 'jesen' && r(3) > 0.7
    for (let i = 0; i < 16; i++) {
      const [u, d] = [r(i + 10) * 6.28, 0.16 * Math.sqrt(r(i + 30))]
      k.fillStyle = kvitne ? this.f(i % 3 ? '#ffd9e6' : '#ffffff') : plody && i < 6 ? this.f('#c8262e') : this.f(hex, 1.34, 0.55)
      k.beginPath()
      k.ellipse(Math.cos(u) * d, -0.32 + Math.sin(u) * d, kvitne ? 0.017 : 0.016, kvitne ? 0.015 : 0.009, u, 0, 7)
      k.fill()
    }
  }
  ihlicnan(a: number, b: number, v: number, n: number): void {
    const k = this.rovno(a, b, 0)
    k.scale(v, v)
    this.kmen(k, 0.1, 0.02)
    const hex = ['#2f7a54', '#3a8a58', '#2a6f5a'][Math.floor(this.h(n, 7) * 3)]!
    for (let i = 0; i < 4; i++) {
      const [y, w, h] = [-0.07 - i * 0.105, 0.155 - i * 0.032, 0.2 - i * 0.012]
      for (const s of [-1, 1]) {
        k.fillStyle = this.f(hex, s < 0 ? 1.12 : 0.72)
        k.beginPath()
        k.moveTo(0, y - h)
        k.quadraticCurveTo(s * w * 0.35, y - h * 0.4, s * w, y)
        for (let j = 0; j < 4; j++) k.quadraticCurveTo(s * w * (1 - (j + 0.5) / 4), y + 0.034, s * w * (1 - (j + 1) / 4), y + 0.012)
        k.closePath()
        k.fill()
      }
      if (this.obd === 'zima') {
        k.fillStyle = this.f('#f5faff')
        k.beginPath()
        k.moveTo(0, y - h)
        k.quadraticCurveTo(-w * 0.35, y - h * 0.4, -w * 0.93, y - 0.006)
        k.quadraticCurveTo(-w * 0.5, y - 0.045, -w * 0.2, y - h * 0.34)
        k.quadraticCurveTo(w * 0.2, y - h * 0.3, w * 0.42, y - h * 0.3)
        k.quadraticCurveTo(w * 0.2, y - h * 0.6, 0, y - h)
        k.fill()
      }
    }
  }
  /** Skala: svetlá ľavá a tmavá pravá plocha, v zime čiapka. */
  skala(a: number, b: number, w: number, v: number, n: number): void {
    const k = this.rovno(a, b, 0)
    const r = (i: number) => this.h(n, i + 70) - 0.5
    const [sx, sy] = [r(1) * w * 0.4, -v]
    const d = [[-w, 0], [-w * 0.72, -v * (0.42 + r(2) * 0.2)], [-w * 0.3, -v * (0.8 + r(3) * 0.15)], [sx, sy], [w * 0.38, -v * (0.72 + r(4) * 0.2)], [w * 0.8, -v * (0.3 + r(5) * 0.2)], [w, 0.0], [w * 0.3, w * 0.42], [-w * 0.45, w * 0.36]] as const
    const hrana = [[sx, sy], [sx + w * 0.1, -v * 0.55], [-w * 0.02, -v * 0.24], [w * 0.14, w * 0.4]] as const
    const cesta = (body: readonly (readonly [number, number])[], f: string | CanvasGradient) => {
      k.beginPath()
      for (const [x, y] of body) k.lineTo(x, y)
      k.closePath()
      k.fillStyle = f
      k.fill()
    }
    const g = k.createLinearGradient(-w, 0, w * 0.2, 0)
    g.addColorStop(0, this.f('#a8a29b', 1.02))
    g.addColorStop(1, this.f('#c4beb5', 1.1))
    cesta([...d.slice(0, 4), ...hrana, d[8]!], g)
    cesta([d[3]!, d[4]!, d[5]!, d[6]!, d[7]!, hrana[3], hrana[2], hrana[1]], this.f('#8b8592', 0.86))
    cesta([d[1]!, d[2]!, [-w * 0.2, -v * 0.35], [-w * 0.5, 0]], this.f('#d6d0c6', 1.1, 0.5))
    cesta([d[4]!, d[5]!, [w * 0.5, 0], [w * 0.28, -v * 0.3]], this.f('#6f6a7c', 0.8, 0.55))
    k.strokeStyle = this.f('#5f5a68', 0.9, 0.4)
    k.lineWidth = 0.008
    k.beginPath()
    k.moveTo(-w * 0.62, -v * 0.3)
    k.lineTo(-w * 0.4, -v * 0.12)
    k.lineTo(-w * 0.44, w * 0.1)
    k.stroke()
    if (this.obd === 'zima') {
      cesta([d[1]!, d[2]!, d[3]!, [sx + w * 0.07, -v * 0.62], [-w * 0.16, -v * 0.5], [-w * 0.34, -v * 0.56], [-w * 0.52, -v * 0.3]], this.f('#fbfdff'))
      cesta([d[3]!, d[4]!, [w * 0.5, -v * 0.44], [w * 0.28, -v * 0.5], [sx + w * 0.07, -v * 0.62]], this.f('#c9d6ea'))
    } else if (this.obd !== 'jesen') {
      k.fillStyle = this.f('#7fae58', 1, 0.75)
      k.beginPath()
      k.ellipse(-w * 0.55, w * 0.1, w * 0.3, w * 0.1, 0.3, 0, 7)
      k.fill()
    }
  }
}
