// SPDX-License-Identifier: MPL-2.0
// Vrstva nad mapou: lopatky mlynov, dym, sneh a lístie, prach pri stavbe a značky políčok, kam sa dá stavať.
// Kreslí sa najviac tridsaťkrát za sekundu a pri obmedzenom pohybe len po zmene.

import { malyPohyb } from '../pohyb'
import { kresliBudovu } from './budovy'
import { Izo } from './izo'
import { N, okolie } from './krajina'
import { HORE, kresliLopatky, naPlatne, SIRKA, VYSKA_SVETA, type Zive } from './kresli'
import { type Druh, mozeStat, obdobie, prinos, type Stav } from './logika'

export interface Nad {
  readonly stav: Stav
  readonly stavia: Druh | undefined
  readonly vybrane: number | undefined
  readonly stoja: ReadonlySet<number>
  readonly noc: boolean
  readonly m: number
}
const DOSAH: Partial<Record<Druh, 1 | 2>> = { drevorubac: 1, lom: 1, rybar: 1, mlyn: 1, pole: 1, studna: 2, trh: 2, park: 2, skola: 2, dom: 2 }

export class Pohyblive {
  private k: CanvasRenderingContext2D
  private nad: Nad | undefined
  private ramec = 0
  private naposledy = 0
  private prachy: { i: number; od: number }[] = []
  constructor(
    private readonly p: HTMLCanvasElement,
    private readonly zive: () => Zive,
  ) {
    this.k = p.getContext('2d')!
    document.addEventListener('visibilitychange', this.viditelnost)
    this.bez()
  }
  koniec(): void {
    cancelAnimationFrame(this.ramec)
    document.removeEventListener('visibilitychange', this.viditelnost)
  }
  private viditelnost = () => {
    cancelAnimationFrame(this.ramec)
    if (document.visibilityState === 'visible') this.bez()
  }
  private bez(): void {
    this.ramec = requestAnimationFrame((t) => {
      if (!malyPohyb() && t - this.naposledy > 32) ((this.naposledy = t), this.kresli(t))
      this.bez()
    })
  }
  ukaz(n: Nad): void {
    this.nad = n
    this.zmena()
  }
  zmena(): void {
    if (malyPohyb()) this.kresli(0)
  }
  prach(i: number): void {
    if (!malyPohyb()) this.prachy.push({ i, od: performance.now() })
  }

