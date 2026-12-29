// SPDX-License-Identifier: MPL-2.0
// Pravidlá pokoja bez prehliadača. Každú činnosť v skutočnej aplikácii skúša skusky/skusky.py (časť j2).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import aplikacia from '../App.svelte?raw'

/** Koľko okien drží spoločný zámok; ostatné okná v tomto teste zastupuje kanál. */
let okien = 1
beforeEach(() => {
  okien = 1
  vi.stubGlobal('document', { activeElement: null, querySelector: () => null, querySelectorAll: () => [], addEventListener: () => {} })
  vi.stubGlobal('navigator', {
    locks: {
      request: async (_m: string, _v: object, f: () => Promise<void>) => f(),
      query: async () => ({ held: Array.from({ length: okien }, () => ({ name: 'poznamkovnik-okno' })).concat({ name: 'poznamkovnik-jadro' }) }),
    },
  })
  vi.stubGlobal('addEventListener', () => {})
  vi.stubGlobal('history', { state: null, replaceState: () => {} })
  vi.stubGlobal('location', { hash: '' })
  vi.stubGlobal('HTMLInputElement', class {})
  vi.resetModules()
})
afterEach(() => void vi.unstubAllGlobals())
const nacitaj = () => import('./pokoj')

describe('pokoj', () => {
  it('čo sa nevie, to sa neprerušuje: obrazovka, ktorá nič nepovie, nie je pokoj', async () => {
    const p = await nacitaj()
    expect(p.coRobi()).toBe('obrazovka')
    const zrus = p.ohlasObrazovku(() => true)
    expect(p.coRobi()).toBeUndefined()
    zrus()
    expect(p.coRobi()).toBe('obrazovka')
  })

  it('modul, ktorý o pokoji nič nepovie, sa neprerušuje', () => {
    expect(aplikacia).toContain('modul.pokoj?.(casti) === true')
  })

  it('v obchode pripomienka zaznie, ponuka novej verzie nie; počas inej činnosti počkajú obe', async () => {
    const p = await nacitaj()
    const obchod = p.zacniCinnost('obchod')
    expect([p.smieUpozornit(), p.smiePonuknut()]).toEqual([true, false])
    p.zacniCinnost('fotka')
    expect(p.smieUpozornit()).toBe(false)
    obchod()
    expect(p.smieUpozornit()).toBe(false)
  })

  it('prebiehajúce činnosti a stráže; chyba činnosť ukončí', async () => {
    const p = await nacitaj()
    p.ohlasObrazovku(() => true)
    const koniec = p.zacniCinnost('fotoaparat')
    const druha = p.zacniCinnost('fotoaparat')
    koniec()
    expect(p.coRobi()).toBe('fotoaparat')
    druha()
    expect(p.coRobi()).toBeUndefined()
    await expect(p.pocas('dovoz', async () => { expect(p.coRobi()).toBe('dovoz'); throw new Error('x') })).rejects.toThrow()
    expect(p.coRobi()).toBeUndefined()
    const zrus = p.strazCinnost(() => 'odosielanie')
    expect(p.coRobi()).toBe('odosielanie')
    expect(p.coRobi(['odosielanie'])).toBeUndefined()
    zrus()
    expect(p.coRobi()).toBeUndefined()
  })

  it('text v poli, ktorý sa sám neukladá, sa neprerušuje', async () => {
    const p = await nacitaj()
    p.ohlasObrazovku(() => true)
    const pole = (value: string, uklada = false) => ({ value, defaultValue: '', closest: (s: string) => (s === '[data-uklada-sa]' && uklada ? {} : null) })
    const s = (...polia: object[]) => ((document as unknown as { querySelectorAll: unknown }).querySelectorAll = () => polia)
    s(pole(''))
    expect(p.coRobi()).toBeUndefined()
    s(pole('názov poznámky', true))
    expect(p.coRobi()).toBeUndefined()
    s(pole('mlieko'))
    expect(p.coRobi()).toBe('rozpisane')
  })

  it('iné okná: sám = pokoj, zaneprázdnené alebo mlčiace = neprerušovať', async () => {
    const p = await nacitaj()
    expect(await p.coRobiaIneOkna(50)).toBe('ine_okno')
    p.spustiPokoj()
    expect(await p.coRobiaIneOkna(50)).toBeUndefined()
    okien = 2
    expect(await p.coRobiaIneOkna(50)).toBe('ine_okno')

    const druhe = new BroadcastChannel('poznamkovnik-pokoj')
    let robi: string | null = 'parovanie'
    druhe.onmessage = ({ data }) => data.otazka && druhe.postMessage({ odpoved: data.otazka, robi })
    expect(await p.coRobiaIneOkna(500)).toBe('ine_okno:parovanie')
    robi = null
    expect(await p.coRobiaIneOkna(500)).toBeUndefined()
    // Tretie okno neodpovedá, hoci druhé áno.
    okien = 3
    expect(await p.coRobiaIneOkna(100)).toBe('ine_okno')
    druhe.close()
  })
})
