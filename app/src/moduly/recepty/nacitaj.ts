// SPDX-License-Identifier: MPL-2.0
import { pripravTexty as pripravTextyFotiek } from '../poznamky/fotky/texty.svelte'
import { pripravTexty } from './texty.svelte'

/** Obrazovka spolu s textami zvoleného jazyka. */
export const nacitaj = () =>
  Promise.all([import('./Recepty.svelte'), import('./casovace.svelte'), pripravTexty(), pripravTextyFotiek()]).then(([m, casovace]) => {
    casovace.pripojCasovace()
    return m.default
  })
