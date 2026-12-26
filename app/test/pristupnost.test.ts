// SPDX-License-Identifier: MPL-2.0
import { VRATIT_DO_MS } from '@poznamkovnik/jadro'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { datum, hodina } from '../src/lib/cas'
import { pismenoSkratky } from '../src/lib/klavesy'
import { zvacsenieZariadenia } from '../src/lib/pismo-zariadenia'
import { daSaVratit, oznam, oznamChybu, oznamSoSpat, oznamy, podrzToast, pustToast, trvanie, upracOznamy, vratPosledne, zavriToast } from '../src/lib/toasty.svelte'
import { sk } from '../src/texty/sk'

const komponenty = import.meta.glob<string>('../src/**/*.svelte', { query: '?raw', import: 'default', eager: true })
const styly = import.meta.glob<string>('../src/styl/*.css', { query: '?raw', import: 'default', eager: true })

describe('oznamy', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => {
    for (const t of oznamy.vsetky) zavriToast(t.id)
    vi.useRealTimers()
  })
  it('dlhší text a chyba svietia dlhšie', () => {
    expect(trvanie('Skopírované', false)).toBe(5000)
    expect(trvanie('x'.repeat(80), false)).toBeGreaterThan(9000)
    oznamChybu('Nepodarilo sa.')
    vi.advanceTimersByTime(7900)
    expect(oznamy.vsetky).toHaveLength(1)
    vi.advanceTimersByTime(200)
    expect(oznamy.vsetky).toHaveLength(0)
  })
  it('kým je na ozname prst alebo fokus, nezmizne; oboje musí odísť', () => {
    const id = oznam('Skopírované')
    vi.advanceTimersByTime(4000)
    podrzToast(id, 'ukazovatel')
    podrzToast(id, 'fokus')
    vi.advanceTimersByTime(60_000)
    pustToast(id, 'ukazovatel')
    vi.advanceTimersByTime(60_000)
    expect(oznamy.vsetky).toHaveLength(1)
    pustToast(id, 'fokus')
    vi.advanceTimersByTime(1900)
    expect(oznamy.vsetky).toHaveLength(1)
    vi.advanceTimersByTime(200)
    expect(oznamy.vsetky).toHaveLength(0)
  })
  it('Vrátiť svieti 30 sekúnd', () => {
    oznamSoSpat('Zmazané', { vrat: async () => {} })
    expect(daSaVratit()).toBe(true)
    vi.advanceTimersByTime(29_900)
    expect(oznamy.vsetky).toHaveLength(1)
    vi.advanceTimersByTime(200)
    expect(oznamy.vsetky).toHaveLength(0)
    expect(daSaVratit()).toBe(false)
  })
  it('pri pridaní, ktoré vidno na zozname, Vrátiť dlho nezavadzia', () => {
    oznamSoSpat('Pridané 2 veci', { vrat: async () => {} }, 'pridane')
    vi.advanceTimersByTime(9_100)
    expect(oznamy.vsetky).toHaveLength(0)
  })
  it('Vrátiť pod prstom čaká, ale zmizne skôr, než jadro krok zabudne', () => {
    oznamSoSpat('Zmazané', { vrat: async () => {} })
    podrzToast(oznamy.vsetky[0]!.id, 'fokus')
    vi.advanceTimersByTime(VRATIT_DO_MS - 10_000)
    expect(oznamy.vsetky).toHaveLength(1)
    vi.advanceTimersByTime(9_000)
    expect(oznamy.vsetky).toHaveLength(0)
  })
  it('oznam, ktorý mal zmiznúť, kým telefón spal, po návrate nesvieti', () => {
    oznamSoSpat('Zmazané', { vrat: async () => {} })
    // Uspaný telefón: hodiny idú ďalej, časovač stojí.
    vi.setSystemTime(Date.now() + 10 * 60_000)
    expect(oznamy.vsetky).toHaveLength(1)
    upracOznamy()
    expect(oznamy.vsetky).toHaveLength(0)
  })
  it('keď je na vrátenie neskoro, povie to a neradí skúšať znova', async () => {
    oznamSoSpat('Zmazané', { vrat: () => Promise.reject(Object.assign(new Error('x'), { kod: 'neskoro' })) })
    vratPosledne()
    await vi.advanceTimersByTimeAsync(0)
    expect(oznamy.vsetky.map((t) => t.text)).toEqual([sk.spolocne.neskoroVratit])
  })
})

describe('klávesy', () => {
  it('skratka platí na ruskej klávesnici aj na Macu a Z s Y sa nepomýlia', () => {
    expect(pismenoSkratky({ key: 'K', code: 'KeyK' })).toBe('k')
    expect(pismenoSkratky({ key: 'л', code: 'KeyK' })).toBe('k')
    expect(pismenoSkratky({ key: 'Dead', code: 'KeyN' })).toBe('n')
    expect(pismenoSkratky({ key: 'z', code: 'KeyY' })).toBe('z')
  })
})

describe('veľké písmo', () => {
  it('iPhone: bežné nastavenie nič nemení, najväčšie sa zastaví na dvojnásobku', () => {
    expect([14, 17, 34, 53, NaN].map(zvacsenieZariadenia)).toEqual([1, 1, 2, 2, 1])
  })
  it('text nemá veľkosť v bodoch, inak by sa s nastavením v zariadení nezväčšil', () => {
    for (const [f, t] of Object.entries({ ...komponenty, ...styly })) {
      const css = f.endsWith('.css') ? t : t.slice(t.indexOf('<style>'))
      expect(css.match(/font-size:\s*[\d.]+px/g) ?? [], f).toEqual([])
    }
  })
})

describe('komponenty', () => {
  it('stav nikdy nevypne viditeľný fokus bez náhrady', () => {
    // Pole na písanie ukazuje kurzor alebo ho orámuje obal; inde sa obrys rušiť nesmie.
    const smu = new Set(['Toasty', 'Menu', 'Poznamky', 'Pridavanie', 'Zapis', 'PoleRiadka', 'Detail', 'Editor', 'App'])
    for (const [f, t] of Object.entries(komponenty)) {
      const meno = f.split('/').at(-1)!.replace('.svelte', '')
      if (!smu.has(meno)) expect(t, meno).not.toMatch(/outline:\s*(none|0)/)
    }
  })
  it('pohyb sa riadi premennými, ktoré vypína obmedzený pohyb', () => {
    for (const [f, t] of Object.entries(komponenty)) {
      const css = t.slice(t.indexOf('<style>'))
      for (const m of css.matchAll(/(?:transition|animation):([^;]+);/g)) expect(m[1], f).toMatch(/var\(--(rychlo|pohyb)\)/)
    }
  })
})

describe('dátumy a čísla v zozname', () => {
  it('zapamätaný formát dá to isté ako priamy zápis', () => {
    const cas = new Date(2026, 2, 5, 9, 7).getTime()
    for (const kod of ['sk-SK', 'cs-CZ', 'en-GB', 'en-US', 'de-DE', 'ru-RU']) {
      expect(hodina(cas, { kod })).toBe(new Date(cas).toLocaleTimeString(kod, { hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }))
      expect(datum(cas, { kod })).toBe(new Date(cas).toLocaleDateString(kod, { day: 'numeric', month: kod.startsWith('en') ? 'short' : 'numeric', year: 'numeric' }))
    }
  })
})
