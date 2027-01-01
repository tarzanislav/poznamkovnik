// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { daSaTahat, NAJVACSIE, novySad, platny, posun, pridaj, SMERY, tahaj, type StavSadu } from '../src/moduly/hry/ovocie/logika'

const pole = (...rady: readonly string[]) => rady.flatMap((r) => r.split(' ').map(Number))

describe('ovocný sad', () => {
  it('posúva až k stene a rovnaké dvojice spojí na väčšie, každé najviac raz', () => {
    const p = posun(pole('1 1 1 1', '0 2 0 2', '3 0 0 0', '1 2 1 2'), 'vlavo')!
    expect(p.pole).toEqual(pole('2 2 0 0', '3 0 0 0', '3 0 0 0', '1 2 1 2'))
    expect(p.spojenia).toEqual([{ kde: 0, druh: 2 }, { kde: 1, druh: 2 }, { kde: 4, druh: 3 }])
    // 2 + 2 + 5 bodov a dve ďalšie spojenia, každé o polovicu viac
    expect(p.body).toBe(18)
  })
  it('spája sa pri stene, ku ktorej sa ťahá', () => {
    const stlpec = pole('1 0 0 0', '1 0 0 0', '1 0 0 0', '0 0 0 0')
    expect(posun(stlpec, 'hore')!.pole).toEqual(pole('2 0 0 0', '1 0 0 0', '0 0 0 0', '0 0 0 0'))
    expect(posun(stlpec, 'dole')!.pole).toEqual(pole('0 0 0 0', '0 0 0 0', '1 0 0 0', '2 0 0 0'))
    expect(posun(pole('0 0 0 0', '1 1 1 0', '0 0 0 0', '0 0 0 0'), 'vpravo')!.pole).toEqual(pole('0 0 0 0', '0 0 1 2', '0 0 0 0', '0 0 0 0'))
  })
  it('ťah, pri ktorom sa nič nepohne, ťahom nie je', () => {
    expect(posun(pole('1 2 0 0', '3 0 0 0', '0 0 0 0', '0 0 0 0'), 'vlavo')).toBeUndefined()
    expect(tahaj({ pole: pole('1 2 0 0', '3 0 0 0', '0 0 0 0', '0 0 0 0'), body: 0, zarodok: 1, najvacsie: 3, kosov: 0 }, 'vlavo')).toBeUndefined()
  })
  it('dva melóny idú do koša a uvoľnia miesto, ostatné sa doň posunie', () => {
    const M = NAJVACSIE
    const p = posun(pole(`${M} ${M} 1 0`, '0 0 0 0', '0 0 0 0', '0 0 0 0'), 'vlavo')!
    expect(p.pole).toEqual(pole('1 0 0 0', '0 0 0 0', '0 0 0 0', '0 0 0 0'))
    expect(p.body).toBe(3000)
    const s = tahaj({ pole: pole(`${M} ${M} 1 0`, '0 0 0 0', '0 0 0 0', '0 0 0 0'), body: 10, zarodok: 4, najvacsie: M, kosov: 0 }, 'vlavo')!.stav
    expect([s.body, s.kosov, s.najvacsie]).toEqual([3010, 1, M])
  })
  it('vrátený ťah dá to isté nové ovocie', () => {
    const s = novySad(77)
    const smer = SMERY.find((m) => tahaj(s, m))!
    expect(tahaj(s, smer)).toEqual(tahaj(s, smer))
  })
  it('nové sú väčšinou čučoriedky a občas čerešne', () => {
    const druhy = Array.from({ length: 2000 }, (_, z) => Math.max(...pridaj(Array(16).fill(0), z * 7919).pole))
    const ceresni = druhy.filter((d) => d === 2).length
    expect(druhy.every((d) => d === 1 || d === 2)).toBe(true)
    expect(ceresni).toBeGreaterThan(130)
    expect(ceresni).toBeLessThan(280)
  })
  it('koniec je, až keď je plno a nič sa nespojí', () => {
    const plno = pole('1 2 1 2', '2 1 2 1', '1 2 1 2', '2 1 2 1')
    expect(daSaTahat(plno)).toBe(false)
    expect(daSaTahat(plno.with(0, 0))).toBe(true)
    expect(daSaTahat(plno.with(0, 2))).toBe(true)
  })
  it('náhodná hra sa vždy skončí a súčet pohybov sedí s políčkami', () => {
    for (let z = 1; z <= 20; z++) {
      let s: StavSadu = novySad(z)
      let tahov = 0
      for (;;) {
        const t = SMERY.map((m) => tahaj(s, m)).find(Boolean)
        if (!t) break
        const pred = s.pole.filter(Boolean).length
        const zberov = t.stav.kosov - s.kosov
        expect(t.stav.pole.filter(Boolean).length).toBe(pred - t.posun.spojenia.length - zberov + 1)
        expect(t.stav.body).toBeGreaterThanOrEqual(s.body)
        s = t.stav
        if (++tahov > 20000) throw new Error('nekonečná hra')
      }
      expect(s.pole.every(Boolean)).toBe(true)
      expect(tahov).toBeGreaterThan(20)
    }
  })
  it('uloženú hru spozná, poškodenú odmietne', () => {
    const s = novySad(5)
    expect(platny(JSON.parse(JSON.stringify(s)))).toBe(true)
    for (const x of [null, 4, {}, { ...s, pole: s.pole.slice(1) }, { ...s, pole: s.pole.with(0, 99) }, { ...s, body: -1 }, { ...s, zarodok: 'x' }, { ...s, pole: Array(16).fill(0) }]) expect(platny(x)).toBe(false)
  })
})
