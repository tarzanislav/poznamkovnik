// SPDX-License-Identifier: MPL-2.0
// Pochvaly, ktoré niekto z rodiny dal mne a ešte som ich nezavrel (0025). Volať len pri vzniku komponentu.

import type { Datum, Karticka } from '@poznamkovnik/jadro'
import { untrack } from 'svelte'
import { jadro } from '../../lib/app.svelte'
import { sleduj } from '../../lib/sleduj.svelte'
import { nacitajPochvaly } from '../nastenka/nacitaj'

/** Zavreté v tomto zariadení: Id kartičiek. */
const KLUC = 'm16.pochvaly'
const ZIADNE: readonly string[] = []

export const pochvalyPreMna = (karticky: readonly Karticka[], ja: string | undefined, dnes: Datum, zavrete: readonly string[]): readonly Karticka[] =>
  ja === undefined ? [] : karticky.filter((k) => k.druh === 'pochvala' && k.komu === ja && (k.do === undefined || k.do >= dnes) && !zavrete.includes(k.id)).sort((a, b) => b.vytvorene - a.vytvorene)

export function sledujPochvaly(dnes: () => Datum) {
  const rodina = sleduj(() => jadro().rodina.priestor)
  const ja = sleduj(() => jadro().rodina.ja)
  const karticky = sleduj(() => rodina.hodnota?.nastenky.karticky.vsetky)
  const zavrete = sleduj(() => jadro().nastavenia.zariadenie<readonly string[]>(KLUC, ZIADNE))
  const nacitane = $derived(rodina.nacitane && ja.nacitane && karticky.nacitane && zavrete.nacitane)
  const nove = $derived(nacitane ? pochvalyPreMna(karticky.hodnota ?? [], ja.hodnota?.id, dnes(), Array.isArray(zavrete.hodnota) ? zavrete.hodnota : ZIADNE) : [])
  let Obsah = $state.raw<Awaited<ReturnType<typeof nacitajPochvaly>>>()
  let nejde = $state(false)
  $effect(() => {
    if (nove.length > 0 && !untrack(() => Obsah)) void nacitajPochvaly().then((o) => (Obsah = o), () => (nejde = true))
  })
  return {
    /** Kým to neplatí, ostatné panely čakajú, aby pod prstom nič neposkočilo. */
    get nacitane() {
      return nacitane && (nove.length === 0 || Obsah !== undefined || nejde)
    },
    get nove() {
      return Obsah ? nove : []
    },
    get Obsah() {
      return Obsah
    },
    zavri(id: string) {
      // Zapamätajú sa len tie, ktoré na nástenke ešte sú, aby zoznam nerástol.
      const su = new Set((karticky.hodnota ?? []).map((k) => k.id))
      void jadro().nastavenia.nastavZariadenie(KLUC, [...(zavrete.hodnota ?? []).filter((x) => su.has(x)), id]).catch(() => {})
    },
  }
}
