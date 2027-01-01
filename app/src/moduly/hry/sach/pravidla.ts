// SPDX-License-Identifier: MPL-2.0
// Pravidlá šachu. Doska je 16 × 8 políčok, z nich platná je ľavá polovica: krok mimo dosky sa pozná jediným `& 0x88`.
// Biele figúry sú kladné čísla, čierne záporné. Správnosť stráži počítanie pozícií v test/hry-sach.test.ts.

import { nahodaZo } from '../nahoda'

export const [PESIAK, JAZDEC, STRELEC, VEZA, DAMA, KRAL] = [1, 2, 3, 4, 5, 6] as const
export type Farba = 1 | -1
/** odkiaľ (7 bitov), kam (7), premena (3), druh (2): 1 mimochodom, 2 rošáda, 3 dvojkrok */
export type Tah = number
export const odkial = (t: Tah): number => t & 127
export const kam = (t: Tah): number => (t >> 7) & 127
export const premena = (t: Tah): number => (t >> 14) & 7
export const druh = (t: Tah): number => t >> 17
const tah = (z: number, na: number, prem = 0, dr = 0): Tah => z | (na << 7) | (prem << 14) | (dr << 17)

const SKOKY = [14, 18, 31, 33, -14, -18, -31, -33]
const SIKMO = [15, 17, -15, -17]
const ROVNO = [1, 16, -1, -16]
const VSETKY = [...SIKMO, ...ROVNO]
const SMERY: readonly (readonly number[])[] = [[], [], SKOKY, SIKMO, ROVNO, VSETKY, VSETKY]

// Odtlačok pozície pre opakovanie a pamäť hľadania: dve 32-bitové čísla.
const r = nahodaZo(20260101)
const cisla = (n: number) => Int32Array.from({ length: n }, () => (r() * 4294967296) | 0)
const [Z1, Z2] = [cisla(13 * 128), cisla(13 * 128)]
const [P1, P2, E1, E2] = [cisla(16), cisla(16), cisla(8), cisla(8)]
const [STRANA1, STRANA2] = [0x5bd1e995 | 0, 0x1b873593 | 0]

// ─────────── cena figúr a políčok ───────────

const CENA_STRED = [0, 88, 318, 332, 495, 965, 0]
export const CENA = CENA_STRED
const CENA_KONIEC = [0, 118, 296, 318, 535, 960, 0]
/** Vplyv na fázu hry: na začiatku 24, bez figúr 0. */
const FAZA = [0, 0, 1, 1, 2, 4, 0]
const STRED = new Int16Array(13 * 128)
const ZAVER = new Int16Array(13 * 128)
for (let f = 1; f <= 6; f++) {
  for (let p = 0; p < 128; p++) {
    if (p & 0x88) continue
    const [s, rad] = [p & 7, p >> 4]
    const stred = 7 - Math.abs(s - 3.5) - Math.abs(rad - 3.5) // 0 v rohu, 6 v strede
    const [okraj, prvy] = [s === 0 || s === 7, rad === 0]
    const [st, za] = [
      () => [0, 0],
      () => {
        const vpred = rad - 1
        const jadro = s === 3 || s === 4 ? 9 : s === 2 || s === 5 ? 4 : 0
        return [vpred * jadro - (vpred === 0 && jadro === 9 ? 16 : 0) + (rad === 6 ? 40 : 0) - (okraj ? 6 : 0), vpred * vpred * 4]
      },
      () => [stred * 9 - 32 - (prvy ? 8 : 0), stred * 7 - 26],
      () => [stred * 5 - 14 - (prvy ? 12 : 0), stred * 4 - 12],
      () => [(rad === 6 ? 18 : 0) + (prvy && (s === 3 || s === 4) ? 8 : 0) - (okraj && !prvy ? 4 : 0), rad === 6 ? 14 : 0],
      () => [stred - 4 - (rad === 1 || rad === 2 ? 0 : 1), stred * 6 - 18],
      () => [prvy ? (s === 6 ? 36 : s === 2 || s === 1 ? 26 : s === 7 || s === 0 ? 14 : -8) : -18 * rad - 8, stred * 9 - 30],
    ][f]!() as [number, number]
    // Čierny má tabuľku prevrátenú a so záporným znamienkom.
    STRED[(f + 6) * 128 + p] = CENA_STRED[f]! + st
    ZAVER[(f + 6) * 128 + p] = CENA_KONIEC[f]! + za
    STRED[(6 - f) * 128 + (p ^ 0x70)] = -(CENA_STRED[f]! + st)
    ZAVER[(6 - f) * 128 + (p ^ 0x70)] = -(CENA_KONIEC[f]! + za)
  }
}

/** Čo ostane z práva na rošádu, keď sa pohne figúra z políčka alebo na ňom padne. */
const PRAVA = new Uint8Array(128).fill(15)
PRAVA[4] = 12
PRAVA[7] = 14
PRAVA[0] = 13
PRAVA[0x74] = 3
PRAVA[0x77] = 11
PRAVA[0x70] = 7

