// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { bunkyVzoru, ciara, jePrazdna, MATERIALY, MENA_VZOROV, miesta, polozVzor, prazdna, rozbal, STRANY, SUMERNOSTI, supis, vypln, vysi, VZORY, ZACIATOK, zbal, zmenStranu } from '../src/moduly/hry/vysivka/mriezka'
import { DUHA, POSLEDNA } from '../src/moduly/hry/tvorive/farby'

describe('Výšivka', () => {
  it('súmernosť dá správny počet stehov a ostane na látke', () => {
    const pocet = { ziadna: 1, zrkadlo: 2, styri: 4, osem: 8, opakuj: 16 }
    for (const s of SUMERNOSTI) {
      expect(miesta(32, 3, 7, s), s).toHaveLength(pocet[s])
      for (const [x, y] of miesta(32, 3, 7, s)) expect(x >= 0 && y >= 0 && x < 32 && y < 32).toBe(true)
    }
    expect(miesta(32, 5, 5, 'osem')).toHaveLength(4)
  })
  it('rýchly ťah nevynechá steh', () => {
    const c = ciara(2, 3, 20, 9)
    expect(c[0]).toEqual([2, 3])
    expect(c.at(-1)).toEqual([20, 9])
    for (let i = 1; i < c.length; i++) expect(Math.max(Math.abs(c[i]![0] - c[i - 1]![0]), Math.abs(c[i]![1] - c[i - 1]![1]))).toBe(1)
  })
  it('výplň ostane v uzavretej ploche', () => {
    const okraj = [...Array(10).keys()].flatMap((i) => [[5 + i, 5], [5 + i, 14], [5, 5 + i], [14, 5 + i]] as const)
    const p = vypln(vysi(prazdna(24), okraj, 3, 'ziadna'), 9, 9, 7, 'ziadna')
    expect(supis(p)).toEqual([[7, 64], [3, 36]])
    expect(vypln(p, 0, 0, 2, 'ziadna').bunky[0]).toBe(2)
  })
  it('vzory sú obdĺžniky, dajú sa položiť a zmestia sa', () => {
    for (const v of MENA_VZOROV) {
      const r: readonly string[] = VZORY[v]
      for (const x of r) expect(x.length, v).toBe(r[0]!.length)
      const p = polozVzor(prazdna(24), v, 12, 12, 1, 'ziadna')
      expect(p.bunky.filter(Boolean).length, v).toBe(bunkyVzoru(v, 12, 12, 1).length)
      expect(p.bunky.every((b) => b <= POSLEDNA)).toBe(true)
      expect(polozVzor(prazdna(24), v, 0, 0, 1, 'opakuj').bunky.length).toBe(576)
    }
  })
  it('zbalené dielo sa rozbalí rovnaké, aj s dúhou', () => {
    for (const n of STRANY) {
      const p = vypln(polozVzor(vysi(prazdna(n), ciara(0, 0, n - 1, 4), DUHA, 'styri'), 'ruza', 12, 12, 9, 'zrkadlo'), 1, n - 1, 20, 'ziadna')
      const r = rozbal(JSON.parse(JSON.stringify(zbal(p, { ...ZACIATOK, material: 'koralky', noc: true }))))
      expect([...r.praca.bunky]).toEqual([...p.bunky])
      expect(r.nastavenie.material).toBe('koralky')
    }
  })
  it('poškodené uloženie dá prázdnu látku', () => {
    for (const x of [null, 5, 'abc', { strana: 1000, stehy: 'zz.zz' }, { strana: 24, stehy: 'x' }, { stehy: '-5.1 a.zzz', nastavenie: { farba: 'x', material: 1 } }]) {
      const r = rozbal(x)
      expect(jePrazdna(r.praca)).toBe(true)
      expect(MATERIALY).toContain(r.nastavenie.material)
    }
  })
  it('zmena veľkosti nechá dielo v strede', () => {
    const p = polozVzor(prazdna(24), 'srdce', 12, 12, 1, 'ziadna')
    expect(supis(zmenStranu(p, 48))).toEqual(supis(p))
    expect([...zmenStranu(zmenStranu(p, 48), 24).bunky]).toEqual([...p.bunky])
  })
})
