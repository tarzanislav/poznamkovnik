// SPDX-License-Identifier: MPL-2.0
// Výber častí aplikácie a ich kartičky; stiahnu sa až s prvou takou kartičkou alebo keď si ju niekto vyberá.

import { pripravTexty as pripravNastenku } from '../nastenka/texty.svelte'
import { pripravTexty as pripravHry } from '../hry/texty.svelte'
import { pripravTexty as pripravPripomienky } from '../pripomienky/texty.svelte'
import { pripravTexty as pripravRecepty } from '../recepty/texty.svelte'

const sTextami = <T>(co: Promise<T>): Promise<T> => Promise.all([co, pripravNastenku(), pripravHry(), pripravPripomienky(), pripravRecepty()]).then(([m]) => m)

export const nacitajKatalog = () => sTextami(import('./katalog'))
export const nacitajKartickuCasti = () => sTextami(import('./KartickaCasti.svelte')).then((m) => m.default)
export const nacitajVyber = () => sTextami(import('./VyberCasti.svelte')).then((m) => m.default)
