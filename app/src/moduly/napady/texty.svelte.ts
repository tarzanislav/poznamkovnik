// SPDX-License-Identifier: MPL-2.0
// Texty modulu v zvolenom jazyku. Načítajú sa až s modulom, aby nepredlžovali prvé otvorenie aplikácie.

import { pripojTexty, vzhlad } from '../../lib/vzhlad.svelte'
import type { TextyNapadov } from '../../texty/napady/sk'
import type { Jazyk } from '../../texty/jazyky'
import { sNezlomitelnymi } from '../../texty/medzery'

const NACITANIE: Readonly<Record<Jazyk, () => Promise<TextyNapadov>>> = {
  sk: () => import('../../texty/napady/sk').then((m) => m.sk),
  cs: () => import('../../texty/napady/cs').then((m) => m.cs),
  en: () => import('../../texty/napady/en').then((m) => m.en),
  de: () => import('../../texty/napady/de').then((m) => m.de),
  ru: () => import('../../texty/napady/ru').then((m) => m.ru),
}
const nacitane = new Map<Jazyk, TextyNapadov>()
let priprava: Promise<void> | undefined

/** Pred prvým zobrazením čohokoľvek z modulu. Po neúspechu sa skúša znova. */
export const pripravTexty = (): Promise<void> =>
  (priprava ??= pripojTexty(async (jazyk) => {
    if (!nacitane.has(jazyk)) nacitane.set(jazyk, sNezlomitelnymi(await NACITANIE[jazyk](), jazyk))
  }).catch((chyba) => {
    priprava = undefined
    throw chyba
  }))

export const ntxt = (): TextyNapadov => nacitane.get(vzhlad.teraz.jazyk) ?? nacitane.values().next().value!
