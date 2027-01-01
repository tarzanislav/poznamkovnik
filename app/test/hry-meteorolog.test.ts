// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { jav, JAVY, type Jav, type Nastavenie, rosnyBod, ULOHY_M, zakladna } from '../src/moduly/hry/meteorolog/pocasie'

const vsetky: Nastavenie[] = []
for (let teplota = -15; teplota <= 35; teplota++) for (let vlhkost = 10; vlhkost <= 100; vlhkost += 2) for (const stupa of [0, 1, 2]) for (const vietor of [0, 1, 2, 3]) for (const noc of [false, true]) vsetky.push({ teplota, vlhkost, stupa, vietor, noc })

describe('Meteorológ: dielňa počasia', () => {
  it('každý jav sa dá urobiť a nie je to hľadanie ihly', () => {
    const pocet = new Map<Jav, number>()
    for (const n of vsetky) pocet.set(jav(n), (pocet.get(jav(n)) ?? 0) + 1)
    for (const j of JAVY) expect((pocet.get(j) ?? 0) / vsetky.length, j).toBeGreaterThan(0.004)
  })
  it('sneh nepadá v teple, búrka nie je v mraze, dúha nie je v noci a hmla sa vo vetre neudrží', () => {
    for (const n of vsetky) {
      const j = jav(n)
      if (j === 'sneh' || j === 'fujavica') expect(n.teplota).toBeLessThanOrEqual(3)
      if (j === 'burka' || j === 'krupy') expect(n.teplota).toBeGreaterThanOrEqual(20)
      if (j === 'duha') expect(n.noc).toBe(false)
      if (j === 'hmla') expect(n.vietor).toBeLessThanOrEqual(1)
      if (j === 'rosa') expect(n.teplota).toBeGreaterThan(0)
      if (j === 'inovat') expect(n.teplota).toBeLessThanOrEqual(0)
      if (n.stupa === 0) expect(['jasno', 'hmla', 'rosa', 'inovat']).toContain(j)
    }
  })
  it('úlohy sa nezačínajú splnené a každý jav okrem jasna má jednu', () => {
    for (const u of ULOHY_M) expect(jav(u.od), u.id).not.toBe(u.id)
    expect(ULOHY_M.map((u) => u.id).sort()).toEqual(JAVY.filter((j) => j !== 'jasno').sort())
  })
  it('rosný bod sedí s tabuľkami a oblaky sú v suchom vzduchu vyššie', () => {
    expect(rosnyBod(20, 50)).toBeCloseTo(9.3, 0)
    expect(rosnyBod(30, 80)).toBeCloseTo(26.2, 0)
    expect(rosnyBod(10, 100)).toBeCloseTo(10, 5)
    expect(zakladna(25, 40)).toBeGreaterThan(zakladna(25, 70))
    expect(zakladna(15, 100)).toBe(0)
  })
})
