// SPDX-License-Identifier: MPL-2.0
import type { Jadro } from '@poznamkovnik/jadro'
import type { Skratka } from '../../platforma'
import { menoSkratky } from './pripoj.svelte'
import { KLUC_SKRATKY, PREDVOLENA } from './skratka'
import { pripravTexty, wtxt } from './texty.svelte'

export const nacitajNastavenie = () => Promise.all([import('./NastavenieWindows.svelte'), pripravTexty()]).then(([m]) => m.default)
/** Riadok o novej verzii v „O aplikácii“. */
export const nacitajVerziu = () => Promise.all([import('./VerziaWindows.svelte'), pripravTexty()]).then(([m]) => m.default)

/** „Prilepiť na plochu“ do ponuky poznámky a nákupu (0023). */
export const nacitajListky = () => Promise.all([import('./listky.svelte'), pripravTexty()]).then(([m]) => m)

/** Riadok do zoznamu klávesových skratiek; bez skratky nič. */
export async function skratkaDoZoznamu(jadro: Jadro): Promise<readonly (readonly [readonly string[], string])[]> {
  await pripravTexty()
  const s = await jadro.nastavenia.zariadenie<Skratka | null>(KLUC_SKRATKY, PREDVOLENA).pripravene()
  return s ? [[menoSkratky(s).split(' + '), wtxt().nastavenie.zInehoProgramu]] : []
}
