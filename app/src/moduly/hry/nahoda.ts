// SPDX-License-Identifier: MPL-2.0
// Náhoda so zárodkom: ten istý zárodok dá vždy tú istú hru, preto sa dajú pravidlá skúšať.

export type Nahoda = () => number

/** Mulberry32: malý a na hry dosť dobrý. */
export function nahodaZo(zarodok: number): Nahoda {
  let a = zarodok >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const novyZarodok = (): number => crypto.getRandomValues(new Uint32Array(1))[0]!

export const cele = (n: number, r: Nahoda): number => Math.floor(r() * n)

/** Zamiešaná kópia (Fisher a Yates). */
export function zamiesaj<T>(co: readonly T[], r: Nahoda): T[] {
  const v = [...co]
  for (let i = v.length - 1; i > 0; i--) {
    const j = cele(i + 1, r)
    ;[v[i], v[j]] = [v[j]!, v[i]!]
  }
  return v
}
