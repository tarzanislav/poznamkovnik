// SPDX-License-Identifier: MPL-2.0
import { jadro } from '../../lib/app.svelte'
import { sleduj } from '../../lib/sleduj.svelte'
import { vzhlad } from '../../lib/vzhlad.svelte'
import { type KrajinaSkoly, type Oblast, rozoberOblast } from './skola'

/** Kraj alebo okres školy a krajina; kým nie je zvolený, krajina je podľa jazyka. Volať len pri vzniku komponentu. */
export function sledujOblast(): { readonly nacitane: boolean; readonly oblast: Oblast | undefined; readonly krajina: KrajinaSkoly } {
  const ucet = sleduj(() => jadro().nastavenia.ucet)
  const oblast = $derived(rozoberOblast(ucet.hodnota?.oblast_skoly))
  return {
    get nacitane() {
      return ucet.nacitane
    },
    get oblast() {
      return oblast
    },
    get krajina() {
      return oblast?.krajina ?? (vzhlad.teraz.jazyk === 'cs' ? 'CZ' : 'SK')
    },
  }
}
export type ZdrojOblasti = ReturnType<typeof sledujOblast>
