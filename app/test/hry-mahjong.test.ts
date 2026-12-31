// SPDX-License-Identifier: MPL-2.0
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { dvojice, dvojiceObrazkov, jeVolny, type Kamen, miesta, novaStavba, platny, premiesaj, rozober, STAVBY, volne } from '../src/moduly/hry/mahjong/logika'
import { OBRAZKY_KAMENOV } from '../src/moduly/hry/mahjong/obrazky'
import { nahodaZo } from '../src/moduly/hry/nahoda'

/** Rozoberie stavbu podľa poradia, v akom vznikla; to je dôkaz, že riešenie má. */
function dohra(kamene: readonly Kamen[]): boolean {
  let ostava = [...kamene]
  for (let i = 0; i < kamene.length; i += 2) {
    const [a, b] = [kamene[i]!, kamene[i + 1]!]
    if (a.obraz !== b.obraz || !jeVolny(a, ostava) || !jeVolny(b, ostava)) return false
    ostava = ostava.filter((k) => k !== a && k !== b)
  }
  return ostava.length === 0
}

describe('mahjong', () => {
  it.each(STAVBY)('%s: kamene sa neprekrývajú, vyššie ležia na nižších a je ich párny počet', (s) => {
    const m = miesta(s)
    expect(m.length % 2).toBe(0)
    expect(m.length).toBeGreaterThanOrEqual(56)
    expect(Math.max(...m.map((k) => k.x))).toBeLessThanOrEqual(12)
    expect(Math.max(...m.map((k) => k.y))).toBeLessThanOrEqual(14)
    for (const [i, a] of m.entries()) {
      for (const b of m.slice(i + 1)) expect(a.z === b.z && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2, JSON.stringify([a, b])).toBe(false)
      // Celý spodok kameňa musí byť podopretý.
      if (a.z > 0) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) expect(m.some((b) => b.z === a.z - 1 && [0, 1].includes(a.x + dx - b.x) && [0, 1].includes(a.y + dy - b.y)), JSON.stringify(a)).toBe(true)
    }
  })
  it.each(STAVBY)('%s: každá nová hra sa dá dohrať', (s) => {
    for (let z = 0; z < 25; z++) {
      const k = novaStavba(s, OBRAZKY_KAMENOV.length, nahodaZo(z))
      expect(k).toHaveLength(miesta(s).length)
      expect(dohra(k), `zárodok ${z}`).toBe(true)
      expect(dvojice(k).length).toBeGreaterThan(0)
      for (const { obraz } of k) expect(k.filter((x) => x.obraz === obraz).length % 2).toBe(0)
    }
  })
  it('aj po miešaní uprostred hry sa dá dohrať a nestratí sa žiadny obrázok', () => {
    for (let z = 0; z < 20; z++) {
      const r = nahodaZo(z)
      let k: Kamen[] = novaStavba('hrad', OBRAZKY_KAMENOV.length, r)
      // Hrá sa naslepo, kým sa dá, alebo po polovicu.
      for (let i = 0; i < 25; i++) {
        const [d] = dvojice(k)
        if (d) k = k.filter((x) => !d.includes(x))
      }
      const po = premiesaj(k, 'hrad', r)
      expect(dohra(po)).toBe(true)
      expect(po.map((x) => x.obraz).sort()).toEqual(k.map((x) => x.obraz).sort())
    }
  })
  it('dva kamene na sebe sa na mieste rozobrať nedajú, miešanie ich rozloží', () => {
    const naSebe: Kamen[] = [{ x: 0, y: 0, z: 0, obraz: 3 }, { x: 0, y: 0, z: 1, obraz: 3 }]
    expect(rozober(naSebe, nahodaZo(1))).toBeUndefined()
    const po = premiesaj(naSebe, 'kvet', nahodaZo(1))
    expect(volne(po)).toHaveLength(2)
  })
  it('voľný je kameň, na ktorom nič neleží a má jednu stranu voľnú', () => {
    const rad = [0, 2, 4].map((x) => ({ x, y: 0, z: 0 }))
    expect(rad.map((k) => jeVolny(k, rad))).toEqual([true, false, true])
    const navrchu = { x: 1, y: 0, z: 1 }
    expect([...rad, navrchu].map((k) => jeVolny(k, [...rad, navrchu]))).toEqual([false, false, true, true])
    // Sused posunutý o pol kameňa tiež zavadzia.
    expect(jeVolny({ x: 2, y: 1, z: 0 }, [{ x: 0, y: 0, z: 0 }, { x: 4, y: 2, z: 0 }])).toBe(false)
  })
  it('36 rôznych obrázkov, ktoré máme, a každý sa v hre najprv ukáže raz', () => {
    expect(new Set(OBRAZKY_KAMENOV).size).toBe(36)
    for (const o of OBRAZKY_KAMENOV) expect(existsSync(join(import.meta.dirname, `../src/obrazky/${o}.webp`)), o).toBe(true)
    expect(new Set(dvojiceObrazkov(36, 36, nahodaZo(2))).size).toBe(36)
  })
  it('uloženú hru spozná, poškodenú odmietne', () => {
    const k = novaStavba('srdce', 36, nahodaZo(4))
    const stav = { stavba: 'srdce', kamene: k, vzate: [] }
    expect(platny(JSON.parse(JSON.stringify(stav)), 36)).toBe(true)
    for (const x of [null, {}, { ...stav, stavba: 'x' }, { ...stav, kamene: k.slice(1) }, { ...stav, kamene: [{ ...k[0], obraz: 40 }, k[1]] }]) expect(platny(x, 36)).toBe(false)
  })
})
