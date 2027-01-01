// SPDX-License-Identifier: MPL-2.0
// Sedmové karty: 32 listov ako čísla farba × 8 + hodnota.

export const [SRDCE, GULA, ZALUD, ZELEN] = [0, 1, 2, 3] as const
export const [SEDMA, OSMA, DEVIATKA, DESIATKA, DOLNIK, HORNIK, KRAL, ESO] = [0, 1, 2, 3, 4, 5, 6, 7] as const
export const farba = (k: number): number => k >> 3
export const hodnota = (k: number): number => k & 7
export const karta = (f: number, h: number): number => f * 8 + h
export const BALIK: readonly number[] = Array.from({ length: 32 }, (_, i) => i)
/** Ruka zoradená podľa farieb. */
export const zorad = (r: readonly number[]): number[] => [...r].sort((a, b) => a - b)
