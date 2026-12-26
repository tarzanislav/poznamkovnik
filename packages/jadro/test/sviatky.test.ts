// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { datumZoDna } from '../src/pripomienky/cas'
import { KRAJINY, sviatky, velkaNoc } from '../src/sviatky'
import vektory from './vektory/sviatky.json'

const rok = (krajina: (typeof KRAJINY)[number], r: number) => sviatky(krajina, `${r}-01-01`, r % 4 === 0 ? 366 : 365)

describe('sviatky a dni voľna', () => {
  it.each(KRAJINY)('%s: dni voľna 2026 až 2030 sedia s nezávislou tabuľkou', (krajina) => {
    for (const [r, dni] of Object.entries(vektory[krajina])) {
      expect(rok(krajina, Number(r)).filter((s) => s.volno).map((s) => s.datum.slice(5)).join(' '), r).toBe(dni)
    }
  })
  it('Veľkonočná nedeľa, aj najskoršia a najneskoršia možná', () => {
    expect([2026, 2027, 2028, 2029, 2030, 1818, 2038].map((r) => datumZoDna(velkaNoc(r)))).toEqual([
      '2026-04-05', '2027-03-28', '2028-04-16', '2029-04-01', '2030-04-21', '1818-03-22', '2038-04-25',
    ])
  })
  it('Slovensko: sviatky, keď sa pracuje, a výnimka roka 2026', () => {
    const pracovne = (r: number) => rok('SK', r).filter((s) => !s.volno).map((s) => s.id)
    expect(pracovne(2026)).toEqual(['vitazstvo_nad_fasizmom', 'ustava', 'sedembolestna', 'vznik_csr', 'sloboda_a_demokracia'])
    expect(pracovne(2027)).toEqual(['ustava', 'vznik_csr', 'sloboda_a_demokracia'])
    expect(rok('SK', 2027).filter((s) => s.statny)).toHaveLength(6)
  })
  it('okno cez koniec roka je zoradené a má presne toľko dní, koľko treba', () => {
    expect(sviatky('SK', '2026-12-26', 7).map((s) => s.datum)).toEqual(['2026-12-26', '2027-01-01'])
    expect(sviatky('SK', '2026-12-26', 6)).toHaveLength(1)
    expect(sviatky('CZ', '2026-12-27', 1)).toEqual([])
  })
})
