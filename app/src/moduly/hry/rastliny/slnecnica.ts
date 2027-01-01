// SPDX-License-Identifier: MPL-2.0
// Kresba života slnečnice: obloha so slnkom, rez pôdou, rastlina od semienka po nažky a častice, ktoré v nej putujú
// (voda hore, cukor dolu, oxid uhličitý dnu, kyslík von). Stav počíta zivot.ts, tu sa len kreslí.

import { nahodaZo } from '../nahoda'
import { type B } from './kresba'
import { FAZY, fotosynteza, type Podmienky, prieduchy, type Rastlina, svetlo } from './zivot'

type K = CanvasRenderingContext2D
const { PI, sin, cos, max, min, abs, hypot } = Math
export type Druh = 'voda' | 'vzduch' | 'kyslik' | 'cukor'
interface Castica { druh: Druh; t: number; i: number; x: number; y: number; vx: number; vy: number; od: number }

const mix = (a: string, b: string, t: number): string => {
  const c = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16)
  return `rgb(${[0, 1, 2].map((i) => Math.round(c(a, i) + (c(b, i) - c(a, i)) * max(0, min(1, t)))).join(' ')})`
}
/** Výška rastliny a otvorenie kvetu, plynulé cez všetky fázy. */
export const vyska = (r: Rastlina): number => (r.faza === 'semienko' ? 0 : r.faza === 'klicok' ? 0.03 + r.rast * 0.15 : r.faza === 'rastie' ? 0.18 + r.rast * 0.82 : 1)

