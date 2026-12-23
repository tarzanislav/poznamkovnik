// SPDX-License-Identifier: MPL-2.0
// Texty modulu v zvolenom jazyku. Načítajú sa až s modulom, aby nepredlžovali prvé otvorenie aplikácie.

import { pripojTexty, vzhlad } from '../../lib/vzhlad.svelte'
import type { Jazyk } from '../../texty/jazyky'
import { sNezlomitelnymi } from '../../texty/medzery'
import type { TextyPripomienok } from '../../texty/pripomienky/sk'

const NACITANIE: Readonly<Record<Jazyk, () => Promise<TextyPripomienok>>> = {
  sk: () => import('../../texty/pripomienky/sk').then((m) => m.sk),
  cs: () => import('../../texty/pripomienky/cs').then((m) => m.cs),
  en: () => import('../../texty/pripomienky/en').then((m) => m.en),
  de: () => import('../../texty/pripomienky/de').then((m) => m.de),
  ru: () => import('../../texty/pripomienky/ru').then((m) => m.ru),
}
const nacitane = new Map<Jazyk, TextyPripomienok>()
let priprava: Promise<void> | undefined

/** Pred prvým zobrazením čohokoľvek z modulu. Po neúspechu sa skúša znova. */
export const pripravTexty = (): Promise<void> =>
  (priprava ??= pripojTexty(async (jazyk) => {
    if (!nacitane.has(jazyk)) nacitane.set(jazyk, sNezlomitelnymi(await NACITANIE[jazyk](), jazyk))
  }).catch((chyba) => {
    priprava = undefined
    throw chyba
  }))

/** Texty v jazyku iného môjho zariadenia; upozornenie preň sa chystá v jeho jazyku. */
export async function textyV(jazyk: Jazyk): Promise<TextyPripomienok> {
  return nacitane.get(jazyk) ?? sNezlomitelnymi(await NACITANIE[jazyk](), jazyk)
}

export const ptxt = (): TextyPripomienok => nacitane.get(vzhlad.teraz.jazyk) ?? nacitane.values().next().value!
