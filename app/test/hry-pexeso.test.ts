// SPDX-License-Identifier: MPL-2.0
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { nahodaZo } from '../src/moduly/hry/nahoda'
import { dvojicHraca, hotove, jeDvojica, otoc, platny, rozdaj, rozloz, VELKOSTI, vitazi, vyhodnot } from '../src/moduly/hry/pexeso/logika'
import { SADY } from '../src/moduly/hry/pexeso/sady'

describe('pexeso', () => {
  it('každá sada má dosť rôznych obrázkov, ktoré máme', () => {
    for (const [s, mena] of Object.entries(SADY)) {
      expect(new Set(mena).size, s).toBe(mena.length)
      expect(mena.length, s).toBeGreaterThanOrEqual(Math.max(...Object.values(VELKOSTI)) / 2)
      for (const m of mena) expect(existsSync(join(import.meta.dirname, `../src/obrazky/${m}.webp`)), m).toBe(true)
    }
  })
  it('rozdá každý obrázok práve dvakrát', () => {
    const s = rozdaj(30, 18, nahodaZo(1))
    expect(s.karty).toHaveLength(30)
    for (const c of s.karty) expect(s.karty.filter((x) => x === c)).toHaveLength(2)
  })
  it('dvojica ostane a hráč ide znova, rôzne sa otočia späť a ide ďalší', () => {
    let s = { ...rozdaj(12, 18, nahodaZo(1)), karty: [0, 0, 1, 2, 1, 2, 3, 3, 4, 4, 5, 5] }
    s = otoc(otoc(s, 0), 1) as typeof s
    expect([jeDvojica(s), s.tahy]).toEqual([true, 1])
    expect(otoc(s, 2)).toBe(s)
    s = vyhodnot(s, 2) as typeof s
    expect([s.naTahu, dvojicHraca(s, 0), s.otocene.length]).toEqual([0, 1, 0])
    expect(otoc(s, 0)).toBe(s)
    s = vyhodnot(otoc(otoc(s, 2), 3), 2) as typeof s
    expect([s.naTahu, s.tahy]).toEqual([1, 2])
    expect(otoc(otoc(s, 2), 2).otocene).toEqual([2])
  })
  it('víťaz má najviac dvojíc, rovnako dvojíc je remíza', () => {
    const s = { ...rozdaj(12, 18, nahodaZo(1)), nasiel: [0, 0, 1, 1, 1, 1, 0, 0, 2, 2, 1, 1] }
    expect(hotove(s)).toBe(true)
    expect(vitazi(s, 3)).toEqual([1])
    expect(vitazi({ ...s, nasiel: s.nasiel.map((h) => (h === 2 ? 0 : h)) }, 3)).toEqual([0, 1])
  })
  it('karty sú na každom mieste rozložené bez zvyšku a dajú sa trafiť prstom', () => {
    for (const kariet of Object.values(VELKOSTI)) {
      for (const [w, h] of [[284, 370], [354, 620], [1080, 640], [600, 240]] as const) {
        const p = rozloz(kariet, w, h, 9)
        expect(p.stlpcov * p.riadkov).toBe(kariet)
        expect(p.w * p.stlpcov + 9 * (p.stlpcov - 1)).toBeLessThanOrEqual(w + 0.01)
        if (h > 300) expect(p.w, `${kariet} na ${w}×${h}`).toBeGreaterThanOrEqual(44)
      }
    }
  })
  it('uloženú hru spozná, poškodenú odmietne', () => {
    const s = rozdaj(20, 18, nahodaZo(3))
    expect(platny(JSON.parse(JSON.stringify(s)), 20, 18, 2)).toBe(true)
    for (const x of [null, {}, { ...s, karty: s.karty.with(0, 17) }, { ...s, naTahu: 2 }, { ...s, otocene: [1, 2, 3] }]) expect(platny(x, 20, 18, 2)).toBe(false)
    expect(platny(s, 12, 18, 2)).toBe(false)
  })
})
