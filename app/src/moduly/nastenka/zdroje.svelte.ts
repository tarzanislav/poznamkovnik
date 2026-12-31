// SPDX-License-Identifier: MPL-2.0
import { HLAVNA_NASTENKA, type Karticka, type Nastenka, type Priestor } from '@poznamkovnik/jadro'
import { jadro } from '../../lib/app.svelte'
import { sleduj } from '../../lib/sleduj.svelte'
import { natxt } from './texty.svelte'

export interface VidenaNastenka {
  /** V adrese: `moja`, `spolocna` alebo Id ďalšej nástenky. */
  readonly kluc: string
  readonly nazov: string
  readonly spolocna: boolean
  readonly nastenka: Nastenka
  readonly priestor: Priestor
}

/** Všetky nástenky, ktoré vidím: moje, potom rodinné; hlavná je v každom z nich prvá. Volať len pri vzniku komponentu. */
export function sledujNastenky() {
  const priestory = sleduj(() => jadro().priestory)
  const rodina = sleduj(() => jadro().rodina.priestor)
  const mojPriestor = $derived(jadro().sukromny && priestory.hodnota?.find((p) => p.info.hodnota().druh === 'sukromny'))
  const moje = sleduj(() => mojPriestor?.nastenky.nastenky.vsetky)
  const spolocne = sleduj(() => rodina.hodnota?.nastenky.nastenky.vsetky)
  const mojeKarticky = sleduj(() => mojPriestor?.nastenky.karticky.vsetky)
  const spolocneKarticky = sleduj(() => rodina.hodnota?.nastenky.karticky.vsetky)
  const zPriestoru = (priestor: Priestor | undefined, nastenky: readonly Nastenka[] | undefined, spolocna: boolean): readonly VidenaNastenka[] =>
    !priestor || !nastenky
      ? []
      : [...nastenky]
          .sort((a, b) => Number(b.id === HLAVNA_NASTENKA) - Number(a.id === HLAVNA_NASTENKA) || (a.poradie < b.poradie ? -1 : a.poradie > b.poradie ? 1 : a.vytvorene - b.vytvorene))
          .map((n) => ({ kluc: n.id === HLAVNA_NASTENKA ? (spolocna ? 'spolocna' : 'moja') : n.id, nazov: n.nazov || natxt().hlavna, spolocna, nastenka: n, priestor }))
  const nastenky = $derived([...zPriestoru(mojPriestor, moje.hodnota, false), ...zPriestoru(rodina.hodnota, spolocne.hodnota, true)])
  return {
    get nastenky() {
      return nastenky
    },
    get rodina() {
      return rodina.hodnota
    },
    karticky: (v: VidenaNastenka): readonly Karticka[] => ((v.spolocna ? spolocneKarticky.hodnota : mojeKarticky.hodnota) ?? []).filter((k) => k.nastenka === v.nastenka.id),
    get nacitane() {
      return priestory.nacitane && rodina.nacitane && moje.nacitane && spolocne.nacitane && mojeKarticky.nacitane && spolocneKarticky.nacitane
    },
  }
}
