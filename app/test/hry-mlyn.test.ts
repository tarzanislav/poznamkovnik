// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { hned } from '../src/moduly/hry/hladanie'
import { BODY, type Farba, MLYNY, najdiTah, naDoske, naZobratie, type Pozicia, prehraj, skace, SUSEDIA, tahy, TICHYCH, type Uroven, urob, vMlyne, zaciatok, type Zapis } from '../src/moduly/hry/mlyn/logika'
import { nahodaZo } from '../src/moduly/hry/nahoda'

const pozicia = (svetle: number[], tmave: number[], f: Farba = 1, ruka: [number, number] = [0, 0]): Pozicia => {
  const d = new Int8Array(24)
  for (const p of svetle) d[p] = 1
  for (const p of tmave) d[p] = -1
  return { d, ruka, f }
}
const zapis = (x: Pozicia) => tahy(x).map((t) => `${t.z}-${t.na}-${t.berie}`).sort()

describe('mlyn', () => {
  it('doska má 24 bodov, 16 mlynov, 32 čiar a mlyny ležia na čiarach', () => {
    expect([BODY.length, new Set(BODY.map(String)).size, MLYNY.length, SUSEDIA.flat().length / 2]).toEqual([24, 24, 16, 32])
    for (const [a, b, c] of MLYNY) {
      const [x, y] = [[a, b, c].map((p) => BODY[p]![0]), [a, b, c].map((p) => BODY[p]![1])]
      expect(new Set(x).size === 1 || new Set(y).size === 1).toBe(true)
    }
    expect([...SUSEDIA[4]!].sort((p, q) => p - q)).toEqual([1, 3, 5, 7])
    expect(SUSEDIA.every((s, p) => s.every((q) => SUSEDIA[q]!.includes(p)))).toBe(true)
  })
  it('kladie sa na ktorýkoľvek voľný bod a mlyn berie kameň', () => {
    expect(tahy(zaciatok())).toHaveLength(24)
    const x = pozicia([0, 1], [9, 10], 1, [7, 7])
    expect(tahy(x).filter((t) => t.na === 2).map((t) => t.berie)).toEqual([9, 10])
    expect(tahy(x).filter((t) => t.berie < 0)).toHaveLength(19)
    const po = urob(x, { z: -1, na: 2, berie: 9 })
    expect([naDoske(po.d, 1), naDoske(po.d, -1), po.ruka, po.f]).toEqual([3, 1, [6, 7], -1])
    expect(vMlyne(po.d, 1, 1)).toBe(true)
  })
  it('berie sa kameň mimo mlyna; keď sú v mlynoch všetky, ktorýkoľvek', () => {
    expect(naZobratie(pozicia([], [0, 1, 2, 10]).d, -1)).toEqual([10])
    expect(naZobratie(pozicia([], [0, 1, 2]).d, -1)).toEqual([0, 1, 2])
  })
  it('posúva sa po čiare, pri troch kameňoch sa skáče', () => {
    expect(zapis(pozicia([0, 7, 13, 22], [1, 8, 20, 23]))).toEqual(['0-9--1', '13-12--1', '13-14--1', '13-5--1', '22-19--1', '22-21--1', '7-4--1', '7-6--1'].sort())
    const tri = pozicia([0, 7, 13], [1, 8, 20, 23])
    expect(skace(tri)).toBe(true)
    expect(tahy(tri)).toHaveLength(3 * 17)
  })
  it('kto má dva kamene alebo nemôže ťahať, prehral', () => {
    expect(tahy(pozicia([0, 7], [1, 8, 20]))).toEqual([])
    expect(tahy(pozicia([0, 2, 21, 23], [1, 9, 14, 22]))).toEqual([])
    // Svetlý spraví mlyny 0-1-2 a súperovi, čo už nemá v ruke nič, ostane málo: partia sa dohrá pravidlami.
    expect(prehraj([[-1, 0, -1], [-1, 9, -1], [-1, 1, -1], [-1, 10, -1], [-1, 2, 9]])?.kamene.filter((k) => k.prec).map((k) => k.pole)).toEqual([9])
  })
  it('zlý záznam sa odmietne', () => {
    expect(prehraj([[-1, 0, -1], [-1, 0, -1]])).toBeUndefined()
    expect(prehraj([[-1, 0, 5]])).toBeUndefined()
    expect(prehraj([5 as unknown as Zapis])).toBeUndefined()
    expect(prehraj([])?.mozne).toHaveLength(24)
  })
  it('trikrát tá istá pozícia je remíza', () => {
    // Bez mlynov: svetlý a tmavý potom chodia sem a späť.
    const kladie = [0, 1, 2, 9, 4, 3, 10, 5, 7, 12, 14, 13, 16, 17, 15, 19, 20, 18].map((p): Zapis => [-1, p, -1])
    let p = prehraj(kladie)
    expect(p).toBeDefined()
    const cesty = [...kladie]
    const tam = p!.mozne.find((t) => t.berie < 0)!
    cesty.push([tam.z, tam.na, -1])
    p = prehraj(cesty)!
    const jeho = p.mozne.find((t) => t.berie < 0 && t.na !== tam.z)!
    cesty.push([jeho.z, jeho.na, -1], [tam.na, tam.z, -1], [jeho.na, jeho.z, -1])
    for (let i = 0; i < 2 && !prehraj(cesty)!.koniec; i++) cesty.push([tam.z, tam.na, -1], [jeho.z, jeho.na, -1], [tam.na, tam.z, -1], ...(i === 0 ? [[jeho.na, jeho.z, -1] as Zapis] : []))
    expect(cesty.length).toBeLessThan(18 + TICHYCH)
    const koniec = cesty.map((_, i) => prehraj(cesty.slice(0, i + 1))?.koniec).find(Boolean)
    expect(koniec).toBe('opakovanie')
  })
  it('počítač: všetky úrovne ťahajú podľa pravidiel a silnejší vyhráva', () => {
    const partia = (a: Uroven, b: Uroven, z: number): number => {
      const r = nahodaZo(z)
      const zapisy: Zapis[] = []
      for (let i = 0; i < 160; i++) {
        const p = prehraj(zapisy)!
        expect(p).toBeDefined()
        if (p.koniec) return p.koniec === 'malo' || p.koniec === 'bezTahu' ? -p.x.f : 0
        const t = hned(najdiTah(p.x, p.x.f === 1 ? a : b, r), 2500)
        zapisy.push([t.z, t.na, t.berie])
      }
      const { x } = prehraj(zapisy)!
      return Math.sign(naDoske(x.d, 1) - naDoske(x.d, -1))
    }
    const suma = (a: Uroven, b: Uroven) => [1, 2, 3].reduce((n, z) => n + partia(a, b, z) - partia(b, a, z + 10), 0)
    expect(suma('stredna', 'lahka')).toBeGreaterThan(3)
    expect(suma('tazka', 'lahka')).toBeGreaterThan(3)
    expect(suma('tazka', 'stredna')).toBeGreaterThan(0)
  }, 60000)
  it('mlyn na jeden ťah počítač nevynechá ani nenechá súperovi', () => {
    const x = pozicia([0, 1], [3, 4], 1, [7, 7])
    for (const u of ['stredna', 'tazka'] as const) expect(hned(najdiTah(x, u, nahodaZo(4)), 400)).toMatchObject({ na: 2, berie: expect.any(Number) })
    const bran = pozicia([0, 16], [3, 4], 1, [7, 7])
    for (const u of ['stredna', 'tazka'] as const) expect(hned(najdiTah(bran, u, nahodaZo(4)), 400).na).toBe(5)
  })
})
