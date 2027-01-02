// SPDX-License-Identifier: MPL-2.0
// Maľovaný obrázok kroku (Malba.svelte). Plocha je 300 × 200.

import type { Tvar } from './tvary'

/** Obrázok na presnom mieste: stred a šírka v bodoch plochy. */
export interface Diel {
  readonly src: string
  readonly x: number
  readonly y: number
  readonly w: number
  readonly uhol?: number
}
export interface ObsahMalby {
  readonly obrazky: readonly string[]
  readonly diely?: readonly Diel[]
  readonly znacky: readonly Tvar[]
}
