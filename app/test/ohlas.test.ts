// SPDX-License-Identifier: MPL-2.0
// Oznam o tom, čo urobil niekto z rodiny, v otvorenej aplikácii (0019, 0022).
import type { TichyInterval } from '@poznamkovnik/jadro'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const stav = vi.hoisted(() => ({ smie: true, tu: true, pipni: [] as number[], viditelne: 'visible' }))
vi.mock('../src/lib/pokoj', () => ({ smieUpozornit: () => stav.smie, jeTu: () => stav.tu }))
vi.mock('../src/lib/zvuk', () => ({ pipni: async (kolko: number) => void stav.pipni.push(kolko), pripravZvuk: () => {} }))
import { ohlas } from '../src/lib/ohlas'

const ukaz = vi.fn()
const zbadane = vi.fn()
const vibruj = vi.fn()
const STALE: readonly TichyInterval[] = [{ od: '00:00', do: '00:00', dni: [1, 2, 3, 4, 5, 6, 7] }]

beforeEach(() => {
  vi.useFakeTimers({ now: Date.UTC(2027, 0, 5, 12) })
  Object.assign(stav, { smie: true, tu: true, pipni: [], viditelne: 'visible' })
  for (const f of [ukaz, zbadane, vibruj]) f.mockClear()
  vi.stubGlobal('document', { get visibilityState() { return stav.viditelne } })
  vi.stubGlobal('navigator', { vibrate: vibruj })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('chvíľu počká na ďalšie a potom sa raz ukáže a ozve; zrušený sa neukáže vôbec', () => {
  ohlas(ukaz, zbadane, () => [])()
  ohlas(ukaz, zbadane, () => [])
  vi.advanceTimersByTime(2_400)
  expect(ukaz).not.toHaveBeenCalled()
  vi.advanceTimersByTime(60_000)
  expect([ukaz.mock.calls.length, zbadane.mock.calls.length, vibruj.mock.calls.length, stav.pipni]).toEqual([1, 1, 1, [2]])
})

it('kto píše alebo aplikáciu nevidí, tomu sa ukáže až potom', () => {
  stav.smie = false
  ohlas(ukaz, zbadane, () => [])
  vi.advanceTimersByTime(20_000)
  stav.smie = true
  stav.viditelne = 'hidden'
  vi.advanceTimersByTime(20_000)
  expect(ukaz).not.toHaveBeenCalled()
  stav.viditelne = 'visible'
  vi.advanceTimersByTime(1_000)
  expect(ukaz).toHaveBeenCalledTimes(1)
})

it('keď pri zariadení nikto nie je, oznam svieti, ale telefón sa neumlčí; v tichých hodinách je bez zvuku', () => {
  stav.tu = false
  ohlas(ukaz, zbadane, () => STALE)
  vi.advanceTimersByTime(3_000)
  expect([ukaz.mock.calls.length, zbadane.mock.calls.length, vibruj.mock.calls.length, stav.pipni]).toEqual([1, 0, 0, []])
})
