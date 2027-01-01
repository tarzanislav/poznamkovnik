// SPDX-License-Identifier: MPL-2.0
// Slovenská a česká dáma na 8 × 8: kameň ide aj berie len dopredu, dáma lieta po uhlopriečke, brať sa musí a dáma má
// pred kameňom prednosť. Viacnásobné branie sa musí dokončiť, zobraté kamene zmiznú až po ňom a kameň sa mení na dámu
// až na konci ťahu. Kto nemá čím alebo kam ťahať, prehral.

import type { Hladanie } from '../hladanie'
import { cele, type Nahoda } from '../nahoda'

export type Farba = 1 | -1
/** 1 kameň, 2 dáma, znamienko je farba; políčko 0 je vľavo hore, svetlé kamene začínajú dole. */
export type Doska = Int8Array
export interface Tah {
  /** Odkiaľ a potom každé políčko, na ktoré sa skočí. */
  readonly cesta: readonly number[]
  readonly brania: readonly number[]
}

export function zaciatok(): Doska {
  const d = new Int8Array(64)
  for (let p = 0; p < 64; p++) if (((p >> 3) + p) % 2 === 1) d[p] = p < 24 ? -1 : p >= 40 ? 1 : 0
  return d
}

/** Ďalšie políčko v smere, alebo −1 za okrajom. */
const krok = (p: number, dr: number, ds: number): number => {
  const [r, s] = [(p >> 3) + dr, (p & 7) + ds]
  return r < 0 || r > 7 || s < 0 || s > 7 ? -1 : r * 8 + s
}

/** Kam všade sa dá z políčka skočiť jedným braním. */
function skoky(d: Doska, p: number, f: Farba, dama: boolean, zobrate: readonly number[]): { na: number; berie: number }[] {
  const von: { na: number; berie: number }[] = []
  for (const dr of dama ? [-1, 1] : [-f]) {
    for (const ds of [-1, 1]) {
      let x = krok(p, dr, ds)
      while (dama && x >= 0 && d[x] === 0) x = krok(x, dr, ds)
      if (x < 0 || d[x]! * f >= 0 || zobrate.includes(x)) continue
      for (let na = krok(x, dr, ds); na >= 0 && d[na] === 0; na = krok(na, dr, ds)) {
        von.push({ na, berie: x })
        if (!dama) break
      }
    }
  }
  return von
}
function brania(d: Doska, p: number, f: Farba, dama: boolean, cesta: readonly number[], zobrate: readonly number[], von: Tah[]): void {
  const s = skoky(d, p, f, dama, zobrate)
  if (s.length === 0) {
    if (zobrate.length > 0) von.push({ cesta, brania: zobrate })
    return
  }
  // Dáma si políčko dopadu vyberá, ale ak sa z niektorého dá brať ďalej, musí na také.
  for (const smer of new Set(s.map((x) => x.berie))) {
    const dopady = s.filter((x) => x.berie === smer)
    const dalej = dopady.filter((x) => skoky(d, x.na, f, dama, [...zobrate, smer]).length > 0)
    for (const x of dalej.length > 0 ? dalej : dopady) brania(d, x.na, f, dama, [...cesta, x.na], [...zobrate, smer], von)
  }
}

export function tahy(d: Doska, f: Farba): Tah[] {
  const [damou, kamenom]: [Tah[], Tah[]] = [[], []]
  for (let p = 0; p < 64; p++) {
    if (d[p]! * f <= 0) continue
    const dama = d[p] === 2 * f
    const z = d[p]!
    // Vlastná figúrka pri skákaní na pôvodnom políčku už nestojí.
    d[p] = 0
    brania(d, p, f, dama, [p], [], dama ? damou : kamenom)
    d[p] = z
  }
  if (damou.length > 0) return damou
  if (kamenom.length > 0) return kamenom
  const von: Tah[] = []
  for (let p = 0; p < 64; p++) {
    if (d[p]! * f <= 0) continue
    const dama = d[p] === 2 * f
    for (const dr of dama ? [-1, 1] : [-f]) {
      for (const ds of [-1, 1]) {
        for (let na = krok(p, dr, ds); na >= 0 && d[na] === 0; na = krok(na, dr, ds)) {
          von.push({ cesta: [p, na], brania: [] })
          if (!dama) break
        }
      }
    }
  }
  return von
}

export function urob(d: Doska, t: Tah): Doska {
  const n = d.slice()
  const [z, na] = [t.cesta[0]!, t.cesta.at(-1)!]
  const f = n[z]!
  n[z] = 0
  for (const b of t.brania) n[b] = 0
  n[na] = f === 1 && na < 8 ? 2 : f === -1 && na >= 56 ? -2 : f
  return n
}

// ─────────── partia ───────────

export interface Kamen {
  readonly id: number
  /** 1, 2, −1, −2 */
  readonly f: number
  readonly pole: number
  readonly prec?: true
}
export type Koniec = 'bezTahu' | 'opakovanie' | 'bezBrania'
export interface Partia {
  readonly doska: Doska
  readonly kamene: readonly Kamen[]
  readonly tahy: readonly (readonly number[])[]
  readonly mozne: readonly Tah[]
  readonly naTahu: Farba
  readonly koniec: Koniec | undefined
}
const TICHYCH = 40

