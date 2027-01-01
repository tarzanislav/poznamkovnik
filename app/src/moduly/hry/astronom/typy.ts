// SPDX-License-Identifier: MPL-2.0
import type { Otazka } from '../objavy/kviz'
import type { MenoHviezdy, Suhvezdie } from './hviezdy'
import type { Faza, Planeta } from './obloha'

export interface ObsahAstronoma {
  readonly suhvezdia: Readonly<Record<Suhvezdie, { readonly nazov: string; readonly text: string }>>
  readonly hviezdy: Readonly<Partial<Record<MenoHviezdy, { readonly nazov: string; readonly text: string }>>>
  readonly planety: Readonly<Record<Planeta, { readonly nazov: string; readonly text: string; readonly rok: string; readonly den: string }>>
  readonly mesiac: { readonly nazov: string; readonly text: string }
  readonly slnko: { readonly nazov: string; readonly text: string }
  readonly fazy: Readonly<Record<Faza, { readonly nazov: string; readonly text: string }>>
  readonly kviz: readonly Otazka[]
}
/** Koľkokrát viac alebo menej než na Zemi by ukázala váha. */
export const TIAZ: Readonly<Record<Planeta | 'mesiac', number>> = { merkur: 0.38, venusa: 0.91, zem: 1, mars: 0.38, jupiter: 2.4, saturn: 0.92, uran: 0.89, neptun: 1.1, mesiac: 0.17 }
