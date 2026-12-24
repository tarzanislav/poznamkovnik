// SPDX-License-Identifier: MPL-2.0
import { pripravTexty as pripravTextyPripomienok } from '../pripomienky/texty.svelte'
import { pripravTexty } from './texty.svelte'

/** Obrazovka spolu s textami zvoleného jazyka; deň a hodinu hovorí rovnako ako pripomienky. */
export const nacitaj = () => Promise.all([import('./Napady.svelte'), pripravTexty(), pripravTextyPripomienok()]).then(([m]) => m.default)
export const nacitajDiktovanie = () => Promise.all([import('./NastavenieDiktovania.svelte'), pripravTexty()]).then(([m]) => m.default)
