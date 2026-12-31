// SPDX-License-Identifier: MPL-2.0
import { pripravTexty as pripravTextyPripomienok } from '../pripomienky/texty.svelte'
import { pripravTexty } from './texty.svelte'

/** Obrazovka spolu s textami; deň a hodinu pri pripnutej pripomienke hovorí rovnako ako pripomienky. */
export const nacitaj = () => Promise.all([import('./Nastenka.svelte'), pripravTexty(), pripravTextyPripomienok()]).then(([m]) => m.default)
/** Úkony pre iné časti aplikácie: „Pripnúť na nástenku“ a rýchly zápis. */
export const nacitajUkony = () => Promise.all([import('./ukony'), pripravTexty()]).then(([m]) => m)
