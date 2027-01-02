// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import {
  hodnotaHotovosti, type Hotovost, medzi, nahodaZo, najlepsiVydavok, NOMINALY, odoberHotovost, platnaHotovost, pocetKusov, podiel, posudVydavok, pridajHotovost,
  rozdel, rozpisDph, spojDph, zaokruhliHotovost,
} from '../src/index'
import { mam, odmietne } from './pomocky'

describe('celé čísla', () => {
  it('podiel zaokrúhľuje polovicu od nuly rovnako hore aj dole a nikdy nevráti −0', () => {
    expect([podiel(5, 2), podiel(-5, 2), podiel(4, 3), podiel(-4, 3), podiel(5, 3), podiel(0, 7)]).toEqual([3, -3, 1, -1, 2, 0])
    expect(Object.is(podiel(-1, 5), 0)).toBe(true)
  })

  it('rozdelená suma dá vždy presne celok a nikto nedostane viac než svoj diel nahor', () => {
    const r = nahodaZo(1)
    for (let i = 0; i < 500; i++) {
      const vahy = Array.from({ length: medzi(r, 1, 12) }, () => medzi(r, 0, 3000))
      const spolu = vahy.reduce((a, b) => a + b, 0)
      const suma = medzi(r, 0, spolu)
      const casti = rozdel(suma, vahy)
      expect(casti.reduce((a, b) => a + b, 0)).toBe(spolu === 0 ? 0 : suma)
      casti.forEach((c, j) => expect(c).toBeLessThanOrEqual(vahy[j]!))
    }
  })
})

describe('zaokrúhlenie hotovosti', () => {
  it('každá koncovka ide tam, kam má', () => {
    const koniec = [0, 0, 0, 5, 5, 5, 5, 5, 10, 10]
    for (const zaklad of [10, 90, 100, 1230, 99_990]) {
      koniec.forEach((k, i) => expect(zaokruhliHotovost(zaklad + i, 5), String(zaklad + i)).toBe(zaklad + k))
    }
  })

  it('suma 1 až 2 centy je 5 centov, nula ostáva nulou a vrátenie sa zaokrúhľuje rovnako', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((s) => zaokruhliHotovost(s, 5))).toEqual([0, 5, 5, 5, 5, 5, 5, 5, 10, 10])
    for (let s = 0; s < 200; s++) expect(zaokruhliHotovost(-s, 5)).toBe(-zaokruhliHotovost(s, 5) || 0)
  })
})

