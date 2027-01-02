// SPDX-License-Identifier: MPL-2.0
import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import obsahRad from '../../obsah/objavy/obj-akonato-sk.json'
import obsahPomoci from '../../obsah/objavy/obj-prvapomoc-sk.json'
import { MALBY as RADY } from '../src/moduly/hry/akonato/obrazky'
import { MALBY as POMOC } from '../src/moduly/hry/prvapomoc/obrazky'

const subory = new Set(readdirSync(new URL('../src/obrazky/', import.meta.url)))
const chybaju = (mena: readonly string[]) => mena.filter((m) => !subory.has(m))

describe('maľované kroky', () => {
  it('prvá pomoc má obrázok pre každý krok a žiadny navyše', () => {
    const kroky = obsahPomoci.situacie.flatMap((s) => s.kroky.map((k) => `${s.id}-${k.id}`))
    expect(Object.keys(POMOC).sort()).toEqual(kroky.sort())
  })
  it('rada má obrázok len pri kroku, ktorý existuje', () => {
    const kroky = new Set(obsahRad.rady.flatMap((r) => r.kroky.map((_, i) => `${r.id}-${i}`)))
    expect(Object.keys(RADY).filter((x) => !kroky.has(x))).toEqual([])
  })
  // Dva štýly vedľa seba pôsobia ako chyba, preto hárky prichádzajú do aplikácie vcelku.
  it('obrázky prvej pomoci sú všetky, alebo žiadne', () => {
    const mena = [...new Set(Object.entries(POMOC).flatMap(([id, m]) => (m.o ?? [id]).map((x) => (x.startsWith('symbol-') ? `${x}.webp` : `hra-pomoc-${x}.webp`))))]
    const nie = chybaju(mena).filter((x) => x.startsWith('hra-'))
    expect([0, mena.length - 1]).toContain(nie.length)
  })
})
