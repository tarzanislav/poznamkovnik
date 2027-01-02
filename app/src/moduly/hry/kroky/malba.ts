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
/** Obrázok v súradniciach kresby (320 × 220), pod ňou alebo nad ňou. */
export interface Podklad {
  readonly src: string
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  /** Viditeľná je len táto časť. */
  readonly vyrez?: string
}
export interface ObsahMalby {
  readonly obrazky: readonly string[]
  /** Postava je dole odrezaná, preto obrázok stojí na spodnom okraji scény. */
  readonly dole?: boolean
  readonly diely?: readonly Diel[]
  readonly znacky: readonly Tvar[]
}
