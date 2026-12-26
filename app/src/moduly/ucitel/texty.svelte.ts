// SPDX-License-Identifier: MPL-2.0
// Texty modulu. Sú len po slovensky a po česky; v ostatných jazykoch sa modul neponúka a kto by sa k nemu dostal
// adresou, uvidí slovenčinu.

import { pripojTexty, vzhlad } from '../../lib/vzhlad.svelte'
import type { Jazyk } from '../../texty/jazyky'
import { nezlom, sNezlomitelnymi } from '../../texty/medzery'
import type { TextyUcitela } from '../../texty/ucitel/sk'

const NACITANIE: Readonly<Record<'sk' | 'cs', () => Promise<TextyUcitela>>> = {
  sk: () => import('../../texty/ucitel/sk').then((m) => m.sk),
  cs: () => import('../../texty/ucitel/cs').then((m) => m.cs),
}
const nacitane = new Map<Jazyk, TextyUcitela>()
let priprava: Promise<void> | undefined

/** Pred prvým zobrazením čohokoľvek z modulu. Po neúspechu sa skúša znova. */
export const pripravTexty = (): Promise<void> =>
  (priprava ??= pripojTexty(async (jazyk) => {
    const j = jazyk === 'cs' ? 'cs' : 'sk'
    if (!nacitane.has(jazyk)) nacitane.set(jazyk, sNezlomitelnymi(await NACITANIE[j](), j))
  }).catch((chyba) => {
    priprava = undefined
    throw chyba
  }))

export const utxt = (): TextyUcitela => nacitane.get(vzhlad.teraz.jazyk) ?? nacitane.values().next().value!
/** V ktorom z dvoch jazykov ukázať názov z údajov. */
export const jazykUdajov = (): 'sk' | 'cs' => (vzhlad.teraz.jazyk === 'cs' ? 'cs' : 'sk')
/** Text z údajov na obrazovku: predložka ani číslo neostanú na konci riadka. */
export const zUdajov = (text: string): string => nezlom(text, jazykUdajov())
