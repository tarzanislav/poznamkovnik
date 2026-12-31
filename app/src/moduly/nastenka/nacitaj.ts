// SPDX-License-Identifier: MPL-2.0
import { pripravTexty as pripravTextyPridania } from '../../kostra/pridat/texty.svelte'
import { pripravTexty as pripravTextyPripomienok } from '../pripomienky/texty.svelte'
import { pripravTexty as pripravTextyReceptov } from '../recepty/texty.svelte'
import { pripravTexty } from './texty.svelte'

/** Obrazovka spolu s textami; pripnutá pripomienka, dôležitý deň a jedálniček hovoria rovnako ako vo svojej časti. */
export const nacitaj = () => Promise.all([import('./Nastenka.svelte'), pripravTexty(), pripravTextyPridania(), pripravTextyPripomienok(), pripravTextyReceptov()]).then(([m]) => m.default)
/** Úkony pre iné časti aplikácie: „Pripnúť na nástenku“ a rýchly zápis. */
export const nacitajUkony = () => Promise.all([import('./ukony'), pripravTexty()]).then(([m]) => m)
/** Pochvaly pre mňa na Prehľade; sťahujú sa, až keď nejaká je. */
export const nacitajPochvaly = () => Promise.all([import('./PochvalyNaPrehlade.svelte'), pripravTexty()]).then(([m]) => m.default)
