// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { hned } from '../src/moduly/hry/hladanie'
import { daSaVyhrat, jeCista, jeVolna, KARIET, najdiKrok, niecoIde, odober, platny, rozdaj, sila, smieOdobrat, type StavPyramidy, volne, ZAKRYVAJU, zoZasoby } from '../src/moduly/hry/pyramida/logika'

/** Pyramída, v ktorej ostalo len pár kariet: poradie v pyramíde → karta. */
const stav = (ostalo: Readonly<Record<number, number>>, zasoba: number[] = [], odpad: number[] = []): StavPyramidy => {
  const pouzite = new Set([...Object.values(ostalo), ...zasoba, ...odpad])
  return { pyramida: Array.from({ length: KARIET }, (_, i) => ostalo[i] ?? null), zasoba, odpad, odlozene: Array.from({ length: 52 }, (_, i) => i).filter((k) => !pouzite.has(k)), tahy: 0 }
}

describe('pyramída', () => {
  it('rozdá 28 kariet a 24 do zásoby, voľný je len spodný rad', () => {
    const s = rozdaj(1)
    expect([s.pyramida.length, s.zasoba.length, platny(s)]).toEqual([28, 24, true])
    expect(s.pyramida.flatMap((_, n) => (jeVolna(s, n) ? [n] : []))).toEqual([21, 22, 23, 24, 25, 26, 27])
    expect([ZAKRYVAJU[0], ZAKRYVAJU[2], ZAKRYVAJU[20]]).toEqual([[1, 2], [4, 5], [26, 27]])
  })
  it('odoberá dvojice so súčtom 13 a kráľa samého, zakrytú kartu nie', () => {
    // Eso (0), dáma (11), kráľ (12), druhá dáma pod nimi zakrytá.
    const s = stav({ 15: 24, 21: 0, 22: 11, 27: 12 })
    expect(smieOdobrat(s, [0, 11])).toBe(true)
    expect(smieOdobrat(s, [0, 24])).toBe(false)
    expect(smieOdobrat(s, [12])).toBe(true)
    expect(smieOdobrat(s, [0])).toBe(false)
    expect(smieOdobrat(s, [0, 0])).toBe(false)
    expect(smieOdobrat(s, [12, 0])).toBe(false)
    const po = odober(s, [0, 11])
    expect([volne(po), po.tahy]).toEqual([[24, 12], 1])
  })
  it('zásoba sa otáča po jednej a obráti sa v tom istom poradí', () => {
    let s = stav({ 0: 0 }, [1, 2, 3])
    for (let i = 0; i < 3; i++) s = zoZasoby(s)!
    expect([s.odpad, s.zasoba]).toEqual([[3, 2, 1], []])
    expect(zoZasoby(s)!.zasoba).toEqual([1, 2, 3])
    expect(zoZasoby(stav({ 0: 0 }, [], [5]))).toBeUndefined()
  })
  it('riešič spozná zablokovanú pyramídu a poradí krok k výhre', () => {
    // Dáma leží na jedinom ese, iné eso už nie je.
    expect(daSaVyhrat(stav({ 15: 0, 21: 11 }))).toBe(false)
    expect(daSaVyhrat(stav({ 15: 0, 21: 11 }, [13, 24]))).toBe(true)
    expect(hned(najdiKrok(stav({ 15: 0, 21: 11 }))).krok).toBeUndefined()
    expect(hned(najdiKrok(stav({ 15: 0, 21: 11 }, [24], [13]))).krok).toEqual([11, 13])
    expect(hned(najdiKrok(stav({ 15: 0, 21: 11 }, [13, 24]))).krok).toBe('zasoba')
    expect(niecoIde(stav({ 21: 0 }, [5]))).toBeUndefined()
  })
  it('každé rozdanie sa dá vyhrať, podľa pomoci až do konca, a rozdá sa rýchlo', () => {
    const od = performance.now()
    const rozdania = Array.from({ length: 40 }, (_, z) => rozdaj(z * 7919 + 3))
    expect((performance.now() - od) / 40).toBeLessThan(120)
    for (const r of rozdania.slice(0, 12)) {
      let s = r
      for (let i = 0; i < 600 && !jeCista(s); i++) {
        const { krok } = hned(najdiKrok(s))
        expect(krok).toBeDefined()
        if (krok === 'zasoba') s = zoZasoby(s)!
        else {
          expect(smieOdobrat(s, krok!)).toBe(true)
          s = odober(s, krok!)
        }
      }
      expect([jeCista(s), platny(s)]).toEqual([true, true])
    }
  }, 30000)
  it('cudzí záznam sa odmietne', () => {
    const s = rozdaj(5)
    for (const x of [null, {}, 4, { ...s, zasoba: [] }, { ...s, pyramida: [null, ...s.pyramida.slice(1)], odlozene: [s.pyramida[0]] }]) expect(platny(x)).toBe(false)
    expect([sila(0), sila(12)]).toEqual([1, 13])
  })
})
