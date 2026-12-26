// SPDX-License-Identifier: MPL-2.0
import { pripravTexty as pripravTextyPripomienok } from '../pripomienky/texty.svelte'
import { pripravTexty } from './texty.svelte'

/** Obrazovka spolu s textami; deň, hodinu a „o 3 dni“ hovorí rovnako ako pripomienky. */
export const nacitaj = () => Promise.all([import('./Ucitel.svelte'), pripravTexty(), pripravTextyPripomienok()]).then(([m]) => m.default)
/** Vypínač v Nastaveniach. */
export const nacitajVypinac = () => Promise.all([import('./Vypinac.svelte'), pripravTexty()]).then(([m]) => m.default)
