// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { nahodaZo } from '../src/moduly/hry/nahoda'
import * as prsi from '../src/moduly/hry/prsi/logika'
import * as sedma from '../src/moduly/hry/sedma/logika'
import { DESIATKA, DOLNIK, ESO, GULA, HORNIK, karta, KRAL, OSMA, SEDMA, SRDCE, ZALUD, ZELEN } from '../src/moduly/hry/sedmove/karty'

describe('prší', () => {
  const r = nahodaZo(1)
  const stol = (kopa: number[], ruky: number[][], ine: Partial<prsi.Stav> = {}): prsi.Stav => ({ ruky, kopa, zasoba: [karta(ZELEN, OSMA), karta(ZELEN, KRAL), karta(ZELEN, ESO)], farba: kopa.at(-1)! >> 3, trest: 0, stoj: false, naTahu: 0, ...ine })
  it('farba, hodnota alebo horník', () => {
    const s = stol([karta(SRDCE, OSMA)], [[karta(SRDCE, KRAL), karta(GULA, OSMA), karta(GULA, KRAL), karta(ZALUD, HORNIK)], [1]])
    expect(prsi.hratelne(s)).toEqual([karta(SRDCE, KRAL), karta(GULA, OSMA), karta(ZALUD, HORNIK)])
    const po = prsi.urob(s, { k: karta(ZALUD, HORNIK), farba: GULA }, r)
    expect(po.farba).toBe(GULA)
    expect(prsi.smie(po, karta(GULA, KRAL))).toBe(true)
    expect(prsi.smie(po, karta(ZALUD, KRAL))).toBe(false)
  })
  it('sedmy sa sčítajú, kto neprebije, berie; eso zastaví', () => {
    let s = stol([karta(SRDCE, OSMA)], [[karta(SRDCE, SEDMA), 9], [karta(GULA, SEDMA), 10], [karta(GULA, KRAL), karta(ZALUD, HORNIK)]])
    s = prsi.urob(prsi.urob(s, { k: karta(SRDCE, SEDMA) }, r), { k: karta(GULA, SEDMA) }, r)
    expect([s.trest, prsi.hratelne(s).length, prsi.kolkoBerie(s)]).toEqual([4, 0, 4])
    s = prsi.urob(s, 'tahaj', r)
    expect([s.ruky[2]!.length, s.trest, s.naTahu]).toEqual([6, 0, 0])
    const e = prsi.urob(stol([karta(SRDCE, OSMA)], [[karta(SRDCE, ESO), 9], [karta(SRDCE, KRAL)]]), { k: karta(SRDCE, ESO) }, r)
    expect([prsi.hratelne(e).length, prsi.kolkoBerie(e)]).toEqual([0, 0])
    expect(prsi.urob(e, 'tahaj', r)).toMatchObject({ naTahu: 0, stoj: false, ruky: [[9], [karta(SRDCE, KRAL)]] })
  })
  it('celé partie sa dohrajú a žiadna karta sa nestratí', () => {
    const vyhry = [0, 0, 0, 0]
    for (let z = 1; z <= 60; z++) {
      const q = nahodaZo(z)
      let s = prsi.rozdaj(2 + (z % 3), q)
      for (let i = 0; i < 600 && prsi.vitaz(s) === undefined; i++) {
        s = prsi.urob(s, prsi.najdiTah(s, q), q)
        expect(prsi.jeStav(JSON.parse(JSON.stringify(s)), s.ruky.length)).toBe(true)
      }
      expect(prsi.vitaz(s), String(z)).toBeDefined()
      vyhry[prsi.vitaz(s)!]!++
    }
    expect(vyhry[0]).toBeGreaterThan(8)
  })
})

describe('sedma', () => {
  const stol = (...ruky: number[][]): sedma.Stav => ({ ruky, zasoba: [], kopa: [], zacal: 0, drzi: 0, naTahu: 0, zobrate: [[], []] })
  const [D, E] = [(f: number) => karta(f, DESIATKA), (f: number) => karta(f, ESO)]
  it('berie posledný, kto dal rovnakú hodnotu alebo sedmu; začínajúci môže prebiť', () => {
    let s = stol([D(SRDCE), D(GULA)], [karta(GULA, SEDMA), E(GULA)])
    s = sedma.urob(sedma.urob(s, D(SRDCE)), karta(GULA, SEDMA))
    expect([s.drzi, sedma.rozhodujeSa(s), sedma.kopaHotova(s)]).toEqual([1, true, false])
    expect(sedma.hratelne(s)).toEqual([D(GULA)])
    const nechal = sedma.urob(s, 'nechaj')
    expect([sedma.body(nechal, 1), nechal.naTahu]).toEqual([10, 1])
    s = sedma.urob(sedma.urob(s, D(GULA)), E(GULA))
    expect([s.drzi, sedma.kopaHotova(s)]).toEqual([0, true])
    s = sedma.odnes(s)
    expect([sedma.koniec(s), sedma.body(s, 0), sedma.body(s, 1)]).toEqual([true, 40, 0])
  })
  it('kto nemá čím prebiť, kôpku stratí; v páre ju drží aj spoluhráč', () => {
    expect(sedma.kopaHotova(sedma.urob(sedma.urob(stol([1, 2], [karta(GULA, SEDMA), 3]), 1), karta(GULA, SEDMA)))).toBe(true)
    let s = stol([karta(SRDCE, KRAL), 1], [karta(SRDCE, DOLNIK), 2], [karta(GULA, KRAL), 3], [karta(GULA, DOLNIK), 4])
    for (const k of [karta(SRDCE, KRAL), karta(SRDCE, DOLNIK), karta(GULA, KRAL), karta(GULA, DOLNIK)]) s = sedma.urob(s, k)
    expect([s.drzi, sedma.kopaHotova(s), sedma.odnes(s).naTahu]).toEqual([2, true, 2])
  })
  it('celé partie: vždy 90 bodov, nikto nemá viac ako štyri karty', () => {
    for (let z = 1; z <= 40; z++) {
      const q = nahodaZo(z)
      let s = sedma.rozdaj(z % 2 ? 2 : 4, q)
      for (let i = 0; i < 200 && !sedma.koniec(s); i++) {
        if (sedma.kopaHotova(s)) s = sedma.odnes(s)
        else {
          const t = sedma.najdiTah(s, q)
          if (t !== 'nechaj') expect(sedma.hratelne(s)).toContain(t)
          s = sedma.urob(s, t)
        }
        expect(Math.max(...s.ruky.map((x) => x.length))).toBeLessThan(5)
        expect(sedma.jeStav(s, s.ruky.length)).toBe(true)
      }
      expect(sedma.body(s, 0) + sedma.body(s, 1), String(z)).toBe(90)
    }
  })
})
