// SPDX-License-Identifier: MPL-2.0
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** História prehliadača: krok späť príde až po chvíli, ako naozaj. */
class Historia {
  zaznamy: { state: unknown; hash: string }[]
  kde: number
  ide = true
  constructor(readonly okno: EventTarget, zaznamy: { state: unknown; hash: string }[]) {
    this.zaznamy = zaznamy
    this.kde = zaznamy.length - 1
  }
  get state() {
    return this.zaznamy[this.kde]!.state
  }
  get hash() {
    return this.zaznamy[this.kde]!.hash
  }
  back() {
    if (!this.ide || this.kde === 0) return
    setTimeout(() => {
      this.kde--
      this.okno.dispatchEvent(new Event('popstate'))
    }, 5)
  }
  pushState(state: unknown, _: string, hash = this.hash) {
    this.zaznamy = [...this.zaznamy.slice(0, this.kde + 1), { state, hash }]
    this.kde++
  }
  replaceState(state: unknown, _: string, hash = this.hash) {
    this.zaznamy[this.kde] = { state, hash }
  }
}

describe('obnovenie stránky s otvoreným oknom', () => {
  let okno: EventTarget
  let historia: Historia
  beforeEach(() => {
    vi.resetModules()
    vi.useFakeTimers()
    okno = new EventTarget()
    historia = new Historia(okno, [
      { state: { hlbka: 0 }, hash: '#/hry' },
      { state: { hlbka: 1 }, hash: '#/hry/papier' },
      { state: { hlbka: 1, vrstva: 7 }, hash: '#/hry/papier' },
      { state: { hlbka: 1, vrstva: 8 }, hash: '#/hry/papier' },
    ])
    vi.stubGlobal('history', historia)
    vi.stubGlobal('location', { get hash() { return historia.hash } })
    vi.stubGlobal('addEventListener', okno.addEventListener.bind(okno))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('záznamy po oknách sa opustia a prvý krok späť ide o obrazovku vyššie', async () => {
    const { cesta } = await import('../src/lib/cesta.svelte')
    await vi.advanceTimersByTimeAsync(50)
    expect(historia.kde).toBe(1)
    expect(cesta.teraz).toEqual({ modul: 'hry', casti: ['papier'] })
    history.back()
    await vi.advanceTimersByTimeAsync(50)
    expect(cesta.teraz).toEqual({ modul: 'hry', casti: [] })
  })
  it('keď prehliadač krok nedokončí, ďalšia navigácia neostane čakať', async () => {
    historia.ide = false
    const { cesta, chod } = await import('../src/lib/cesta.svelte')
    chod('nakupy')
    expect(cesta.teraz.modul).toBe('hry')
    await vi.advanceTimersByTimeAsync(1100)
    expect(cesta.teraz.modul).toBe('nakupy')
  })
})
