// SPDX-License-Identifier: MPL-2.0
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

vi.mock('../src/lib/cesta.svelte', () => ({ jeVrstva: () => false }))

let viditelne = 'visible'
const okno = new EventTarget()
const dokument = Object.assign(new EventTarget(), { querySelector: () => null, querySelectorAll: () => [], activeElement: null })
Object.defineProperty(dokument, 'visibilityState', { get: () => viditelne })

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 })
  vi.resetModules()
  viditelne = 'visible'
  vi.stubGlobal('document', dokument)
  vi.stubGlobal('addEventListener', okno.addEventListener.bind(okno))
  vi.stubGlobal('navigator', { locks: { request: async () => {} } })
  vi.stubGlobal('BroadcastChannel', class { addEventListener() {} })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('kto sa minútu ničoho nedotkol, pri zariadení nie je; čaká sa na jeho dotyk alebo návrat', async () => {
  const { jeTu, kedTuBude, spustiPokoj } = await import('../src/lib/pokoj')
  spustiPokoj()
  const videl = vi.fn()
  // Aplikáciu práve otvoril.
  kedTuBude(videl)
  expect([jeTu(), videl.mock.calls.length]).toEqual([true, 1])

  vi.advanceTimersByTime(61_000)
  expect(jeTu()).toBe(false)
  kedTuBude(videl)
  const zrusene = vi.fn()
  kedTuBude(zrusene)()
  expect(videl).toHaveBeenCalledTimes(1)
  okno.dispatchEvent(new Event('pointerdown'))
  okno.dispatchEvent(new Event('pointerdown'))
  expect([jeTu(), videl.mock.calls.length, zrusene.mock.calls.length]).toEqual([true, 2, 0])

  // Skrytá stránka: ani čerstvý dotyk predtým neznamená, že ju teraz niekto vidí.
  viditelne = 'hidden'
  expect(jeTu()).toBe(false)
  kedTuBude(videl)
  dokument.dispatchEvent(new Event('visibilitychange'))
  expect(videl).toHaveBeenCalledTimes(2)
  viditelne = 'visible'
  dokument.dispatchEvent(new Event('visibilitychange'))
  expect(videl).toHaveBeenCalledTimes(3)
})
