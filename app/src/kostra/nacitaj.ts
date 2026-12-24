// SPDX-License-Identifier: MPL-2.0
import { pripravMeniny } from '../moduly/dni/meniny'
import { pripravTexty as pripravTextyDni } from '../moduly/dni/texty.svelte'
import { pripravTexty as pripravTextyNapadov } from '../moduly/napady/texty.svelte'
import { pripravTexty as pripravTextyPripomienok } from '../moduly/pripomienky/texty.svelte'
import { pripravTexty as pripravTextyRozpoctu } from '../moduly/rozpocet/texty.svelte'

/** Rozoznávania a ciele rýchleho zápisu so slovami zvoleného jazyka. */
export const nacitajCiele = () => Promise.all([import('./Ciele.svelte'), pripravMeniny(), pripravTextyDni(), pripravTextyNapadov(), pripravTextyPripomienok(), pripravTextyRozpoctu()]).then(([m]) => m.default)
