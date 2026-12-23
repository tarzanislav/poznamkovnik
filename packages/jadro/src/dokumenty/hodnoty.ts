// SPDX-License-Identifier: MPL-2.0
//
// Čítanie hodnôt neznámeho tvaru. Bez Loro, aby ho nepotrebovalo ani založenie účtu (otvor.ts).

// ───────── Čítanie s predvolenou hodnotou (0001 §7 bod 4) ─────────

export const text = (h: unknown, predvolene = ''): string => (typeof h === 'string' ? h : predvolene)
export const textAleboNic = (h: unknown): string | undefined => (typeof h === 'string' ? h : undefined)
export const cislo = (h: unknown, predvolene = 0): number => (typeof h === 'number' && Number.isFinite(h) ? h : predvolene)
export const cisloAleboNic = (h: unknown): number | undefined => (typeof h === 'number' && Number.isFinite(h) ? h : undefined)
export const anoAleboNic = (h: unknown): boolean | undefined => (typeof h === 'boolean' ? h : undefined)
export const objekt = (h: unknown): Record<string, unknown> =>
  typeof h === 'object' && h !== null && !Array.isArray(h) ? (h as Record<string, unknown>) : {}
export const zoznamTextov = (h: unknown): string[] => (Array.isArray(h) ? h.filter((x) => typeof x === 'string') : [])

/** Vypustí polia bez hodnoty, aby v objektoch rozhrania neboli kľúče s `undefined`. */
export function bezPrazdnych<T extends object>(o: T): T {
  for (const k of Object.keys(o)) if ((o as Record<string, unknown>)[k] === undefined) delete (o as Record<string, unknown>)[k]
  return o
}
