// SPDX-License-Identifier: MPL-2.0
// Slová cvičnej predajne v zvolenom jazyku. Patria k nej, preto sa stiahnu až s ňou.
import { pripojTexty, vzhlad } from '../../../lib/vzhlad.svelte'
import type { Jazyk } from '../../../texty/jazyky'
import { sNezlomitelnymi } from '../../../texty/medzery'
import type { TextyPredajne } from './texty/sk'

const NACITANIE: Readonly<Partial<Record<Jazyk, () => Promise<TextyPredajne>>>> & { readonly sk: () => Promise<TextyPredajne> } = {
  sk: () => import('./texty/sk').then((m) => m.sk),
}
const nacitane = new Map<Jazyk, TextyPredajne>()
let priprava: Promise<void> | undefined

/** Pred prvým zobrazením predajne. Po neúspechu sa skúša znova. */
export const pripravPredajnu = (): Promise<void> =>
  (priprava ??= pripojTexty(async (jazyk) => {
    if (!nacitane.has(jazyk)) nacitane.set(jazyk, sNezlomitelnymi(await (NACITANIE[jazyk] ?? NACITANIE.sk)(), jazyk))
  }).catch((chyba) => {
    priprava = undefined
    throw chyba
  }))

export const ptxt = (): TextyPredajne => nacitane.get(vzhlad.teraz.jazyk) ?? nacitane.values().next().value!

/** Ceny sa píšu podľa krajiny, v ktorej sa jazyk používa; mena je vždy euro. */
const LOCALE: Readonly<Record<Jazyk, string>> = { sk: 'sk-SK', cs: 'cs-CZ', en: 'en-IE', de: 'de-DE', ru: 'ru-RU' }
const cisla = new Map<string, Intl.NumberFormat>()
function format(miest: number): Intl.NumberFormat {
  const locale = LOCALE[vzhlad.teraz.jazyk]
  const kluc = `${locale}${miest}`
  const f = cisla.get(kluc) ?? new Intl.NumberFormat(locale, { minimumFractionDigits: miest, maximumFractionDigits: miest })
  cisla.set(kluc, f)
  return f
}
/** Suma bez znaku meny, vždy na dve miesta. */
export const suma = (centy: number): string => format(2).format(centy / 100).replace('-', '−')
export const eur = (centy: number): string => `${suma(centy)}\u00a0€`
export const kg = (gramy: number): string => `${format(3).format(gramy / 1000)}\u00a0kg`
/** Percentá z desatín: 253 je 25,3 %. */
export const percenta = (desatiny: number): string => `${format(1).format(desatiny / 10)}\u00a0%`
/** Deň z tvaru RRRR-MM-DD; `kratky` bez roka. */
export function datum(den: string, kratky = false): string {
  const [r, m, d] = den.split('-').map(Number)
  return `${d}.\u00a0${m}.${kratky ? '' : `\u00a0${r}`}`
}
