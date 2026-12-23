// SPDX-License-Identifier: MPL-2.0
import { pripravTexty } from './texty.svelte'

/** Obrazovka spolu s textami zvoleného jazyka. */
export const nacitaj = () => Promise.all([import('./Pripomienky.svelte'), pripravTexty()]).then(([m]) => m.default)
