// SPDX-License-Identifier: MPL-2.0
// Tvar súboru obsah/objavy/obj-historik-<jazyk>.json.

import type { Otazka } from '../objavy/kviz'

export interface Popis {
  readonly nazov: string
  readonly text: string
}
type Podla<T> = Readonly<Record<string, T>>
export interface ObsahHistorika {
  readonly zastavky: Podla<{ readonly nazov: string; readonly kedy: string; readonly veci: Podla<Popis> }>
  readonly udalosti: Podla<Popis>
  readonly vyjavy: Podla<{ readonly nazov: string; readonly veci: Podla<Popis> }>
  readonly kviz: readonly Otazka[]
}
