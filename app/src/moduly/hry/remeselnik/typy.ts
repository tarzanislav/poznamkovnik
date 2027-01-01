// SPDX-License-Identifier: MPL-2.0
import type { Otazka } from '../objavy/kviz'
import type { Remeslo } from './KresbaNastroja.svelte'

export interface ObsahRemesiel {
  readonly remesla: Readonly<Record<Remeslo, { readonly nazov: string; readonly nastroj: string; readonly text: string }>>
  readonly kviz: readonly Otazka[]
}