/** Zo zoznamu ciest dopočíta partiu; `undefined`, keď sa niektorá podľa pravidiel zahrať nedá. */
export function prehraj(cesty: readonly (readonly number[])[]): Partia | undefined {
  let [d, f] = [zaciatok(), 1 as Farba]
  const kamene: { id: number; f: number; pole: number; prec?: true }[] = []
  d.forEach((x, p) => x && kamene.push({ id: p, f: x, pole: p }))
  const videne = new Map<string, number>()
  let [tichych, opakovani] = [0, 1]
  const zapis = () => {
    const k = `${f}${d.join('')}`
    videne.set(k, (videne.get(k) ?? 0) + 1)
    return videne.get(k)!
  }
  zapis()
  for (const c of cesty) {
    const t = tahy(d, f).find((x) => x.cesta.join() === c.join())
    if (!t) return undefined
    const ide = kamene.find((k) => k.pole === c[0] && !k.prec)!
    for (const b of t.brania) kamene.find((k) => k.pole === b && !k.prec)!.prec = true
    tichych = t.brania.length > 0 || Math.abs(ide.f) === 1 ? 0 : tichych + 1
    d = urob(d, t)
    ide.pole = c.at(-1)!
    ide.f = d[ide.pole]!
    f = -f as Farba
    opakovani = zapis()
  }
  const mozne = tahy(d, f)
  const koniec = mozne.length === 0 ? 'bezTahu' : opakovani >= 3 ? 'opakovanie' : tichych >= TICHYCH ? 'bezBrania' : undefined
  return { doska: d, kamene, tahy: cesty, mozne: koniec ? [] : mozne, naTahu: f, koniec }
}

// ─────────── počítač ───────────

const VYHRA = 100000
function hodnota(d: Doska, f: Farba): number {
  let v = 0
  for (let p = 0; p < 64; p++) {
    const x = d[p]!
    if (x === 0) continue
    const [r, s] = [p >> 3, p & 7]
    const stred = s > 1 && s < 6 ? 3 : 0
    if (x === 1) v += 100 + (7 - r) * 4 + stred + (r === 7 ? 9 : 0)
    else if (x === -1) v -= 100 + r * 4 + stred + (r === 0 ? 9 : 0)
    else v += (x > 0 ? 1 : -1) * (300 + stred * 3 + (r > 1 && r < 6 ? 6 : 0))
  }
  return v * f
}

function hned(d: Doska, f: Farba, hlbka: number, alfa: number, beta: number, ply: number): number {
  const t = tahy(d, f)
  if (t.length === 0) return -VYHRA + ply
  // Uprostred výmeny sa nekončí, inak by počítač nevidel, čo hneď stratí.
  if ((hlbka <= 0 && t[0]!.brania.length === 0) || ply > 24) return hodnota(d, f)
  if (t[0]!.brania.length > 1 || t.some((x) => x.brania.length > 1)) t.sort((a, b) => b.brania.length - a.brania.length)
  let naj = -VYHRA
  for (const x of t) {
    const v = -hned(urob(d, x), -f as Farba, hlbka - 1, -beta, -alfa, ply + 1)
    if (v > naj) naj = v
    if (v > alfa) alfa = v
    if (alfa >= beta) break
  }
  return naj
}
function* postupne(d: Doska, f: Farba, hlbka: number, alfa: number, beta: number, ply: number): Generator<undefined, number, void> {
  if (hlbka <= 3) return hned(d, f, hlbka, alfa, beta, ply)
  const t = tahy(d, f)
  if (t.length === 0) return -VYHRA + ply
  let naj = -VYHRA
  for (const x of t) {
    // Jediný možný ťah sa do hĺbky neráta.
    const v: number = -(yield* postupne(urob(d, x), -f as Farba, hlbka - (t.length === 1 ? 0 : 1), -beta, -alfa, ply + 1))
    yield
    if (v > naj) naj = v
    if (v > alfa) alfa = v
    if (alfa >= beta || ply > 24) break
  }
  return naj
}

export type Uroven = 'lahka' | 'stredna' | 'tazka'
export const CAS: Readonly<Record<Uroven, number>> = { lahka: 300, stredna: 600, tazka: 1500 }

export function* najdiTah(d: Doska, f: Farba, uroven: Uroven, r: Nahoda): Hladanie<Tah> {
  let t = tahy(d, f)
  if (t.length === 1) return t[0]!
  if (uroven !== 'tazka') {
    const lahky = uroven === 'lahka'
    if (lahky && r() < 0.25) return t[cele(t.length, r)]!
    const sum = lahky ? 45 : 8
    let naj: { t: Tah; v: number } | undefined
    for (const x of t) {
      const v = -hned(urob(d, x), -f as Farba, lahky ? 0 : 3, -VYHRA, VYHRA, 1) + (r() - 0.5) * 2 * sum
      if (!naj || v > naj.v) naj = { t: x, v }
      yield
    }
    return naj!.t
  }
  // Rovnako dobré ťahy vyberá náhodou, nech nie je každá partia rovnaká.
  t = t.map((x) => ({ x, n: r() })).sort((a, b) => a.n - b.n).map(({ x }) => x)
  for (let hlbka = 4; hlbka <= 16; hlbka++) {
    let [alfa, naj] = [-VYHRA - 1, t[0]!]
    for (const x of t) {
      const v: number = -(yield* postupne(urob(d, x), -f as Farba, hlbka - 1, -VYHRA - 1, -alfa, 1))
      if (v > alfa) [alfa, naj] = [v, x]
      yield
    }
    t = [naj, ...t.filter((x) => x !== naj)]
    yield naj
    if (Math.abs(alfa) > VYHRA - 100) return naj
  }
  return t[0]!
}
