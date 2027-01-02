// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import {
  DIELY, type Diel, doPohladu, index, krokSpat, krokZnova, N, obal, type Otocenie, podPrstom, poloz, popis, PORADIE, PRAZDNA, precitaj, premietni, pridaj, SADA_DIELOV, SADY,
  type Stlpec, tienNaZem, vnutri, vyska, VYSKA, zacni, zapis, zmen, zMapy, zPohladu, zrno,
} from '../src/moduly/hry/stavby/logika'
import { PREDLOHY } from '../src/moduly/hry/stavby/predlohy'

const OTOCENIA: readonly Otocenie[] = [0, 1, 2, 3]
const sklad = (...d: Diel[]) => d.reduce<Stlpec>((s, x) => poloz(s, x)?.stlpec ?? s, [])

describe('kam diel dosadne', () => {
  it('ďalší ide navrch a výška sa sčíta', () => {
    expect(sklad('mur', 'okno', 'cimburie')).toEqual(['mur', 'okno', 'cimburie'])
    expect(vyska(sklad('mur', 'okno', 'cimburie'))).toBe(2.25)
    expect(poloz(['mur'], 'okno')).toEqual({ stlpec: ['mur', 'okno'], kde: 1 })
  })
  it('strecha sa zdvihne a múr sa vsunie pod ňu', () => expect(poloz(['vezaO', 'strecha'], 'vezaO')).toEqual({ stlpec: ['vezaO', 'vezaO', 'strecha'], kde: 1 }))
  it('ozdoba navrchu sa vymení, strom na zemi ustúpi stavbe', () => {
    expect(poloz(['mur', 'strecha'], 'pochoden')?.stlpec).toEqual(['mur', 'pochoden'])
    expect(poloz(['strom'], 'mur')).toEqual({ stlpec: ['mur'], kde: 0 })
  })
  it('voda a cesta idú pod všetko a len raz', () => {
    expect(poloz(['mur'], 'priekopa')).toEqual({ stlpec: ['priekopa', 'mur'], kde: 0 })
    expect(poloz(['priekopa'], 'priekopa')).toBeUndefined()
    expect(poloz(['priekopa'], 'most')?.stlpec).toEqual(['priekopa', 'most'])
  })
  it('vyššie než strop sa nedá', () => {
    const plny = Array.from({ length: VYSKA }, () => 'mur' as const)
    expect(vyska(plny)).toBe(VYSKA)
    for (const d of ['mur', 'cimburie', 'strecha'] as const) expect(poloz(plny, d)).toBeUndefined()
    expect(poloz(plny, 'priekopa')).toBeDefined()
  })
})

describe('pohľad', () => {
  it('štyri otočenia sú navzájom jednoznačné a dajú sa vrátiť', () => {
    for (const r of OTOCENIA) {
      const vsetky = new Set<string>()
      for (let i = 0; i < N * N; i++) {
        const [x, y] = [i % N, Math.floor(i / N)]
        const [a, b] = doPohladu(x, y, r)
        expect(vnutri(a, b)).toBe(true)
        expect(zPohladu(a, b, r)).toEqual([x, y])
        vsetky.add(`${a} ${b}`)
      }
      expect(vsetky.size).toBe(N * N)
    }
  })
  it('ďalšie otočenie je to isté ako otočiť o 90° ešte raz', () => {
    for (const r of [0, 1, 2] as const) expect(doPohladu(2, 7, (r + 1) as Otocenie)).toEqual(doPohladu(...doPohladu(2, 7, r), 1))
  })
  it('kreslí sa odzadu: každý sused vpredu príde až potom', () => {
    const kedy = new Map(PORADIE.map(([a, b], i) => [index(a, b), i]))
    expect(kedy.size).toBe(N * N)
    for (const [a, b] of PORADIE) for (const [c, d] of [[a + 1, b], [a, b + 1]] as const) if (vnutri(c, d)) expect(kedy.get(index(c, d))).toBeGreaterThan(kedy.get(index(a, b))!)
  })
  it('pod prstom je to políčko, na ktoré človek ukázal, pri každom otočení', () => {
    for (const r of OTOCENIA) {
      for (let i = 0; i < N * N; i++) {
        const [a, b] = doPohladu(i % N, Math.floor(i / N), r)
        const p = podPrstom(...premietni(a + 0.5, b + 0.5, 0), () => 0)!
        expect(zPohladu(p[0], p[1], r)).toEqual([i % N, Math.floor(i / N)])
      }
    }
  })
  it('veža sa dá chytiť za stenu aj za strechu a zakryje to, čo je za ňou', () => {
    const veza = (a: number, b: number) => (a === 5 && b === 5 ? 6 : 0)
    expect(podPrstom(...premietni(5.5, 5.5, 6), veza)).toEqual([5, 5])
    expect(podPrstom(...premietni(5.5, 6, 3), veza)).toEqual([5, 5])
    expect(podPrstom(...premietni(3.5, 3.5, 0), veza)).toEqual([5, 5])
    expect(podPrstom(...premietni(6.5, 6.5, 0), veza)).toEqual([6, 6])
  })
  it('vedľa podložky nie je nič', () => {
    for (const [a, b] of [[-1, -1], [11, 5], [5, 11.2]] as const) expect(podPrstom(...premietni(a, b, 0), () => 0)).toBeUndefined()
  })
})