export class Sach {
  readonly d = new Int8Array(128)
  naTahu: Farba = 1
  /** 1 biely krátka, 2 biely dlhá, 4 čierny krátka, 8 čierny dlhá */
  prava = 0
  mimochodom = -1
  /** Polťahy bez brania a bez ťahu pešiakom. */
  polTahov = 0
  h1 = 0
  h2 = 0
  private stred = 0
  private zaver = 0
  private faza = 0
  private kralBiely = 4
  private kralCierny = 0x74
  private readonly spat: number[] = []

  constructor(fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1') {
    const [doska = '', strana, prava = '-', ep = '-', pol] = fen.split(' ')
    doska.split('/').forEach((rad, i) => {
      let s = 0
      for (const z of rad) {
        const f = ' pnbrqk'.indexOf(z.toLowerCase())
        if (f > 0) this.poloz((7 - i) * 16 + s++, z === z.toLowerCase() ? -f : f)
        else s += Number(z)
      }
    })
    if (strana === 'b') this.naTahu = -1
    this.prava = ['K', 'Q', 'k', 'q'].reduce((n, z, i) => n | (prava.includes(z) ? 1 << i : 0), 0)
    if (ep !== '-') this.mimochodom = (Number(ep[1]) - 1) * 16 + ep.charCodeAt(0) - 97
    this.polTahov = Number(pol) || 0
  }

  private poloz(p: number, f: number): void {
    this.d[p] = f
    const i = (f + 6) * 128 + p
    this.h1 ^= Z1[i]!
    this.h2 ^= Z2[i]!
    this.stred += STRED[i]!
    this.zaver += ZAVER[i]!
    this.faza += FAZA[f < 0 ? -f : f]!
    if (f === KRAL) this.kralBiely = p
    else if (f === -KRAL) this.kralCierny = p
  }
  private zober(p: number): void {
    const f = this.d[p]!
    const i = (f + 6) * 128 + p
    this.d[p] = 0
    this.h1 ^= Z1[i]!
    this.h2 ^= Z2[i]!
    this.stred -= STRED[i]!
    this.zaver -= ZAVER[i]!
    this.faza -= FAZA[f < 0 ? -f : f]!
  }

  /** Celý odtlačok aj so stranou, rošádou a možnosťou brať mimochodom (len keď ju má kto využiť). */
  odtlacok(): [number, number] {
    const e = this.mimochodom < 0 || !this.berieMimochodom() ? -1 : this.mimochodom & 7
    const s = this.naTahu === 1
    return [this.h1 ^ P1[this.prava]! ^ (e < 0 ? 0 : E1[e]!) ^ (s ? 0 : STRANA1), this.h2 ^ P2[this.prava]! ^ (e < 0 ? 0 : E2[e]!) ^ (s ? 0 : STRANA2)]
  }
  private berieMimochodom(): boolean {
    const vedla = this.mimochodom - 16 * this.naTahu
    return [vedla - 1, vedla + 1].some((p) => !(p & 0x88) && this.d[p] === this.naTahu * PESIAK)
  }

  kral = (f: Farba): number => (f === 1 ? this.kralBiely : this.kralCierny)

  napadnute(p: number, kto: Farba): boolean {
    const d = this.d
    for (const s of [15, 17]) {
      const z = p - s * kto
      if (!(z & 0x88) && d[z] === kto * PESIAK) return true
    }
    for (let i = 0; i < 8; i++) {
      const z = p + SKOKY[i]!
      if (!(z & 0x88) && d[z] === kto * JAZDEC) return true
    }
    for (let i = 0; i < 8; i++) {
      const smer = VSETKY[i]!
      const dlha = kto * (i < 4 ? STRELEC : VEZA)
      for (let z = p + smer, prvy = true; !(z & 0x88); z += smer, prvy = false) {
        const f = d[z]!
        if (f === 0) continue
        if (f === dlha || f === kto * DAMA || (prvy && f === kto * KRAL)) return true
        break
      }
    }
    return false
  }
  sach = (): boolean => this.napadnute(this.kral(this.naTahu), -this.naTahu as Farba)

