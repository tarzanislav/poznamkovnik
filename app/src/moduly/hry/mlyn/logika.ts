// SPDX-License-Identifier: MPL-2.0
// Mlyn: tri štvorce do seba, 24 bodov, každý má deväť kameňov. Najprv sa kladú, potom posúvajú po čiarach a kto má už len
// tri, skáče kamkoľvek. Tri v rade sú mlyn a berie sa jeden súperov kameň: mimo mlyna, ak tam nejaký je.

import type { Hladanie } from '../hladanie'
import { cele, type Nahoda } from '../nahoda'

export type Farba = 1 | -1
export const BODOV = 24
export const KAMENOV = 9

/** Body po riadkoch zľava zhora: stĺpec a riadok v mriežke 7 × 7. */
export const BODY: readonly (readonly [number, number])[] = [
  [0, 0], [3, 0], [6, 0], [1, 1], [3, 1], [5, 1], [2, 2], [3, 2], [4, 2], [0, 3], [1, 3], [2, 3],
  [4, 3], [5, 3], [6, 3], [2, 4], [3, 4], [4, 4], [1, 5], [3, 5], [5, 5], [0, 6], [3, 6], [6, 6],
]
export const MLYNY: readonly (readonly [number, number, number])[] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14], [15, 16, 17], [18, 19, 20], [21, 22, 23],
  [0, 9, 21], [3, 10, 18], [6, 11, 15], [1, 4, 7], [16, 19, 22], [8, 12, 17], [5, 13, 20], [2, 14, 23],
]
/** Na čiare spolu susedia krajný a stredný bod každého mlyna. */
export const SUSEDIA: readonly (readonly number[])[] = Array.from({ length: BODOV }, (_, p) => MLYNY.flatMap(([a, b, c]) => (p === b ? [a, c] : p === a || p === c ? [b] : [])))
/** Oba mlyny, ktoré bodom prechádzajú, ako zvyšné dva body. */
const CEZ: readonly (readonly (readonly [number, number])[])[] = Array.from({ length: BODOV }, (_, p) => MLYNY.filter((m) => m.includes(p)).map((m) => m.filter((x) => x !== p) as unknown as [number, number]))

export interface Tah {
  /** Odkiaľ; −1 = kameň z ruky. */
  readonly z: number
  readonly na: number
  /** Zobratý súperov kameň alebo −1. */
  readonly berie: number
}
export interface Pozicia {
  readonly d: Int8Array
  /** Koľko kameňov má ešte v ruke svetlý a tmavý. */
  readonly ruka: readonly [number, number]
  readonly f: Farba
}
const koho = (f: Farba) => (f === 1 ? 0 : 1)
export const zaciatok = (): Pozicia => ({ d: new Int8Array(BODOV), ruka: [KAMENOV, KAMENOV], f: 1 })

export const vMlyne = (d: Int8Array, p: number, f: Farba): boolean => CEZ[p]!.some(([a, b]) => d[a] === f && d[b] === f)
export const naDoske = (d: Int8Array, f: Farba): number => {
  let n = 0
  for (let p = 0; p < BODOV; p++) if (d[p] === f) n++
  return n
}
/** Ktoré kamene farby `f` smie súper zobrať. */
export function naZobratie(d: Int8Array, f: Farba): number[] {
  const [mimo, vsetky]: [number[], number[]] = [[], []]
  for (let p = 0; p < BODOV; p++) {
    if (d[p] !== f) continue
    vsetky.push(p)
    if (!vMlyne(d, p, f)) mimo.push(p)
  }
  return mimo.length > 0 ? mimo : vsetky
}
export const skace = ({ d, ruka, f }: Pozicia): boolean => ruka[koho(f)] === 0 && naDoske(d, f) === 3

