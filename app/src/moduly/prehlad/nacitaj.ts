// SPDX-License-Identifier: MPL-2.0
import { pripravTexty as pripravTextyPripomienok } from '../pripomienky/texty.svelte'
import { pripravTexty } from './texty.svelte'

/** Obrazovka spolu s textami zvoleného jazyka; riadky pripomienok majú svoje. */
export const nacitaj = () => Promise.all([import('./Prehlad.svelte'), pripravTexty(), pripravTextyPripomienok()]).then(([m]) => m.default)

/** Poradie a výber panelov; otvára sa aj z Nastavení. */
export const nacitajUpravu = () => Promise.all([import('./OknoPanelov.svelte'), pripravTexty()]).then(([m]) => m.default)
