// SPDX-License-Identifier: MPL-2.0
import { pripravMeniny } from '../moduly/dni/meniny'
import { pripravTexty as pripravTextyDni } from '../moduly/dni/texty.svelte'
import { pripravTexty as pripravTextyNapadov } from '../moduly/napady/texty.svelte'
import { pripravTexty as pripravTextyNastenky } from '../moduly/nastenka/texty.svelte'
import { pripravTexty as pripravTextyPripomienok } from '../moduly/pripomienky/texty.svelte'
import { pripravTexty as pripravTextyRozpoctu } from '../moduly/rozpocet/texty.svelte'
import { pripravTexty as pripravTextyPridania } from './pridat/texty.svelte'

/** Rozoznávania a ciele rýchleho zápisu so slovami zvoleného jazyka. */
export const nacitajCiele = () => Promise.all([import('./Ciele.svelte'), pripravMeniny(), pripravTextyDni(), pripravTextyNapadov(), pripravTextyPripomienok(), pripravTextyRozpoctu(), pripravTextyPridania()]).then(([m]) => m.default)

const textyKam = () => Promise.all([pripravTextyPridania(), pripravTextyNastenky(), pripravTextyPripomienok()])
/** „Kam to dáme?“ pre veci, ktoré prišli zvonku. */
export const nacitajKam = () => Promise.all([import('./pridat/Kam.svelte'), textyKam()]).then(([m]) => m.default)
/** Ctrl + V a pretiahnutie kdekoľvek v aplikácii. */
export const nacitajPocuvanie = () => Promise.all([import('./pridat/schranka.svelte'), textyKam()]).then(([m]) => m.pocuvaj)