  private kosostvorec(i: number, o: number): void {
    const { k } = this
    const m = this.nad!.m
    const [a, b] = [i % N, Math.floor(i / N)]
    k.beginPath()
    for (const [x, y] of [[a + o, b + o], [a + 1 - o, b + o], [a + 1 - o, b + 1 - o], [a + o, b + 1 - o]] as const) {
      const [p, q] = naPlatne(x, y)
      k.lineTo(p * m, q * m)
    }
    k.closePath()
  }
  private kresli(t: number): void {
    const { k, p, nad } = this
    if (!nad?.m) return
    const { m, stav, noc, stavia, vybrane } = nad
    const [w, h] = [Math.round(SIRKA * m), Math.round(VYSKA_SVETA * m)]
    if (p.width !== w || p.height !== h) ((p.width = w), (p.height = h))
    k.setTransform(1, 0, 0, 1, 0, 0)
    k.globalAlpha = 1
    k.clearRect(0, 0, w, h)
    k.lineJoin = 'round'
    const { dym, mlyny } = this.zive()
    for (const j of mlyny) if (stav.budovy[j]?.druh === 'mlyn') kresliLopatky(k, j, m, nad.stoja.has(j) ? 0.4 : t / 1600 + j, noc)
    k.setTransform(1, 0, 0, 1, 0, 0)
    if (t) this.dym(dym, t, m, noc)
    if (t) this.pocasie(t, w, h, m)
    this.prachKresli(t, m)
    // Kam sa dá stavať a čo to tam prinesie.
    if (stavia) {
      const miesta = stav.zem.flatMap((_, i) => (mozeStat(stav, i, stavia) ? [i] : []))
      for (const i of miesta) {
        // Cez les je značka slabšia, stojí na nej les.
        const les = stav.zem[i] === 's'
        this.kosostvorec(i, 0.07)
        k.fillStyle = `rgb(255 255 255 / ${les ? 0.08 : 0.2})`
        k.fill()
        k.strokeStyle = `rgb(255 255 255 / ${les ? 0.4 : 0.85})`
        k.lineWidth = Math.max(1, m * 0.018)
        k.stroke()
      }
      if (vybrane !== undefined && miesta.includes(vybrane)) this.ukazka(stavia, vybrane, m, noc)
      for (const i of miesta) {
        const n = prinos(stav, i, stavia)
        if (!n || i === vybrane) continue
        const [x, y] = naPlatne((i % N) + 0.5, Math.floor(i / N) + 0.5)
        k.fillStyle = '#ffffff'
        k.beginPath()
        k.arc(x * m, y * m, m * 0.17, 0, 7)
        k.fill()
        k.fillStyle = '#1f5f46'
        k.font = `700 ${Math.round(m * 0.23)}px system-ui, sans-serif`
        k.textAlign = 'center'
        k.textBaseline = 'middle'
        k.fillText(String(n), x * m, y * m + m * 0.012)
      }
    } else for (const i of nad.stoja) this.vykricnik(i, m, t)
    if (vybrane !== undefined) {
      const d = stavia ?? stav.budovy[vybrane]?.druh
      const r = d && DOSAH[d]
      if (r) for (const i of okolie(vybrane, r)) {
        this.kosostvorec(i, 0.04)
        k.fillStyle = 'rgb(255 224 120 / 0.2)'
        k.fill()
      }
      this.kosostvorec(vybrane, 0.02)
      k.strokeStyle = stavia && !mozeStat(stav, vybrane, stavia) ? '#d8483f' : '#ffc93c'
      k.lineWidth = Math.max(2, m * 0.045)
      k.stroke()
    }
  }
  private ukazka(d: Druh, i: number, m: number, noc: boolean): void {
    const { k } = this
    k.globalAlpha = 0.82
    const z = new Izo(k, m, (SIRKA / 2) * m, HORE * m, noc, obdobie(this.nad!.stav.mesiac)).na(i % N, Math.floor(i / N))
    kresliBudovu(z, { druh: d, uroven: 0 })
    z.zrus()
    k.globalAlpha = 1
  }
  private vykricnik(i: number, m: number, t: number): void {
    const { k } = this
    const [x, y0] = naPlatne((i % N) + 0.5, Math.floor(i / N) + 0.5, 1.05)
    const y = y0 + (t ? Math.sin(t / 420 + i) * 0.03 : 0)
    k.fillStyle = '#ffffff'
    k.strokeStyle = '#e08a1e'
    k.lineWidth = m * 0.035
    k.beginPath()
    k.arc(x * m, y * m, m * 0.15, 0, 7)
    k.fill()
    k.stroke()
    k.fillStyle = '#b4600a'
    k.beginPath()
    k.roundRect((x - 0.018) * m, (y - 0.085) * m, 0.036 * m, 0.1 * m, 0.018 * m)
    k.arc(x * m, (y + 0.06) * m, 0.022 * m, 0, 7)
    k.fill()
  }
  private dym(dym: Zive['dym'], t: number, m: number, noc: boolean): void {
    const { k } = this
    for (let n = 0; n < dym.length; n++) for (let j = 0; j < 4; j++) {
      const q = ((t / 3600 + j / 4 + n * 0.37) % 1 + 1) % 1
      const [x, y] = dym[n]!
      k.fillStyle = noc ? `rgb(150 160 200 / ${0.26 * (1 - q)})` : `rgb(255 255 255 / ${0.62 * (1 - q)})`
      k.beginPath()
      k.arc((x + Math.sin(q * 4 + n) * 0.04 + q * 0.12) * m, (y - q * 0.42) * m, (0.03 + q * 0.07) * m, 0, 7)
      k.fill()
    }
  }
  /** Okvetné lístky, lístie alebo sneh; v lete nič. */
  private pocasie(t: number, w: number, h: number, m: number): void {
    const o = obdobie(this.nad!.stav.mesiac)
    if (o === 'leto') return
    const { k } = this
    const pocet = o === 'zima' ? 90 : 22
    for (let n = 0; n < pocet; n++) {
      const rych = o === 'zima' ? 9000 + (n % 7) * 1400 : 14000 + (n % 5) * 2600
      const q = (t / rych + n * 0.6180339) % 1
      const x = ((n * 0.7548777 + Math.sin(t / 2600 + n) * 0.018 + q * 0.08) % 1) * w
      const y = q * h
      k.globalAlpha = Math.min(1, q * 8, (1 - q) * 5) * 0.9
      if (o === 'zima') {
        k.fillStyle = '#ffffff'
        k.beginPath()
        k.arc(x, y, m * (0.014 + (n % 4) * 0.005), 0, 7)
        k.fill()
      } else {
        k.fillStyle = o === 'jar' ? (n % 2 ? '#ffd3e2' : '#ffffff') : ['#e0702c', '#c8452c', '#e9b938'][n % 3]!
        k.beginPath()
        k.ellipse(x, y, m * 0.036, m * 0.018 * (0.4 + Math.abs(Math.sin(t / 500 + n))), t / 1300 + n, 0, 7)
        k.fill()
      }
    }
    k.globalAlpha = 1
  }
  private prachKresli(t: number, m: number): void {
    const { k } = this
    this.prachy = this.prachy.filter((q) => t - q.od < 700)
    for (const { i, od } of this.prachy) {
      const q = Math.max(0, (t - od) / 700)
      const [x, y] = naPlatne((i % N) + 0.5, Math.floor(i / N) + 0.5)
      for (let n = 0; n < 14; n++) {
        const u = (n / 14) * 6.283
        const r = 0.28 + 0.4 * (1 - (1 - q) ** 2)
        k.fillStyle = `rgb(244 232 208 / ${0.8 * (1 - q)})`
        k.beginPath()
        k.arc((x + Math.cos(u) * r) * m, (y + Math.sin(u) * r * 0.5 - q * 0.1) * m, (0.05 + 0.06 * q + (n % 3) * 0.014) * m, 0, 7)
        k.fill()
      }
    }
  }
}