describe('výdavok', () => {
  it('pri plnej zásuvke je z najmenšieho počtu kusov', () => {
    const plna = Object.fromEntries(NOMINALY.map((n) => [n, 50])) as Hotovost
    expect(najlepsiVydavok(1865, plna)).toEqual({ 1000: 1, 500: 1, 200: 1, 100: 1, 50: 1, 10: 1, 5: 1 })
    expect(najlepsiVydavok(0, plna)).toEqual({})
  })

  it('berie len to, čo v zásuvke je, aj keď brať najväčšie nestačí', () => {
    expect(najlepsiVydavok(6000, { 5000: 1, 2000: 3, 500: 1 })).toEqual({ 2000: 3 })
    expect(najlepsiVydavok(60, { 50: 1, 20: 3, 5: 1 })).toEqual({ 20: 3 })
    expect(najlepsiVydavok(80, { 50: 1, 20: 4, 10: 1 })).toEqual({ 50: 1, 20: 1, 10: 1 })
    expect(najlepsiVydavok(30, { 50: 9, 20: 1, 5: 1 })).toBeUndefined()
    expect(najlepsiVydavok(500, { 200: 2 })).toBeUndefined()
  })

  it('v náhodných zásuvkách nájde to isté čo úplné prehľadanie', () => {
    const r = nahodaZo(7)
    const male = [200, 100, 50, 20, 10, 5] as const
    for (let i = 0; i < 300; i++) {
      const z = Object.fromEntries(male.map((n) => [n, medzi(r, 0, 3)])) as Hotovost
      const suma = medzi(r, 1, 100) * 5
      let najmenej = Infinity
      const skus = (j: number, zostava: number, k: number): void => {
        if (zostava === 0) najmenej = Math.min(najmenej, k)
        if (zostava <= 0 || j === male.length) return
        for (let x = 0; x <= z[male[j]!]!; x++) skus(j + 1, zostava - x * male[j]!, k + x)
      }
      skus(0, suma, 0)
      const von = najlepsiVydavok(suma, z)
      expect(von ? pocetKusov(von) : Infinity, JSON.stringify([suma, z])).toBe(najmenej)
      if (von) expect([hodnotaHotovosti(von), odoberHotovost(z, von).ok]).toEqual([suma, true])
    }
  })

  it('posúdi, čo žiak vydal', () => {
    const z: Hotovost = { 500: 1, 200: 3, 100: 5, 50: 2 }
    expect(posudVydavok(650, { 500: 1, 100: 1, 50: 1 }, z)).toMatchObject({ vysledok: 'spravny', rozdiel: 0 })
    expect(posudVydavok(650, { 200: 3, 50: 1 }, z)).toMatchObject({ vysledok: 'zbytocne_vela', rozdiel: 0 })
    expect(posudVydavok(650, { 500: 1, 100: 1 }, z)).toMatchObject({ vysledok: 'nespravny', rozdiel: -50 })
    expect(posudVydavok(650, { 500: 1, 200: 1 }, z)).toMatchObject({ vysledok: 'nespravny', rozdiel: 50 })
    // Keď päťeurovka nie je, tri dvojeurovky sú najlepšie možné.
    expect(posudVydavok(650, { 200: 3, 50: 1 }, { 200: 3, 100: 5, 50: 2 })).toMatchObject({ vysledok: 'spravny' })
  })

  it('zo zásuvky sa nedá vybrať, čo v nej nie je, a neplatná hotovosť sa pozná', () => {
    odmietne(odoberHotovost({ 100: 1 }, { 100: 2 }), 'nie_je_v_zasuvke')
    expect(mam(odoberHotovost({ 100: 2, 5: 1 }, { 100: 2 }))).toEqual({ 5: 1 })
    expect(pridajHotovost({ 100: 2 }, { 100: 1, 1: 3 })).toEqual({ 100: 3, 1: 3 })
    for (const zle of [{ 3: 1 }, { 100: -1 }, { 100: 1.5 }]) expect(platnaHotovost(zle as Hotovost)).toBe(false)
  })
})

describe('DPH', () => {
  it('základ a daň dajú pri náhodných košíkoch vždy presne sumu', () => {
    const r = nahodaZo(3)
    for (let i = 0; i < 1000; i++) {
      // 10 a 20 % sú tu preto, že pri párnych sadzbách vychádza daň aj presne na pol centu.
      const polozky = Array.from({ length: medzi(r, 1, 30) }, () => ({ suma: medzi(r, -500, 5000), sadzba: [0, 5, 10, 19, 20, 23][medzi(r, 0, 5)]! }))
      const rozpis = rozpisDph(polozky)
      for (const x of rozpis) expect(x.zaklad + x.dan).toBe(x.spolu)
      expect(rozpis.reduce((n, x) => n + x.spolu, 0)).toBe(polozky.reduce((n, x) => n + x.suma, 0))
      expect(rozpis.map((x) => x.sadzba)).toEqual([...new Set(polozky.map((p) => p.sadzba))].sort((a, b) => b - a))
    }
  })

  it('daň je z ceny s daňou, mimo DPH je nula a denný rozpis je súčet dokladov', () => {
    expect(rozpisDph([{ suma: 123, sadzba: 23 }, { suma: 105, sadzba: 5 }, { suma: 15, sadzba: 0 }])).toEqual([
      { sadzba: 23, zaklad: 100, dan: 23, spolu: 123 }, { sadzba: 5, zaklad: 100, dan: 5, spolu: 105 }, { sadzba: 0, zaklad: 15, dan: 0, spolu: 15 },
    ])
    const doklady = Array.from({ length: 10 }, () => rozpisDph([{ suma: 3, sadzba: 23 }]))
    expect(spojDph(doklady)).toEqual([{ sadzba: 23, zaklad: 20, dan: 10, spolu: 30 }])
  })
})
