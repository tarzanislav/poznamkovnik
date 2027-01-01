// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { hotovo, kamPomoct, nadvazuje, navrhni, novePotrubie, otoc, otocDielik, platny, pocetRieseni, pomoz, ramien, uvaz, VELKOSTI, type VelkostPotrubia, zaplav } from '../src/moduly/hry/potrubie/logika'
import { nahodaZo } from '../src/moduly/hry/nahoda'

const VSETKY = Object.keys(VELKOSTI) as VelkostPotrubia[]

describe('potrubie', () => {
  it('štyri otočenia vrátia dielik na začiatok', () => {
    expect(otoc(1)).toBe(2)
    expect(otoc(8)).toBe(1)
    expect(otoc(1, -1)).toBe(8)
    for (let d = 1; d < 16; d++) expect(otoc(otoc(otoc(otoc(d))))).toBe(d)
  })
  it('voda tečie len cez ramená, ktoré na seba nadväzujú', () => {
    // studňa → rovný → koniec; tretí je otočený preč
    expect(zaplav(3, 1, [2, 10, 8], 0)).toEqual({ hlbka: [0, 1, 2], odkial: [-1, 3, 3], kolko: 3 })
    expect(zaplav(3, 1, [2, 10, 2], 0).kolko).toBe(2)
    expect(nadvazuje(3, 1, [2, 10, 2], 1, 1)).toBe(false)
    expect(nadvazuje(3, 1, [2, 10, 8], 1, 1)).toBe(true)
  })
  it.each(VSETKY)('%s: strom cez celú záhradu s jediným riešením, ktoré určí samotná úvaha', (v) => {
    for (let z = 1; z <= 12; z++) {
      const s = novePotrubie(v, z % 2 === 0, nahodaZo(z * 17))
      const n = s.w * s.h
      expect(zaplav(s.w, s.h, s.riesenie, s.zdroj).kolko).toBe(n)
      // Strom má o jednu rúru menej než políčok, kruh v ňom nie je.
      expect(s.riesenie.reduce((a, d) => a + ramien(d), 0)).toBe(2 * (n - 1))
      expect(s.riesenie.every((d) => ramien(d) <= 3)).toBe(true)
      expect(uvaz(s.w, s.h, s.teraz).map((m) => m[0])).toEqual(s.riesenie)
      expect(ramien(s.riesenie[s.zdroj]!)).toBeGreaterThan(1)
      expect(hotovo(s)).toBe(false)
    }
  })
  it('jediné riešenie potvrdí aj úplné prehľadanie', () => {
    for (let z = 1; z <= 15; z++) expect(pocetRieseni(5, 6, navrhni(5, 6, nahodaZo(z)))).toBe(1)
    for (let z = 1; z <= 4; z++) expect(pocetRieseni(6, 7, navrhni(6, 7, nahodaZo(z)))).toBe(1)
    // Záhrada, ktorá sa dá pospájať dvoma spôsobmi: prehľadanie nájde obe a úvaha prizná, že nevie.
    const dvojaka = [4, 6, 10, 12, 4, 3, 13, 4, 7, 9, 4, 1, 7, 11, 12, 5, 2, 11, 12, 5, 3, 10, 10, 9, 1]
    expect(pocetRieseni(5, 5, dvojaka, 9)).toBe(2)
    expect(uvaz(5, 5, dvojaka).some((m) => m.length > 1)).toBe(true)
  })
  it('otáčaním na správne miesto sa dôjde k oslave a pevný dielik sa neotočí', () => {
    let s = novePotrubie('mala', false, nahodaZo(4))
    const i = kamPomoct(s)!
    s = pomoz(s, i)
    expect(s.teraz[i]).toBe(s.riesenie[i])
    expect(otocDielik(s, i)).toBe(s)
    for (let j = 0; j < s.teraz.length; j++) while (s.teraz[j] !== s.riesenie[j]) s = otocDielik(s, j)
    expect(hotovo(s)).toBe(true)
    expect(kamPomoct(s)).toBeUndefined()
  })
  it('samá pomoc vedie až do konca', () => {
    let s = novePotrubie('velka', true, nahodaZo(9))
    for (let i = kamPomoct(s); i !== undefined; i = kamPomoct(s)) s = pomoz(s, i)
    expect(hotovo(s)).toBe(true)
  })
  it('uloženú hru spozná, poškodenú odmietne', () => {
    const s = novePotrubie('stredna', false, nahodaZo(2))
    expect(platny(JSON.parse(JSON.stringify(s)))).toBe(true)
    for (const x of [null, {}, { ...s, w: 5 }, { ...s, teraz: s.teraz.slice(1) }, { ...s, teraz: s.teraz.with(0, 15) }, { ...s, riesenie: s.teraz }, { ...s, zdroj: -1 }, { ...s, pevne: 3 }]) expect(platny(x)).toBe(false)
  })
})
