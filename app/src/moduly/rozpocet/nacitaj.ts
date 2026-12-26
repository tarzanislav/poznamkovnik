// SPDX-License-Identifier: MPL-2.0
import { pripravTexty as pripravTextyPripomienok } from '../pripomienky/texty.svelte'
import { pripravTexty } from './texty.svelte'

/** Obrazovka spolu s textami zvoleného jazyka; názvy kategórií hovorí rovnako ako upozornenie. */
export const nacitaj = () => Promise.all([import('./Rozpocet.svelte'), pripravTexty(), pripravTextyPripomienok()]).then(([m]) => m.default)
