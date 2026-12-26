// SPDX-License-Identifier: MPL-2.0
// Texty modulu v zvolenom jazyku. Načítajú sa až s modulom, aby nepredlžovali prvé otvorenie aplikácie.

import { pripojTexty, vzhlad } from '../../lib/vzhlad.svelte'
import type { Jazyk } from '../../texty/jazyky'
import { sNezlomitelnymi } from '../../texty/medzery'
import type { TextyPrehladu } from '../../texty/prehlad/sk'

const NACITANIE: Readonly<Record<Jazyk, () => Promise<TextyPrehladu>>> = {
  sk: () => import('../../texty/prehlad/sk').then((m) => m.sk),
  cs: () => import('../../texty/prehlad/cs').then((m) => m.cs),
  en: () => import('../../texty/prehlad/en').then((m) => m.en),
  de: () => import('../../texty/prehlad/de').then((m) => m.de),
  ru: () => import('../../texty/prehlad/ru').then((m) => m.ru),
}
const nacitane = new Map<Jazyk, TextyPrehladu>()
let priprava: Promise<void> | undefined

/** Pred prvým zobrazením čohokoľvek z modulu. Po neúspechu sa skúša znova. */
export const pripravTexty = (): Promise<void> =>
  (priprava ??= pripojTexty(async (jazyk) => {
    if (!nacitane.has(jazyk)) nacitane.set(jazyk, sNezlomitelnymi(await NACITANIE[jazyk](), jazyk))
  }).catch((chyba) => {
    priprava = undefined
    throw chyba
  }))

export const htxt = (): TextyPrehladu => nacitane.get(vzhlad.teraz.jazyk) ?? nacitane.values().next().value!
