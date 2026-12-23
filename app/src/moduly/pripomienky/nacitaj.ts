// SPDX-License-Identifier: MPL-2.0
import { pripravTexty } from './texty.svelte'

/** Obrazovka spolu s textami zvoleného jazyka. */
export const nacitaj = () => Promise.all([import('./Pripomienky.svelte'), pripravTexty()]).then(([m]) => m.default)

/** Pruh s upozornením nad ktoroukoľvek obrazovkou. */
export const nacitajPruh = () => Promise.all([import('./Pruh.svelte'), pripravTexty()]).then(([m]) => m.default)
/** Okno novej pripomienky pre poznámku, zoznam a rýchly zápis. */
export const nacitajNovu = () => Promise.all([import('./NovaPripomienka.svelte'), pripravTexty()]).then(([m]) => m.default)
