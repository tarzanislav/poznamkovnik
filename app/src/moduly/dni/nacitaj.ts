// SPDX-License-Identifier: MPL-2.0
import { pripravTexty as pripravTextyPripomienok } from '../pripomienky/texty.svelte'
import { pripravMeniny } from './meniny'
import { pripravTexty } from './texty.svelte'

/** Obrazovka spolu s textami zvoleného jazyka a menami; druhy dní a vek hovorí rovnako ako upozornenie. */
export const nacitaj = () => Promise.all([import('./Dni.svelte'), pripravTexty(), pripravTextyPripomienok(), pripravMeniny()]).then(([m]) => m.default)
