// SPDX-License-Identifier: MPL-2.0
// Čo robí Safari na iPhone inak. Správanie celej aplikácie vo WebKite skúša skusky/webkit.py.
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { denSuboru } from '../src/lib/cas'
import { smieNacitatZnova, strazUloziska } from '../src/lib/ulozisko'
import { webovaPlatforma } from '../src/platforma/web'
import { cakaNovaVerzia } from '../src/platforma/web-verzia'

const zaloz = (idb: IDBFactory) =>
  new Promise<IDBDatabase>((hotovo, zle) => {
    const r = idb.open('skuska', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('veci')
    r.onsuccess = () => hotovo(r.result)
    r.onerror = () => zle(r.error)
  })

describe('stráž úložiska', () => {
  it('kým databáza ide, nehlási nič', async () => {
    const idb = new IDBFactory()
    ;(await zaloz(idb)).close()
    const s = await strazUloziska('skuska', idb)
    expect(await s.ide()).toBe(true)
    s.zavri()
    expect(await s.ide(), 'zavretá stráž nie je porucha').toBe(true)
  })
  it.each(['UnknownError', 'InvalidStateError'])('odpojenú databázu spozná podľa chyby %s a už na to nezabudne', async (meno) => {
    const idb = new IDBFactory()
    const db = await zaloz(idb)
    const s = await strazUloziska('skuska', idb)
    const strata = vi.spyOn(Object.getPrototypeOf(db) as IDBDatabase, 'transaction').mockImplementation(() => {
      throw new DOMException('Connection to Indexed Database server lost. Refresh the page to try again', meno)
    })
    expect(await s.ide()).toBe(false)
    strata.mockRestore()
    expect(await s.ide()).toBe(false)
  })
  it('databázu, ktorá ešte nie je, nezaloží', async () => {
    const idb = new IDBFactory()
    const s = await strazUloziska('skuska', idb)
    expect(await s.ide()).toBe(true)
    expect(await idb.databases()).toEqual([])
  })
  it('nebrzdí zmenu databázy novšou verziou', async () => {
    const idb = new IDBFactory()
    ;(await zaloz(idb)).close()
    const s = await strazUloziska('skuska', idb)
    await new Promise<void>((hotovo, zle) => {
      const r = idb.open('skuska', 2)
      r.onblocked = () => zle(new Error('blokovaná'))
      r.onsuccess = () => hotovo()
    })
    expect(await s.ide()).toBe(true)
  })
  it('samo sa načíta najviac raz za minútu', () => {
    const m = new Map<string, string>()
    const pamat = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
    expect([smieNacitatZnova(pamat, 1e9), smieNacitatZnova(pamat, 1e9 + 59_000), smieNacitatZnova(pamat, 1e9 + 60_000)]).toEqual([true, false, true])
  })
})

describe('uloženie súboru na iPhone', () => {
  afterEach(() => vi.unstubAllGlobals())
  const uloz = (share: () => Promise<void>) => {
    vi.stubGlobal('addEventListener', () => {})
    vi.stubGlobal('navigator', { userAgent: 'iPhone', maxTouchPoints: 5, canShare: () => true, share })
    vi.stubGlobal('indexedDB', new IDBFactory())
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }))
    vi.stubGlobal('__VERZIA__', '0')
    return webovaPlatforma().ulozSubor('a.zip', new Blob(['x'], { type: 'application/zip' }))
  }
  it('okno zdieľania', async () => expect(await uloz(async () => {})).toBe('hotovo'))
  it('zrušenie nie je chyba', async () => expect(await uloz(() => Promise.reject(new DOMException('', 'AbortError')))).toBe('zrusene'))
  it('po dlhej príprave si vyžiada nové ťuknutie a netvrdí, že je uložené', async () =>
    expect(await uloz(() => Promise.reject(new DOMException('', 'NotAllowedError')))).toBe('treba_tuknut'))
})

it('prvá inštalácia pomocného skriptu nie je nová verzia', () => {
  const skript = {} as ServiceWorker
  expect(cakaNovaVerzia({ waiting: skript, active: null }), 'práve sa nainštaloval prvý').toBe(false)
  expect(cakaNovaVerzia({ waiting: null, active: skript }), 'beží a nič nečaká').toBe(false)
  expect(cakaNovaVerzia({ waiting: skript, active: {} as ServiceWorker }), 'popri starom čaká nový').toBe(true)
})

it('dátum v názve súboru je podľa hodín zariadenia', () => {
  expect(denSuboru(new Date(2026, 0, 3, 0, 30))).toBe('2026-01-03')
  expect(denSuboru(new Date(2026, 11, 31, 23, 30))).toBe('2026-12-31')
})
