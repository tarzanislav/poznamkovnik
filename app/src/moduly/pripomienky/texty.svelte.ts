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
/** Vo Windows sa o doručovaní hovorí inak: počítač zvoní, len kým aplikácia beží (0015). */
async function nacitajJazyk(jazyk: Jazyk): Promise<TextyPripomienok> {
  const t = await NACITANIE[jazyk]()
  return sNezlomitelnymi(__WINDOWS__ ? await import('../windows/texty.svelte').then((m) => m.preWindows(t, jazyk)) : t, jazyk)
}
const nacitane = new Map<Jazyk, TextyPripomienok>()
let priprava: Promise<void> | undefined

/** Pred prvým zobrazením čohokoľvek z modulu. Po neúspechu sa skúša znova. */
export const pripravTexty = (): Promise<void> =>
  (priprava ??= pripojTexty(async (jazyk) => {
    if (!nacitane.has(jazyk)) nacitane.set(jazyk, await nacitajJazyk(jazyk))
  }).catch((chyba) => {
    priprava = undefined
    throw chyba
  }))

/** Texty v jazyku iného môjho zariadenia; upozornenie preň sa chystá v jeho jazyku. */
export async function textyV(jazyk: Jazyk): Promise<TextyPripomienok> {
  return nacitane.get(jazyk) ?? nacitajJazyk(jazyk)
}

export const ptxt = (): TextyPripomienok => nacitane.get(vzhlad.teraz.jazyk) ?? nacitane.values().next().value!
