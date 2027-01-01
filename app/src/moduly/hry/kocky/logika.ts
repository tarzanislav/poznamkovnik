// SPDX-License-Identifier: MPL-2.0
// Kocky: päť kociek, v jednom kole najviac tri hody, odložené kocky sa nehádžu. Po hodoch sa body zapíšu do jedného
// voľného riadka tabuľky; hrá sa trinásť kôl. Kto má v hornej časti aspoň 63, dostane prémiu.

import { cele, type Nahoda } from '../nahoda'

export const HORNE = ['jednotky', 'dvojky', 'trojky', 'stvorky', 'patky', 'sestky'] as const
export const DOLNE = ['trojica', 'stvorica', 'domcek', 'mala', 'velka', 'rovnake', 'cokolvek'] as const
export const RIADKY = [...HORNE, ...DOLNE] as const
export type Riadok = (typeof RIADKY)[number]
export const HODOV = 3
export const [HRANICA, PREMIA] = [63, 35] as const

/** Zapísané body v poradí `RIADKY`; `null` = ešte voľný. */
export type Tabulka = readonly (number | null)[]
export interface StavKociek {
  readonly tabulky: readonly Tabulka[]
  readonly naTahu: number
  /** Hodnoty 1 až 6. */
  readonly kocky: readonly number[]
  readonly drz: readonly boolean[]
  /** Koľkokrát sa v tomto kole už hádzalo. */
  readonly hod: number
}

export const novaHra = (hracov: number): StavKociek => ({
  tabulky: Array.from({ length: hracov }, () => RIADKY.map(() => null)),
  naTahu: 0,
  kocky: [1, 2, 3, 4, 5],
  drz: [false, false, false, false, false],
  hod: 0,
})

/** Koľko bodov dajú kocky v danom riadku. */
export function bodov(kocky: readonly number[], riadok: Riadok): number {
  const sucet = kocky.reduce((a, b) => a + b, 0)
  const pocty = [1, 2, 3, 4, 5, 6].map((h) => kocky.filter((k) => k === h).length)
  const najviac = Math.max(...pocty)
  const vRade = (n: number) => [1, 2, 3, 4, 5, 6].some((od) => od + n - 1 <= 6 && Array.from({ length: n }, (_, i) => od + i).every((h) => kocky.includes(h)))
  const horny = HORNE.indexOf(riadok as (typeof HORNE)[number])
  if (horny >= 0) return pocty[horny]! * (horny + 1)
  switch (riadok) {
    case 'trojica': return najviac >= 3 ? sucet : 0
    case 'stvorica': return najviac >= 4 ? sucet : 0
    case 'domcek': return pocty.includes(3) && pocty.includes(2) ? 25 : 0
    case 'mala': return vRade(4) ? 30 : 0
    case 'velka': return vRade(5) ? 40 : 0
    case 'rovnake': return najviac === 5 ? 50 : 0
    default: return sucet
  }
}

export const hornych = (t: Tabulka): number => t.slice(0, HORNE.length).reduce<number>((n, b) => n + (b ?? 0), 0)
export const premia = (t: Tabulka): number => (hornych(t) >= HRANICA ? PREMIA : 0)
export const spolu = (t: Tabulka): number => t.reduce<number>((n, b) => n + (b ?? 0), 0) + premia(t)
export const hotova = (t: Tabulka): boolean => t.every((b) => b !== null)
export const koniec = (s: StavKociek): boolean => s.tabulky.every(hotova)

export const smieHodit = (s: StavKociek): boolean => !koniec(s) && s.hod < HODOV && !(s.hod > 0 && s.drz.every(Boolean))
export function hod(s: StavKociek, r: Nahoda): StavKociek {
  return { ...s, hod: s.hod + 1, kocky: s.kocky.map((k, i) => (s.hod > 0 && s.drz[i] ? k : 1 + cele(6, r))), drz: s.hod === 0 ? s.drz.map(() => false) : s.drz }
}
/** Odložiť kocku sa dá medzi hodmi. */
export const smieDrzat = (s: StavKociek): boolean => s.hod > 0 && s.hod < HODOV
export const prepni = (s: StavKociek, i: number): StavKociek => ({ ...s, drz: s.drz.map((d, j) => (i === j ? !d : d)) })

export const smieZapisat = (s: StavKociek, riadok: number): boolean => s.hod > 0 && s.tabulky[s.naTahu]![riadok] === null
/** Zapíše body a posunie ťah na ďalšieho. */
export function zapis(s: StavKociek, riadok: number): StavKociek {
  const tabulky = s.tabulky.map((t, h) => (h === s.naTahu ? t.map((b, i) => (i === riadok ? bodov(s.kocky, RIADKY[riadok]!) : b)) : t))
  return { tabulky, naTahu: (s.naTahu + 1) % s.tabulky.length, kocky: s.kocky, drz: s.drz.map(() => false), hod: 0 }
}
/** Hráči s najviac bodmi; viacerí znamenajú remízu. */
export function vitazi(s: StavKociek): number[] {
  const body = s.tabulky.map(spolu)
  return body.flatMap((b, i) => (b === Math.max(...body) ? [i] : []))
}

/** Uložený stav z inej verzie alebo s iným počtom hráčov sa nepoužije. */
export function platny(x: unknown, hracov: number): x is StavKociek {
  const s = x as StavKociek
  const cislo = (n: unknown, od: number, po: number) => Number.isInteger(n) && (n as number) >= od && (n as number) <= po
  return (
    !!s && Array.isArray(s.tabulky) && s.tabulky.length === hracov && s.tabulky.every((t) => Array.isArray(t) && t.length === RIADKY.length && t.every((b) => b === null || cislo(b, 0, 50))) &&
    Array.isArray(s.kocky) && s.kocky.length === 5 && s.kocky.every((k) => cislo(k, 1, 6)) && Array.isArray(s.drz) && s.drz.length === 5 && s.drz.every((d) => typeof d === 'boolean') &&
    cislo(s.hod, 0, HODOV) && cislo(s.naTahu, 0, hracov - 1)
  )
}
