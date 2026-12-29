// SPDX-License-Identifier: MPL-2.0
// Obrazovka modulu sa nesmie vykresliť bez svojich textov, aj keď sa jazyk aplikácie ešte len načítava (pomalý telefón).
import { afterEach, describe, expect, it, vi } from 'vitest'

async function spusti(texty: () => Promise<void>) {
  vi.resetModules()
  vi.stubGlobal('navigator', { languages: ['en-GB'] })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }))
  vi.stubGlobal('getComputedStyle', () => ({ backgroundColor: '#fff' }))
  vi.stubGlobal('document', { documentElement: { dataset: {} }, body: {}, querySelector: () => null })
  vi.doMock('../src/texty/en', async (povodne) => {
    await texty()
    return await povodne()
  })
  return await import('../src/lib/vzhlad.svelte')
}

afterEach(() => {
  vi.doUnmock('../src/texty/en')
  vi.unstubAllGlobals()
})

describe('texty modulov', () => {
  it('modul otvorený skôr, než sa jazyk dočítal, naň počká a dostane svoje texty', async () => {
    let pusti = () => {}
    const { spustiVzhlad, pripojTexty, txt } = await spusti(() => new Promise((h) => (pusti = h)))
    const start = spustiVzhlad()
    const nacitane: string[] = []
    let pripraveny = false
    const modul = pripojTexty(async (jazyk) => void nacitane.push(jazyk)).then(() => (pripraveny = true))
    await new Promise((h) => setTimeout(h, 50))
    expect(pripraveny).toBe(false)
    pusti()
    await Promise.all([start, modul])
    expect(nacitane).toEqual(['en'])
    expect(txt().moduly.pripomienky).toBe('Reminders')
  })

  it('keď sa jazyk nenačíta, celá aplikácia aj moduly sú po slovensky', async () => {
    const { spustiVzhlad, pripojTexty, txt } = await spusti(() => Promise.reject(new Error('bez internetu')))
    const start = spustiVzhlad()
    const nacitane: string[] = []
    await Promise.all([start, pripojTexty(async (jazyk) => void nacitane.push(jazyk))])
    expect(nacitane).toEqual(['sk'])
    expect(txt().moduly.pripomienky).toBe('Pripomienky')
  })
})
