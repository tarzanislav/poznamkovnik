// SPDX-License-Identifier: MPL-2.0
// Kreslenie jamy: piesok, ktorý sa po zrnkách odmetá, platne skaly, ktoré praskajú a odpadávajú, a prach. Pravidlá sú
// v logika.ts. Kreslí sa, len kým sa niečo deje.

import { nahodaZo } from '../nahoda'
import { malyPohyb } from '../pohyb'
import type { Obdobie } from './data'
import type { B } from './kresba'
import { type Jama, odtlacky, type Platna, STETEC } from './logika'
import { kresliPiesok, kresliVrstvu } from './vrstva'

interface Zrnko { x: number; y: number; vx: number; vy: number; r: number; zije: number; dlho: number; f: string; prach: boolean }
interface Kus { p: Platna; x: number; y: number; vx: number; vy: number; u: number; vu: number; zije: number }

const novePlatno = (w: number, h: number) => {
  const p = document.createElement('canvas')
  p.width = w
  p.height = h
  return { p, k: p.getContext('2d')! }
}
export class PlatnoJamy {
  readonly #p: HTMLCanvasElement
  readonly #k: CanvasRenderingContext2D
  readonly #jama: Jama
  readonly #o: Obdobie
  #s = 0
  #d = 1
  #piesok!: ReturnType<typeof novePlatno>
  #tma!: ReturnType<typeof novePlatno>
  #svetlo!: ReturnType<typeof novePlatno>
  #skala!: ReturnType<typeof novePlatno>
  #kamen!: HTMLCanvasElement
  #peciatky: HTMLCanvasElement[] = []
  readonly #praskliny = new Map<Platna, B[][]>()
  #zrnka: Zrnko[] = []
  #kusy: Kus[] = []
  #bezi = 0
  #naposledy = 0
  #konci = 0
  #zivo = true
  /** Čo treba prekresliť, v bodoch: ľavý, horný, pravý a dolný okraj. Celé plátno len pri páde skaly a na konci. */
  #zmena: [number, number, number, number] = [0, 0, 0, 0]

