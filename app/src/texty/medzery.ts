// SPDX-License-Identifier: MPL-2.0
// Nezlomiteľné medzery sa do textov nepíšu, doplnia sa tu. Riadok sa potom nekončí predložkou „v“ ani číslom bez jednotky.

import type { Jazyk } from './jazyky'

const NBSP = '\u00a0'

/** Jednopísmenové slová sa na koniec riadka nedávajú v slovenčine, češtine a ruštine; číslo a pomlčka platia všade. */
export function nezlom(text: string, jazyk: Jazyk): string {
  // Viac riadkov má len dokument so záchranným kódom; ten ide do súboru a na papier.
  if (text.includes('\n')) return text
  const t = text.replace(/(\d\.?) (?=[\d\p{L}])/gu, `$1${NBSP}`).replace(/ (?=[–—] )/g, NBSP)
  return jazyk === 'en' || jazyk === 'de' ? t : t.replace(/(?<![\p{L}\p{N}])(\p{L}) (?=\S)/gu, `$1${NBSP}`)
}

/** Všetky texty jazyka, aj tie, do ktorých sa niečo dopĺňa. */
export function sNezlomitelnymi<T>(texty: T, jazyk: Jazyk): T {
  const uprav = (h: unknown): unknown => {
    if (typeof h === 'string') return nezlom(h, jazyk)
    if (typeof h === 'function') return (...a: unknown[]) => uprav((h as (...a: unknown[]) => unknown)(...a))
    if (Array.isArray(h)) return h.map(uprav)
    if (typeof h === 'object' && h !== null) return Object.fromEntries(Object.entries(h).map(([k, v]) => [k, uprav(v)]))
    return h
  }
  return uprav(texty) as T
}
