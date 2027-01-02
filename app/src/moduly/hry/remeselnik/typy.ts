// SPDX-License-Identifier: MPL-2.0
import type { Otazka } from '../objavy/kviz'
export const REMESLA = ['kovac', 'hrnciar', 'tkac', 'stolar', 'vcelar', 'mlynar', 'rezbar', 'kosikar', 'pekar', 'debnar', 'sklar', 'obuvnik'] as const
export type Remeslo = (typeof REMESLA)[number]

export interface ObsahRemesiel {
  readonly remesla: Readonly<Record<Remeslo, { readonly nazov: string; readonly nastroj: string; readonly text: string }>>
  readonly kviz: readonly Otazka[]
}
