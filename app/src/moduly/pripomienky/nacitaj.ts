// SPDX-License-Identifier: MPL-2.0
import { vzhlad } from '../../lib/vzhlad.svelte'
import { pripravTexty } from './texty.svelte'

/** Obrazovka spolu s textami zvoleného jazyka. */
export const nacitaj = () => Promise.all([import('./Pripomienky.svelte'), pripravTexty()]).then(([m]) => m.default)

/** Pruh s upozornením nad ktoroukoľvek obrazovkou. */
export const nacitajPruh = () => Promise.all([import('./Pruh.svelte'), pripravTexty()]).then(([m]) => m.default)
/** Upozornenia do zavretej aplikácie. */
export const nacitajDorucovanie = () => import('./dorucovanie').then((m) => m.pripojDorucovanie)
export const nacitajNastavenie = () => Promise.all([import('./NastavenieUpozorneni.svelte'), pripravTexty()]).then(([m]) => m.default)
/** Okno novej pripomienky pre poznámku, zoznam a rýchly zápis. */
export const nacitajNovu = () => Promise.all([import('./NovaPripomienka.svelte'), pripravTexty()]).then(([m]) => m.default)
/** Pravidlá na rozpoznanie času sa zostavia vo voľnej chvíli, aby sa na slabom telefóne nezasekla prvá napísaná veta. */
export const pripravRozpoznanie = () => import('./rozpoznaj').then((m) => m.rozpoznaj('0', vzhlad.teraz.jazyk, new Date()))