export function tahy(x: Pozicia): Tah[] {
  const { d, ruka, f } = x
  const von: Tah[] = []
  const pridaj = (z: number, na: number) => {
    if (z >= 0) d[z] = 0
    d[na] = f
    if (vMlyne(d, na, f)) for (const berie of naZobratie(d, -f as Farba)) von.push({ z, na, berie })
    else von.push({ z, na, berie: -1 })
    d[na] = 0
    if (z >= 0) d[z] = f
  }
  if (ruka[koho(f)] > 0) {
    for (let p = 0; p < BODOV; p++) if (d[p] === 0) pridaj(-1, p)
    return von
  }
  const kamenov = naDoske(d, f)
  if (kamenov < 3) return von
  for (let z = 0; z < BODOV; z++) {
    if (d[z] !== f) continue
    if (kamenov === 3) {
      for (let na = 0; na < BODOV; na++) if (d[na] === 0) pridaj(z, na)
    } else for (const na of SUSEDIA[z]!) if (d[na] === 0) pridaj(z, na)
  }
  return von
}
export function urob(x: Pozicia, t: Tah): Pozicia {
  const d = x.d.slice()
  if (t.z >= 0) d[t.z] = 0
  d[t.na] = x.f
  if (t.berie >= 0) d[t.berie] = 0
  const ruka: [number, number] = [x.ruka[0], x.ruka[1]]
  if (t.z < 0) ruka[koho(x.f)]--
  return { d, ruka, f: -x.f as Farba }
}

// ─────────── partia ───────────

export interface Kamen {
  readonly id: number
  readonly f: Farba
  readonly pole: number
  readonly prec?: true
}
export type Koniec = 'malo' | 'bezTahu' | 'opakovanie' | 'bezBrania'
export interface Partia {
  readonly x: Pozicia
  readonly kamene: readonly Kamen[]
  readonly tahy: readonly Zapis[]
  readonly mozne: readonly Tah[]
  readonly koniec: Koniec | undefined
}
/** Ťah v uloženej hre: odkiaľ, kam, čo berie. */
export type Zapis = readonly [number, number, number]
/** Toľko ťahov oboch bez brania po položení všetkých kameňov je remíza. */
export const TICHYCH = 60

/** Zo zoznamu ťahov dopočíta partiu; `undefined`, keď sa niektorý podľa pravidiel zahrať nedá. */
export function prehraj(zapisy: readonly Zapis[]): Partia | undefined {
  let x = zaciatok()
  const kamene: { id: number; f: Farba; pole: number; prec?: true }[] = []
  const videne = new Map<string, number>()
  let [tichych, opakovani] = [0, 1]
  for (const [i, c] of zapisy.entries()) {
    if (!Array.isArray(c)) return undefined
    const t = tahy(x).find((m) => m.z === c[0] && m.na === c[1] && m.berie === c[2])
    if (!t) return undefined
    if (t.z < 0) kamene.push({ id: i, f: x.f, pole: t.na })
    else kamene.find((k) => k.pole === t.z && !k.prec)!.pole = t.na
    if (t.berie >= 0) kamene.find((k) => k.pole === t.berie && !k.prec)!.prec = true
    x = urob(x, t)
    // Kým sa kladie, pozícia sa zopakovať nemôže.
    if (t.z < 0 || t.berie >= 0) {
      tichych = 0
      videne.clear()
    } else tichych++
    const k = `${x.f}${x.d.join()}`
    opakovani = (videne.get(k) ?? 0) + 1
    videne.set(k, opakovani)
  }
  const mozne = tahy(x)
  const malo = x.ruka[koho(x.f)] === 0 && naDoske(x.d, x.f) < 3
  const koniec = malo ? 'malo' : mozne.length === 0 ? 'bezTahu' : opakovani >= 3 ? 'opakovanie' : tichych >= TICHYCH ? 'bezBrania' : undefined
  return { x, kamene, tahy: zapisy, mozne: koniec ? [] : mozne, koniec }
}

// ─────────── počítač ───────────

