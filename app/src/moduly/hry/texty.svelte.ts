// SPDX-License-Identifier: MPL-2.0
// Texty modulu v zvolenom jazyku. Načítajú sa až s modulom, aby nepredlžovali prvé otvorenie aplikácie.

import { pripojTexty, vzhlad } from '../../lib/vzhlad.svelte'
import type { TextyHier } from '../../texty/hry/sk'
import type { Jazyk } from '../../texty/jazyky'
import { sNezlomitelnymi } from '../../texty/medzery'

const NACITANIE: Readonly<Record<Jazyk, () => Promise<TextyHier>>> = {
  sk: () => import('../../texty/hry/sk').then((m) => m.sk),
  cs: () => import('../../texty/hry/cs').then((m) => m.cs),
  en: () => import('../../texty/hry/en').then((m) => m.en),
  de: () => import('../../texty/hry/de').then((m) => m.de),
  ru: () => import('../../texty/hry/ru').then((m) => m.ru),
}
const nacitane = new Map<Jazyk, TextyHier>()
let priprava: Promise<void> | undefined

/** Pred prvým zobrazením čohokoľvek z modulu. Po neúspechu sa skúša znova. */
export const pripravTexty = (): Promise<void> =>
  (priprava ??= pripojTexty(async (jazyk) => {
    if (!nacitane.has(jazyk)) nacitane.set(jazyk, sNezlomitelnymi(await NACITANIE[jazyk](), jazyk))
  }).catch((chyba) => {
    priprava = undefined
    throw chyba
  }))

export const htxt = (): TextyHier => nacitane.get(vzhlad.teraz.jazyk) ?? nacitane.values().next().value!
