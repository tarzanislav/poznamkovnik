// SPDX-License-Identifier: MPL-2.0
import { pripravTexty as pripravTextyNapadov } from '../napady/texty.svelte'
import { pripravTexty as pripravTextyPripomienok } from '../pripomienky/texty.svelte'
import { pripravTexty as pripravTextyReceptov } from '../recepty/texty.svelte'
import { pripravTexty } from './texty.svelte'

/** Obrazovka spolu s textami zvoleného jazyka; riadky pripomienok, jedálničok a nápady majú svoje. */
export const nacitaj = () => Promise.all([import('./Prehlad.svelte'), pripravTexty(), pripravTextyPripomienok(), pripravTextyReceptov(), pripravTextyNapadov()]).then(([m]) => m.default)

/** Poradie a výber panelov; otvára sa aj z Nastavení. */
export const nacitajUpravu = () => Promise.all([import('./OknoPanelov.svelte'), pripravTexty()]).then(([m]) => m.default)
