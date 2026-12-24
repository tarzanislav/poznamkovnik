// SPDX-License-Identifier: MPL-2.0
// Texty k fotkám v zvolenom jazyku. Načítajú sa až s prvou fotkou, aby nepredlžovali prvé otvorenie aplikácie.

import { pripojTexty, vzhlad } from '../../../lib/vzhlad.svelte'
import type { TextyFotiek } from '../../../texty/fotky/sk'
import type { Jazyk } from '../../../texty/jazyky'
import { sNezlomitelnymi } from '../../../texty/medzery'

const NACITANIE: Readonly<Record<Jazyk, () => Promise<TextyFotiek>>> = {
  sk: () => import('../../../texty/fotky/sk').then((m) => m.sk),
  cs: () => import('../../../texty/fotky/cs').then((m) => m.cs),
  en: () => import('../../../texty/fotky/en').then((m) => m.en),
  de: () => import('../../../texty/fotky/de').then((m) => m.de),
  ru: () => import('../../../texty/fotky/ru').then((m) => m.ru),
}
const nacitane = new Map<Jazyk, TextyFotiek>()
let priprava: Promise<void> | undefined

/** Pred prvým zobrazením čohokoľvek o fotkách. Po neúspechu sa skúša znova. */
export const pripravTexty = (): Promise<void> =>
  (priprava ??= pripojTexty(async (jazyk) => {
    if (!nacitane.has(jazyk)) nacitane.set(jazyk, sNezlomitelnymi(await NACITANIE[jazyk](), jazyk))
  }).catch((chyba) => {
    priprava = undefined
    throw chyba
  }))

export const ftxt = (): TextyFotiek => nacitane.get(vzhlad.teraz.jazyk) ?? nacitane.values().next().value!
