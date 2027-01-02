// SPDX-License-Identifier: MPL-2.0
// Živá krajina na plátne: vrstvy z krajina.ts, rastliny vo vetre, hromady lístia a snehu, hmyz, vločky. Kreslí najviac
// 30-krát za sekundu a po minúte bez dotyku zaspí, aby nebrala batériu.

import { nahodaZo } from '../nahoda'
import { malyPohyb } from '../pohyb'
import type { IdDruhu, Nalez } from './data'
import type { F3 } from './kresba'
import { type Krajina, maluj, type Miesto, type Obdobie } from './krajina'
import { plodnice } from './huby'
import { obraz, raster, zoSvg } from './obrazy'
import { type IdStromu, jesennyList } from './stromy'

interface Listok { x: number; y: number; u: number; m: number; f: number; vx: number; vy: number; vu: number; zije: number; leti: boolean }
interface Kus { readonly n: Nalez; p?: HTMLCanvasElement; w: number; h: number; listie: Listok[]; zakryty: boolean; faza: number; svieti: number; najdeny: boolean }
interface Castica { x: number; y: number; vx: number; vy: number; m: number; u: number; f: number }
interface Hmyz { druh: 'motyl' | 'vcela' | 'vazka'; x: number; y: number; cx: number; cy: number; t: number; f: string }

const LISTIE: readonly (readonly [IdStromu, F3])[] = [
  ['dub', ['#dca45a', '#b0712c', '#6f4216']], ['buk', ['#f4a64a', '#d0701f', '#8a3f10']], ['javor', ['#ffcf5a', '#ee9a22', '#a8560f']], ['javor', ['#f58a55', '#d8481f', '#8d230c']], ['breza', ['#fbe479', '#e6bc2c', '#9f7a12']],
  // Vlaňajšie lístie na jar a v lete: hnedé.
  ['buk', ['#c99a66', '#96683a', '#5d3c1e']], ['dub', ['#b58a5c', '#80572f', '#4a2f17']],
]
const { PI, sin, cos, max, min, abs, hypot } = Math
const MINUTA = 60_000

export class Scena {
  readonly #p: HTMLCanvasElement
  readonly #k: CanvasRenderingContext2D
  #w = 0
  #h = 0
  #d = 1
  #W = 0
  #krajina: Krajina | undefined
  #stara: HTMLCanvasElement | undefined
  #prechod = 1
  #kusy: Kus[] = []
  #listy: HTMLCanvasElement[] = []
  #castice: Castica[] = []
  #hmyz: Hmyz[] = []
  #x = 0
  #vx = 0
  #ciel: number | undefined
  #t = 0
  #naposledy = 0
  #ziva = 0
  #bezi = 0
  #zije = true
  #poradie = 0
  #miesto: Miesto = 'luka'
  #obdobie: Obdobie = 'jar'
  #nalezy: readonly Nalez[] = []
  /** Volá sa po každej snímke, kde sa krajina posunula. */
  readonly #posunute: (x: number, W: number, h: number) => void
  readonly #odkryte: (id: IdDruhu) => void