const VYHRA = 100000
/** Kamene, hotové a rozrobené mlyny, voľnosť pohybu; z pohľadu toho, kto je na ťahu. */
function hodnota({ d, ruka, f }: Pozicia): number {
  let v = (ruka[0] - ruka[1]) * 100
  const kladie = ruka[0] + ruka[1] > 0
  for (let p = 0; p < BODOV; p++) {
    const x = d[p]!
    if (x === 0) continue
    let volne = 0
    for (const s of SUSEDIA[p]!) if (d[s] === 0) volne++
    v += x * (100 + volne * (kladie ? 3 : 5) + (volne === 0 ? -6 : 0) + SUSEDIA[p]!.length * (kladie ? 3 : 1))
  }
  for (const [a, b, c] of MLYNY) {
    const n = d[a]! + d[b]! + d[c]!
    if (n === 3 || n === -3) v += (n / 3) * 24
    else if (n === 2 || n === -2) {
      const prazdny = d[a] === 0 ? a : d[b] === 0 ? b : c
      // Rozrobený mlyn má cenu, keď sa doň dá vojsť kameňom, ktorý v ňom ešte nie je.
      const doplni = kladie || SUSEDIA[prazdny]!.some((s) => d[s] === n / 2 && s !== a && s !== b && s !== c)
      v += (n / 2) * (doplni ? 30 : 8)
    }
  }
  return v * f
}
/** Brania dopredu, strih potom odreže viac. */
const zorad = (t: Tah[]): Tah[] => t.sort((a, b) => (b.berie >= 0 ? 1 : 0) - (a.berie >= 0 ? 1 : 0))

function hned(x: Pozicia, hlbka: number, alfa: number, beta: number, ply: number): number {
  const t = tahy(x)
  if (t.length === 0) return -VYHRA + ply
  if (hlbka <= 0) return hodnota(x)
  let naj = -VYHRA
  for (const m of zorad(t)) {
    const v = -hned(urob(x, m), hlbka - 1, -beta, -alfa, ply + 1)
    if (v > naj) naj = v
    if (v > alfa) alfa = v
    if (alfa >= beta) break
  }
  return naj
}
function* postupne(x: Pozicia, hlbka: number, alfa: number, beta: number, ply: number): Generator<undefined, number, void> {
  if (hlbka <= 1) return hned(x, hlbka, alfa, beta, ply)
  const t = tahy(x)
  if (t.length === 0) return -VYHRA + ply
  let naj = -VYHRA
  for (const m of zorad(t)) {
    const v: number = -(yield* postupne(urob(x, m), hlbka - 1, -beta, -alfa, ply + 1))
    yield
    if (v > naj) naj = v
    if (v > alfa) alfa = v
    if (alfa >= beta) break
  }
  return naj
}

export type Uroven = 'lahka' | 'stredna' | 'tazka'
export const CAS: Readonly<Record<Uroven, number>> = { lahka: 300, stredna: 700, tazka: 1500 }

export function* najdiTah(x: Pozicia, uroven: Uroven, r: Nahoda): Hladanie<Tah> {
  const vsetky = tahy(x)
  if (vsetky.length === 1) return vsetky[0]!
  if (uroven !== 'tazka') {
    const lahky = uroven === 'lahka'
    if (lahky && r() < 0.2) return vsetky[cele(vsetky.length, r)]!
    const sum = lahky ? 40 : 9
    let naj: { t: Tah; v: number } | undefined
    for (const t of vsetky) {
      const v: number = -(yield* postupne(urob(x, t), lahky ? 0 : 2, -VYHRA, VYHRA, 1)) + (r() - 0.5) * 2 * sum
      if (!naj || v > naj.v) naj = { t, v }
      yield
    }
    return naj!.t
  }
  // Rovnako dobré ťahy vyberá náhodou, nech nie je každá partia rovnaká.
  let t = zorad(vsetky.map((m) => ({ m, n: r() })).sort((a, b) => a.n - b.n).map(({ m }) => m))
  for (let hlbka = 2; hlbka <= 14; hlbka++) {
    let [alfa, naj] = [-VYHRA - 1, t[0]!]
    for (const m of t) {
      const v: number = -(yield* postupne(urob(x, m), hlbka - 1, -VYHRA - 1, -alfa, 1))
      if (v > alfa) [alfa, naj] = [v, m]
      yield
    }
    t = [naj, ...t.filter((m) => m !== naj)]
    yield naj
    if (Math.abs(alfa) > VYHRA - 100) return naj
  }
  return t[0]!
}
