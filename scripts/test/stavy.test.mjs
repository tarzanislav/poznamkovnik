// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { porovnajStavy, stavyTestov } from '../kontrola-testov.mjs'

const dokument = readFileSync(new URL('../../docs/testy-jadra.md', import.meta.url), 'utf8')
const vysledky = (...t) => ({ testResults: [{ assertionResults: t.map(([title, status]) => ({ title, status })) }] })
const stavy = (o) => new Map(Object.entries(o))

describe('stavy povinných testov', () => {
  it('skutočný zoznam sa dá prečítať', () => {
    const s = stavyTestov(dokument)
    expect(s.size).toBeGreaterThan(100)
    expect(s.get('V1')).toBe('hotovy')
    expect(s.get('O1')).toBe('hotovy')
    expect(() => stavyTestov(dokument.replace('| caka |', '| mozno |'))).toThrow()
    expect(() => stavyTestov('')).toThrow()
  })
  it('hotový test musí existovať a prejsť; čiastočný ani podobné číslo nestačí', () => {
    const skus = (...t) => porovnajStavy(vysledky(...t), stavy({ S1: 'hotovy', S2: 'caka' })).chyby
    expect(skus(['S1 dve zariadenia', 'passed'])).toEqual([])
    expect(skus()).toHaveLength(1)
    expect(skus(['S10 iný', 'passed'])).toHaveLength(1)
    expect(skus(['S1 (server) časť', 'passed'])).toHaveLength(1)
    expect(skus(['S1 dve zariadenia', 'failed'])).toHaveLength(2)
  })
  it('preskočený test je chyba', () => {
    for (const stav of ['skipped', 'pending', 'todo', 'disabled']) expect(porovnajStavy(vysledky(['x', stav]), new Map()).chyby).toHaveLength(1)
  })
  it('hotový sa nesmie vrátiť na čaká ani zmiznúť', () => {
    const skus = (teraz) => porovnajStavy(vysledky(['S1 a', 'passed']), stavy(teraz), stavy({ S1: 'hotovy', S2: 'caka' })).chyby
    expect(skus({ S1: 'hotovy', S2: 'caka' })).toEqual([])
    expect(skus({ S1: 'caka', S2: 'caka' })).toHaveLength(1)
    expect(skus({ S2: 'caka' })).toHaveLength(1)
    expect(skus({ S1: 'hotovy' })).toHaveLength(1)
  })
})
