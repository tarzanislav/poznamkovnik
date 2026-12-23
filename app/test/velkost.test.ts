// SPDX-License-Identifier: MPL-2.0
// Skutočnú zostavu meria samo zostavenie (zostavenie/zasuvka.ts) a pri prekročení stropu padne; tu je skúška toho meradla.
import { describe, expect, it } from 'vitest'
import { CASTI, poSieti, prekroceneStropy, velkosti } from '../zostavenie/velkost'

const vstupne = new Set(['assets/index-a.js', 'assets/index-a.css'])
const zostava = (zmena: Record<string, number> = {}) =>
  new Map(Object.entries({ 'assets/index-a.js': 170_000, 'assets/index-a.css': 12_000, 'assets/Editor-b.js': 73_000, 'assets/loro-c.wasm': 986_000, 'assets/pismo-d.woff2': 127_000, 'assets/vychod-e.webp': 49_000, ...zmena }))

describe('strop veľkosti zostavy', () => {
  it('súbor patrí práve jednej časti', () => {
    for (const s of zostava().keys()) expect(CASTI.filter((c) => c.patri(s, vstupne)), s).toHaveLength(1)
  })
  it('bežná zostava prejde, prerastená povie, čo a o koľko', () => {
    expect(prekroceneStropy(velkosti(zostava(), vstupne))).toBeUndefined()
    const v = prekroceneStropy(velkosti(zostava({ 'assets/index-a.js': 260_000 }), vstupne))
    expect(v).toContain('prvá obrazovka (kód a štýly) má 272 kB, strop je 200 kB')
    expect(v).not.toContain('písmo')
  })
  it('text sa počíta stlačený, písmo tak, ako je', () => {
    const text = new TextEncoder().encode('Poznámkovník '.repeat(1000))
    expect(poSieti('assets/a.js', text)).toBeLessThan(200)
    expect(poSieti('assets/a.woff2', text)).toBe(text.length)
  })
  it('strop je blízko skutočnosti, aby niečo strážil', () => {
    for (const c of CASTI) expect(c.strop, c.nazov).toBeGreaterThan(0)
    expect(CASTI[0]!.strop).toBeLessThanOrEqual(200)
  })
})
