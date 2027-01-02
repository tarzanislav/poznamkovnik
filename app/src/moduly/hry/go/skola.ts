// SPDX-License-Identifier: MPL-2.0
// Prvé kroky v Go: tri malé úlohy na jeden ťah. Texty sú v go.skola.

import type { Farba, KamenGo } from './logika'

export interface UlohaGo {
  /** Kľúč textov. */
  readonly id: 'chyt' | 'zachran' | 'obklic'
  readonly n: number
  readonly cierne: readonly number[]
  readonly biele: readonly number[]
  readonly riesenie: number
}
export const ULOHY: readonly UlohaGo[] = [
  // Biely v strede má jedinú voľnosť dole.
  { id: 'chyt', n: 5, cierne: [7, 11, 13], biele: [12], riesenie: 17 },
  // Čierny v strede má jedinú voľnosť dole, druhý kameň mu dá ďalšie tri.
  { id: 'zachran', n: 5, cierne: [12, 20], biele: [7, 11, 13], riesenie: 17 },
  // V múre okolo rohu chýba jeden kameň.
  { id: 'obklic', n: 5, cierne: [2, 7, 12, 15], biele: [3, 8, 13, 18, 22], riesenie: 16 },
]
export const kameneUlohy = (u: UlohaGo): KamenGo[] => [...u.cierne.map((p) => [p, 1] as const), ...u.biele.map((p) => [p, 2] as const)].map(([pole, f], i) => ({ id: -1 - i, pole, f: f as Farba }))