export class Kvetina {
  #castice: Castica[] = []
  #t = 0
  /** Ako je kvet otvorený a ako dozretý; mení sa plynulo, nie skokom. */
  #otvoreny = 0
  #dozrety = 0
  #zlomok: Partial<Record<Druh, number>> = {}
  #hlava: B = [0, 0]
  #stonka: { b: B; u: number }[] = []
  #listy: { b: B; u: number; s: number; z: number }[] = []
  #korene: B[][] = []
  readonly #hviezdy = Array.from({ length: 46 }, ((r) => () => [r(), r() * 0.6, 0.5 + r()] as const)(nahodaZo(4)))
  /** Stred kvetu na plátne: sem treba doniesť peľ. */
  get hlava(): B {
    return this.#hlava
  }
  skoc(r: Rastlina): void {
    this.#otvoreny = r.faza === 'kvet' || r.faza === 'plod' ? 1 : 0
    this.#dozrety = r.faza === 'plod' ? r.rast : 0
    this.#castice = []
  }
  hyb(dt: number, r: Rastlina, p: Podmienky): void {
    this.#t += dt
    const ciel = r.faza === 'kvet' || r.faza === 'plod' ? 1 : 0
    this.#otvoreny += (ciel - this.#otvoreny) * min(1, dt * 1.1)
    this.#dozrety += ((r.faza === 'plod' ? r.rast : 0) - this.#dozrety) * min(1, dt * 2)
    const { vykon } = fotosynteza(r, p)
    const zije = r.faza !== 'semienko'
    const pridaj = (druh: Druh, kolko: number): void => {
      const z = (this.#zlomok[druh] ?? 0) + kolko * dt
      this.#zlomok[druh] = z % 1
      for (let i = 0; i < Math.floor(z); i++) this.#castice.push({ druh, t: 0, i: Math.floor(Math.random() * 97), x: 0, y: 0, vx: 0, vy: 0, od: Math.random() })
    }
    if (zije && r.voda > 0.05) pridaj('voda', 1.5 + 4 * svetlo(p.slnko) * prieduchy(r))
    if (!zije && r.voda > 0.2) pridaj('voda', 3)
    if (zije) {
      pridaj('vzduch', vykon * 6)
      pridaj('kyslik', vykon * 6)
      pridaj('cukor', vykon * 4.5)
    }
    for (const c of this.#castice) c.t += dt * (c.druh === 'kyslik' ? 0.42 : c.druh === 'vzduch' ? 0.6 : 0.36)
    this.#castice = this.#castice.filter((c) => c.t < 1).slice(-150)
  }

  kresli(k: K, w: number, h: number, d: number, r: Rastlina, p: Podmienky, sused: boolean): void {
    k.setTransform(d, 0, 0, d, 0, 0)
    const zem = h * 0.72
    const den = svetlo(p.slnko)
    this.#obloha(k, w, h, zem, p.slnko, den)
    this.#poda(k, w, h, zem, r.voda, den)
    const x0 = w * 0.5
    const V = min(h * 0.56, w * 0.92)
    this.#rastlina(k, x0, zem, V, h, r, p, den)
    if (sused) this.#sused(k, w, zem, V, den)
    this.#travicka(k, w, zem, h, den)
    this.#kresliCastice(k, x0, zem, h, r)
  }
  #obloha(k: K, w: number, h: number, zem: number, slnko: number, den: number): void {
    const rano = max(0, 1 - abs(slnko - 0.5) * 2.1)
    const g = k.createLinearGradient(0, 0, 0, zem)
    g.addColorStop(0, mix('#12203f', mixHex('#5a8fc4', '#4fb0ec', rano), den * 1.15))
    g.addColorStop(0.62, mix('#24395f', mixHex('#f2c08c', '#bfe5f7', rano), den * 1.15))
    g.addColorStop(1, mix('#3a4d6e', mixHex('#ffdca0', '#eef8e0', rano), den * 1.15))
    k.fillStyle = g
    k.fillRect(0, 0, w, zem + 2)
    if (den < 0.5) {
      k.globalAlpha = (0.5 - den) * 1.8
      for (const [x, y, m] of this.#hviezdy) {
        k.fillStyle = '#fff6da'
        k.beginPath()
        k.arc(x * w, y * zem, m, 0, PI * 2)
        k.fill()
      }
      // mesiac
      k.globalAlpha = (0.5 - den) * 2
      k.fillStyle = '#fff3cf'
      k.beginPath()
      k.arc(w * 0.78, zem * 0.2, h * 0.032, 0, PI * 2)
      k.fill()
      k.fillStyle = '#1d2f55'
      k.beginPath()
      k.arc(w * 0.78 + h * 0.014, zem * 0.2 - h * 0.006, h * 0.027, 0, PI * 2)
      k.fill()
      k.globalAlpha = 1
    }
    const [sx, sy] = this.slnko(w, zem, slnko)
    const R = h * 0.038
    const z = k.createRadialGradient(sx, sy, 0, sx, sy, R * 7)
    z.addColorStop(0, `rgb(255 244 190 / ${0.25 + den * 0.6})`)
    z.addColorStop(1, 'rgb(255 236 160 / 0)')
    k.save()
    k.beginPath()
    k.rect(0, 0, w, zem)
    k.clip()
    k.fillStyle = z
    k.fillRect(sx - R * 7, sy - R * 7, R * 14, R * 14)
    k.fillStyle = mix('#ff9a4a', '#fff0a0', den)
    k.beginPath()
    k.arc(sx, sy, R, 0, PI * 2)
    k.fill()
    k.restore()
    // kopce
    for (const [y, v, a, b] of [[0.1, 0.055, '#20364a', '#a9cdbb'], [0.045, 0.04, '#1d3a33', '#86b978']] as const) {
      k.fillStyle = mix(a, b, den)
      k.beginPath()
      k.moveTo(0, zem)
      for (let x = 0; x <= w + 12; x += 12) k.lineTo(x, zem - h * y - sin(x / (h * 0.17) + y * 50) * h * v * 0.5)
      k.lineTo(w, zem)
      k.fill()
    }
  }
  /** Slnko na oblúku; mimo 0 až 1 je pod obzorom. */
  slnko(w: number, zem: number, s: number): B {
    return [w * (0.1 + 0.8 * s), zem * (0.98 - 0.86 * sin(PI * max(-0.25, min(1.25, s))))]
  }
  #poda(k: K, w: number, h: number, zem: number, voda: number, den: number): void {
    const g = k.createLinearGradient(0, zem, 0, h)
    const t = 0.55 + den * 0.45
    g.addColorStop(0, mix('#1b120b', mixHex('#a5774c', '#5d3d24', voda), t))
    g.addColorStop(1, mix('#120b06', mixHex('#7d5836', '#3c2615', voda), t))
    k.fillStyle = g
    k.fillRect(0, zem, w, h - zem)
    const r = nahodaZo(12)
    for (let i = 0; i < 46; i++) {
      const [x, y, m] = [r() * w, zem + h * 0.03 + r() * (h - zem - h * 0.03), h * (0.004 + r() * 0.009)]
      k.fillStyle = i % 3 ? 'rgb(30 16 6 / 0.35)' : 'rgb(214 186 146 / 0.45)'
      k.beginPath()
      k.ellipse(x, y, m * 1.4, m, r() * 3, 0, PI * 2)
      k.fill()
    }
    // vlhkosť: kvapôčky medzi zrnkami pôdy
    k.fillStyle = 'rgb(120 196 240 / 0.6)'
    for (let i = 0; i < 60; i++) {
      const [x, y] = [r() * w, zem + h * 0.02 + r() * (h - zem - h * 0.03)]
      if (i / 60 > voda) continue
      k.beginPath()
      k.arc(x, y, h * 0.0042, 0, PI * 2)
      k.fill()
    }
  }
  #travicka(k: K, w: number, zem: number, h: number, den: number): void {
    const r = nahodaZo(3)
    k.lineCap = 'round'
    for (let i = 0; i < w / 5; i++) {
      const x = r() * w
      const v = h * (0.014 + r() * 0.022)
      if (abs(x - w / 2) < h * 0.03) continue
      k.strokeStyle = mix('#14301f', ['#4d9a3a', '#86c04c', '#3b7f33'][i % 3]!, den)
      k.lineWidth = 1.8
      k.beginPath()
      k.moveTo(x, zem + 3)
      k.quadraticCurveTo(x, zem - v * 0.5, x + sin(this.#t * 1.3 + i) * 1.5 + (r() - 0.5) * v, zem - v)
      k.stroke()
    }
  }
  #rastlina(k: K, x0: number, zem: number, V: number, h: number, r: Rastlina, p: Podmienky, den: number): void {
    const v = vyska(r)
    const i = FAZY.indexOf(r.faza)
    const hlbka = zem + h * 0.075
    const nocou = (a: string): string => mix('#0f2016', a, 0.42 + den * 0.58)
    // ── Korene ──
    const rk = i === 0 ? r.rast * 0.25 : 0.25 + v * 0.75
    const nah = nahodaZo(7)
    this.#korene = []
    const dno = (h - hlbka) * 0.86
    const koren = (x: number, y: number, u: number, L: number, hr: number, st: number): void => {
      const b: B[] = [[x, y]]
      let [a, cx, cy] = [u, x, y]
      for (let q = 0; q < 6; q++) {
        a += (nah() - 0.5) * 0.45 + (PI / 2 - a) * 0.08
        cx += (cos(a) * L) / 6
        cy += (sin(a) * L) / 6
        b.push([cx, min(cy, h - 6)])
      }
      this.#korene.push(b)
      k.strokeStyle = nocou(st ? '#e9dcb8' : '#f6ecce')
      k.lineWidth = hr
      k.lineCap = k.lineJoin = 'round'
      k.beginPath()
      b.forEach(([q, s], n) => (n ? k.lineTo(q, s) : k.moveTo(q, s)))
      k.stroke()
      if (st < 2) for (const n of [1, 2, 3, 4, 5]) koren(b[n]![0], b[n]![1], u + (n % 2 ? 1 : -1) * (0.75 + nah() * 0.3), L * (0.62 - n * 0.06), hr * 0.55, st + 1)
    }
    if (rk > 0.02) koren(x0, hlbka, PI / 2, dno * rk, 1.5 + rk * h * 0.008, rk < 0.3 ? 1 : 0)
    // ── Semienko ──
    if (i <= 1) {
      const s = h * 0.042
      k.save()
      k.translate(x0, hlbka)
      k.rotate(0.5)
      k.globalAlpha = i === 1 ? max(0, 1 - r.rast * 1.5) : 1
      for (const z of i === 0 && r.rast > 0.5 ? [-1, 1] : [0]) {
        k.save()
        k.rotate(z * (r.rast - 0.5) * 0.6)
        const g = k.createLinearGradient(-s * 0.5, 0, s * 0.6, 0)
        g.addColorStop(0, '#6d675e')
        g.addColorStop(1, '#201d1a')
        k.fillStyle = g
        k.beginPath()
        k.moveTo(0, s)
        k.bezierCurveTo(-s * 0.72, s * 0.5, -s * 0.5, -s * 0.9, 0, -s)
        k.bezierCurveTo(s * 0.5, -s * 0.9, s * 0.72, s * 0.5, 0, s)
        k.fill()
        k.strokeStyle = '#ece5d6'
        k.lineWidth = s * 0.1
        for (const q of [-0.26, 0, 0.26]) {
          k.beginPath()
          k.moveTo(q * s * 0.6, -s * 0.78)
          k.quadraticCurveTo(q * s * 1.7, 0, q * s * 0.5, s * 0.8)
          k.stroke()
        }
        k.restore()
      }
      k.restore()
      if (i === 0 && r.rast > 0.35) {
        // háčik klíčka sa derie nahor
        const q = (r.rast - 0.35) / 0.65
        k.strokeStyle = '#dfeab0'
        k.lineWidth = h * 0.011
        k.beginPath()
        k.moveTo(x0, hlbka)
        k.quadraticCurveTo(x0 + h * 0.012, hlbka - h * 0.05 * q, x0, hlbka - h * 0.082 * q)
        k.stroke()
      }
    }
    if (i === 0) return void ((this.#stonka = []), (this.#listy = []))

    // ── Stonka: nakláňa sa za slnkom, kým je mladá; bez vody vädne ──
    const mlada = r.faza === 'klicok' || r.faza === 'rastie' ? 1 : 0.18
    const naklon = (den > 0.02 ? (p.slnko - 0.5) * 0.5 * mlada : 0) - (1 - mlada) * 0.07 + sin(this.#t * 0.9) * 0.014
    const vadne = (1 - r.pevnost) ** 1.3
    const L = V * v + (zem - hlbka)
    const n = 20
    this.#stonka = [{ b: [x0, hlbka + (zem - hlbka)], u: -PI / 2 }]
    let [x, y] = [x0, hlbka]
    for (let q = 1; q <= n; q++) {
      const t = q / n
      const u = -PI / 2 + naklon * t * 1.5 + vadne * t * t * 2.3 * (naklon < 0 ? -1 : 1)
      x += (cos(u) * L) / n
      y += (sin(u) * L) / n
      this.#stonka.push({ b: [x, y], u })
    }
    this.#stonka[0] = { b: [x0, hlbka], u: -PI / 2 }
    const hr = h * (0.006 + v * 0.0125)
    for (const [f, o, s] of [['#3f6d2e', 0, 1], ['#7fae4a', -0.18, 0.55], ['#c3de86', -0.3, 0.16]] as const) {
      k.strokeStyle = nocou(f)
      k.lineWidth = hr * s
      k.lineCap = k.lineJoin = 'round'
      k.beginPath()
      this.#stonka.forEach(({ b }, q) => (q ? k.lineTo(b[0] + hr * o, b[1]) : k.moveTo(b[0] + hr * o, b[1])))
      k.stroke()
    }
    const na = (t: number): { b: B; u: number } => this.#stonka[max(0, min(n, Math.round(t * n)))]!
    // ── Listy ──
    this.#listy = []
    const pod = (zem - hlbka) * -1
    const dol = abs(pod) / L
    const parov = i === 1 ? 0 : 1 + Math.floor(v * 9)
    // klíčne listy
    if (v < 0.6) for (const z of [-1, 1]) {
      const m = na(i === 1 ? 1 : max(dol + 0.02, 0.9 - v * 1.2))
      const otvor = i === 1 ? min(1, r.rast * 2.2) : 1
      this.#listy.push({ b: m.b, u: m.u + z * (0.35 + otvor * 0.9 + vadne * 0.9), s: V * (0.035 + otvor * 0.045) * (v > 0.35 ? max(0.2, 1 - (v - 0.35) * 4) : 1), z: 0 })
    }
    for (let q = 0; q < parov; q++) {
      const t = dol + (1 - dol) * (0.2 + (q / 10) * 0.74) * min(1, 1 / max(0.35, v)) * (v < 1 ? min(1, v + 0.35) : 1)
      if (t > 0.97) continue
      const mlady = min(1, v * 10 - q)
      const m = na(t)
      const z = q % 2 ? 1 : -1
      this.#listy.push({ b: m.b, u: m.u + z * (1.05 + (1 - q / 11) * 0.28 + vadne * 1.1 + sin(this.#t * 1.1 + q) * 0.03), s: V * (0.185 - q * 0.0105) * mlady * (0.55 + v * 0.45), z })
    }
    for (const l of this.#listy) this.#list(k, l.b, l.u, l.s, l.z !== 0, vadne, nocou)
    // ── Hlava ──
    const vrch = this.#stonka[n]!
    this.#hlava = vrch.b
    if (i > 2 || (i === 2 && r.rast > 0.55)) {
      const puk = r.faza === 'rastie' ? (r.rast - 0.55) / 0.45 : 1
      this.#kvet(k, vrch.b, vrch.u, V * (0.05 + 0.115 * this.#otvoreny) * (0.5 + puk * 0.5), this.#otvoreny, this.#dozrety, den, vadne, nocou)
    } else if (i === 2) for (const z of [-0.5, 0.1, 0.6]) this.#list(k, vrch.b, vrch.u + z, V * 0.05, false, vadne, nocou)
  }
  #list(k: K, [x, y]: B, u: number, s: number, srdce: boolean, vadne: number, f: (a: string) => string): void {
    if (s < 1) return
    k.save()
    k.translate(x, y)
    k.rotate(u + PI / 2)
    const st = srdce ? s * 0.34 : 0
    if (srdce) {
      k.strokeStyle = f('#6f9c42')
      k.lineWidth = max(1.2, s * 0.05)
      k.beginPath()
      k.moveTo(0, 0)
      k.lineTo(0, -st)
      k.stroke()
      k.translate(0, -st)
    }
    k.scale(1 - vadne * 0.45, 1)
    const obrys = (pol: -1 | 0 | 1): void => {
      k.beginPath()
      if (srdce) {
        // srdcovitý, po okraji zúbkatý list
        const strana = (z: number): B[] => [[0, 0], [0.2, 0.1], [0.43, 0], [0.5, -0.2], [0.52, -0.24], [0.45, -0.44], [0.46, -0.49], [0.33, -0.68], [0.32, -0.73], [0.14, -0.92], [0, -1.08]].map(([a, b]): B => [a! * z * s, b! * s])
        const [p, l] = [strana(1), strana(-1)]
        if (pol >= 0) p.forEach(([a, b], i) => (i ? k.quadraticCurveTo((p[i - 1]![0] + a) / 2 + s * 0.03, (p[i - 1]![1] + b) / 2 + (i < 3 ? s * 0.05 : 0), a, b) : k.moveTo(a, b)))
        else k.moveTo(0, -1.08 * s)
        if (pol <= 0) [...l].reverse().forEach(([a, b], i, v) => i && k.quadraticCurveTo((v[i - 1]![0] + a) / 2 - s * 0.03, (v[i - 1]![1] + b) / 2 + (i > 8 ? s * 0.05 : 0), a, b))
        k.closePath()
      } else {
        k.moveTo(0, 0)
        if (pol >= 0) k.bezierCurveTo(s * 0.45, -s * 0.2, s * 0.4, -s * 0.9, 0, -s)
        else k.lineTo(0, -s)
        if (pol <= 0) k.bezierCurveTo(-s * 0.4, -s * 0.9, -s * 0.45, -s * 0.2, 0, 0)
        k.closePath()
      }
    }
    const g = k.createLinearGradient(-s * 0.5, -s, s * 0.5, 0)
    const zlt = vadne * 0.7
    g.addColorStop(0, f(mixHex('#a8d860', '#d8d07a', zlt)))
    g.addColorStop(0.55, f(mixHex('#69a83f', '#b6ad55', zlt)))
    g.addColorStop(1, f(mixHex('#3f7d32', '#8c8340', zlt)))
    obrys(0)
    k.fillStyle = g
    k.fill()
    obrys(1)
    k.fillStyle = 'rgb(20 60 24 / 0.2)'
    k.fill()
    k.strokeStyle = f('#d6eda0')
    k.lineWidth = max(0.8, s * 0.022)
    k.globalAlpha = 0.85
    k.beginPath()
    k.moveTo(0, 0)
    k.lineTo(0, -s * (srdce ? 0.98 : 0.86))
    if (srdce) for (const q of [0.04, 0.24, 0.46, 0.66]) for (const z of [-1, 1]) {
      k.moveTo(0, -s * q)
      k.quadraticCurveTo(z * s * 0.2, -s * (q + 0.06), z * s * (0.42 - q * 0.42), -s * (q + 0.2))
    }
    k.stroke()
    k.restore()
  }
  #kvet(k: K, [x, y]: B, u: number, R: number, o: number, zre: number, den: number, vadne: number, f: (a: string) => string): void {
    k.save()
    k.translate(x, y)
    // Dozretá hlava je ťažká a skloní sa.
    k.rotate(u + PI / 2 - 0.16 * o - zre * 0.5 - vadne * 0.3)
    k.translate(0, zre * R * 0.1)
    k.scale(0.93, 1 - zre * 0.12)
    for (let i = 0; i < 16; i++) {
      // zelený zákrov
      k.save()
      k.rotate((i / 16) * PI * 2)
      k.fillStyle = f(i % 2 ? '#5f9a3b' : '#4a8233')
      k.beginPath()
      k.moveTo(-R * 0.26, 0)
      k.quadraticCurveTo(-R * 0.2, -R * (0.75 + 0.2 * (1 - o)), 0, -R * (1.02 - o * 0.1))
      k.quadraticCurveTo(R * 0.2, -R * (0.75 + 0.2 * (1 - o)), R * 0.26, 0)
      k.fill()
      k.restore()
    }
    if (o > 0.04) for (const [n, L, c1, c2, po] of [[24, 1.72, '#f5a80f', '#d97e05', 0.13], [22, 1.56, '#ffd43a', '#f3a313', 0]] as const) for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + po + sin(i * 7.3) * 0.05
      const l = R * (0.7 + (L - 0.7) * o) * (1 - zre * (0.3 + 0.16 * sin(i * 3.1)))
      const s = R * 0.2 * (0.6 + o * 0.4) * (1 - zre * 0.45)
      k.save()
      k.rotate(a)
      const g = k.createLinearGradient(0, -R * 0.6, 0, -l)
      g.addColorStop(0, f(mixHex(c2, '#8a5a20', zre)))
      g.addColorStop(0.6, f(mixHex(c1, '#b98436', zre)))
      g.addColorStop(1, f(mixHex('#ffea76', '#c99a4a', zre)))
      k.fillStyle = g
      k.beginPath()
      k.moveTo(-s * 0.4, -R * 0.5)
      k.bezierCurveTo(-s * 1.25, -l * 0.6, -s * 0.9, -l * 0.86, 0, -l)
      k.bezierCurveTo(s * 0.9, -l * 0.86, s * 1.25, -l * 0.6, s * 0.4, -R * 0.5)
      k.fill()
      k.strokeStyle = 'rgb(160 90 0 / 0.3)'
      k.lineWidth = max(0.5, R * 0.014)
      k.beginPath()
      k.moveTo(0, -R * 0.66)
      k.lineTo(0, -l * 0.9)
      k.stroke()
      k.restore()
    }
    const t = R * (0.2 + 0.58 * o) * (1 + zre * 0.16)
    if (o > 0.06) {
      const g = k.createRadialGradient(-t * 0.3, -t * 0.35, 0, 0, 0, t)
      g.addColorStop(0, f('#a8692a'))
      g.addColorStop(0.55, f('#6d3d17'))
      g.addColorStop(1, f('#3b1f0c'))
      k.fillStyle = g
      k.beginPath()
      k.arc(0, 0, t, 0, PI * 2)
      k.fill()
      const n = 150
      for (let i = 0; i < n; i++) {
        const [a, q] = [i * 2.39996, Math.sqrt((i + 0.5) / n) * 0.95]
        const [px, py] = [cos(a) * q * t, sin(a) * q * t]
        if (zre > 0.15) {
          // nažky s prúžkom
          k.save()
          k.translate(px, py)
          k.rotate(a + PI / 2)
          k.fillStyle = f(i % 2 ? '#2b2621' : '#443c34')
          k.beginPath()
          k.ellipse(0, 0, t * 0.042, t * 0.072, 0, 0, PI * 2)
          k.fill()
          k.fillStyle = f('#e9e0cd')
          k.fillRect(-t * 0.008, -t * 0.05, t * 0.016, t * 0.1)
          k.restore()
        } else {
          k.fillStyle = f(q > 0.72 ? (i % 3 ? '#f0b02a' : '#c97d12') : q > 0.45 ? '#8a5220' : '#5b7a2c')
          k.beginPath()
          k.arc(px, py, t * 0.042, 0, PI * 2)
          k.fill()
        }
      }
    }
    k.restore()
    void den
  }
  /** Susedná slnečnica, z ktorej včela prináša peľ. */
  #sused(k: K, w: number, zem: number, V: number, den: number): void {
    const nocou = (a: string): string => mix('#0f2016', a, 0.42 + den * 0.58)
    const [x, y] = [w * 0.9, zem - V * 0.62]
    k.strokeStyle = nocou('#4f8236')
    k.lineWidth = V * 0.024
    k.beginPath()
    k.moveTo(x + V * 0.02, zem + 4)
    k.quadraticCurveTo(x + V * 0.03, zem - V * 0.3, x, y)
    k.stroke()
    for (const [t, z] of [[0.24, -1], [0.4, 1]] as const) this.#list(k, [x + V * 0.02, zem - V * t], -PI / 2 + z * 1.2, V * 0.13, true, 0, nocou)
    this.#kvet(k, [x, y], -PI / 2, V * 0.115, 1, 0, den, 0, nocou)
  }
  #kresliCastice(k: K, x0: number, zem: number, h: number, r: Rastlina): void {
    const m = h * 0.0085
    for (const c of this.#castice) {
      const o = min(1, c.t * 6, (1 - c.t) * 6)
      const list = this.#listy.length ? this.#listy[c.i % this.#listy.length]! : undefined
      const naListe = (): B => [list!.b[0] + cos(list!.u) * list!.s * (list!.z ? 0.9 : 0.55), list!.b[1] + sin(list!.u) * list!.s * (list!.z ? 0.9 : 0.55)]
      const poStonke = (t: number): B => {
        const s = this.#stonka
        const q = max(0, min(s.length - 1.001, t * (s.length - 1)))
        const [a, b] = [s[Math.floor(q)]!.b, s[Math.floor(q) + 1]!.b]
        return [a[0] + (b[0] - a[0]) * (q % 1), a[1] + (b[1] - a[1]) * (q % 1)]
      }
      let b: B
      if (c.druh === 'voda') {
        if (!this.#stonka.length || !list) {
          // k semienku z okolitej pôdy
          const a = c.od * PI * 2
          const q = (1 - c.t) * h * 0.12
          b = [x0 + cos(a) * q * 1.6, max(zem + 4, zem + h * 0.075 + sin(a) * q * 0.7)]
        } else if (c.t < 0.4) {
          const kor = this.#korene[c.i % this.#korene.length] ?? [[x0, zem]]
          const q = (1 - c.t / 0.4) * (kor.length - 1.001)
          const [a, z] = [kor[Math.floor(q)]!, kor[Math.min(kor.length - 1, Math.floor(q) + 1)]!]
          b = [a[0] + (z[0] - a[0]) * (q % 1), a[1] + (z[1] - a[1]) * (q % 1)]
        } else {
          const kde = this.#kde(list.b)
          const q = (c.t - 0.4) / 0.6
          const ciel = naListe()
          b = q < 0.75 ? poStonke(kde * (q / 0.75)) : [list.b[0] + (ciel[0] - list.b[0]) * ((q - 0.75) * 4), list.b[1] + (ciel[1] - list.b[1]) * ((q - 0.75) * 4)]
        }
        k.globalAlpha = o
        k.fillStyle = '#2f9be8'
        k.beginPath()
        k.moveTo(b[0], b[1] - m * 1.5)
        k.bezierCurveTo(b[0] + m * 1.3, b[1], b[0] + m * 0.8, b[1] + m, b[0], b[1] + m)
        k.bezierCurveTo(b[0] - m * 0.8, b[1] + m, b[0] - m * 1.3, b[1], b[0], b[1] - m * 1.5)
        k.fill()
        k.fillStyle = '#d9f1ff'
        k.beginPath()
        k.arc(b[0] - m * 0.25, b[1] + m * 0.1, m * 0.3, 0, PI * 2)
        k.fill()
      } else if (!list) continue
      else if (c.druh === 'cukor') {
        const kde = this.#kde(list.b)
        const ciel = naListe()
        b = c.t < 0.22 ? [ciel[0] + (list.b[0] - ciel[0]) * (c.t / 0.22), ciel[1] + (list.b[1] - ciel[1]) * (c.t / 0.22)] : poStonke(c.i % 3 === 0 ? kde + ((c.t - 0.22) / 0.78) * (1 - kde) : kde * (1 - (c.t - 0.22) / 0.78))
        k.globalAlpha = o
        k.fillStyle = '#ffd23a'
        k.strokeStyle = '#a86400'
        k.lineWidth = 1
        k.beginPath()
        for (let i = 0; i < 6; i++) k.lineTo(b[0] + cos((i * PI) / 3) * m, b[1] + sin((i * PI) / 3) * m)
        k.closePath()
        k.fill()
        k.stroke()
      } else {
        const ciel = naListe()
        const dnu = c.druh === 'vzduch'
        const q = dnu ? 1 - c.t : c.t
        const u = -PI / 2 + (c.od - 0.5) * (dnu ? 3.6 : 1.7) + (ciel[0] > x0 ? 0.5 : -0.5)
        b = [ciel[0] + cos(u) * q * h * 0.15 + sin(c.t * 7 + c.i) * 3, ciel[1] + sin(u) * q * h * (dnu ? 0.1 : 0.2)]
        k.globalAlpha = o * 0.95
        const gula = (dx: number, f: string, g: string, s: number): void => {
          k.fillStyle = g
          k.beginPath()
          k.arc(b[0] + dx * m, b[1], m * s, 0, PI * 2)
          k.fill()
          k.fillStyle = f
          k.beginPath()
          k.arc(b[0] + dx * m - m * 0.12, b[1] - m * 0.14, m * s * 0.72, 0, PI * 2)
          k.fill()
        }
        // Oxid uhličitý má uhlík a dva kyslíky, kyslík vo vzduchu dva.
        if (dnu) ((gula(-0.95, '#ff8a7a', '#c0392b', 0.62)), gula(0.95, '#ff8a7a', '#c0392b', 0.62), gula(0, '#6d7480', '#2d323b', 0.78))
        else ((gula(-0.5, '#ffffff', '#5db4e6', 0.7)), gula(0.5, '#ffffff', '#5db4e6', 0.7))
      }
    }
    k.globalAlpha = 1
    void r
  }
  #kde([x, y]: B): number {
    let [naj, t] = [Infinity, 0]
    this.#stonka.forEach(({ b }, i) => {
      const q = hypot(b[0] - x, b[1] - y)
      if (q < naj) [naj, t] = [q, i / (this.#stonka.length - 1)]
    })
    return t
  }
}
function mixHex(a: string, b: string, t: number): string {
  const c = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16)
  return `#${[0, 1, 2].map((i) => Math.round(c(a, i) + (c(b, i) - c(a, i)) * max(0, min(1, t))).toString(16).padStart(2, '0')).join('')}`
}
