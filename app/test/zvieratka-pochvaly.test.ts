// SPDX-License-Identifier: MPL-2.0
import type { Clen, Karticka } from '@poznamkovnik/jadro'
import { describe, expect, it, vi } from 'vitest'
import { jeSymbol } from '../src/lib/symboly'
import { DNI_POCHVALY, obrazokPochvaly, POCHVALY, symbolPochvaly } from '../src/lib/pochvaly'
import { obrazokZvierata, ZVIERATA } from '../src/lib/zvierata'
import { kohoPochvalit } from '../src/moduly/nastenka/logika'
import { JAZYKY } from '../src/texty/jazyky'
import { cs } from '../src/texty/nastenka/cs'
import { de } from '../src/texty/nastenka/de'
import { en } from '../src/texty/nastenka/en'
import { ru } from '../src/texty/nastenka/ru'
import { sk } from '../src/texty/nastenka/sk'
import { TEXTY_ZVIERAT } from '../src/texty/zvierata'

vi.mock('../src/lib/app.svelte', () => ({ jadro: () => ({}) }))
vi.mock('../src/moduly/nastenka/nacitaj', () => ({ nacitajPochvaly: () => Promise.resolve(undefined) }))
const { pochvalyPreMna } = await import('../src/moduly/prehlad/pochvaly.svelte')

const clen = (id: string, navyse: Partial<Clen> = {}): Clen => ({ id, meno: id, farba: 0, rola: 'dospely', pridany: 1, somToJa: false, ...navyse })
const pochvala = (id: string, navyse: Partial<Karticka> = {}): Karticka => ({ id, nastenka: 'hlavna', druh: 'pochvala', nazov: 'Pochvala', komu: 'ja', pochvala: 'super', poradie: 'V', do: '2027-01-07', vytvorene: 1, upravene: 1, vytvoril: 'mama', priestor: 'r', okruh: 'vsetci', ...navyse })

describe('zvieratká a obrázky pochvál', () => {
  it('Id sú v dokumentoch rodín, preto sa nemenia ani nemažú; nové sa len pridávajú', () => {
    expect(ZVIERATA.slice(0, 12)).toEqual(['liska', 'medved', 'sova', 'zajac', 'jelen', 'macka', 'pes', 'ovecka', 'zabka', 'jezko', 'tucniak', 'drak'])
    expect(POCHVALY.slice(0, 12)).toEqual(['dakujem', 'super', 'pomocnik', 'kuchar', 'upratane', 'srdiecka', 'zahradnik', 'ziak', 'sportovec', 'kratky-oddych', 'nakupca', 'hviezdy'])
    // Rovnaké pravidlo má jadro; iné Id by neuložilo.
    for (const id of [...ZVIERATA, ...POCHVALY]) expect(id).toMatch(/^[a-z0-9][a-z0-9-]{0,39}$/)
  })
  it('kým nie je obrázok, ukáže sa podobný symbol; Id z novšej verzie nič nepokazí', () => {
    for (const id of ['liska', 'medved', 'sova', 'zajac', 'macka', 'pes', 'jezko', 'tucniak', 'drak']) expect(obrazokZvierata(id), id).toMatch(/(clen|symbol)-[a-z]+\.webp/)
    for (const id of [undefined, '', 'jednorozec', 'constructor']) expect(obrazokZvierata(id)).toBeUndefined()
    for (const id of [undefined, 'ohnostroj', 'constructor']) expect([obrazokPochvaly(id), symbolPochvaly(id).symbol], id).toEqual([undefined, 'srdce'])
    // Symbol je v kartičke pre staršiu verziu, tá pozná len týchto 120.
    for (const id of POCHVALY) expect(jeSymbol(symbolPochvaly(id).symbol), id).toBe(true)
    expect(new Set(POCHVALY.map((id) => symbolPochvaly(id).symbol)).size).toBe(POCHVALY.length)
  })
  it('každé má meno vo všetkých jazykoch a žiadne dve nie sú rovnaké', () => {
    for (const id of JAZYKY) expect(new Set(Object.values(TEXTY_ZVIERAT[id].mena)).size, id).toBe(ZVIERATA.length)
    for (const t of [sk, cs, en, de, ru]) {
      expect(Object.keys(t.pochvala.obrazky)).toEqual(POCHVALY)
      expect(new Set(Object.values(t.pochvala.obrazky)).size).toBe(POCHVALY.length)
      for (const v of t.pochvala.vety) expect(v.length).toBeLessThanOrEqual(140)
    }
  })
})

describe('pochvala', () => {
  it('pochváliť sa dá každý v rodine okrem mňa, tablet nie', () => {
    expect(kohoPochvalit([clen('ja', { somToJa: true }), clen('dcera', { rola: 'dieta' }), clen('tablet', { rola: 'zariadenie' }), clen('preč', { odobrany: 5 }), clen('mama', { rola: 'hlavny' })]).map((c) => c.id)).toEqual(['dcera', 'mama'])
  })
  it('na Prehľade je len moja, platná a nezavretá; najnovšia prvá', () => {
    const vsetky = [pochvala('stara', { do: '2026-12-31' }), pochvala('prva'), pochvala('druha', { vytvorene: 2 }), pochvala('cudzia', { komu: 'mama' }), pochvala('zavreta'), pochvala('oznam', { druh: 'oznam' })]
    expect(pochvalyPreMna(vsetky, 'ja', '2027-01-01', ['zavreta']).map((k) => k.id)).toEqual(['druha', 'prva'])
    // Posledný deň ešte je, na druhý deň už nie.
    expect(pochvalyPreMna(vsetky, 'ja', '2027-01-07', []).length).toBe(3)
    expect(pochvalyPreMna(vsetky, 'ja', '2027-01-08', [])).toEqual([])
    expect(pochvalyPreMna(vsetky, undefined, '2027-01-01', [])).toEqual([])
    expect(DNI_POCHVALY).toBe(7)
  })
})
