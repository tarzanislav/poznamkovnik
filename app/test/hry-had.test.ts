// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { stredova } from '../src/moduly/hry/had/kresli'
import { krok, novaHra, otoc, platny, rozmery, type Smer, type StavHada, trvanieKroku, volnePolicko } from '../src/moduly/hry/had/logika'
import { nahodaZo } from '../src/moduly/hry/nahoda'

const r = nahodaZo(3)
const had = (telo: readonly (readonly [number, number])[], zmena: Partial<StavHada> = {}): StavHada => ({
  stlpcov: 10, riadkov: 8, volny: false, telo: telo.map(([x, y]) => ({ x, y })), predChvost: { x: telo.at(-1)![0], y: telo.at(-1)![1] }, smer: 'vpravo', obraty: [],
  ovocie: { x: 9, y: 7, druh: 'jablko' }, rast: 0, body: 0, zjedene: 0, ...zmena,
})
const RAD = [[5, 4], [4, 4], [3, 4], [2, 4]] as const

describe('had', () => {
  it('ide dopredu a chvost ho nasleduje', () => {
    const { stav, udalost } = krok(had(RAD), r)
    expect(udalost).toBe('nic')
    expect(stav.telo.map((p) => p.x)).toEqual([6, 5, 4, 3])
    expect(stav.predChvost).toEqual({ x: 2, y: 4 })
  })
  it('narazí do plota, cez voľný okraj prejde na druhú stranu', () => {
    const pri = [[9, 4], [8, 4], [7, 4]] as const
    expect(krok(had(pri), r).udalost).toBe('naraz')
    const { stav, udalost } = krok(had(pri, { volny: true }), r)
    expect(udalost).toBe('nic')
    expect(stav.telo[0]).toEqual({ x: 0, y: 4 })
  })
  it('narazí do seba, ale na políčko, z ktorého chvost práve uhol, smie', () => {
    const stvorec = [[4, 4], [4, 5], [5, 5], [5, 4]] as const
    expect(krok(had(stvorec, { smer: 'vpravo' }), r).udalost).toBe('nic')
    expect(krok(had(stvorec, { smer: 'vpravo', rast: 1 }), r).udalost).toBe('naraz')
    expect(krok(had([[4, 4], [4, 5], [5, 5], [5, 4], [5, 3]], { smer: 'vpravo' }), r).udalost).toBe('naraz')
  })
  it('na mieste sa neotočí a pamätá si najviac dva obraty', () => {
    const z = had(RAD)
    expect(otoc(z, 'vlavo').obraty).toEqual([])
    expect(otoc(z, 'vpravo').obraty).toEqual([])
    const kroky: Smer[] = ['hore', 'vlavo', 'dole']
    expect(kroky.reduce(otoc, z).obraty).toEqual(['hore', 'vlavo'])
  })
  it('po ovocí narastie o jedno, dostane 10 bodov a nové ovocie neleží na ňom', () => {
    const { stav, udalost } = krok(had(RAD, { ovocie: { x: 6, y: 4, druh: 'hrozno' } }), r)
    expect(udalost).toBe('ovocie')
    expect([stav.body, stav.zjedene]).toEqual([10, 1])
    expect(stav.telo).not.toContainEqual({ x: stav.ovocie.x, y: stav.ovocie.y })
    expect(stav.ovocie.druh).not.toBe('hrozno')
    expect(krok(stav, r).stav.telo).toHaveLength(5)
  })
  it('hviezda príde po piatom ovocí, po chvíli zmizne a dá 50 bodov', () => {
    let { stav } = krok(had(RAD, { zjedene: 4, ovocie: { x: 6, y: 4, druh: 'hrozno' } }), r)
    expect(stav.hviezda).toBeDefined()
    expect(krok({ ...stav, hviezda: { x: 7, y: 4, ostava: 9 }, ovocie: { x: 0, y: 0, druh: 'hruska' } }, r)).toMatchObject({ udalost: 'hviezda', stav: { body: 60 } })
    stav = { ...stav, volny: true, hviezda: { x: 0, y: 0, ostava: 1 }, ovocie: { x: 1, y: 1, druh: 'hruska' } }
    expect(krok(stav, r).stav.hviezda).toBeUndefined()
  })
  it('na plnej lúke sa voľné políčko nehľadá donekonečna', () => {
    expect(volnePolicko({ stlpcov: 2, riadkov: 1 }, [{ x: 0, y: 0 }, { x: 1, y: 0 }], r)).toBeUndefined()
    expect(krok(had([[0, 0], [0, 1], [1, 1]], { stlpcov: 2, riadkov: 2, rast: 1, ovocie: { x: 1, y: 0, druh: 'jablko' } }), r).udalost).toBe('plno')
  })
  it('zrýchľuje, ale nie donekonečna', () => {
    for (const o of ['pokojna', 'stredna', 'rychla']) {
      expect(trvanieKroku(o, 10)).toBeLessThan(trvanieKroku(o, 0))
      expect(trvanieKroku(o, 500)).toBeGreaterThan(75)
    }
  })
  it('lúka má pri každom tvare obrazovky podobne políčok', () => {
    for (const [w, h] of [[320, 380], [390, 560], [1000, 640], [700, 300]] as const) {
      const { stlpcov, riadkov } = rozmery(w, h)
      expect(stlpcov * riadkov, `${w}×${h}`).toBeGreaterThan(205)
      expect(stlpcov * riadkov, `${w}×${h}`).toBeLessThan(255)
    }
  })
  it('uloženú hru spozná, poškodenú odmietne', () => {
    const z = novaHra(12, 19, true, r)
    expect(platny(JSON.parse(JSON.stringify(z)))).toBe(true)
    for (const x of [null, {}, { ...z, telo: [] }, { ...z, smer: 'x' }, { ...z, ovocie: { x: 99, y: 0, druh: 'jablko' } }]) expect(platny(x)).toBe(false)
  })
  it('stredová čiara je plynulá aj pri prechode cez okraj', () => {
    const s = krok(had([[9, 4], [8, 4], [7, 4], [7, 5], [7, 6]], { volny: true }), r).stav
    for (const p of [0, 0.3, 0.7, 1]) {
      const os = stredova(s, p)
      for (let i = 1; i < os.length; i++) expect(Math.hypot(os[i]!.x - os[i - 1]!.x, os[i]!.y - os[i - 1]!.y)).toBeLessThan(0.3)
    }
    expect(stredova(s, 0)[0]!.x - stredova(s, 1)[0]!.x).toBeCloseTo(-1)
  })
})
