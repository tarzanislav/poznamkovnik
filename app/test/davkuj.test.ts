// SPDX-License-Identifier: MPL-2.0
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { davkuj } from '../src/lib/davkuj'

describe('spájanie prekreslení', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('prvá zmena sa ukáže hneď, ďalšie spolu a posledná sa nestratí', async () => {
    let hodnota = 0
    const ukazane: number[] = []
    const d = davkuj(async () => void ukazane.push(hodnota), 250)
    for (hodnota = 1; hodnota <= 100; hodnota++) {
      d.ohlas()
      await vi.advanceTimersByTimeAsync(10)
    }
    hodnota = 100
    await vi.advanceTimersByTimeAsync(1000)
    expect(ukazane[0]).toBe(1)
    expect(ukazane.at(-1)).toBe(100)
    expect(ukazane.length).toBeLessThan(7)
    hodnota = 101
    d.ohlas()
    expect(ukazane.at(-1)).toBe(101)
  })
  it('po zrušení už nič neprekreslí', async () => {
    const kresli = vi.fn(async () => {})
    const d = davkuj(kresli, 250)
    d.ohlas()
    d.ohlas()
    d.zrus()
    d.ohlas()
    await vi.advanceTimersByTimeAsync(1000)
    expect(kresli).toHaveBeenCalledTimes(1)
  })
})
