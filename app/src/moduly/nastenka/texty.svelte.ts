// SPDX-License-Identifier: MPL-2.0
// Texty modulu v zvolenom jazyku. Načítajú sa až s modulom, aby nepredlžovali prvé otvorenie aplikácie.

import { pripojTexty, vzhlad } from '../../lib/vzhlad.svelte'
import type { TextyNastenky } from '../../texty/nastenka/sk'
import type { Jazyk } from '../../texty/jazyky'
import { sNezlomitelnymi } from '../../texty/medzery'

const NACITANIE: Readonly<Record<Jazyk, () => Promise<TextyNastenky>>> = {
  sk: () => import('../../texty/nastenka/sk').then((m) => m.sk),
  cs: () => import('../../texty/nastenka/cs').then((m) => m.cs),
  en: () => import('../../texty/nastenka/en').then((m) => m.en),
  de: () => import('../../texty/nastenka/de').then((m) => m.de),
  ru: () => import('../../texty/nastenka/ru').then((m) => m.ru),
}
const nacitane = new Map<Jazyk, TextyNastenky>()
let priprava: Promise<void> | undefined

/** Pred prvým zobrazením čohokoľvek z modulu. Po neúspechu sa skúša znova. */
export const pripravTexty = (): Promise<void> =>
  (priprava ??= pripojTexty(async (jazyk) => {
    if (!nacitane.has(jazyk)) nacitane.set(jazyk, sNezlomitelnymi(await NACITANIE[jazyk](), jazyk))
  }).catch((chyba) => {
    priprava = undefined
    throw chyba
  }))

export const natxt = (): TextyNastenky => nacitane.get(vzhlad.teraz.jazyk) ?? nacitane.values().next().value!
