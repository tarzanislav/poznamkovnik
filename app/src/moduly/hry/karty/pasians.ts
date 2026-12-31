// SPDX-License-Identifier: MPL-2.0
// Spoločný základ kartových hier pre jedného: kopy na stole, presun a dohoda medzi pravidlami a kresleným stolom.

import type { Hladanie } from '../hladanie'
import type { Nahoda } from '../nahoda'

export type DruhKopy = 'stol' | 'ciel' | 'zasoba' | 'odpad' | 'volne'
export interface Kopa {
  readonly druh: DruhKopy
  /** Zdola nahor. */
  readonly karty: readonly number[]
  /** Koľko kariet zdola leží rubom hore. */
  readonly rubom: number
}
export interface StavKariet {
  readonly kopy: readonly Kopa[]
  readonly tahy: number
  /** Posledných pár kariet zo zásoby, ktoré vidno vedľa seba (pasians po troch). */
  readonly vidno?: number
}
export interface Presun {
  readonly z: number
  /** Poradie prvej z presúvaných kariet v kope. */
  readonly od: number
  readonly na: number
}
export type Rada = Presun | 'zasoba' | undefined
export type Volby = Readonly<Record<string, string>>

export interface MiestoKopy {
  /** Stĺpec, smie byť aj medzi stĺpcami. */
  readonly stlpec: number
  readonly rad: 0 | 1
  readonly vejar?: 'dole' | 'vpravo'
}

export interface Pravidla {
  readonly stlpcov: number
  readonly miesta: readonly MiestoKopy[]
  /** Znak na prázdnom cieli: čím sa začína. */
  readonly zaciatokCiela: 'A' | 'K'
  rozdaj(r: Nahoda, volby: Volby): StavKariet
  smieVziat(s: StavKariet, z: number, od: number): boolean
  smiePolozit(s: StavKariet, p: Presun): boolean
  /** Čo sa stane po presune samo: odkrytie karty, odloženie hotového radu. */
  poPresune(s: StavKariet): StavKariet
  /** Ťuknutie na zásobu; `undefined` = nejde. */
  zoZasoby?(s: StavKariet, volby: Volby): StavKariet | undefined
  /** Najrozumnejší ďalší ťah alebo `'zasoba'`; `undefined` = niet kam ísť. Dlhé hľadanie je generátor po kúskoch. */
  rada(s: StavKariet, volby: Volby): Rada | Hladanie<Rada>
  /** Karta, ktorá môže ísť na cieľ sama. `vsetko` aj vtedy, keď by sa ešte mohla hodiť. */
  samo?(s: StavKariet, vsetko: boolean): Presun | undefined
  /** Zvyšok sa už dá doložiť bez premýšľania. */
  dohraSa?(s: StavKariet): boolean
  /** Bezpečné karty sa dokladajú po každom ťahu. */
  readonly samoStale?: true
  vyhra(s: StavKariet): boolean
}

export const vrch = (k: Kopa): number | undefined => k.karty.at(-1)

/** Presunie karty bez kontroly pravidiel. */
export function presun(s: StavKariet, { z, od, na }: Presun): StavKariet {
  const ide = s.kopy[z]!.karty.slice(od)
  return {
    ...s,
    tahy: s.tahy + 1,
    ...(s.kopy[z]!.druh === 'odpad' ? { vidno: Math.max(1, (s.vidno ?? 1) - 1) } : {}),
    kopy: s.kopy.map((k, i) => (i === z ? { ...k, karty: k.karty.slice(0, od), rubom: Math.min(k.rubom, od) } : i === na ? { ...k, karty: [...k.karty, ...ide] } : k)),
  }
}
/** Vrchná karta stĺpca nikdy neostane rubom hore. */
export const odkry = (s: StavKariet): StavKariet =>
  s.kopy.some((k) => k.druh === 'stol' && k.rubom > 0 && k.rubom === k.karty.length) ? { ...s, kopy: s.kopy.map((k) => (k.druh === 'stol' && k.rubom === k.karty.length && k.rubom > 0 ? { ...k, rubom: k.rubom - 1 } : k)) } : s

export function urob(p: Pravidla, s: StavKariet, t: Presun): StavKariet {
  return p.poPresune(presun(s, t))
}

/** Kam kartu poslať po ťuknutí: najprv na cieľ, potom na neprázdny stĺpec, na prázdny a nakoniec na voľné pole. */
export function najlepsieMiesto(p: Pravidla, s: StavKariet, z: number, od: number): Presun | undefined {
  if (!p.smieVziat(s, z, od)) return undefined
  const poradie = (i: number) => {
    const k = s.kopy[i]!
    return k.druh === 'ciel' ? 0 : k.druh === 'stol' ? (k.karty.length > 0 ? 1 : 2) : 3
  }
  return s.kopy
    .map((_, na) => ({ z, od, na }))
    .filter((t) => t.na !== z && p.smiePolozit(s, t))
    // Presunúť celý stĺpec na iný prázdny nič nezmení.
    .filter((t) => !(od === 0 && s.kopy[z]!.druh === s.kopy[t.na]!.druh && s.kopy[t.na]!.karty.length === 0))
    .sort((a, b) => poradie(a.na) - poradie(b.na))[0]
}

/** Uložený stav z inej verzie: musí mať rovnaké kopy a každú kartu práve raz. */
export function jeStav(x: unknown, vzor: StavKariet): x is StavKariet {
  const s = x as StavKariet
  if (!s || !Array.isArray(s.kopy) || s.kopy.length !== vzor.kopy.length || typeof s.tahy !== 'number') return false
  if (!s.kopy.every((k, i) => k && k.druh === vzor.kopy[i]!.druh && Array.isArray(k.karty) && typeof k.rubom === 'number' && k.rubom <= k.karty.length)) return false
  const zorad = (v: StavKariet) => v.kopy.flatMap((k) => k.karty).sort((a, b) => a - b).join()
  return zorad(s) === zorad(vzor)
}