  constructor(p: HTMLCanvasElement, posunute: (x: number, W: number, h: number) => void, odkryte: (id: IdDruhu) => void) {
    this.#p = p
    this.#k = p.getContext('2d')!
    this.#posunute = posunute
    this.#odkryte = odkryte
  }
  get sirka(): number {
    return this.#W
  }
  get posun(): number {
    return this.#x
  }
  get kraje(): { readonly vlavo: boolean; readonly vpravo: boolean } {
    return { vlavo: this.#x <= 2, vpravo: this.#x >= this.#W - this.#w - 2 }
  }

  rozmery(w: number, h: number): void {
    const d = min(3, devicePixelRatio || 1)
    if (w < 40 || h < 40 || (w === this.#w && h === this.#h && d === this.#d)) return
    const podiel = this.#W > this.#w ? this.#x / (this.#W - this.#w) : 0.5
    ;[this.#w, this.#h, this.#d] = [w, h, d]
    this.#W = max(w, min(h * 1.72, w * 2.5))
    this.#x = podiel * (this.#W - w)
    this.#p.width = Math.round(w * d)
    this.#p.height = Math.round(h * d)
    this.#stara = undefined
    void this.#postav()
  }
  /** Iná krajina alebo ročné obdobie; predošlá sa do novej prelína. */
  nastav(m: Miesto, o: Obdobie, nalezy: readonly Nalez[], najdene: (id: IdDruhu) => boolean, smer = 0): void {
    if (this.#krajina && !malyPohyb()) {
      const p = document.createElement('canvas')
      p.width = this.#p.width
      p.height = this.#p.height
      p.getContext('2d')!.drawImage(this.#p, 0, 0)
      this.#stara = p
      this.#prechod = 0
    }
    ;[this.#miesto, this.#obdobie, this.#nalezy] = [m, o, nalezy]
    if (smer && this.#W) this.#x = smer > 0 ? 0 : this.#W - this.#w
    this.#kusy = nalezy.map((n, i) => ({ n, w: 0, h: 0, listie: [], zakryty: n.pod !== undefined && !najdene(n.id), faza: i * 1.7, svieti: 0, najdeny: najdene(n.id) }))
    if (this.#w) void this.#postav()
  }
  async #postav(): Promise<void> {
    const ja = ++this.#poradie
    const [W, h, d] = [this.#W, this.#h, this.#d]
    if (!this.#nalezy.length) return
    this.#krajina = maluj(this.#miesto, this.#obdobie, this.#w, W, h, min(d, 2))
    const r = nahodaZo(9)
    for (const k of this.#kusy) {
      k.h = k.n.h * h
      k.w = k.h * 0.75
      if (k.zakryty) {
        // Kopa: dole široká, hore úzka; kreslí sa zhora nadol, aby spodok ležal vpredu.
        const sneh = k.n.pod === 'sneh'
        const [n, rx, ry] = sneh ? [44, k.w * 0.56, k.h * 0.5] : [112, k.w * 0.66, k.h * 0.78]
        const stare = this.#obdobie !== 'jesen'
        k.listie = Array.from({ length: n }, (_, i) => {
          const t = 1 - i / (n - 1)
          const a = r() * 2 - 1
          const s = (1 - t ** 1.7) ** 0.62
          return { x: k.n.x * W + a * rx * max(0.16, s), y: k.n.y * h + h * 0.02 - t * ry * (1 - a * a * 0.45) - r() * h * 0.008, u: r() * 6.28, m: h * (sneh ? 0.085 : 0.056) * (0.85 + r() * 0.4), f: stare ? LISTIE.length - 1 - (i % 2) : i % (LISTIE.length - 2), vx: 0, vy: 0, vu: 0, zije: 1, leti: false }
        })
      }
    }
    this.#rozhybSvet(r)
    this.ozyv()
    const [lis, obr] = await Promise.all([
      this.#listy.length ? this.#listy : Promise.all(LISTIE.map(([id, f], i) => raster(zoSvg(`lis-${i}`, 200, 200, jesennyList(id, f)), 120, 120))),
      Promise.all(this.#kusy.map((k) => (k.n.druh === 'strom' ? undefined : raster(k.n.id === 'prachnovec' ? zoSvg('plodnice', 300, 400, plodnice) : obraz('druh', k.n.id), k.w * d, k.h * d).catch(() => undefined)))),
    ])
    if (ja !== this.#poradie) return
    this.#listy = lis
    this.#kusy.forEach((k, i) => (k.p = obr[i]))
    this.ozyv()
  }
  #rozhybSvet(r: () => number): void {
    const [W, h, o, m] = [this.#W, this.#h, this.#obdobie, this.#miesto]
    this.#castice = malyPohyb() ? [] : Array.from({ length: o === 'zima' ? 70 : o === 'jesen' ? 16 : 20 }, () => ({ x: r() * W, y: r() * h, vx: o === 'zima' ? 4 : 10 + r() * 10, vy: o === 'zima' ? 18 + r() * 22 : o === 'jesen' ? 16 + r() * 12 : -3 - r() * 4, m: r(), u: r() * 6, f: Math.floor(r() * (LISTIE.length - 2)) }))
    const teplo = o === 'jar' || o === 'leto'
    const motyle = ['#ffb52e', '#8fb8ff', '#fff4d6', '#ff7d5c']
    this.#hmyz = teplo ? [0, 1, 2].map((i): Hmyz => ({ druh: i === 2 ? (m === 'potok' ? 'vazka' : 'vcela') : 'motyl', x: 0, y: 0, cx: W * (0.3 + i * 0.22), cy: h * (0.62 + (i % 2) * 0.12), t: i * 20, f: motyle[(i + (m === 'les' ? 1 : 0) + (o === 'leto' ? 2 : 0)) % 4]! })) : []
  }
  /** Človek sa dotkol alebo sa niečo zmenilo: kreslí sa ďalej. */
  ozyv(): void {
    this.#ziva = performance.now()
    if (this.#bezi || !this.#zije) return
    this.#naposledy = 0
    this.#bezi = requestAnimationFrame(this.#krok)
  }
  zhasni(): void {
    this.#zije = false
    cancelAnimationFrame(this.#bezi)
  }
  ukaz(id: IdDruhu): void {
    const k = this.#kusy.find((x) => x.n.id === id)
    if (!k) return
    this.#ciel = max(0, min(this.#W - this.#w, k.n.x * this.#W - this.#w / 2))
    k.svieti = 1
    if (malyPohyb()) this.#x = this.#ciel
    this.ozyv()
  }
  oznacNajdene(id: IdDruhu): void {
    for (const k of this.#kusy) if (k.n.id === id) ((k.najdeny = true), (k.svieti = 1))
    this.ozyv()
  }
  /** Kde je nález na obrazovke, v bodoch plátna. */
  kde(id: IdDruhu): readonly [number, number] {
    const k = this.#kusy.find((x) => x.n.id === id)
    return k ? [k.n.x * this.#W - this.#x, k.n.y * this.#h - k.h * 0.5] : [0, 0]
  }
  potiahni(dx: number): void {
    this.#ciel = undefined
    this.#x = max(0, min(this.#W - this.#w, this.#x - dx))
    this.#vx = -dx * 26
    this.ozyv()
  }
  zastav(): void {
    this.#vx = 0
    this.#ciel = undefined
  }
  /** Hromada lístia alebo snehu pod prstom. */
  hromada(x: number, y: number): IdDruhu | undefined {
    const X = x + this.#x
    return this.#kusy.find((k) => k.zakryty && abs(X - k.n.x * this.#W) < k.w * 0.72 + 8 && y > k.n.y * this.#h - k.h * 0.9 && y < k.n.y * this.#h + 26)?.n.id
  }
  /** Odhrnutie: čo je blízko prsta, odletí v smere pohybu. Vráti, či sa niečo pohlo. */
  odhrn(x: number, y: number, dx: number, dy: number, dosah = 25): boolean {
    const X = x + this.#x
    let nieco = false
    for (const k of this.#kusy) {
      if (!k.zakryty) continue
      for (const l of k.listie) {
        if (l.leti || hypot(l.x - X, l.y - y) > dosah) continue
        l.leti = nieco = true
        const s = hypot(dx, dy) || 1
        l.vx = (dx / s) * 130 + (l.x - X) * 3 + (Math.random() - 0.5) * 90
        l.vy = (dy / s) * 60 - 90 - Math.random() * 90
        l.vu = (Math.random() - 0.5) * 12
      }
      if (k.listie.filter((l) => !l.leti).length <= k.listie.length * 0.36) this.#odkry(k)
    }
    this.ozyv()
    return nieco
  }
  odhrnCele(id: IdDruhu): void {
    const k = this.#kusy.find((x) => x.n.id === id)
    if (k?.zakryty) this.#odkry(k)
    this.ozyv()
  }
  #odkry(k: Kus): void {
    k.zakryty = false
    k.svieti = 1
    for (const l of k.listie) if (!l.leti) Object.assign(l, { leti: true, vx: (l.x - k.n.x * this.#W) * 4 + (Math.random() - 0.5) * 80, vy: -70 - Math.random() * 110, vu: (Math.random() - 0.5) * 12 })
    if (malyPohyb()) k.listie = []
    this.#odkryte(k.n.id)
  }
  /** Nález pod prstom; rastliny v tráve majú prednosť pred stromami. */
  najdi(x: number, y: number): Nalez | undefined {
    const X = x + this.#x
    let [naj, ako]: [Nalez | undefined, number] = [undefined, 1]
    for (const k of this.#kusy) {
      if (k.zakryty) continue
      const [cx, zem] = [k.n.x * this.#W, k.n.y * this.#h]
      const strom = k.n.druh === 'strom'
      const [a, b] = strom ? [k.h * 0.34, k.h * 0.54] : [max(28, k.w * 0.5), max(30, k.h * 0.56)]
      const q = hypot((X - cx) / a, (y - (zem - k.h * 0.5)) / b) * (strom ? 1 : 0.6)
      if (q < ako) [naj, ako] = [k.n, q]
    }
    return naj
  }

  readonly #krok = (ms: number): void => {
    this.#bezi = 0
    if (!this.#zije || document.hidden) return
    const dt = this.#naposledy ? min(0.08, (ms - this.#naposledy) / 1000) : 0.016
    const rychlo = abs(this.#vx) > 4 || this.#ciel !== undefined || this.#prechod < 1 || this.#kusy.some((k) => k.listie.some((l) => l.leti))
    // Kto sa chvíľu len pozerá, tomu stačí polovica snímok.
    const krok = performance.now() - this.#ziva < 9000 ? 30 : 62
    if (!this.#naposledy || rychlo || ms - this.#naposledy > krok) {
      this.#naposledy = ms
      this.#hyb(dt)
      this.#kresli()
    }
    const bdie = performance.now() - this.#ziva < MINUTA
    if (rychlo || (bdie && !malyPohyb())) this.#bezi = requestAnimationFrame(this.#krok)
  }
  #hyb(dt: number): void {
    this.#t += dt
    const predtym = this.#x
    if (this.#ciel !== undefined) {
      this.#x += (this.#ciel - this.#x) * min(1, dt * 6)
      if (abs(this.#ciel - this.#x) < 1) ((this.#x = this.#ciel), (this.#ciel = undefined))
    } else if (abs(this.#vx) > 4) {
      this.#x = max(0, min(this.#W - this.#w, this.#x + this.#vx * dt))
      this.#vx *= 0.001 ** dt * 0.6 + 0.4 * 0.05 ** dt
    } else this.#vx = 0
    if (predtym !== this.#x || this.#prechod < 1) this.#posunute(this.#x, this.#W, this.#h)
    this.#prechod = min(1, this.#prechod + dt * 2.2)
    if (this.#prechod >= 1) this.#stara = undefined
    for (const k of this.#kusy) {
      k.svieti = max(0, k.svieti - dt * 0.4)
      for (const l of k.listie) if (l.leti) {
        l.vy += 260 * dt
        l.vx *= 0.97
        l.x += l.vx * dt
        l.y += l.vy * dt
        l.u += l.vu * dt
        l.zije -= dt * 0.95
      }
      if (k.listie.length) k.listie = k.listie.filter((l) => l.zije > 0)
    }
    for (const c of this.#castice) {
      c.x += (c.vx + sin(this.#t * 1.3 + c.u) * 14) * dt
      c.y += c.vy * dt
      c.u += dt * (this.#obdobie === 'jesen' ? 1.6 : 0.4)
      if (c.y > this.#h + 12) ((c.y = -12), (c.x = Math.random() * this.#W))
      if (c.y < this.#h * 0.3 && c.vy < 0) c.y = this.#h
      if (c.x > this.#W + 12) c.x = -12
    }
    for (const b of this.#hmyz) {
      b.t += dt
      const q = b.druh === 'vcela' ? 1.5 : b.druh === 'vazka' ? 0.9 : 0.55
      b.x = b.cx + sin(b.t * q) * this.#h * 0.28 + sin(b.t * q * 2.7) * this.#h * 0.05
      b.y = b.cy + cos(b.t * q * 1.3) * this.#h * 0.08 + sin(b.t * 3.1) * this.#h * (b.druh === 'motyl' ? 0.018 : 0.008)
    }
  }
  #kresli(): void {
    const [k, w, h, d, t] = [this.#k, this.#w, this.#h, this.#d, this.#t]
    const K = this.#krajina
    if (!K) return
    k.setTransform(d, 0, 0, d, 0, 0)
    const podiel = this.#W > w ? this.#x / (this.#W - w) : 0
    const vrstva = (v: { readonly p: HTMLCanvasElement; readonly w: number }, y: number, vys: number): void => void k.drawImage(v.p, -podiel * (v.w - w), y, v.w, vys)
    for (const v of K.vrstvy) vrstva(v, 0, h)
    k.save()
    k.translate(-this.#x, 0)
    const poryv = sin(t * 0.5) * 0.5 + 0.5
    const zoradene = [...this.#kusy].sort((a, b) => a.n.y - b.n.y)
    for (const q of zoradene) {
      const [x, y] = [q.n.x * this.#W, q.n.y * h]
      if (q.svieti > 0) {
        const r = (q.n.druh === 'strom' ? q.h * 0.42 : q.h * 0.72) * (1 + 0.06 * sin(t * 6))
        const g = k.createRadialGradient(x, y - q.h * 0.5, 0, x, y - q.h * 0.5, r)
        g.addColorStop(0, `rgb(255 248 200 / ${0.85 * min(1, q.svieti * 1.6)})`)
        g.addColorStop(1, 'rgb(255 236 150 / 0)')
        k.fillStyle = g
        k.fillRect(x - r, y - q.h * 0.5 - r, r * 2, r * 2)
      }
      if (q.p) {
        const huba = q.n.druh === 'huba'
        if (q.n.id !== 'prachnovec') {
          k.fillStyle = this.#obdobie === 'zima' ? 'rgb(70 100 140 / 0.3)' : 'rgb(14 36 12 / 0.34)'
          k.beginPath()
          k.ellipse(x + q.w * 0.1, y + 1, q.w * (huba ? 0.36 : 0.44), q.h * 0.05, 0, 0, PI * 2)
          k.fill()
        }
        const kyv = huba ? 0 : sin(t * 1.5 + q.faza) * (0.012 + poryv * 0.035) + sin(t * 3.7 + q.faza * 2) * 0.006
        k.save()
        k.translate(x, y)
        k.transform(1, 0, -kyv, 1, 0, 0)
        // Zem je na kresbe byliny pri 386, huby pri 330 zo 400; spodok huby je v tráve.
        const zem = huba ? (q.n.id === 'prachnovec' ? 0.55 : 0.855) : 0.965
        k.drawImage(q.p, -q.w / 2, -q.h * zem, q.w, q.h)
        k.restore()
        if (huba && q.n.id !== 'prachnovec') this.#travicka(k, x, y, q.w, q.faza)
        if (q.najdeny) this.#znacka(k, x + q.w * 0.34, y - q.h * 0.08)
      } else if (q.n.druh === 'strom' && q.najdeny) this.#znacka(k, x + q.h * 0.07, y - q.h * 0.1)
      this.#hromada(k, q)
    }
    for (const b of this.#hmyz) this.#chrobak(k, b)
    this.#kresliCastice(k)
    k.restore()
    vrstva(K.popredie, h * 0.67, h * 0.335)
    if (this.#stara && this.#prechod < 1) {
      k.setTransform(1, 0, 0, 1, 0, 0)
      k.globalAlpha = 1 - this.#prechod
      k.drawImage(this.#stara, 0, 0, this.#p.width, this.#p.height)
      k.globalAlpha = 1
    }
  }
  #travicka(k: CanvasRenderingContext2D, x: number, y: number, w: number, faza: number): void {
    const f = this.#obdobie === 'jesen' ? ['#8b7a2e', '#b59a44', '#6a5a22'] : this.#obdobie === 'zima' ? ['#ffffff', '#dfe9f4', '#ffffff'] : ['#3f8a35', '#7cb944', '#2f6f2e']
    k.lineCap = 'round'
    for (let i = 0; i < 15; i++) {
      const a = (i / 14) * 2 - 1
      k.strokeStyle = f[i % 3]!
      k.lineWidth = max(1.2, w * 0.018)
      k.beginPath()
      k.moveTo(x + a * w * 0.34, y + w * 0.05)
      k.quadraticCurveTo(x + a * w * 0.36, y - w * 0.03, x + a * w * 0.4 + sin(this.#t * 1.5 + faza + i) * 1.6, y - w * (0.07 + (i % 4) * 0.022))
      k.stroke()
    }
  }
  #znacka(k: CanvasRenderingContext2D, x: number, y: number): void {
    k.fillStyle = 'rgb(20 30 10 / 0.3)'
    k.beginPath()
    k.arc(x + 1, y + 2, 11, 0, PI * 2)
    k.fill()
    k.fillStyle = '#fffdf3'
    k.beginPath()
    k.arc(x, y, 11, 0, PI * 2)
    k.fill()
    k.strokeStyle = '#2f8f4e'
    k.lineWidth = 2.8
    k.lineCap = k.lineJoin = 'round'
    k.beginPath()
    k.moveTo(x - 4.5, y + 0.5)
    k.lineTo(x - 1.2, y + 4)
    k.lineTo(x + 5, y - 3.8)
    k.stroke()
  }
  #hromada(k: CanvasRenderingContext2D, q: Kus): void {
    if (!q.listie.length) return
    const sneh = q.n.pod === 'sneh'
    for (const l of q.listie) {
      k.globalAlpha = min(1, l.zije * 1.6)
      if (sneh) {
        const r = l.m * 0.85
        const g = k.createRadialGradient(l.x - r * 0.3, l.y - r * 0.35, 0, l.x, l.y, r)
        g.addColorStop(0, '#ffffff')
        g.addColorStop(0.7, '#f7fbfe')
        g.addColorStop(1, '#dbe7f2')
        k.fillStyle = g
        k.beginPath()
        k.ellipse(l.x, l.y, r, r * 0.74, 0, 0, PI * 2)
        k.fill()
      } else {
        const p = this.#listy[l.f]
        if (!p) continue
        k.save()
        k.translate(l.x + 1.5, l.y + 2)
        k.rotate(l.u)
        k.scale(1, l.leti ? cos(l.u * 1.7) * 0.5 + 0.55 : 0.78)
        k.drawImage(p, -l.m / 2, -l.m / 2, l.m, l.m)
        k.restore()
      }
    }
    k.globalAlpha = 1
  }
  #chrobak(k: CanvasRenderingContext2D, b: Hmyz): void {
    const v = this.#h * 0.017 + 3
    k.save()
    k.translate(b.x, b.y)
    if (b.druh === 'motyl') {
      const kridlo = abs(sin(b.t * 9)) * 0.85 + 0.15
      k.rotate(sin(b.t * 2) * 0.3)
      for (const z of [-1, 1]) {
        k.save()
        k.scale(z * kridlo, 1)
        k.fillStyle = b.f
        k.beginPath()
        k.ellipse(v * 0.72, -v * 0.42, v * 0.78, v * 0.6, -0.6, 0, PI * 2)
        k.ellipse(v * 0.55, v * 0.45, v * 0.55, v * 0.45, 0.7, 0, PI * 2)
        k.fill()
        k.fillStyle = 'rgb(70 40 20 / 0.55)'
        k.beginPath()
        k.ellipse(v * 1.05, -v * 0.62, v * 0.24, v * 0.2, 0, 0, PI * 2)
        k.fill()
        k.restore()
      }
      k.fillStyle = '#3d2b1d'
      k.beginPath()
      k.ellipse(0, 0, v * 0.13, v * 0.62, 0, 0, PI * 2)
      k.fill()
    } else if (b.druh === 'vcela') {
      const smer = cos(b.t * 1.5) > 0 ? 1 : -1
      k.scale(smer, 1)
      k.fillStyle = 'rgb(255 255 255 / 0.75)'
      k.beginPath()
      k.ellipse(-v * 0.1, -v * 0.62, v * 0.3, v * (0.35 + 0.25 * abs(sin(b.t * 50))), -0.4, 0, PI * 2)
      k.fill()
      k.fillStyle = '#f3b52a'
      k.beginPath()
      k.ellipse(0, 0, v * 0.72, v * 0.44, 0.1, 0, PI * 2)
      k.fill()
      k.strokeStyle = '#3a2614'
      k.lineWidth = v * 0.18
      k.beginPath()
      for (const q of [-0.3, 0.04]) {
        k.moveTo(q * v, -v * 0.38)
        k.lineTo(q * v, v * 0.4)
      }
      k.stroke()
      k.fillStyle = '#3a2614'
      k.beginPath()
      k.arc(v * 0.68, v * 0.02, v * 0.27, 0, PI * 2)
      k.fill()
    } else {
      k.rotate(0.2)
      k.fillStyle = 'rgb(220 245 255 / 0.75)'
      for (const u of [-0.5, 0.25]) for (const z of [-1, 1]) {
        k.beginPath()
        k.ellipse(u * v * 0.6, z * v * 0.8 * abs(cos(b.t * 30)) * 0.9, v * 0.26, v * 0.9, z * 0.25, 0, PI * 2)
        k.fill()
      }
      k.strokeStyle = '#1f8fa8'
      k.lineWidth = v * 0.2
      k.lineCap = 'round'
      k.beginPath()
      k.moveTo(-v * 0.5, 0)
      k.lineTo(v * 2, v * 0.2)
      k.stroke()
      k.fillStyle = '#14606f'
      k.beginPath()
      k.arc(-v * 0.6, 0, v * 0.24, 0, PI * 2)
      k.fill()
    }
    k.restore()
  }
  #kresliCastice(k: CanvasRenderingContext2D): void {
    const o = this.#obdobie
    for (const c of this.#castice) {
      if (o === 'jesen') {
        const p = this.#listy[c.f]
        if (!p || (this.#miesto === 'hory' && c.m > 0.3)) continue
        const v = this.#h * (0.026 + c.m * 0.02)
        k.save()
        k.translate(c.x, c.y)
        k.rotate(c.u)
        k.scale(1, cos(c.u * 2.1) * 0.4 + 0.6)
        k.drawImage(p, -v / 2, -v / 2, v, v)
        k.restore()
      } else {
        k.globalAlpha = o === 'zima' ? 0.9 : 0.35 + 0.45 * abs(sin(this.#t + c.u))
        k.fillStyle = o === 'zima' ? '#ffffff' : '#fff6c4'
        k.beginPath()
        k.arc(c.x, c.y, o === 'zima' ? 1.1 + c.m * 2.1 : 0.9 + c.m * 1.3, 0, PI * 2)
        k.fill()
      }
    }
    k.globalAlpha = 1
  }
}