describe('história', () => {
  const a = zmen(PRAZDNA, 3, ['mur'])
  const b = zmen(a, 4, ['mur'])
  it('späť a znova, nový krok zahodí budúcnosť', () => {
    const h = pridaj(pridaj(zacni(PRAZDNA), a), b)
    expect(krokSpat(h).teraz).toBe(a)
    expect(krokZnova(krokSpat(h))).toEqual(h)
    expect(krokSpat(krokSpat(krokSpat(h))).teraz).toBe(PRAZDNA)
    expect(pridaj(krokSpat(h), PRAZDNA).znova).toEqual([])
    expect(krokZnova(h)).toBe(h)
    expect(pridaj(h, b)).toBe(h)
  })
  it('pamätá si najviac 80 krokov', () => {
    let h = zacni(PRAZDNA)
    for (let i = 0; i < 200; i++) h = pridaj(h, zmen(h.teraz, i % 100, ['mur']))
    expect(h.spat.length).toBe(80)
  })
})

describe('zápis do zariadenia', () => {
  it('čo sa uloží, to sa aj prečíta; predlohy tiež', () => {
    for (const sada of SADY) for (const { stavba } of PREDLOHY[sada]) expect(precitaj(zapis(stavba), sada)).toEqual(stavba)
  })
  it('kódy dielov sa neopakujú a každý diel je v niektorej sade', () => {
    const d = Object.values(DIELY)
    expect(new Set(d.map((x) => x.kod)).size).toBe(d.length)
    expect(new Set([...SADA_DIELOV.hrad, ...SADA_DIELOV.mesto]).size).toBe(d.length)
  })
  it('nezmysel je prázdna podložka, cudzie a prebytočné diely sa vynechajú', () => {
    for (const x of [undefined, null, 5, {}, [], '', 'm,m', 'x'.repeat(99999)]) expect(precitaj(x, 'hrad')).toBe(PRAZDNA)
    const s = precitaj(['m?gm', 'm'.repeat(30), ...Array<string>(98).fill('')].join(','), 'hrad')
    expect(s[0]).toEqual(['mur', 'mur'])
    expect(vyska(s[1]!)).toBe(VYSKA)
  })
})

it('predlohy majú desať riadkov po desať, nič z nich nevypadlo a nie sú prázdne', () => {
  for (const sada of SADY) {
    for (const { id, stavba } of PREDLOHY[sada]) {
      expect(stavba.length, id).toBe(N * N)
      expect(stavba.flat().length, id).toBeGreaterThan(12)
      for (const s of stavba) expect(s.every((d, i) => i === s.length - 1 || !popis(d).vrch), id).toBe(true)
    }
  }
  expect(zMapy('hrad', ['m m'])).toBe(PRAZDNA)
})

it('tieň padá od svetla a vyšší stĺpec má dlhší', () => {
  const [nizky, vysoky] = [1, 4].map((h) => Math.max(...tienNaZem(2, 2, h, 0, 0.6, -0.3).map((p) => p[0])))
  expect(nizky).toBeCloseTo(3.6)
  expect(vysoky).toBeCloseTo(5.4)
  expect(obal([[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 0.5]])).toHaveLength(4)
})

it('zrno je stále rovnaké a rozložené od 0 do 1', () => {
  const z = Array.from({ length: 400 }, (_, i) => zrno(i % 20, Math.floor(i / 20), 3))
  expect(zrno(4, 7, 3)).toBe(z[7 * 20 + 4])
  expect(Math.min(...z)).toBeGreaterThanOrEqual(0)
  expect(Math.max(...z)).toBeLessThan(1)
  const priemer = z.reduce((a, b) => a + b, 0) / z.length
  expect(priemer).toBeGreaterThan(0.42)
  expect(priemer).toBeLessThan(0.58)
})
