// SPDX-License-Identifier: MPL-2.0
// Tvar obsahu v obsah/objavy/obj-robot-<jazyk>.json.

import type { Otazka } from '../objavy/kviz'
import type { Karta } from './postup'
import type { KodChyby } from './python'
import type { Pojem } from './urovne'

export interface ObsahRobota {
  readonly pojmy: Readonly<Record<Pojem, { readonly nazov: string; readonly veta: string }>>
  readonly karty: Readonly<Record<Karta, string>>
  readonly ulohy: Readonly<Record<string, { readonly nazov: string; readonly co: string; readonly tip: string }>>
  readonly kod: Readonly<Record<KodChyby, string>>
  readonly jazyky: { readonly uvod: string; readonly zoznam: readonly { readonly id: string; readonly naco: string }[]; readonly zaver: string }
  readonly kviz: readonly Otazka[]
}
/** „Meno {meno} nepoznám“ → „Meno forwrd nepoznám“. */
export const dopln = (veta: string, hodnoty: Readonly<Record<string, string>>): string => veta.replace(/\{(\w+)\}/g, (_, k: string) => hodnoty[k] ?? '')
