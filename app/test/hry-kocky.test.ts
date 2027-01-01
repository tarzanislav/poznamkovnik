// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { bodov, hod, hornych, koniec, novaHra, platny, premia, prepni, type Riadok, RIADKY, smieDrzat, smieHodit, smieZapisat, spolu, type StavKociek, vitazi, zapis } from '../src/moduly/hry/kocky/logika'
import { nahodaZo } from '../src/moduly/hry/nahoda'

const sBodmi = (...v: number[]) => RIADKY.map((_, i) => v[i] ?? null)

describe('kocky', () => {
  it('body za každú kombináciu', () => {
    const co: readonly (readonly [number[], Riadok, number])[] = [
      [[1, 1, 3, 4, 6], 'jednotky', 2], [[1, 1, 3, 4, 6], 'dvojky', 0], [[6, 6, 6, 4, 6], 'sestky', 24],
      [[3, 3, 3, 4, 6], 'trojica', 19], [[3, 3, 2, 4, 6], 'trojica', 0], [[5, 5, 5, 5, 1], 'stvorica', 21], [[5, 5, 5, 5, 1], 'trojica', 21], [[5, 5, 5, 2, 1], 'stvorica', 0],
      [[2, 5, 2, 5, 5], 'domcek', 25], [[5, 5, 5, 5, 5], 'domcek', 0], [[2, 2, 5, 5, 6], 'domcek', 0],
      [[4, 1, 3, 2, 2], 'mala', 30], [[6, 3, 5, 4, 1], 'mala', 30], [[1, 2, 3, 5, 6], 'mala', 0], [[2, 3, 4, 5, 6], 'mala', 30],
      [[5, 1, 3, 2, 4], 'velka', 40], [[6, 3, 5, 4, 2], 'velka', 40], [[1, 2, 3, 4, 6], 'velka', 0],
      [[4, 4, 4, 4, 4], 'rovnake', 50], [[4, 4, 4, 4, 1], 'rovnake', 0], [[4, 4, 4, 4, 1], 'cokolvek', 17],
    ]
    for (const [k, r, b] of co) expect(bodov(k, r), `${k} ${r}`).toBe(b)
  })
  it('prémia je od 63 bodov v hornej časti', () => {
    const t = sBodmi(3, 6, 9, 12, 15, 18)
    expect([hornych(t), premia(t), spolu(t)]).toEqual([63, 35, 98])
    expect([premia(sBodmi(2, 6, 9, 12, 15, 18)), spolu(sBodmi(2, 6, 9, 12, 15, 18, 20))]).toEqual([0, 82])
  })
  it('tri hody, odložené kocky sa nehýbu', () => {
    const r = nahodaZo(4)
    let s = novaHra(2)
    expect([smieZapisat(s, 0), smieDrzat(s), smieHodit(s)]).toEqual([false, false, true])
    s = hod(s, r)
    s = prepni(prepni(s, 1), 3)
    for (let i = 0; i < 2; i++) {
      const pred = s
      s = hod(s, r)
      expect([s.kocky[1], s.kocky[3]]).toEqual([pred.kocky[1], pred.kocky[3]])
    }
    expect([smieHodit(s), smieDrzat(s), s.hod]).toEqual([false, false, 3])
    const po = zapis(s, 12)
    expect([po.tabulky[0]![12], po.naTahu, po.hod, po.drz.some(Boolean)]).toEqual([s.kocky.reduce((a, b) => a + b, 0), 1, 0, false])
    expect(smieZapisat({ ...po, hod: 1, naTahu: 0 }, 12)).toBe(false)
    // Keď sú odložené všetky, niet čo hodiť.
    expect(smieHodit({ ...s, hod: 1, drz: s.drz.map(() => true) })).toBe(false)
  })
  it('všetky hodnoty padajú približne rovnako často', () => {
    const r = nahodaZo(11)
    const n = [0, 0, 0, 0, 0, 0]
    for (let i = 0; i < 2400; i++) for (const k of hod(novaHra(1), r).kocky) n[k - 1]!++
    for (const x of n) expect(Math.abs(x - 2000)).toBeLessThan(200)
  })
  it('hra sa skončí po trinástich kolách každého, víťaz má najviac', () => {
    const r = nahodaZo(9)
    let s: StavKociek = novaHra(3)
    for (let i = 0; i < 39; i++) {
      expect(koniec(s)).toBe(false)
      s = hod(s, r)
      expect(platny(JSON.parse(JSON.stringify(s)), 3)).toBe(true)
      s = zapis(s, s.tabulky[s.naTahu]!.indexOf(null))
    }
    expect([koniec(s), smieHodit(s)]).toEqual([true, false])
    const body = s.tabulky.map(spolu)
    expect(vitazi(s).every((i) => body[i] === Math.max(...body))).toBe(true)
    expect(vitazi({ ...s, tabulky: [s.tabulky[0]!, s.tabulky[0]!] })).toEqual([0, 1])
  })
  it('cudzí záznam sa odmietne', () => {
    const s = novaHra(2)
    expect([platny(s, 2), platny(s, 1), platny(null, 1), platny({ ...s, kocky: [1, 2, 3, 4, 7] }, 2), platny({ ...s, hod: 4 }, 2), platny({ ...s, naTahu: 2 }, 2)]).toEqual([true, false, false, false, false, false])
  })
})
