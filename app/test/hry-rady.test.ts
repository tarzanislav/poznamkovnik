// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { type Farba, najdiTah, Rady, type Uroven } from '../src/moduly/hry/doska/rady'
import { hned } from '../src/moduly/hry/hladanie'
import { nahodaZo } from '../src/moduly/hry/nahoda'

const papier = () => new Rady(15, 15, 5, false)
const stena = () => new Rady(7, 6, 4, true)
const poloz = (h: Rady, f: Farba, ...pole: number[]) => (pole.forEach((p) => h.poloz(p, f)), h)
const tah = (h: Rady, f: Farba, u: Uroven = 'tazka', krokov = 3000) => hned(najdiTah(h, f, u, nahodaZo(2)), krokov)

describe('koľko v rade', () => {
  it('výhra vo všetkých smeroch, cez okraj nie', () => {
    for (const rad of [[0, 1, 2, 3, 4], [7, 22, 37, 52, 67], [0, 16, 32, 48, 64], [14, 28, 42, 56, 70]]) {
      const h = poloz(papier(), 1, ...rad)
      expect(h.vyhral(1)).toBe(true)
      expect(h.rad()).toEqual(rad)
      expect(h.vyhral(-1)).toBe(false)
    }
    expect(poloz(papier(), 1, 12, 13, 14, 15, 16).vyhral(1)).toBe(false)
    expect(poloz(papier(), 1, 0, 1, 2, 3).vyhral(1)).toBe(false)
  })
  it('vrátenie ťahov vráti aj hodnotu', () => {
    const h = poloz(papier(), 1, 112, 113)
    h.poloz(114, -1)
    const pred = h.hodnota(1)
    for (const p of [97, 98, 111]) h.poloz(p, p % 2 ? 1 : -1)
    for (const p of [111, 98, 97]) h.zober(p)
    expect(h.hodnota(1)).toBe(pred)
    h.zober(114)
    h.zober(113)
    h.zober(112)
    expect(h.hodnota(1)).toBe(0)
  })
  it('kotúčik padá na najnižšie voľné miesto', () => {
    const h = stena()
    expect(h.volne()).toEqual([35, 36, 37, 38, 39, 40, 41])
    h.poloz(38, 1)
    expect(h.dno(3)).toBe(31)
    poloz(h, -1, 31, 24, 17, 10, 3)
    expect(h.dno(3)).toBe(-1)
    expect(h.volne()).toHaveLength(6)
  })
  it('počítač dokončí svoj rad, zastaví súperov a z dvoch trojíc spraví výhru', () => {
    expect([110, 115]).toContain(tah(poloz(poloz(papier(), 1, 111, 112, 113, 114), -1, 96, 97, 98), 1))
    expect(tah(poloz(poloz(papier(), 1, 111, 112, 113, 114), -1, 110, 97, 98), -1)).toBe(115)
    // Otvorená trojica sa musí zastaviť hneď.
    expect([110, 114, 109, 115]).toContain(tah(poloz(poloz(papier(), 1, 111, 112, 113), -1, 20, 40), -1, 'tazka', 6000))
    const h = poloz(poloz(stena(), 1, 37, 38), -1, 30, 31)
    expect([36, 39]).toContain(tah(h, 1))
  })
  it.each([['piškvorky', papier, 200], ['štyri v rade', stena, 42]] as const)('%s: silnejší vyhráva', (_, nova, najviac) => {
    const partia = (a: Uroven, b: Uroven, z: number): number => {
      const [h, r] = [nova(), nahodaZo(z)]
      for (let i = 0; i < najviac && h.volne().length > 0; i++) {
        const f = i % 2 ? -1 : 1
        const kopia = nova()
        h.d.forEach((x, q) => x && kopia.poloz(q, x as Farba))
        const p = hned(najdiTah(kopia, f, f === 1 ? a : b, r), 700)
        expect(h.volne()).toContain(p)
        h.poloz(p, f)
        if (h.vyhral(f)) return f
      }
      return 0
    }
    const suma = (a: Uroven, b: Uroven) => [1, 2, 3, 4].reduce((n, z) => n + partia(a, b, z) - partia(b, a, z + 10), 0)
    expect(suma('stredna', 'lahka')).toBeGreaterThan(4)
    expect(suma('tazka', 'stredna')).toBeGreaterThan(2)
  }, 60000)
})
