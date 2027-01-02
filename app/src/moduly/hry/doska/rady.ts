// SPDX-License-Identifier: MPL-2.0
// Hry „koľko v rade“: Piškvorky (päť na štvorčekovom papieri) a Štyri v rade (kotúčiky padajú). Doska si pri každom
// ťahu prerátava len okná, ktoré ním prechádzajú: okno je päť alebo štyri políčka za sebou a má cenu, kým v ňom nie sú
// obe farby. Z toho má počítač hodnotu pozície aj výhru hneď.

import type { Hladanie } from '../hladanie'
import { cele, type Nahoda } from '../nahoda'

export type Farba = 1 | -1
const VYHRA = 1e7
const CENY: Readonly<Record<number, readonly number[]>> = { 4: [0, 1, 9, 60, 0], 5: [0, 1, 11, 100, 800, 0] }

export class Rady {
  readonly d: Int8Array
  /** Okná ako políčka za sebou. */
  private readonly okna: number[][] = []
  private readonly cezPole: number[][]
  private readonly prvych: Int8Array
  private readonly druhych: Int8Array
  private readonly ceny: readonly number[]
  /** Hodnota pre farbu 1. */
  private skore = 0
  /** Počet plných okien každej farby; viac ako nula = výhra. */
  private readonly plne = [0, 0]

  constructor(readonly stlpcov: number, readonly riadkov: number, readonly dlzka: 4 | 5, /** Kameň padá na dno stĺpca. */ readonly pada: boolean) {
    this.d = new Int8Array(stlpcov * riadkov)
    this.cezPole = Array.from(this.d, () => [])
    this.ceny = CENY[dlzka]!
    for (let r = 0; r < riadkov; r++) {
      for (let s = 0; s < stlpcov; s++) {
        for (const [dr, ds] of [[0, 1], [1, 0], [1, 1], [1, -1]] as const) {
          const [kr, ks] = [r + dr * (dlzka - 1), s + ds * (dlzka - 1)]
          if (kr >= riadkov || ks >= stlpcov || ks < 0) continue
          const okno = Array.from({ length: dlzka }, (_, i) => (r + dr * i) * stlpcov + s + ds * i)
          for (const p of okno) this.cezPole[p]!.push(this.okna.length)
          this.okna.push(okno)
        }
      }
    }
    this.prvych = new Int8Array(this.okna.length)
    this.druhych = new Int8Array(this.okna.length)
  }

  private zmen(p: number, f: Farba, o: 1 | -1): void {
    const [moje, cudzie] = f === 1 ? [this.prvych, this.druhych] : [this.druhych, this.prvych]
    for (const w of this.cezPole[p]!) {
      const [m, c] = [moje[w]!, cudzie[w]!]
      // Okno, v ktorom sú obe farby, nemá cenu pre nikoho.
      if (c === 0) this.skore += f * (this.ceny[m + o]! - this.ceny[m]!)
      else if (m === 0 && o === 1) this.skore += f * this.ceny[c]!
      else if (m === 1 && o === -1) this.skore -= f * this.ceny[c]!
      if (m === (o === 1 ? this.dlzka - 1 : this.dlzka)) this.plne[f === 1 ? 0 : 1]! += o
      moje[w] = m + o
    }
  }
  poloz(p: number, f: Farba): void {
    this.d[p] = f
    this.zmen(p, f, 1)
  }
  zober(p: number): void {
    const f = this.d[p] as Farba
    this.d[p] = 0
    this.zmen(p, f, -1)
  }
  vyhral = (f: Farba): boolean => this.plne[f === 1 ? 0 : 1]! > 0
  /** Políčka víťazného radu (všetky, keď ich je viac ako treba). */
  rad(): number[] {
    return [...new Set(this.okna.filter((_, w) => this.prvych[w] === this.dlzka || this.druhych[w] === this.dlzka).flat())].sort((a, b) => a - b)
  }
  hodnota = (f: Farba): number => this.skore * f

  /** Kam sa dá ťahať; pri padaní najnižšie voľné políčko každého stĺpca. */
  volne(): number[] {
    const von: number[] = []
    if (this.pada) {
      for (let s = 0; s < this.stlpcov; s++) {
        const p = this.dno(s)
        if (p >= 0) von.push(p)
      }
    } else this.d.forEach((x, p) => x === 0 && von.push(p))
    return von
  }
  dno(stlpec: number): number {
    for (let r = this.riadkov - 1; r >= 0; r--) if (this.d[r * this.stlpcov + stlpec] === 0) return r * this.stlpcov + stlpec
    return -1
  }

