// SPDX-License-Identifier: MPL-2.0
import type { Otazka } from '../objavy/kviz'
import type { Oblak } from './mraky'
import type { Jav } from './pocasie'

interface Vec {
  readonly nazov: string
  readonly text: string
}
export interface Situacia {
  readonly id: string
  readonly oblak: Oblak
  /** Tlak klesá, drží sa alebo stúpa. */
  readonly tlak: -1 | 0 | 1
  readonly znaky: string
  /** Prvá možnosť je správna. */
  readonly moznosti: readonly [string, string, string]
  readonly preco: string
}
export interface ObsahMeteorologa {
  readonly javy: Readonly<Record<Jav, Vec & { readonly uloha: string; readonly rada: string }>>
  readonly oblaky: Readonly<Record<Oblak, Vec & { readonly ludovo: string }>>
  readonly situacie: readonly Situacia[]
  readonly burka: readonly string[]
  readonly kviz: readonly Otazka[]
}
