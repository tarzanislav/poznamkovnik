// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { sPoctom } from '../src/texty/mnozne'
import { cs } from '../src/texty/cs'
import { sk } from '../src/texty/sk'
import { ODDELENIA } from '../src/moduly/nakupy/slovnik'

type Strom = { readonly [k: string]: unknown }

function listy(strom: Strom, cesta = ''): Map<string, unknown> {
  const v = new Map<string, unknown>()
  for (const [k, h] of Object.entries(strom)) {
    const kde = cesta ? `${cesta}.${k}` : k
    if (typeof h === 'object' && h !== null && !Array.isArray(h)) for (const [a, b] of listy(h as Strom, kde)) v.set(a, b)
    else v.set(kde, h)
  }
  return v
}

const A = listy(sk)
const B = listy(cs)
/** Texty, ktoré sú v oboch jazykoch naozaj rovnaké, sa tu nevypisujú; stráži sa len ich počet. */
const text = (h: unknown): string => {
  if (typeof h === 'function') return String((h as (...a: unknown[]) => unknown)(3, '1. 1. 2026'))
  return Array.isArray(h) ? h.join('\n') : String(h)
}

describe('preklady', () => {
  it('čeština má presne tie isté texty ako slovenčina', () => {
    expect([...B.keys()].sort()).toEqual([...A.keys()].sort())
    for (const [k, h] of A) expect(typeof B.get(k), k).toBe(typeof h)
  })
  it('žiadny text nie je prázdny a postupy majú rovnaký počet krokov', () => {
    for (const strom of [A, B]) for (const [k, h] of strom) expect(text(h).trim(), k).not.toBe('')
    for (const [k, h] of A) if (Array.isArray(h)) expect((B.get(k) as string[]).length, k).toBe(h.length)
  })
  it('v češtine neostali slovenské písmená a naopak', () => {
    const vynimky = new Set(['nazovJazyka'])
    for (const [k, h] of B) if (!vynimky.has(k)) expect(text(h).replace(/Poznámkovník\w*/g, ''), k).not.toMatch(/[ľĺŕôäĽĹŔÔÄ]|\b(alebo|ktor|sa|nie je|že by)\b/)
    for (const [k, h] of A) if (!vynimky.has(k)) expect(text(h), k).not.toMatch(/[ěřůĚŘŮ]/)
  })
  it('nepoužíva odborné slová ani vykanie', () => {
    const zakazane = /synchroniz|kryptogra|autentif|token|cache|klient|databáz|end-to-end|(?<!\p{L})(vaš|vám(?!\p{L})|vas(?!\p{L}))|kliknite|zadajte/iu
    for (const strom of [A, B]) for (const [k, h] of strom) expect(text(h), k).not.toMatch(zakazane)
  })
  it('každé oddelenie má názov v oboch jazykoch', () => {
    for (const id of ODDELENIA) {
      expect(sk.nakupy.kategorie[id]).toBeTruthy()
      expect(cs.nakupy.kategorie[id]).toBeTruthy()
    }
  })
  it('počty', () => {
    expect([0, 1, 2, 4, 5, 21, 22].map((n) => sPoctom(n, 'vec', 'veci', 'vecí'))).toEqual(['0 vecí', '1 vec', '2 veci', '4 veci', '5 vecí', '21 vecí', '22 vecí'])
    expect(sk.sync.caka(3)).toBe('3 zmeny čakajú na odoslanie')
    expect(cs.sync.caka(1)).toBe('1 změna čeká na odeslání')
  })
})
