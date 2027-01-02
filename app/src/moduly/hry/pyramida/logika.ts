// SPDX-License-Identifier: MPL-2.0
// Pyramída: 28 kariet v siedmich radoch, každá leží pod dvomi kartami radu pod ňou. Odoberajú sa voľné dvojice so súčtom
// 13, kráľ sám. Zásoba sa otáča po jednej a smie sa obracať, koľkokrát treba, preto je každá jej karta raz navrchu.

import type { Hladanie } from '../hladanie'
import { hodnota } from '../karty/karty'
import { nahodaZo, type Nahoda, zamiesaj } from '../nahoda'

export const KARIET = 28
export interface StavPyramidy {
  /** Karty pyramídy zhora po radoch; `null` = už odobratá. */
  readonly pyramida: readonly (number | null)[]
  /** Zdola nahor; rubom hore. */
  readonly zasoba: readonly number[]
  readonly odpad: readonly number[]
  readonly odlozene: readonly number[]
  readonly tahy: number
}
/** Jeden krok: odobrať jednu alebo dve karty, alebo otočiť ďalšiu zo zásoby. */
export type Krok = readonly number[] | 'zasoba'

/** Rad karty pyramídy (0 až 6) a jej poradie v ňom. */
export const MIESTA: readonly { readonly rad: number; readonly i: number }[] = Array.from({ length: 7 }, (_, rad) => Array.from({ length: rad + 1 }, (_, i) => ({ rad, i }))).flat()
/** Dve karty, ktoré ju zakrývajú; posledný rad nezakrýva nič. */
export const ZAKRYVAJU: readonly (readonly number[])[] = MIESTA.map(({ rad }, n) => (rad === 6 ? [] : [n + rad + 1, n + rad + 2]))
const PLNA = 2 ** KARIET - 1
const ZAKRYTIE = ZAKRYVAJU.map((z) => z.reduce((m, n) => m | (1 << n), 0))

/** Hodnota v hre: eso 1, kráľ 13. */
export const sila = (k: number): number => hodnota(k) + 1
export const jeVolna = (s: StavPyramidy, n: number): boolean => s.pyramida[n] !== null && ZAKRYVAJU[n]!.every((z) => s.pyramida[z] === null)
/** Karty, ktorých sa práve dá dotknúť: voľné v pyramíde a vrchná z odkladacej kôpky. */
export function volne(s: StavPyramidy): number[] {
  const von = s.pyramida.filter((k, n): k is number => k !== null && jeVolna(s, n))
  const horna = s.odpad.at(-1)
  return horna === undefined ? von : [...von, horna]
}
export const jeCista = (s: StavPyramidy): boolean => s.pyramida.every((k) => k === null)

export const smieOdobrat = (s: StavPyramidy, karty: readonly number[]): boolean => {
  const v = volne(s)
  return new Set(karty).size === karty.length && karty.length <= 2 && karty.every((k) => v.includes(k)) && karty.reduce((n, k) => n + sila(k), 0) === 13
}
export function odober(s: StavPyramidy, karty: readonly number[]): StavPyramidy {
  return {
    pyramida: s.pyramida.map((k) => (k !== null && karty.includes(k) ? null : k)),
    zasoba: s.zasoba,
    odpad: s.odpad.filter((k) => !karty.includes(k)),
    odlozene: [...s.odlozene, ...karty],
    tahy: s.tahy + 1,
  }
}
/** Otočí kartu zo zásoby; prázdna sa naplní z odkladacej kôpky. `undefined` = nie je čo. */
export function zoZasoby(s: StavPyramidy): StavPyramidy | undefined {
  if (s.zasoba.length > 0) return { ...s, zasoba: s.zasoba.slice(0, -1), odpad: [...s.odpad, s.zasoba.at(-1)!], tahy: s.tahy + 1 }
  return s.odpad.length > 1 ? { ...s, zasoba: [...s.odpad].reverse(), odpad: [], tahy: s.tahy + 1 } : undefined
}

// ─────────── riešič ───────────

/**
 * Odohrá hru nasucho do hĺbky. Keďže sa zásoba smie obracať, stačí vedieť, koľko kariet ktorej hodnoty v nej ostalo;
 * pozíciu určuje pyramída a zásoba. Dá cestu ako hodnoty a miesta: číslo 0 až 27 je karta pyramídy, −v karta hodnoty v zo zásoby.
 * `undefined` = vyhrať sa už nedá, `null` = nevedno, došli kroky.
 */
