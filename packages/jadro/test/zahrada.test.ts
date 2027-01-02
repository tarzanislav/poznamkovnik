// SPDX-License-Identifier: MPL-2.0
//
// Záhradka (0030): súbežné polievanie bez siete, dve zariadenia jedného človeka, štvrťroky, odchod z rodiny, záloha a
// veľkosť. Údaje sú vymyslené.

import { describe, expect, test } from 'vitest'
import type { StavZahrady, Zahrada } from '../src/rozhranie'
import { kvapkyZDat, potrebneStvrtroky, rozlozKluc, zahradaZoZalohy } from '../src/zahrada/zaznamy'
import { pockaj, simulovanyCas } from './pomocky/cas'
import { dveZariadenia, rodina, rodinny, sukromny } from './pomocky/scenare'
import { ServerVPamati } from './pomocky/server'
import { Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const stav = (z: Zahrada): Promise<StavZahrady> => pockaj(z.stav.pripravene())
const dnes = async (z: Zahrada): Promise<string> => (await stav(z)).rastliny.at(-1)!.zasadene

describe('záhradka', () => {
  test('G1 dvaja polievajú naraz a bez siete: každá kvapka ostane a nikto nikoho neprepíše', async () => {
    const { a, b, c } = await rodina({ b: 'dospely', c: 'dieta' })
    const z = (x: Zariadenie) => rodinny(x).zahrada
    await pockaj(z(a).zasad('ruza'))
    await pockaj(z(b).zasad('mrkva'))
    await zosynchronizovane(a, b, c)
    const den = await dnes(z(a))
    const moja = { clen: z(a).ja, cislo: 1 }
    for (const x of [a, b, c]) x.vypniSiet()
    // Traja na tú istú rastlinku, z rovnakého odtlačku: patrí každému zvlášť.
    for (const x of [a, b, c]) expect(await pockaj(z(x).vylej(`${den}|abc123`, moja))).toBe(true)
    await pockaj(z(c).zasad('tulipan'))
    await pockaj(z(b).vylej(`${den}|abc124`, { clen: z(b).ja, cislo: 1 }))
    await pockaj(z(a).postav('lampas', { x: 0.1, y: 0.5 }))
    await pockaj(z(b).postav('budka', { x: 0.9, y: 0.25 }))
    for (const x of [a, b, c]) x.zapniSiet()
    await zosynchronizovane(a, b, c)
    for (const x of [a, b, c]) {
      const s = await stav(z(x))
      expect(s.rastliny.map((r) => r.druh).sort()).toEqual(['mrkva', 'ruza', 'tulipan'])
      expect(s.kvapky.filter((k) => k.clen === z(a).ja).map((k) => k.kto).sort()).toEqual([z(a).ja, z(b).ja, z(c).ja].sort())
      expect(s.kvapky).toHaveLength(4)
      expect(s.ozdoby).toEqual({ lampas: { x: 0.1, y: 0.5 }, budka: { x: 0.9, y: 0.25 } })
    }
    await pockaj(z(a).postav('lampas', null))
    expect((await stav(z(a))).ozdoby).not.toHaveProperty('lampas')
  })

  test('G2 telefón a počítač jedného človeka bez spojenia: tá istá kvapka je len raz, rôzne ostanú obe a zasadená je jedna', async () => {
    const { a, b } = await dveZariadenia()
    const [za, zb] = [sukromny(a).zahrada, sukromny(b).zahrada]
    await stav(za)
    await zosynchronizovane(a, b)
    for (const x of [a, b]) x.vypniSiet()
    await pockaj(za.zasad('ruza'))
    await pockaj(zb.zasad('jahoda'))
    const den = await dnes(za)
    const moja = { clen: za.ja, cislo: 1 }
    for (const x of [za, zb]) expect(await pockaj(x.vylej(`${den}|rovnaka`, moja))).toBe(true)
    await pockaj(za.vylej(`${den}|telefon`, moja))
    await pockaj(zb.vylej(`${den}|pocitac`, moja))
    for (const x of [a, b]) x.zapniSiet()
    await zosynchronizovane(a, b)
    const [sa, sb] = [await stav(za), await stav(zb)]
    expect(sa).toEqual(sb)
    expect(sa.rastliny).toHaveLength(1)
    expect(sa.kvapky.map((k) => k.kluc.slice(11)).sort()).toEqual(['pocitac', 'rovnaka', 'telefon'])
    expect(await pockaj(za.vylej(`${den}|pocitac`, moja))).toBe(false)
    // Kým rastie, druhá sa zasadiť nedá; obratá ide do albumu a obrať ju dvakrát nič nemení.
    await expect(pockaj(za.zasad('mrkva'))).rejects.toMatchObject({ kod: 'neplatne' })
    await pockaj(za.ober(1))
    await pockaj(za.ober(1))
    await pockaj(za.zasad('mrkva'))
    expect((await stav(za)).rastliny.map((r) => [r.cislo, r.obrate !== undefined])).toEqual([[1, true], [2, false]])
    for (const [kluc, ozdoba] of [['zle', 'lampas'], ['2027-02-30|abcd', 'lampas'], [`${den}|abcd`, '__proto__']] as const) {
      if (ozdoba === 'lampas') await expect(pockaj(za.vylej(kluc, moja))).rejects.toMatchObject({ kod: 'neplatne' })
      else await expect(pockaj(za.postav(ozdoba, { x: 0, y: 0 }))).rejects.toMatchObject({ kod: 'neplatne' })
    }
    await expect(pockaj(za.postav('lampas', { x: 2, y: 0 }))).rejects.toMatchObject({ kod: 'neplatne' })
  })

  test('G3 kvapky sú po štvrťrokoch a číta sa len to, čo ešte rastie, a posledné dni', () => {
    const r = (zasadene: string, obrate?: string) => ({ clen: 'a', cislo: 1, druh: 'ruza', zasadene, ...(obrate === undefined ? {} : { obrate }) })
    expect(potrebneStvrtroky([], '2027-02-20')).toEqual(['2027-1'])
    expect(potrebneStvrtroky([], '2027-01-03')).toEqual(['2026-4', '2027-1'])
    expect(potrebneStvrtroky([r('2025-01-01', '2025-01-09'), r('2026-08-01')], '2027-02-20')).toEqual(['2026-3', '2026-4', '2027-1'])
    expect(potrebneStvrtroky([r('2001-01-01')], '2027-02-20')).toHaveLength(12)
    expect(rozlozKluc('2026-12-31|abcdef')).toEqual({ kedy: '2026-4', kluc: '1231abcdef' })
    // Pokazené a cudzie záznamy sa neukážu.
    expect(kvapkyZDat('2027-1', { a: { '0101abcdef': 1, '0230abcdef': 1, x: 1, '0102abcdef': 'ffffffff.1', '0103abcdef': {} } }, [r('2027-01-01')])).toEqual([{ kto: 'a', kluc: '2027-01-01|abcdef', clen: 'a', cislo: 1 }])
    for (const zle of [undefined, 5, { rastliny: 'x', kvapky: [{}] }, { rastliny: [{ clen: 'a', cislo: 1, druh: 'Zlý', zasadene: '2027-01-01' }] }]) expect(zahradaZoZalohy(zle)).toEqual({ rastliny: [], kvapky: [], ozdoby: {} })
  })

  test('G4 čo som si vypestoval, je moje aj po odchode z rodiny, v zálohe a po založení rodiny', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const zb = rodinny(b).zahrada
    // Kým bol sám, vypestoval si prvú; v rodine pokračuje.
    await pockaj(sukromny(b).zahrada.zasad('ruza'))
    await pockaj(sukromny(b).zahrada.ober(1))
    await pockaj(sukromny(b).zahrada.zasad('mrkva'))
    const den = await dnes(sukromny(b).zahrada)
    await pockaj(sukromny(b).zahrada.vylej(`${den}|prva11`, { clen: sukromny(b).zahrada.ja, cislo: 2 }))
    expect(await pockaj(zb.prenesZo(sukromny(b).zahrada))).toBe(2)
    expect(await pockaj(zb.prenesZo(sukromny(b).zahrada))).toBe(0)
    await zosynchronizovane(a, b)
    await pockaj(rodinny(a).zahrada.vylej(`${den}|odotca`, { clen: zb.ja, cislo: 2 }))
    await pockaj(rodinny(a).zahrada.zasad('tekvica'))
    await zosynchronizovane(a, b)
    expect((await stav(rodinny(a).zahrada)).rastliny).toHaveLength(3)
    const zip = await pockaj(b.jadro.zaloha.exportuj())
    await pockaj(zb.ober(2))
    await zosynchronizovane(a, b)
    await pockaj(b.jadro.rodina.opusti({ kopia: true }))
    const po = await stav(sukromny(b).zahrada)
    expect(po.rastliny).toMatchObject([{ druh: 'ruza', cislo: 1 }, { druh: 'mrkva', cislo: 2, obrate: den }])
    // V rodine album ostáva celý.
    expect((await stav(rodinny(a).zahrada)).rastliny).toHaveLength(3)
    const d = new Zariadenie('D', new ServerVPamati())
    await d.novyUcet()
    expect((await pockaj(d.jadro.zaloha.importuj(zip))).chyby).toEqual([])
    const zoZalohy = await stav(sukromny(d).zahrada)
    expect(zoZalohy.rastliny.map((r) => [r.clen, r.druh])).toEqual([[sukromny(d).zahrada.ja, 'ruza'], [sukromny(d).zahrada.ja, 'mrkva']])
    // Aj kvapka od druhého; komu patrila, sa v novom účte nedozvie nikto.
    expect(zoZalohy.kvapky.map((k) => k.kto)).toEqual([sukromny(d).zahrada.ja, sukromny(d).zahrada.ja])
  })
})