  /** Sľubné ťahy od najlepšieho: koľko mi pridá a koľko pokazí súperovi. */
  kandidati(f: Farba, najviac: number): number[] {
    const [moje, cudzie] = f === 1 ? [this.prvych, this.druhych] : [this.druhych, this.prvych]
    const v: { p: number; c: number }[] = []
    let [vyhra, musi] = [-1, -1]
    for (const p of this.volne()) {
      let c = 0
      let blizko = false
      for (const w of this.cezPole[p]!) {
        const [m, x] = [moje[w]!, cudzie[w]!]
        if (m + x > 0) blizko = true
        if (x === 0) {
          c += this.ceny[m + 1]! - this.ceny[m]!
          if (m === this.dlzka - 1) vyhra = p
        } else if (m === 0) {
          c += this.ceny[x]! * 1.1
          if (x === this.dlzka - 1) musi = p
        }
      }
      // Ďaleko od všetkého nemá v piškvorkách ťah zmysel.
      if (blizko || this.pada) v.push({ p, c: c + (this.pada ? 3 - Math.abs((p % this.stlpcov) - (this.stlpcov - 1) / 2) : 0) })
    }
    if (vyhra >= 0) return [vyhra]
    if (musi >= 0) return [musi]
    if (v.length === 0) return this.volne().includes(this.d.length >> 1) ? [this.d.length >> 1] : this.volne().slice(0, 1)
    return v.sort((a, b) => b.c - a.c).slice(0, najviac).map((x) => x.p)
  }

  *hladaj(f: Farba, hlbka: number, alfa: number, beta: number, ply: number, sirka: number): Generator<undefined, number, void> {
    if (this.vyhral(-f as Farba)) return -VYHRA + ply
    if (hlbka === 0) return this.hodnota(f) + 12
    const t = this.kandidati(f, sirka)
    if (t.length === 0) return 0
    let naj = -VYHRA
    for (const p of t) {
      this.poloz(p, f)
      // Vynútená odpoveď sa do hĺbky neráta, preto počítač vidí aj dlhé nútené rady.
      const v: number = -(yield* this.hladaj(-f as Farba, t.length === 1 && ply < 14 ? hlbka : hlbka - 1, -beta, -alfa, ply + 1, sirka))
      this.zober(p)
      if (v > naj) naj = v
      if (v > alfa) alfa = v
      if (alfa >= beta) break
    }
    yield
    return naj
  }
}

export type Uroven = 'lahka' | 'stredna' | 'tazka'
export const CAS: Readonly<Record<Uroven, number>> = { lahka: 200, stredna: 500, tazka: 1400 }

/** Dosku si pri hľadaní mení; kto hľadanie preruší, nech mu dá kópiu. */
export function* najdiTah(h: Rady, f: Farba, uroven: Uroven, r: Nahoda): Hladanie<number> {
  const sirka = h.pada ? h.stlpcov : 12
  let t = h.kandidati(f, h.pada ? 7 : 14)
  // Prvé ťahy v piškvorkách blízko stredu, no nie vždy rovnaké.
  if (uroven !== 'tazka') {
    const lahky = uroven === 'lahka'
    const vsetky = h.volne()
    // Začiatočník niekedy prehliadne, že treba brániť.
    if (lahky && t.length === 1 && vsetky.length > 1 && r() < 0.3) t = (h.pada ? vsetky : vsetky.filter((p) => vsetky.length - Math.abs(p - t[0]!) > vsetky.length - 40)).slice()
    if (t.length === 1) return t[0]!
    if (lahky && r() < 0.35) return t[cele(Math.min(t.length, 8), r)]!
    let naj: { p: number; v: number } | undefined
    for (const p of t) {
      h.poloz(p, f)
      const v = -(yield* h.hladaj(-f as Farba, lahky ? 0 : h.pada ? 3 : 1, -VYHRA, VYHRA, 1, 8)) + (r() - 0.5) * (lahky ? 60 : 14)
      h.zober(p)
      if (!naj || v > naj.v) naj = { p, v }
      yield
    }
    return naj!.p
  }
  if (t.length === 1) return t[0]!
  for (let hlbka = 2; hlbka <= (h.pada ? 20 : 8); hlbka++) {
    let [alfa, naj] = [-VYHRA - 1, t[0]!]
    for (const p of t) {
      h.poloz(p, f)
      const v = -(yield* h.hladaj(-f as Farba, hlbka - 1, -VYHRA - 1, -alfa, 1, sirka)) + (hlbka === 2 ? r() * 4 : 0)
      h.zober(p)
      if (v > alfa) [alfa, naj] = [v, p]
      yield
    }
    t = [naj, ...t.filter((p) => p !== naj)]
    yield naj
    if (Math.abs(alfa) > VYHRA - 100) break
  }
  return t[0]!
}
