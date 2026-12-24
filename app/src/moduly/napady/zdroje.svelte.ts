// SPDX-License-Identifier: MPL-2.0
// Čo obrazovky nápadov sledujú. Volať len pri vzniku komponentu.

import { type Napad, naPrezretie, odNajnovsieho, pasmoZariadenia, posledneTyzdenne, spomienka, type UkazaneSpomienky } from '@poznamkovnik/jadro'
import { jadro } from '../../lib/app.svelte'
import { denSuboru } from '../../lib/cas'
import { sleduj } from '../../lib/sleduj.svelte'

/** Do ktorého týždenného prezretia človek povedal „Teraz nie“ (hranica, ms). */
export const KLUC_PREZRETIA = 'm9.prezretie'
export const KLUC_SPOMIENOK = 'm9.spomienky'

export interface Spomienky {
  readonly ukazane: UkazaneSpomienky
  /** Deň, v ktorom ju človek zavrel. */
  readonly zavrete?: string
}
export const ZIADNE: Spomienky = { ukazane: {} }

/** Moje nápady od najnovšieho. */
export function sledujNapady(zapnute = true) {
  const napady = sleduj<readonly Napad[]>(() => (zapnute ? jadro().sukromny?.napady.vsetky : undefined))
  const zoradene = $derived((napady.hodnota ?? []).toSorted(odNajnovsieho))
  return {
    get vsetky() {
      return zoradene
    },
    get nacitane() {
      return napady.nacitane
    },
  }
}
export type SledovaneNapady = ReturnType<typeof sledujNapady>

/** Nové nápady, ktoré čakajú na týždenné prezretie; prázdne aj vtedy, keď ho človek na tento týždeň odložil. */
export function sledujPrezretie(napady: SledovaneNapady, teraz: () => number) {
  const ucet = sleduj(() => jadro().nastavenia.ucet)
  const odlozene = sleduj(() => jadro().nastavenia.zariadenie<number>(KLUC_PREZRETIA, 0))
  const hranica = $derived(ucet.hodnota ? posledneTyzdenne(ucet.hodnota.tyzdenny_prehlad, teraz(), pasmoZariadenia()) : 0)
  const cakaju = $derived(odlozene.nacitane && (odlozene.hodnota ?? 0) < hranica ? naPrezretie(napady.vsetky, hranica) : [])
  return {
    get cakaju() {
      return cakaju
    },
    get hranica() {
      return hranica
    },
    get nacitane() {
      return ucet.nacitane && odlozene.nacitane
    },
  }
}

/** Starší nápad, ktorý sa dnes pripomína. */
export function sledujSpomienku(napady: SledovaneNapady, teraz: () => number) {
  const ucet = sleduj(() => jadro().nastavenia.ucet)
  const pamat = sleduj(() => jadro().nastavenia.zariadenie<Spomienky>(KLUC_SPOMIENOK, ZIADNE))
  const dnes = $derived(denSuboru(new Date(teraz())))
  const napad = $derived(ucet.hodnota?.pamatas_si && pamat.nacitane && pamat.hodnota && pamat.hodnota.zavrete !== dnes ? spomienka(napady.vsetky, pamat.hodnota.ukazane, dnes, teraz()) : undefined)
  return {
    get napad() {
      return napad
    },
    get dnes() {
      return dnes
    },
    get nacitane() {
      return ucet.nacitane && pamat.nacitane
    },
  }
}
