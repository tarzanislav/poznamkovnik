// SPDX-License-Identifier: MPL-2.0
import { pripravTexty } from './texty.svelte'

/** Úvod s hrami a texty zvoleného jazyka; samotné hry až pri otvorení (zoznam.ts). */
export const nacitaj = () => Promise.all([import('./Hry.svelte'), pripravTexty()]).then(([m]) => m.default)
