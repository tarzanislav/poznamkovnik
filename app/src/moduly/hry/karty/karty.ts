// SPDX-License-Identifier: MPL-2.0
// Francúzske karty ako čísla: kópia × 52 + farba × 13 + hodnota. Hodnota 0 je eso, 10 dolník, 11 dáma, 12 kráľ.

export const SRDCIA = 0
export const KARA = 1
export const KRIZE = 2
export const PIKY = 3
export const farba = (k: number): number => Math.floor(k / 13) % 4
export const hodnota = (k: number): number => k % 13
export const cervena = (k: number): boolean => farba(k) < 2
export const ZNAKY = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const
