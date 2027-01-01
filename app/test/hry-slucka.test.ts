// SPDX-License-Identifier: MPL-2.0
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { uspavaj, zivaSlucka } from '../src/moduly/hry/pohyb'

describe('animácie zo štýlov', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
  it('po minúte bez dotyku zastanú len tie, ktoré nemajú konca, a dotyk ich pustí', () => {
    vi.useFakeTimers()
    const okno = new EventTarget()
    vi.stubGlobal('addEventListener', okno.addEventListener.bind(okno))
    vi.stubGlobal('removeEventListener', okno.removeEventListener.bind(okno))
    const nova = (iterations: number) => {
      const a = { playState: 'running', effect: { getTiming: () => ({ iterations }) }, pause: () => void (a.playState = 'paused'), play: () => void (a.playState = 'running') }
      return a
    }
    const [stala, jedna] = [nova(Infinity), nova(1)]
    const stoj = uspavaj({ getAnimations: () => [stala, jedna] } as unknown as HTMLElement)
    vi.advanceTimersByTime(50_000)
    okno.dispatchEvent(new Event('pointerdown'))
    vi.advanceTimersByTime(50_000)
    expect(stala.playState).toBe('running')
    vi.advanceTimersByTime(11_000)
    expect([stala.playState, jedna.playState]).toEqual(['paused', 'running'])
    okno.dispatchEvent(new Event('keydown'))
    expect(stala.playState).toBe('running')
    stoj()
    vi.advanceTimersByTime(120_000)
    expect(stala.playState).toBe('running')
  })
})

describe('živá slučka kreslenia', () => {
  let cas = 0
  let cakaju: { id: number; f: (t: number) => void }[] = []
  let dalsie = 0
  const okno = new EventTarget()
  /** Prebehne snímka: čas sa posunie a zavolá sa, čo na ňu čaká. */
  const snimka = (ms = 16) => {
    cas += ms
    const teraz = cakaju
    cakaju = []
    for (const x of teraz) x.f(cas)
  }
  beforeEach(() => {
    cas = 0
    cakaju = []
    vi.spyOn(performance, 'now').mockImplementation(() => cas)
    vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => (cakaju.push({ id: ++dalsie, f }), dalsie))
    vi.stubGlobal('cancelAnimationFrame', (id: number) => void (cakaju = cakaju.filter((x) => x.id !== id)))
    vi.stubGlobal('addEventListener', okno.addEventListener.bind(okno))
    vi.stubGlobal('removeEventListener', okno.removeEventListener.bind(okno))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('po minúte bez dotyku zaspí a dotyk ju zobudí', () => {
    let krokov = 0
    const stoj = zivaSlucka(() => krokov++)
    snimka()
    snimka()
    expect(krokov).toBe(2)
    snimka(61_000)
    expect(cakaju).toHaveLength(0)
    okno.dispatchEvent(new Event('pointerdown'))
    expect(cakaju).toHaveLength(1)
    snimka()
    expect(krokov).toBe(4)
    stoj()
    expect(cakaju).toHaveLength(0)
    okno.dispatchEvent(new Event('pointerdown'))
    expect(cakaju).toHaveLength(0)
  })
  it('kým niečo beží, nezaspí', () => {
    let bezi = true
    const stoj = zivaSlucka(() => {}, () => bezi)
    snimka(61_000)
    expect(cakaju).toHaveLength(1)
    bezi = false
    snimka()
    expect(cakaju).toHaveLength(0)
    stoj()
  })
})
