// SPDX-License-Identifier: MPL-2.0
// Texty, ktoré má len aplikácia pre Windows, v zvolenom jazyku.

import { pripojTexty, vzhlad } from '../../lib/vzhlad.svelte'
import type { Jazyk } from '../../texty/jazyky'
import { sNezlomitelnymi } from '../../texty/medzery'
import type { TextyPripomienok } from '../../texty/pripomienky/sk'
import type { TextyWindows } from '../../texty/windows/sk'

const NACITANIE: Readonly<Record<Jazyk, () => Promise<TextyWindows>>> = {
  sk: () => import('../../texty/windows/sk').then((m) => m.sk),
  cs: () => import('../../texty/windows/cs').then((m) => m.cs),
  en: () => import('../../texty/windows/en').then((m) => m.en),
  de: () => import('../../texty/windows/de').then((m) => m.de),
  ru: () => import('../../texty/windows/ru').then((m) => m.ru),
}
const nacitane = new Map<Jazyk, TextyWindows>()
let priprava: Promise<void> | undefined

/** Pred prvým zobrazením čohokoľvek z modulu. Po neúspechu sa skúša znova. */
export const pripravTexty = (): Promise<void> =>
  (priprava ??= pripojTexty(async (jazyk) => {
    if (!nacitane.has(jazyk)) nacitane.set(jazyk, sNezlomitelnymi(await NACITANIE[jazyk](), jazyk))
  }).catch((chyba) => {
    priprava = undefined
    throw chyba
  }))

export const wtxt = (): TextyWindows => nacitane.get(vzhlad.teraz.jazyk) ?? nacitane.values().next().value!

/** Pripomienky hovoria o doručení slovami pre Windows. */
export async function preWindows(t: TextyPripomienok, jazyk: Jazyk): Promise<TextyPripomienok> {
  const { dorucenie } = await NACITANIE[jazyk]()
  return { ...t, dorucenie: { ...t.dorucenie, ...dorucenie, preco: { ...t.dorucenie.preco, ...dorucenie.preco } } }
}
