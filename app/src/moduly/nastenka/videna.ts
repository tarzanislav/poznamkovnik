// SPDX-License-Identifier: MPL-2.0
import type { VidenaNastenka } from './zdroje.svelte'

/** Nástenka, ktorú má človek práve pred sebou. Čo na ňu vloží alebo pretiahne, ide rovno na ňu (kostra/pridat). */
export const videna: { teraz?: VidenaNastenka | undefined } = {}
