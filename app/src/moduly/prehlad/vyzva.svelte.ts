// SPDX-License-Identifier: MPL-2.0
// Úloha mojej výzvy na dnes (0025). Nanajvýš jedna a len kým ju dnes nesplním alebo nezavriem. Volať len pri vzniku komponentu.

import type { Datum, Karticka } from '@poznamkovnik/jadro'
import { untrack } from 'svelte'
import { jadro } from '../../lib/app.svelte'
import { chod } from '../../lib/cesta.svelte'
import { sleduj } from '../../lib/sleduj.svelte'
import { nacitajVyzvuNaPrehlad } from '../nastenka/nacitaj'

const jeVyzva = (k: Karticka): boolean => k.druh === 'vyzva'

export function sledujVyzvu(dnes: () => Datum) {
  const rodina = sleduj(() => jadro().rodina.priestor)
  const spolocne = sleduj(() => rodina.hodnota?.nastenky.karticky.vsetky)
  const moje = sleduj(() => jadro().sukromny?.nastenky.karticky.vsetky)
  const naposledy = sleduj(() => jadro().nastavenia.zariadenie<Readonly<Record<string, Datum>>>('m16.vyzvy', {}))
  const nacitane = $derived(rodina.nacitane && spolocne.nacitane && moje.nacitane && naposledy.nacitane)
  const vyzvy = $derived([
    ...(moje.hodnota ?? []).filter(jeVyzva).map((karticka) => ({ karticka, ja: jadro().sukromny!.nastenky.ja })),
    // Na spoločnom zariadení nie je „ja“ človek.
    ...(jadro().sukromny && rodina.hodnota ? (spolocne.hodnota ?? []).filter(jeVyzva).map((karticka) => ({ karticka, ja: rodina.hodnota!.nastenky.ja })) : []),
  ])
  /** Zoznam výziev, texty a riadok sa stiahnu, až keď človek nejakú výzvu má. */
  let nastroje = $state.raw<Awaited<ReturnType<typeof nacitajVyzvuNaPrehlad>>>()
  let nejde = $state(false)
  $effect(() => {
    if (vyzvy.length > 0 && !untrack(() => nastroje)) void nacitajVyzvuNaPrehlad().then((n) => (nastroje = n), () => (nejde = true))
  })
  const nadnes = $derived(nacitane ? nastroje?.vyzvaNaDnes(vyzvy, dnes(), naposledy.hodnota ?? {}) : undefined)
  return {
    /** Kým to neplatí, ostatné panely čakajú, aby pod prstom nič neposkočilo. */
    get nacitane() {
      return nacitane && (vyzvy.length === 0 || nastroje !== undefined || nejde)
    },
    get nadnes() {
      return nadnes
    },
    get Obsah() {
      return nastroje?.Obsah
    },
    otvor() {
      const k = nadnes?.karticka
      if (k) chod('nastenka', k.nastenka !== 'hlavna' ? k.nastenka : k.priestor === rodina.hodnota?.info.hodnota().id ? 'spolocna' : 'moja', 'vyzva', k.id)
    },
  }
}