function* cesta(s: StavPyramidy, krokov: number): Generator<undefined, readonly (readonly number[])[] | undefined | null, void> {
  const v = s.pyramida.map((k) => (k === null ? 0 : sila(k)))
  const zasoba = new Int8Array(14)
  for (const k of [...s.zasoba, ...s.odpad]) zasoba[sila(k)]!++
  const horna = s.odpad.at(-1)
  const ruka = horna === undefined ? 0 : sila(horna)
  const videne = new Set<string>()
  const kroky: (readonly number[])[] = []
  let n = 0
  let dosli = false
  function* hladaj(maska: number): Generator<undefined, boolean, void> {
    if (maska === 0) return true
    const kluc = `${maska}:${zasoba.join('')}`
    if (videne.has(kluc)) return false
    videne.add(kluc)
    if (++n > krokov) return !(dosli = true)
    if (n % 256 === 0) yield
    const von: number[] = []
    for (let i = 0; i < KARIET; i++) if (maska & (1 << i) && !(maska & ZAKRYTIE[i]!)) von.push(i)
    const kral = von.find((i) => v[i] === 13)
    const tahy: (readonly number[])[] = []
    // Kráľ ide preč vždy, nikomu inému nepomôže.
    if (kral !== undefined) tahy.push([kral])
    else {
      const [zRuky, zoZasoby]: [number[][], number[][]] = [[], []]
      for (let a = 0; a < von.length; a++) {
        const i = von[a]!
        for (let b = a + 1; b < von.length; b++) if (v[i]! + v[von[b]!]! === 13) tahy.push([i, von[b]!])
        const k = 13 - v[i]!
        if (zasoba[k]! > 0) (n === 1 && k === ruka ? zRuky : zoZasoby).push([i, -k])
      }
      tahy.push(...zRuky, ...zoZasoby)
    }
    for (const t of tahy) {
      let nova = maska
      for (const x of t) {
        if (x < 0) zasoba[-x]!--
        else nova &= ~(1 << x)
      }
      kroky.push(t)
      if (yield* hladaj(nova)) return true
      kroky.pop()
      for (const x of t) if (x < 0) zasoba[-x]!++
      if (dosli) return false
    }
    return false
  }
  const maska = s.pyramida.reduce<number>((m, k, i) => (k === null ? m : m | (1 << i)), 0) & PLNA
  if (yield* hladaj(maska)) return kroky
  return dosli ? null : undefined
}

/** Dá sa rozdanie vyhrať? Čo sa nedá rozhodnúť rýchlo, berie sa ako nie. */
export function daSaVyhrat(s: StavPyramidy, krokov = 3000): boolean {
  const h = cesta(s, krokov)
  for (;;) {
    const k = h.next()
    if (k.done) return Array.isArray(k.value)
  }
}

/** Ktorýkoľvek krok, ktorý pravidlá dovolia, aj keď nemusí viesť k výhre. */
export function niecoIde(s: StavPyramidy): Krok | undefined {
  const v = volne(s)
  for (const a of v) {
    if (sila(a) === 13) return [a]
    const b = v.find((x) => sila(x) + sila(a) === 13)
    if (b !== undefined) return [a, b]
  }
  const ostatne = [...s.zasoba, ...s.odpad]
  const naStole = s.pyramida.filter((k, n): k is number => k !== null && jeVolna(s, n))
  return naStole.some((a) => ostatne.some((b) => sila(a) + sila(b) === 13)) ? 'zasoba' : undefined
}

/** Ďalší krok na ceste k výhre; `undefined` = odtiaľto sa už vyhrať nedá. */
export function* najdiKrok(s: StavPyramidy): Hladanie<{ readonly krok: Krok | undefined }> {
  const c = yield* cesta(s, 400000)
  if (c === null) return { krok: niecoIde(s) }
  const prvy = c?.[0]
  if (!prvy) return { krok: undefined }
  const horna = s.odpad.at(-1)
  const karty: number[] = []
  for (const x of prvy) {
    if (x >= 0) karty.push(s.pyramida[x]!)
    else if (horna !== undefined && sila(horna) === -x) karty.push(horna)
    else return { krok: 'zasoba' }
  }
  return { krok: karty }
}

// ─────────── rozdanie ───────────

function zamiesane(r: Nahoda): StavPyramidy {
  const karty = zamiesaj(Array.from({ length: 52 }, (_, i) => i), r)
  return { pyramida: karty.slice(0, KARIET), zasoba: karty.slice(KARIET), odpad: [], odlozene: [], tahy: 0 }
}
/** Len rozdanie, ktoré sa vyhrať dá. */
export function rozdaj(zarodok: number): StavPyramidy {
  const r = nahodaZo(zarodok)
  let s = zamiesane(r)
  for (let i = 0; i < 200 && !daSaVyhrat(s); i++) s = zamiesane(r)
  return s
}

/** Uložený stav z inej verzie: každá karta práve raz a pyramída bez dier. */
export function platny(x: unknown): x is StavPyramidy {
  const s = x as StavPyramidy
  if (!s || typeof s.tahy !== 'number' || ![s.pyramida, s.zasoba, s.odpad, s.odlozene].every(Array.isArray) || s.pyramida.length !== KARIET) return false
  const karty = [...s.pyramida.filter((k) => k !== null), ...s.zasoba, ...s.odpad, ...s.odlozene]
  return new Set(karty).size === 52 && karty.length === 52 && karty.every((k) => Number.isInteger(k) && k >= 0 && k < 52) && s.pyramida.every((k, n) => k !== null || ZAKRYVAJU[n]!.every((z) => s.pyramida[z] === null))
}
