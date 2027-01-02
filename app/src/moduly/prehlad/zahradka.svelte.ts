// SPDX-License-Identifier: MPL-2.0
// Riadok „Máš kvapku pre záhradku“ (0030). Kto na tomto zariadení nič nezasadil alebo ho vypol, tomu sa nestiahne ani
// neprečíta nič navyše. Volať len pri vzniku komponentu.

import type { Component } from 'svelte'
import { untrack } from 'svelte'
import { jadro } from '../../lib/app.svelte'
import { sleduj } from '../../lib/sleduj.svelte'

/** Dlhšie na záhradku ostatné panely nečakajú; riadok potom príde až nabudúce. */
const NAJVIAC = 1500

export function sledujZahradku(zapnute: () => boolean) {
  const chce = sleduj(() => jadro().nastavenia.zariadenie<string>('m17.zahradka-prehlad', ''))
  let Obsah = $state.raw<Component>()
  let vie = $state(false)
  $effect(() => {
    if (!chce.nacitane) return
    if (chce.hodnota !== 'ano' || !zapnute()) {
      Obsah = undefined
      vie = true
      return
    }
    if (untrack(() => vie)) return
    const c = setTimeout(() => (vie = true), NAJVIAC)
    void import('../hry/zahradka/riadok').then((m) => m.riadokNaPrehlad()).then((o) => {
      if (!vie) Obsah = o as Component | undefined
    }).catch(() => {}).finally(() => (vie = true))
    return () => clearTimeout(c)
  })
  return {
    get nacitane() {
      return vie
    },
    get Obsah() {
      return Obsah
    },
  }
}
