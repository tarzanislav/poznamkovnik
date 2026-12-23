// SPDX-License-Identifier: MPL-2.0
// Čo obrazovky receptov sledujú: recepty zo všetkých priestorov a jedálniček jedného týždňa. Volať len pri vzniku komponentu.

import type { Datum, JedloVPlane, Priestor, Recept } from '@poznamkovnik/jadro'
import { jadro, zoradPriestory } from '../../lib/app.svelte'
import { sleduj, sledujVsetky } from '../../lib/sleduj.svelte'

export const priestorReceptu = (r: Pick<Recept, 'priestor'>): Priestor => jadro().priestor(r.priestor)!

export function sledujRecepty() {
  const priestory = sleduj(() => jadro().priestory)
  const rodina = sleduj(() => jadro().rodina.priestor)
  const vsetky = sledujVsetky<Recept>(() => (priestory.hodnota ?? []).map((p) => p.recepty.vlastne))
  const podlaId = $derived(new Map(vsetky.hodnota.map((r) => [r.id, r])))
  return {
    get priestory() {
      return zoradPriestory(priestory.hodnota)
    },
    get rodina() {
      return rodina.hodnota
    },
    get vsetky() {
      return vsetky.hodnota
    },
    recept: (id: string | undefined) => (id === undefined ? undefined : podlaId.get(id)),
    get nacitane() {
      return priestory.nacitane && rodina.nacitane && vsetky.nacitane
    },
  }
}
export type ZdrojReceptov = ReturnType<typeof sledujRecepty>

export interface DnesneJedlo {
  readonly jedlo: JedloVPlane
  readonly recept: Recept | undefined
  readonly priestor: Priestor
}

/** Jedlá jedného dňa zo spoločného aj z môjho jedálnička (panel na Prehľade). */
export function sledujDen(datum: () => Datum) {
  const recepty = sledujRecepty()
  const jedla = sledujVsetky(() => {
    const den = datum()
    return recepty.priestory.map((p) => p.recepty.tyzden(den))
  })
  /** Jedlo nenesie priestor; spoznáme ho podľa toho, v ktorom týždni je. */
  const dnes = $derived(
    recepty.priestory.flatMap((priestor) =>
      jedla.hodnota.filter((j) => j.datum === datum() && priestor.recepty.tyzden(j.datum).hodnota().includes(j)).map((jedlo): DnesneJedlo => ({ jedlo, recept: recepty.recept(jedlo.recept), priestor })),
    ),
  )
  return {
    get jedla() {
      return dnes
    },
    get nacitane() {
      return recepty.nacitane && jedla.nacitane
    },
  }
}
