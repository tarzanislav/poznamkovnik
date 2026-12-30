// SPDX-License-Identifier: MPL-2.0
// Pridanie a výmena vlastnej fotky receptu (0021). Zmenšenie, skryté údaje, plné miesto aj hlásenia sú tie isté ako v poznámke.

import type { Id, Recept } from '@poznamkovnik/jadro'
import { jadro } from '../../lib/app.svelte'
import { nacitajPridanie } from '../poznamky/fotky/nacitaj'

/** Recept má spravidla jednu fotku. Doterajšia zmizne, až keď je nová uložená; keď sa nová neotvorí, ostane. */
export async function ulozFotku(subor: File, recept: Recept, stara?: Id): Promise<void> {
  const pridaj = await nacitajPridanie()
  if ((await pridaj([subor], recept, undefined, 'recept')) > 0 && stara !== undefined) await jadro().prilohy.zmaz(stara, recept.id)
}