  /** Ťahy bez ohľadu na to, či po nich ostane vlastný kráľ v šachu. */
  generuj(t: Tah[], lenBrania = false): Tah[] {
    t.length = 0
    const { d, naTahu: ja } = this
    for (let p = 0; p < 120; p++) {
      if (p & 0x88) {
        p += 7
        continue
      }
      const f = d[p]! * ja
      if (f <= 0) continue
      if (f === PESIAK) {
        const [krok, posledny] = [16 * ja, ja === 1 ? 7 : 0]
        const pridaj = (na: number) => {
          if (na >> 4 !== posledny) t.push(tah(p, na))
          else for (const c of lenBrania ? [DAMA] : [DAMA, VEZA, STRELEC, JAZDEC]) t.push(tah(p, na, c))
        }
        if (d[p + krok] === 0) {
          if (!lenBrania || (p + krok) >> 4 === posledny) pridaj(p + krok)
          if (!lenBrania && p >> 4 === (ja === 1 ? 1 : 6) && d[p + 2 * krok] === 0) t.push(tah(p, p + 2 * krok, 0, 3))
        }
        for (const na of [p + krok - 1, p + krok + 1]) {
          if (na & 0x88) continue
          if (d[na]! * ja < 0) pridaj(na)
          else if (na === this.mimochodom) t.push(tah(p, na, 0, 1))
        }
        continue
      }
      const smery = SMERY[f]!
      const skace = f === JAZDEC || f === KRAL
      for (let i = 0; i < smery.length; i++) {
        for (let na = p + smery[i]!; !(na & 0x88); na += smery[i]!) {
          const c = d[na]! * ja
          if (c > 0) break
          if (c < 0 || !lenBrania) t.push(tah(p, na))
          if (c < 0 || skace) break
        }
      }
      if (f === KRAL && !lenBrania && p === (ja === 1 ? 4 : 0x74)) {
        const moje = ja === 1 ? this.prava : this.prava >> 2
        const super_ = -ja as Farba
        if (moje & 1 && !d[p + 1] && !d[p + 2] && !this.napadnute(p, super_) && !this.napadnute(p + 1, super_)) t.push(tah(p, p + 2, 0, 2))
        if (moje & 2 && !d[p - 1] && !d[p - 2] && !d[p - 3] && !this.napadnute(p, super_) && !this.napadnute(p - 1, super_)) t.push(tah(p, p - 2, 0, 2))
      }
    }
    return t
  }

  /** Urobí ťah. `false` a nič sa nestalo, keď by vlastný kráľ ostal v šachu. */
  urob(t: Tah): boolean {
    const [z, na, dr, ja] = [t & 127, (t >> 7) & 127, t >> 17, this.naTahu]
    const f = this.d[z]!
    const zobrataNa = dr === 1 ? na - 16 * ja : na
    const zobrata = this.d[zobrataNa]!
    this.spat.push(t, zobrata, this.prava, this.mimochodom, this.polTahov)
    if (zobrata) this.zober(zobrataNa)
    this.zober(z)
    this.poloz(na, premena(t) ? premena(t) * ja : f)
    if (dr === 2) {
      const [zVeze, naVeze] = na > z ? [z + 3, z + 1] : [z - 4, z - 1]
      this.zober(zVeze)
      this.poloz(naVeze, VEZA * ja)
    }
    this.mimochodom = dr === 3 ? z + 16 * ja : -1
    this.prava &= PRAVA[z]! & PRAVA[na]!
    this.polTahov = zobrata || f === ja * PESIAK ? 0 : this.polTahov + 1
    this.naTahu = -ja as Farba
    if (!this.napadnute(this.kral(ja), -ja as Farba)) return true
    this.vrat()
    return false
  }
  vrat(): void {
    const [t, zobrata, prava, mimo, pol] = this.spat.splice(-5) as [number, number, number, number, number]
    this.naTahu = -this.naTahu as Farba
    const [z, na, dr, ja] = [t & 127, (t >> 7) & 127, t >> 17, this.naTahu]
    const f = premena(t) ? PESIAK * ja : this.d[na]!
    this.zober(na)
    this.poloz(z, f)
    if (zobrata) this.poloz(dr === 1 ? na - 16 * ja : na, zobrata)
    if (dr === 2) {
      const [zVeze, naVeze] = na > z ? [z + 3, z + 1] : [z - 4, z - 1]
      this.zober(naVeze)
      this.poloz(zVeze, VEZA * ja)
    }
    this.prava = prava
    this.mimochodom = mimo
    this.polTahov = pol
  }

  /** Ťahy podľa pravidiel. */
  tahy(): Tah[] {
    return this.generuj([]).filter((t) => {
      if (!this.urob(t)) return false
      this.vrat()
      return true
    })
  }

  /** Ani jeden sa už nemá ako dostať k matu: sám kráľ, ľahká figúra navyše alebo len strelci na rovnakej farbe. */
  malofiguriek(): boolean {
    let lahke = 0
    const farby = new Set<number>()
    for (let p = 0; p < 128; p++) {
      if (p & 0x88) continue
      const f = Math.abs(this.d[p]!)
      if (f === PESIAK || f === VEZA || f === DAMA) return false
      if (f === JAZDEC) lahke += 1
      if (f === STRELEC) farby.add(((p >> 4) + p) & 1)
    }
    return lahke + farby.size <= 1
  }

  /** Hodnota pozície pre toho, kto je na ťahu, v stotinách pešiaka. */
  hodnota(): number {
    const fz = this.faza > 24 ? 24 : this.faza
    return (((this.stred * fz + this.zaver * (24 - fz)) / 24) | 0) * this.naTahu + 8
  }
  get figuriek(): number {
    return this.faza
  }
}

/** Počet pozícií do hĺbky; porovnáva sa so všeobecne známymi číslami. */
export function perft(s: Sach, hlbka: number): number {
  if (hlbka === 0) return 1
  let n = 0
  for (const t of s.generuj([])) {
    if (!s.urob(t)) continue
    n += perft(s, hlbka - 1)
    s.vrat()
  }
  return n
}