  constructor(p: HTMLCanvasElement, jama: Jama, o: Obdobie) {
    this.#p = p
    this.#k = p.getContext('2d')!
    this.#jama = jama
    this.#o = o
  }
  /** Nové rozmery: textúry sa nakreslia znova a čo je už odkryté, sa znova odoberie. */
  rozmery(s: number): void {
    const d = Math.min(3, devicePixelRatio || 1)
    if (s === this.#s && d === this.#d) return
    ;[this.#s, this.#d] = [s, d]
    const S = Math.round(s * d)
    this.#p.width = S
    this.#p.height = S
    const f = this.#o.f
    this.#piesok = novePlatno(S, S)
    this.#piesok.k.scale(d, d)
    kresliPiesok(this.#piesok.k, s, s, [f[0], f[1], f[2]], 11)
    for (const [meno, farba] of [['#tma', '#1a0d04'], ['#svetlo', '#fff6de']] as const) {
      const v = novePlatno(S, S)
      v.k.fillStyle = farba
      v.k.fillRect(0, 0, S, S)
      if (meno === '#tma') this.#tma = v
      else this.#svetlo = v
    }
    this.#skala = novePlatno(S, S)
    const kamen = novePlatno(S, S)
    kamen.k.scale(d, d)
    kresliVrstvu(kamen.k, s, s, f, this.#o.textura === 'hlina' || this.#o.textura === 'lava' ? 'piesok' : this.#o.textura, 23)
    this.#kamen = kamen.p
    this.#peciatky = Array.from({ length: 6 }, (_, i) => this.#peciatka(i))
    for (const x of [this.#piesok, this.#tma, this.#svetlo]) x.k.setTransform(1, 0, 0, 1, 0, 0)
    this.#odobraty()
    this.#kresliSkalu()
    this.#zmena = [0, 0, s, s]
    this.ozyv()
  }
  #zmenene(x: number, y: number, r: number): void {
    const z = this.#zmena
    this.#zmena = z[2] > z[0] ? [Math.min(z[0], x - r), Math.min(z[1], y - r), Math.max(z[2], x + r), Math.max(z[3], y + r)] : [x - r, y - r, x + r, y + r]
  }
  /** Štetec neberie rovnomerne, ale po zrnkách. */
  #peciatka(i: number): HTMLCanvasElement {
    const r = nahodaZo(70 + i)
    const R = STETEC * this.#s * this.#d
    const { p, k } = novePlatno(Math.ceil(R * 2), Math.ceil(R * 2))
    const g = k.createRadialGradient(R, R, 0, R, R, R)
    g.addColorStop(0, 'rgba(0,0,0,0.13)')
    g.addColorStop(0.6, 'rgba(0,0,0,0.08)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    k.fillStyle = g
    k.fillRect(0, 0, R * 2, R * 2)
    for (let j = 0; j < 64; j++) {
      const [u, d] = [r() * 7, r() ** 0.62 * R * 0.95]
      k.fillStyle = '#000'
      k.beginPath()
      k.arc(R + Math.cos(u) * d, R + Math.sin(u) * d, (0.5 + r() * 2.4 * (1 - (d / R) ** 2)) * this.#d, 0, 7)
      k.fill()
    }
    return p
  }
  /** Čo je už odmetené, podľa políčok: kde piesok ostal, tam ho vidno aj po návrate alebo otočení telefónu. */
  #odobraty(): void {
    const n = Math.round(Math.sqrt(this.#jama.piesok.length))
    const S = this.#s * this.#d
    const maska = novePlatno(n, n)
    const zrnka = novePlatno(S, S)
    const r = nahodaZo(90)
    this.#jama.piesok.forEach((v, i) => {
      const prec = Math.min(1, (1 - v) / 0.84)
      if (prec < 0.03) return
      const [x, y] = [i % n, Math.floor(i / n)]
      maska.k.fillStyle = `rgba(0,0,0,${prec})`
      maska.k.fillRect(x, y, 1, 1)
      for (let k = 0; k < 9 * prec; k++) {
        zrnka.k.beginPath()
        zrnka.k.arc(((x + r() * 1.6 - 0.3) / n) * S, ((y + r() * 1.6 - 0.3) / n) * S, (0.5 + r() * 1.9 * prec) * this.#d, 0, 7)
        zrnka.k.fill()
      }
    })
    for (const { k } of [this.#piesok, this.#tma, this.#svetlo]) {
      k.globalCompositeOperation = 'destination-out'
      k.globalAlpha = 1
      k.imageSmoothingQuality = 'high'
      k.drawImage(maska.p, 0, 0, S, S)
      k.drawImage(zrnka.p, 0, 0)
    }
  }
  #odober(b: B, sila: number): void {
    const S = this.#s * this.#d
    const o = this.#peciatky[Math.floor(Math.random() * 6)]!
    for (const x of [this.#piesok, this.#tma, this.#svetlo]) {
      x.k.globalCompositeOperation = 'destination-out'
      x.k.globalAlpha = Math.min(1, sila)
      x.k.drawImage(o, b[0] * S - o.width / 2, b[1] * S - o.height / 2)
    }
    this.#zmenene(b[0] * this.#s, b[1] * this.#s, STETEC * this.#s + 12)
  }
  #obrys(k: CanvasRenderingContext2D, p: Platna, m: number): void {
    k.beginPath()
    p.b.forEach(([x, y], i) => (i ? k.lineTo(x * m, y * m) : k.moveTo(x * m, y * m)))
    k.closePath()
  }
  #kresliPlatnu(k: CanvasRenderingContext2D, p: Platna): void {
    const [S, d] = [this.#s * this.#d, this.#d]
    k.save()
    this.#obrys(k, p, S)
    k.clip()
    k.drawImage(this.#kamen, 0, 0)
    // každá platňa je inak svetlá a má skosené hrany
    const odtien = (p.stred[0] * 7.3 + p.stred[1] * 3.1) % 1
    k.fillStyle = odtien > 0.5 ? `rgba(255,246,224,${(odtien - 0.5) * 0.34})` : `rgba(20,10,4,${(0.5 - odtien) * 0.34})`
    k.fillRect(0, 0, S, S)
    for (const [dx, dy, f, w] of [[2, 2.6, 'rgba(255,248,230,0.5)', 5], [-2.5, -3.2, 'rgba(18,8,2,0.45)', 7]] as const) {
      k.save()
      k.translate(dx * d * 0.5, dy * d * 0.5)
      k.strokeStyle = f
      k.lineWidth = w * d
      // svetlá hrana len vľavo hore, tmavá len vpravo dole
      k.beginPath()
      const n = p.b.length
      for (let i = 0; i < n; i++) {
        const [a, b] = [p.b[i]!, p.b[(i + 1) % n]!]
        const vlavoHore = (b[0] - a[0]) - (b[1] - a[1]) * 0.6 > 0
        if (vlavoHore === dx > 0) (k.moveTo(a[0] * S, a[1] * S), k.lineTo(b[0] * S, b[1] * S))
      }
      k.stroke()
      k.restore()
    }
    for (const c of this.#praskliny.get(p) ?? [])
      for (const [o, f, w] of [[1.3, 'rgba(255,246,224,0.5)', 1.4], [0, 'rgba(16,7,2,0.85)', 2.1]] as const) {
        k.beginPath()
        c.forEach(([x, y], i) => (i ? k.lineTo(x * S + o * d, y * S + o * d) : k.moveTo(x * S + o * d, y * S + o * d)))
        k.strokeStyle = f
        k.lineWidth = w * d
        k.stroke()
      }
    k.restore()
    this.#obrys(k, p, S)
    k.strokeStyle = 'rgba(16,7,2,0.55)'
    k.lineWidth = 1.4 * d
    k.lineJoin = 'round'
    k.stroke()
  }
  #kresliSkalu(): void {
    const { k, p } = this.#skala
    const [S, d] = [this.#s * this.#d, this.#d]
    k.clearRect(0, 0, p.width, p.height)
    const stoja = this.#jama.platne.filter((x) => x.zdravie > 0)
    for (const [dx, dy, o] of [[7, 10, 0.2], [4, 6, 0.26], [2, 3, 0.3]] as const) {
      k.save()
      k.translate(dx * d, dy * d)
      k.fillStyle = `rgba(16,7,2,${o})`
      for (const x of stoja) (this.#obrys(k, x, S), k.fill())
      k.restore()
    }
    for (const x of stoja) this.#kresliPlatnu(k, x)
  }
  zamet(a: B, b: B, sila: number, ubudlo: number): void {
    for (const t of odtlacky(a, b)) if (!this.#jama.platne.some((p) => p.zdravie > 0 && Math.hypot(p.stred[0] - t[0], p.stred[1] - t[1]) < 0.06)) this.#odober(t, sila * 7)
    const n = Math.min(12, Math.round(ubudlo * 1.6))
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
    const dl = Math.hypot(dx, dy) || 1
    for (let i = 0; i < n && !malyPohyb(); i++) {
      const u = (Math.random() - 0.5) * 1.5
      const v = 50 + Math.random() * 150
      const [cx, cy] = [(dx / dl) * Math.cos(u) - (dy / dl) * Math.sin(u), (dx / dl) * Math.sin(u) + (dy / dl) * Math.cos(u)]
      this.#zrnka.push({ x: (b[0] + (Math.random() - 0.5) * STETEC * 1.3) * this.#s, y: (b[1] + (Math.random() - 0.5) * STETEC * 1.3) * this.#s, vx: cx * v, vy: cy * v - 40, r: i % 5 === 0 ? 9 + Math.random() * 12 : 0.8 + Math.random() * 2, zije: 0, dlho: 0.35 + Math.random() * 0.45, f: this.#o.f[i % 2]!, prach: i % 5 === 0 })
    }
    this.ozyv()
  }
  uder(kde: B, praskla: Platna, odpadli: readonly Platna[]): void {
    if (praskla.zdravie > 0) {
      const c = Array.from({ length: 5 }, (_, i): B[] => {
        let u = (i / 5) * 6.28 + Math.random()
        let [x, y] = kde
        return [[x, y] as B, ...Array.from({ length: 6 }, (): B => { u += (Math.random() - 0.5) * 0.9; x += Math.cos(u) * 0.032; y += Math.sin(u) * 0.032; return [x, y] })]
      })
      this.#praskliny.set(praskla, [...(this.#praskliny.get(praskla) ?? []), ...c])
    }
    if (!malyPohyb()) {
      for (const p of odpadli) this.#kusy.push({ p, x: 0, y: 0, vx: (p.stred[0] - 0.5) * 220 + (Math.random() - 0.5) * 60, vy: -90 - Math.random() * 90, u: 0, vu: (Math.random() - 0.5) * 5, zije: 0 })
      for (const p of [{ stred: kde }, ...odpadli])
        for (let i = 0; i < (odpadli.length ? 18 : 9); i++) {
          const [u, v] = [Math.random() * 6.28, 40 + Math.random() * 190]
          this.#zrnka.push({ x: p.stred[0] * this.#s, y: p.stred[1] * this.#s, vx: Math.cos(u) * v, vy: Math.sin(u) * v - 70, r: i % 6 === 0 ? 14 + Math.random() * 20 : 1.5 + Math.random() * 4, zije: 0, dlho: 0.4 + Math.random() * 0.5, f: this.#o.f[i % 3]!, prach: i % 6 === 0 })
        }
    }
    this.#zrnka = this.#zrnka.slice(-260)
    this.#kresliSkalu()
    this.#zmena = [0, 0, this.#s, this.#s]
    this.ozyv()
  }
  /** Zvyšok piesku a skaly sa rozplynie. */
  dokonci(): void {
    this.#konci = 0.0001
    this.ozyv()
  }
  ozyv(): void {
    if (this.#bezi || !this.#zivo) return
    this.#naposledy = performance.now()
    this.#bezi = requestAnimationFrame((t) => this.#snimka(t))
  }
  zrus(): void {
    this.#zivo = false
    cancelAnimationFrame(this.#bezi)
  }
  #snimka(teraz: number): void {
    this.#bezi = 0
    const dt = Math.max(0, Math.min(0.04, (teraz - this.#naposledy) / 1000))
    const [k, d] = [this.#k, this.#d]
    if (this.#konci) this.#konci = Math.min(1, this.#konci + (malyPohyb() ? 1 : dt / 0.7))
    const ostava = 1 - this.#konci
    if (this.#konci || this.#kusy.length) this.#zmena = [0, 0, this.#s, this.#s]
    const S = this.#p.width
    const [x1, y1, x2, y2] = [Math.max(0, Math.floor(this.#zmena[0] * d)), Math.max(0, Math.floor(this.#zmena[1] * d)), Math.min(S, Math.ceil(this.#zmena[2] * d)), Math.min(S, Math.ceil(this.#zmena[3] * d))]
    this.#zmena = [0, 0, 0, 0]
    const [w, h] = [x2 - x1, y2 - y1]
    k.setTransform(1, 0, 0, 1, 0, 0)
    k.save()
    if (w > 0 && h > 0) {
      k.beginPath()
      k.rect(x1, y1, w, h)
      k.clip()
      k.clearRect(x1, y1, w, h)
      const kus = (p: HTMLCanvasElement, dx: number, dy: number, o: number) => {
        k.globalAlpha = o * ostava
        k.drawImage(p, x1 - dx * d, y1 - dy * d, w, h, x1, y1, w, h)
      }
      kus(this.#tma.p, 6, 9, 0.3)
      kus(this.#tma.p, 3, 4, 0.34)
      kus(this.#svetlo.p, -1.3, -1.6, 0.6)
      kus(this.#piesok.p, 0, 0, 1)
      if (this.#jama.platne.some((x) => x.zdravie > 0)) kus(this.#skala.p, 0, 0, 1)
    }
    k.restore()
    this.#kusy = this.#kusy.filter((x) => (x.zije += dt) < 0.75)
    for (const x of this.#kusy) {
      x.vy += 900 * dt
      x.x += x.vx * dt
      x.y += x.vy * dt
      x.u += x.vu * dt
      k.save()
      k.globalAlpha = Math.min(1, (0.75 - x.zije) / 0.3)
      const [cx, cy] = [x.p.stred[0] * this.#s * d, x.p.stred[1] * this.#s * d]
      k.translate(cx + x.x * d, cy + x.y * d)
      k.rotate(x.u)
      k.scale(1 - x.zije * 0.35, 1 - x.zije * 0.35)
      k.translate(-cx, -cy)
      this.#kresliPlatnu(k, x.p)
      k.restore()
    }
    this.#zrnka = this.#zrnka.filter((z) => (z.zije += dt) < z.dlho)
    k.setTransform(d, 0, 0, d, 0, 0)
    for (const z of this.#zrnka) {
      const c = z.zije / z.dlho
      z.vx *= Math.exp(-2.4 * dt)
      z.vy = z.vy * Math.exp(-2.4 * dt) + (z.prach ? -20 : 420) * dt
      z.x += z.vx * dt
      z.y += z.vy * dt
      // kde zrnko práve je, to sa v ďalšej snímke zotrie
      this.#zmenene(z.x, z.y, z.r * 1.7 + 2)
      k.globalAlpha = (1 - c) * (z.prach ? 0.2 : 1)
      k.fillStyle = z.f
      k.beginPath()
      k.arc(z.x, z.y, z.prach ? z.r * (0.6 + c) : z.r, 0, 7)
      k.fill()
    }
    k.globalAlpha = 1
    if (this.#zrnka.length || this.#kusy.length || (this.#konci > 0 && this.#konci < 1)) {
      this.#naposledy = teraz
      this.#bezi = requestAnimationFrame((t) => this.#snimka(t))
    }
  }
}
