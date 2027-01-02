// SPDX-License-Identifier: MPL-2.0
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { KATEGORIE_HIER, KATEGORIE_MIMO } from '../src/moduly/hry/rozhranie'
import { nahodaZo, zamiesaj } from '../src/moduly/hry/nahoda'
import { casom, jeLepsi, klucVysledku, overZaznam } from '../src/moduly/hry/zaznam'
import { HRY } from '../src/moduly/hry/zoznam'
import { sk } from '../src/texty/hry/sk'
import type { TextyHry } from '../src/texty/hry/sk'
import { menoSuboruHry } from '../zostavenie/zasuvka'

const SRC = join(import.meta.dirname, '../src')
const texty: Readonly<Record<string, TextyHry>> = sk.hry

const komponenty = import.meta.glob<string>('../src/**/*.svelte', { query: '?raw', import: 'default', eager: true })

// Piškvorky sa raz nedali hrať: `onpointerdown={dole}` zavolalo úryvok {#snippet dole()} a nie funkciu rovnakého mena.
it('úryvok v žiadnom komponente nemá meno funkcie zo skriptu', () => {
  for (const [subor, text] of Object.entries(komponenty))
    for (const [, meno] of text.matchAll(/\{#snippet (\w+)\(/g)) expect(text, `${subor}: ${meno}`).not.toMatch(new RegExp(`(function|const|let) ${meno}\\b`))
})

describe('zoznam hier', () => {
  it('každá má texty, tri až päť pravidiel, titulný obrázok a názvy všetkých volieb', () => {
    expect(new Set(HRY.map((h) => h.id)).size).toBe(HRY.length)
    for (const h of HRY) {
      const t = texty[h.id]!
      expect([...KATEGORIE_MIMO, ...KATEGORIE_HIER], h.id).toContain(h.kategoria)
      expect(t.pravidla.length, h.id).toBeGreaterThanOrEqual(3)
      expect(t.pravidla.length, h.id).toBeLessThanOrEqual(5)
      for (const o of h.obtaznosti ?? []) expect(t.obtaznosti?.[o], `${h.id} ${o}`).toBeTruthy()
      for (const v of h.volby ?? []) for (const m of ['nazov', ...v.moznosti]) expect(t.volby?.[v.id]?.[m], `${h.id} ${v.id} ${m}`).toBeTruthy()
      for (const o of [`hra-titul-${h.id}`, ...(h.volby ?? []).flatMap((v) => Object.values(v.obrazky ?? {}))]) expect(existsSync(join(SRC, `obrazky/${o}.webp`)), o).toBe(true)
      expect(existsSync(join(SRC, `moduly/hry/${h.id}/Hra.svelte`)), h.id).toBe(true)
    }
  })
  it('kód každej hry je vlastný súbor', () => {
    expect(menoSuboruHry('/x/app/src/moduly/hry/had/Hra.svelte')).toBe('hry-had')
    expect(menoSuboruHry('/x/app/src/moduly/hry/styri-v-rade/logika.ts')).toBe('hry-styri-v-rade')
    expect(menoSuboruHry('/x/app/src/moduly/hry/Obal.svelte?svelte&type=style&lang.css')).toBe('hry')
    expect(menoSuboruHry('/x/app/src/texty/hry/ru.ts')).toBe('hry-text-ru')
  })
})

describe('záznam hry v zariadení', () => {
  const hra = { obtaznosti: ['lahka', 'tazka'], volby: [{ id: 'okraj', moznosti: ['plot', 'volny'], meniVysledok: true as const }] }
  const dobry = { obtaznost: 'tazka', volby: { okraj: 'volny' }, hraci: [], najlepsie: { 'tazka|volny': 90 }, rozohrana: { stav: { a: 1 }, sekund: 12, obtaznost: 'tazka', volby: { okraj: 'plot' }, hraci: ['x'], kedy: 5 } }
  it('čo je v poriadku, ostane', () => expect(overZaznam(hra, JSON.parse(JSON.stringify(dobry)))).toEqual(dobry))
  it('nezmysel alebo záznam z inej verzie hru nezhodí', () => {
    for (const x of [null, 5, 'a', [], {}]) expect(overZaznam(hra, x).rozohrana).toBeUndefined()
    expect(overZaznam(hra, { ...dobry, rozohrana: { ...dobry.rozohrana, obtaznost: 'nova' } }).rozohrana).toBeUndefined()
    expect(overZaznam(hra, { ...dobry, rozohrana: { ...dobry.rozohrana, volby: {} } }).rozohrana).toBeUndefined()
    expect(overZaznam(hra, { obtaznost: 'nova', volby: { okraj: 'x' }, najlepsie: { a: 'b', c: 3 } })).toEqual({ volby: {}, hraci: [], najlepsie: { c: 3 } })
  })
  it('najlepší výsledok: pri čase menej, pri bodoch viac, každá voľba zvlášť', () => {
    expect(jeLepsi('cas', 50, 60)).toBe(true)
    expect(jeLepsi('body', 50, 60)).toBe(false)
    expect(jeLepsi('tahy', 60, 60)).toBe(false)
    expect(jeLepsi('body', 1, undefined)).toBe(true)
    expect(klucVysledku(hra, 'lahka', { okraj: 'plot' })).toBe('lahka|plot')
  })
  it('čas slovom', () => expect([0, 75, 3675].map(casom)).toEqual(['0:00', '1:15', '1:01:15']))
})

it('zamiešanie nič nestratí a z rovnakého zárodku je rovnaké', () => {
  const co = Array.from({ length: 40 }, (_, i) => i)
  const a = zamiesaj(co, nahodaZo(7))
  expect(a).toEqual(zamiesaj(co, nahodaZo(7)))
  expect(a).not.toEqual(co)
  expect([...a].sort((x, y) => x - y)).toEqual(co)
})
