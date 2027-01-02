// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { hned } from '../src/moduly/hry/hladanie'
import { nahodaZo } from '../src/moduly/hry/nahoda'
import { type Farba, mozne, najdiTah, novaPartia, otocene, pocet, prehraj, tahaj, type Uroven, zaciatok } from '../src/moduly/hry/reversi/logika'

describe('pravidlá Reversi', () => {
  it('začiatok má štyri ťahy a prvý otočí jeden kameň', () => {
    expect(mozne(zaciatok(), 1)).toEqual([19, 26, 37, 44])
    const h = tahaj(novaPartia(), 19)!
    expect([pocet(h.doska, 1), pocet(h.doska, 2), h.naTahu]).toEqual([4, 1, 2])
    expect(tahaj(novaPartia(), 0)).toBeUndefined()
  })
  it('otáča vo všetkých smeroch a od najbližších', () => {
    const d = new Uint8Array(64)
    for (const p of [1, 2, 3, 8, 16, 9, 18]) d[p] = 2
    for (const p of [4, 24, 27]) d[p] = 1
    expect(otocene(d, 0, 1)).toEqual([1, 2, 3, 8, 16, 9, 18])
  })
  // Počty pozícií do hĺbky sú známe; chyba v pravidlách by ich zmenila.
  it('počet pozícií do hĺbky 6', () => {
    const perft = (h: ReturnType<typeof novaPartia>, n: number): number => (n === 0 || h.koniec ? 1 : h.mozne.reduce((a, p) => a + perft(tahaj(h, p)!, n - 1), 0))
    expect([1, 2, 3, 4, 5, 6].map((n) => perft(novaPartia(), n))).toEqual([4, 12, 56, 244, 1396, 8200])
  })
  it('kto nemá ťah, čaká, a pokazený záznam sa nečíta', () => {
    const r = nahodaZo(3)
    let cakal = 0
    for (let i = 0; i < 60; i++) {
      let h = novaPartia()
      while (!h.koniec) {
        h = tahaj(h, h.mozne[Math.floor(r() * h.mozne.length)]!)!
        if (h.caka) cakal++
        if (!h.koniec) expect(h.mozne.length).toBeGreaterThan(0)
      }
      expect(mozne(h.doska, 1).length + mozne(h.doska, 2).length).toBe(0)
      expect(prehraj(h.tahy)!.doska).toEqual(h.doska)
    }
    expect(cakal).toBeGreaterThan(0)
    expect(prehraj([0])).toBeUndefined()
  })
})

it('vyšší stupeň poráža nižší', () => {
  const r = nahodaZo(11)
  const zapas = (a: Uroven, b: Uroven, n: number) => {
    let vyhral = 0
    for (let i = 0; i < n; i++) {
      let h = novaPartia()
      const moja: Farba = i % 2 === 0 ? 1 : 2
      while (!h.koniec) h = tahaj(h, hned(najdiTah(h, h.naTahu === moja ? a : b, r), 90))!
      if (pocet(h.doska, moja) > 32) vyhral++
    }
    return vyhral
  }
  expect(zapas('stredna', 'lahka', 10)).toBeGreaterThanOrEqual(8)
  expect(zapas('tazka', 'stredna', 6)).toBeGreaterThanOrEqual(5)
}, 60000)
