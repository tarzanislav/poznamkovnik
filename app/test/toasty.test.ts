// SPDX-License-Identifier: MPL-2.0
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { oznam, oznamSoSpat, oznamy, podrzToast, poPrechode, vratPosledne, zavriToast } from '../src/lib/toasty.svelte'

const adresa = vi.hoisted(() => ({ teraz: { modul: 'poznamky', casti: [] as string[] } }))
vi.mock('../src/lib/cesta.svelte', () => ({ cesta: adresa }))

const chod = (modul: string, ...casti: string[]): void => {
  adresa.teraz = { modul, casti }
  poPrechode()
}
const svietia = () => oznamy.vsetky.map((t) => t.text)

describe('oznam o uložení na inej obrazovke', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    chod('poznamky')
  })
  afterEach(() => {
    vi.advanceTimersByTime(10 * 60_000)
    vi.useRealTimers()
  })

  it('na inej obrazovke nesvieti; kde zápis vznikol, je po návrate aj s Vrátiť, kým mu neuplynie čas', () => {
    const vrat = vi.fn(async () => {})
    oznamSoSpat('Poznámka je uložená', { vrat }, 'pridane')
    vi.advanceTimersByTime(3000)
    chod('nastavenia')
    expect(svietia()).toEqual([])
    expect(vratPosledne(), 'skratka nevráti nič, čo nevidno').toBe(false)
    vi.advanceTimersByTime(3000)
    chod('poznamky')
    expect(svietia()).toEqual(['Poznámka je uložená'])
    expect(vratPosledne()).toBe(true)
    expect(vrat).toHaveBeenCalledOnce()
    oznamSoSpat('Poznámka je uložená', { vrat }, 'pridane')
    vi.advanceTimersByTime(3000)
    chod('nastavenia')
    vi.advanceTimersByTime(7000)
    chod('poznamky')
    expect(svietia()).toEqual([])
  })
  it('držaný prstom: po prechode mu čas beží ďalej', () => {
    oznamSoSpat('Poznámka je uložená', { vrat: async () => {} }, 'pridane')
    podrzToast(oznamy.vsetky[0]!.id, 'ukazovatel')
    vi.advanceTimersByTime(3000)
    chod('nastavenia')
    vi.advanceTimersByTime(10_000)
    chod('poznamky')
    expect(svietia()).toEqual([])
  })
  it('prechod, ktorý patrí k zápisu, oznam neschová', () => {
    chod('recepty', 'r1', 'upravit')
    oznamSoSpat('Recept je uložený', { vrat: async () => {} }, 'pridane')
    vi.advanceTimersByTime(300)
    chod('recepty', 'r1')
    expect(svietia()).toEqual(['Recept je uložený'])
    vi.advanceTimersByTime(3000)
    chod('recepty')
    expect(svietia()).toEqual([])
  })
  it('oznam o zmazaní svieti všade a schovaný oznam ho nevytlačí', () => {
    oznamSoSpat('Poznámka je v koši', { vrat: async () => {} })
    oznamSoSpat('Poznámka je uložená', { vrat: async () => {} }, 'pridane')
    vi.advanceTimersByTime(2000)
    chod('nastavenia')
    expect(svietia()).toEqual(['Poznámka je v koši'])
    const id = oznam('Skopírované')
    expect(svietia()).toEqual(['Poznámka je v koši', 'Skopírované'])
    zavriToast(id)
  })
})
