// SPDX-License-Identifier: MPL-2.0
// Fotky poslané z inej aplikácie (Android): nová poznámka len pre mňa, komu ju ukázať, povie človek až v nej.

import { jadro, skus } from '../../../lib/app.svelte'
import { chod } from '../../../lib/cesta.svelte'
import { zRychlehoZapisu } from '../logika'

let cakaju: { readonly id: string; readonly fotky: Promise<readonly File[]> } | undefined

export async function zalozPoznamku(text: string, fotky: Promise<readonly File[]>): Promise<void> {
  const kam = (jadro().sukromny ?? jadro().rodina.priestor.hodnota())!.poznamky
  const p = await skus(() => kam.vytvor({ ...zRychlehoZapisu(text), zdroj: 'zdielanie' }))
  if (!p) return
  cakaju = { id: p.id, fotky }
  chod('poznamky', p.id)
}

/** Otvorená poznámka si svoje fotky vezme raz. */
export function vezmiPrijate(id: string): Promise<readonly File[]> | undefined {
  if (cakaju?.id !== id) return undefined
  const { fotky } = cakaju
  cakaju = undefined
  return fotky
}
