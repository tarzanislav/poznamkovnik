// SPDX-License-Identifier: MPL-2.0
//
// Čo sa pri nápade nesmie zapísať; rovnaké v jadre aj v jeho náhrade.

import { Chyba } from '../chyby'
import { STAVY_NAPADU } from '../rozhranie'

export const NAJDLHSI_NAPAD = 5000

const zle = (co: string): never => {
  throw new Chyba('neplatne', co)
}

export function overNapad(z: Readonly<Record<string, unknown>>, nova: boolean): void {
  const { text, stav } = z
  if ((nova || text !== undefined) && (typeof text !== 'string' || text.trim() === '' || text.length > NAJDLHSI_NAPAD)) zle('text')
  if ((nova || stav !== undefined) && !(STAVY_NAPADU as readonly unknown[]).includes(stav)) zle('stav')
  for (const p of ['pripomenut', 'prezrety']) if (z[p] !== undefined && z[p] !== null && !Number.isSafeInteger(z[p])) zle(p)
}
