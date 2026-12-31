// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { nahodaZo } from '../src/moduly/hry/nahoda'
import { doplneneCelky, hotove, kamPomoct, maPoznamku, noveSudoku, OBTAZNOSTI, type ObtaznostSudoku, platny, plnaMriezka, pocetRieseni, poznac, tvarMriezky, vyriesUvahou, zacni, zapis } from '../src/moduly/hry/sudoku/logika'

const VSETKY = Object.keys(OBTAZNOSTI) as ObtaznostSudoku[]
const zText = (t: string) => [...t.replace(/\s/g, '')].map((c) => (c === '.' ? 0 : Number(c)))

describe('sudoku', () => {
  it.each([6, 9] as const)('plná mriežka %s × %s nemá v žiadnom celku číslo dvakrát', (n) => {
    const m = plnaMriezka(n, nahodaZo(5))
    for (const c of tvarMriezky(n).celky) expect(new Set(c.map((i) => m[i])).size).toBe(n)
  })
  it('počíta riešenia: jedno, viac aj žiadne', () => {
    const jedno = zText('53..7.... 6..195... .98....6. 8...6...3 4..8.3..1 7...2...6 .6....28. ...419..5 ....8..79')
    expect(pocetRieseni(jedno, 9)).toBe(1)
    expect(pocetRieseni(jedno.with(0, 0).with(1, 0).with(4, 0).with(9, 0), 9)).toBe(2)
    expect(pocetRieseni(jedno.with(2, 5), 9)).toBe(0)
  })
  it.each(VSETKY)('%s: jediné riešenie, rozumný počet čísel a stačí naň úvaha svojej úrovne', (o) => {
    const { n, uroven, zadanych } = OBTAZNOSTI[o]
    for (let z = 0; z < 8; z++) {
      const s = noveSudoku(o, nahodaZo(z * 31 + 1))
      expect(s.zadanie.every((c, i) => c === 0 || c === s.riesenie[i])).toBe(true)
      expect(pocetRieseni(s.zadanie, n), `zárodok ${z}`).toBe(1)
      expect(vyriesUvahou(s.zadanie, n, uroven)).toBeDefined()
      const kolko = s.zadanie.filter(Boolean).length
      expect(kolko).toBeGreaterThanOrEqual(zadanych)
      expect(kolko).toBeLessThanOrEqual(zadanych + (n === 6 ? 2 : 9))
    }
  })
  it('ťažké a majstrovské väčšinou potrebujú ťažšiu úvahu než ľahké', () => {
    const narocne = (o: ObtaznostSudoku) => Array.from({ length: 10 }, (_, z) => noveSudoku(o, nahodaZo(z + 100))).filter((s) => vyriesUvahou(s.zadanie, s.n, 1) === undefined).length
    expect(narocne('stredna')).toBe(0)
    expect(narocne('tazka')).toBeGreaterThanOrEqual(8)
    expect(narocne('majster')).toBeGreaterThanOrEqual(8)
  })
  it('zápis vyškrtne číslo z poznámok susedov, zadané sa nezmení a druhé ťuknutie číslo zmaže', () => {
    const z = noveSudoku('lahka', nahodaZo(9))
    let s = zacni(z)
    const i = s.zadanie.indexOf(0)
    const j = tvarMriezky(9).susedia[i]!.find((x) => !s.zadanie[x])!
    const c = s.riesenie[i]!
    s = poznac(s, j, c)
    expect(maPoznamku(s.poznamky[j]!, c)).toBe(true)
    s = zapis(s, i, c)
    expect(s.hodnoty[i]).toBe(c)
    expect(maPoznamku(s.poznamky[j]!, c)).toBe(false)
    expect(zapis(s, i, c).hodnoty[i]).toBe(0)
    const dane = s.zadanie.findIndex(Boolean)
    expect(zapis(s, dane, 1)).toBe(s)
    expect(poznac(s, i, 3)).toBe(s)
  })
  it('pomoc vedie až k hotovému sudoku a doplnený celok sa ohlási', () => {
    let s = zacni(noveSudoku('deti', nahodaZo(2)))
    let celkov = 0
    for (let i = kamPomoct(s, undefined); i !== undefined; i = kamPomoct(s, undefined)) {
      s = zapis(s, i, s.riesenie[i]!)
      celkov += doplneneCelky(s, i).length
    }
    expect(hotove(s)).toBe(true)
    expect(celkov).toBeGreaterThan(6)
    expect(kamPomoct(s, 3)).toBeUndefined()
  })
  it('uloženú hru spozná, poškodenú odmietne', () => {
    const s = zacni(noveSudoku('stredna', nahodaZo(1)))
    expect(platny(JSON.parse(JSON.stringify(s)))).toBe(true)
    for (const x of [null, {}, { ...s, n: 7 }, { ...s, hodnoty: s.hodnoty.slice(1) }, { ...s, hodnoty: s.hodnoty.map(() => 0) }, { ...s, poznamky: s.poznamky.with(0, 5000) }]) expect(platny(x)).toBe(false)
  })
})
