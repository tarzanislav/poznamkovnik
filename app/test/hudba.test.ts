// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { DOB, dlzkaKroku, jePiesen, jePrazdna, kolkoTaktov, KROKOV, NALADY, nahodna, nastavTon, prazdna, RIADKOV, VRSTVY, vyska, zmazTakt, znie, zopakuj } from '../src/moduly/hry/hudba/logika'
import { wav } from '../src/moduly/hry/hudba/zvuk'
import { nahodaZo } from '../src/moduly/hry/nahoda'

describe('hudba', () => {
  it('tón sa zapne aj vypne a mimo mriežky sa nič nestane', () => {
    const p = nastavTon(prazdna(), 'melodia', 9, 7, true)
    expect(znie(p, 'melodia', 9, 7)).toBe(true)
    expect(znie(p, 'melodia', 9, 6)).toBe(false)
    expect(jePrazdna(nastavTon(p, 'melodia', 9, 7, false))).toBe(true)
    for (const [k, r] of [[-1, 0], [KROKOV, 0], [0, 8], [0, -1]] as const) expect(nastavTon(p, 'melodia', k, r, true)).toBe(p)
    expect(nastavTon(p, 'bicie', 0, RIADKOV.bicie, true)).toBe(p)
    expect(nastavTon(p, 'melodia', 9, 7, true)).toBe(p)
  })
  it('hrá sa po posledný takt, v ktorom niečo je', () => {
    expect(kolkoTaktov(prazdna())).toBe(1)
    expect(kolkoTaktov(nastavTon(prazdna(), 'bicie', DOB * 2, 3, true))).toBe(3)
  })
  it('takt sa zopakuje v ďalšom a zmaže sa len ten jeden', () => {
    const p = nastavTon(nastavTon(prazdna(), 'basa', 3, 2, true), 'melodia', 1, 0, true)
    const q = zopakuj(p, 0)
    expect(znie(q, 'basa', 3 + DOB, 2) && znie(q, 'melodia', 1 + DOB, 0) && znie(q, 'basa', 3, 2)).toBe(true)
    expect(kolkoTaktov(q)).toBe(2)
    expect(zopakuj(q, 3)).toBe(q)
    expect(kolkoTaktov(zmazTakt(q, 1))).toBe(1)
  })
  it('vyšší riadok je vždy vyšší tón a základ veselej nálady je C', () => {
    for (const n of NALADY) for (const v of ['melodia', 'basa'] as const) for (let r = 1; r < RIADKOV[v]; r++) expect(vyska(n, v, r - 1)).toBeGreaterThan(vyska(n, v, r))
    expect(vyska('vesela', 'melodia', 7)).toBeCloseTo(261.63, 1)
    expect(dlzkaKroku(120)).toBe(0.25)
  })
  it('náhodná pesnička má všetky vrstvy, končí na základnom tóne a dá sa uložiť', () => {
    for (let z = 0; z < 60; z++) {
      const p = nahodna(prazdna(), nahodaZo(z))
      expect(jePiesen(JSON.parse(JSON.stringify(p)))).toBe(true)
      for (const v of VRSTVY) expect(p[v].filter(Boolean).length, `${z} ${v}`).toBeGreaterThanOrEqual(7)
      expect(kolkoTaktov(p)).toBe(4)
      expect(p.melodia.findLast((x) => x > 0)).toBe(1 << 7)
    }
  })
  it('pokazená pieseň sa odmietne', () => {
    const p = prazdna()
    for (const zle of [undefined, null, {}, { ...p, v: 2 }, { ...p, tempo: 5 }, { ...p, nastroj: 'trubka' }, { ...p, basa: [1] }, { ...p, bicie: p.bicie.map(() => 16) }, { ...p, melodia: p.melodia.map(() => 0.5) }]) expect(jePiesen(zle)).toBe(false)
  })
  it('súbor WAV má správnu hlavičku a oreže presah', async () => {
    const d = new DataView(await wav(new Float32Array([0, 1, -1, 2]), 32_000).arrayBuffer())
    expect(d.byteLength).toBe(52)
    expect([d.getUint32(0), d.getUint32(8), d.getUint32(24, true), d.getUint32(40, true)]).toEqual([0x52494646, 0x57415645, 32_000, 8])
    expect([44, 46, 48, 50].map((i) => d.getInt16(i, true))).toEqual([0, 32_767, -32_767, 32_767])
  })
})
