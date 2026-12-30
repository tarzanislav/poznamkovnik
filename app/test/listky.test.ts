// SPDX-License-Identifier: MPL-2.0
// Lístky na ploche bez okien (0023): čo sa pamätá a že dva editory nad jednou poznámkou nič nestratia.
import type { OtvorenaPoznamka } from '@poznamkovnik/jadro'
import { LoroDoc, LoroList, LoroMap, LoroText, UndoManager } from 'loro-crdt'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { type Listok, NAJVIAC_LISTKOV, overListky, prilep, PREDVOLENA_FARBA, zmen } from '../src/moduly/windows/listky'
import { kopiaPoznamky } from '../src/moduly/poznamky/editor/kopia'

const koren = join(import.meta.dirname, '../..')
const text = (cesta: string) => readFileSync(join(koren, cesta), 'utf8')

describe('čo je prilepené', () => {
  const miesto = { monitor: 'M', x: 1, y: 2.5, sirka: 300, vyska: 320 }
  it('jedna vec je na ploche raz, číslo okna sa neopakuje a po strope sa ďalší nepridá', () => {
    let l: readonly Listok[] = []
    for (let i = 0; i < NAJVIAC_LISTKOV; i++) l = prilep(l, 'poznamka', `p${i}`, PREDVOLENA_FARBA)!
    expect(new Set(l.map((x) => x.cislo)).size).toBe(NAJVIAC_LISTKOV)
    expect(prilep(l, 'zoznam', 'z', 0)).toBeUndefined()
    const bez = l.filter((x) => x.cislo !== 4)
    expect(prilep(bez, 'poznamka', 'p0', 0)).toBeUndefined()
    // Poznámka a zoznam s rovnakým Id sú dve veci.
    expect(prilep(bez, 'zoznam', 'p0', 0)!.at(-1)).toEqual({ cislo: 4, druh: 'zoznam', id: 'p0', farba: 0 })
  })
  it('zmena sa týka len svojho lístka a uložené sa prečíta späť', () => {
    const l = zmen(zmen(prilep(prilep([], 'poznamka', 'a', 3)!, 'zoznam', 'b', 3)!, 2, { miesto }), 1, { farba: 5, id: 'c' })
    expect(l).toEqual([{ cislo: 1, druh: 'poznamka', id: 'c', farba: 5 }, { cislo: 2, druh: 'zoznam', id: 'b', farba: 3, miesto }])
    expect(overListky(JSON.parse(JSON.stringify(l)))).toEqual(l)
  })
  it('čomu nerozumie, to vynechá, a zlé miesto alebo farba lístok nezahodia', () => {
    const dobry = { cislo: 1, druh: 'poznamka', id: 'a', farba: 3 }
    expect(overListky(null)).toEqual([])
    expect(overListky([dobry, null, { ...dobry, cislo: 2 }, { ...dobry, id: 'b' }, { ...dobry, cislo: 3, id: 'c', druh: 'kalendar' }, { ...dobry, cislo: 99, id: 'd' }, { ...dobry, cislo: 5, id: '' }])).toEqual([dobry])
    expect(overListky([{ ...dobry, farba: 12, miesto: { ...miesto, x: 'nula' } }])).toEqual([dobry])
  })
})

describe('druhý editor nad tou istou poznámkou', () => {
  function poznamka() {
    const hlavny = new LoroDoc()
    const telo = hlavny.getMap('telo')
    const odsek = telo.setContainer('children', new LoroList()).insertContainer(0, new LoroMap())
    odsek.setContainer('children', new LoroList()).insertContainer(0, new LoroText())
    hlavny.commit()
    const prijate: Uint8Array[] = []
    let zlyha = false
    const o = {
      id: 'p', dokument: hlavny, kontajner: telo, lenNaCitanie: false,
      async prijmi(b: Uint8Array) {
        if (zlyha) throw new Error('teraz nie')
        prijate.push(b)
        hlavny.import(b)
      },
      async zatvor() {},
    } as unknown as OtvorenaPoznamka
    return { hlavny, o, prijate, zlyhaj: (ano: boolean) => (zlyha = ano) }
  }
  const obsah = (d: LoroDoc) => ((d.getMap('telo').get('children') as LoroList).get(0) as LoroMap).get('children') as LoroList
  const pis = (d: LoroDoc, kde: number, co: string) => ((obsah(d).get(0) as LoroText).insert(kde, co), d.commit({ origin: 'loroSyncPlugin' }))
  const precitaj = (d: LoroDoc) => (obsah(d).get(0) as LoroText).toString()
  const chvila = () => new Promise((s) => setTimeout(s, 5))

  it('čo sa napíše v jednom, je hneď aj v druhom a nič neobieha dokola', async () => {
    const { hlavny, o, prijate } = poznamka()
    const k = kopiaPoznamky(o, () => {})
    const doc = k.dokument as LoroDoc
    pis(doc, 0, 'lístok')
    await chvila()
    expect(precitaj(hlavny)).toBe('lístok')
    pis(hlavny, 0, 'okno ')
    await chvila()
    expect(precitaj(doc)).toBe('okno lístok')
    expect(prijate.length).toBe(1)
    await k.zatvor()
  })
  it('naraz napísané ostane oboje a krok späť vezme len svoje', async () => {
    const { hlavny, o } = poznamka()
    const k = kopiaPoznamky(o, () => {})
    const doc = k.dokument as LoroDoc
    const kroky = new UndoManager(doc, {})
    pis(hlavny, 0, 'A')
    pis(doc, 0, 'B')
    await chvila()
    expect([...precitaj(hlavny)].sort().join('')).toBe('AB')
    expect(precitaj(doc)).toBe(precitaj(hlavny))
    kroky.undo()
    doc.commit()
    await chvila()
    expect([precitaj(doc), precitaj(hlavny)]).toEqual(['A', 'A'])
    kroky.free()
    await k.zatvor()
  })
  it('zmena, ktorú sa nepodarilo odovzdať, príde s ďalšou', async () => {
    const { hlavny, o, zlyhaj } = poznamka()
    let chyb = 0
    const k = kopiaPoznamky(o, () => chyb++)
    const doc = k.dokument as LoroDoc
    zlyhaj(true)
    pis(doc, 0, 'jeden')
    await chvila()
    expect([chyb, precitaj(hlavny)]).toEqual([1, ''])
    zlyhaj(false)
    pis(doc, 5, ' dva')
    await k.ulozene()
    expect(precitaj(hlavny)).toBe('jeden dva')
    await k.zatvor()
  })
})

describe('okno lístka', () => {
  it('papier je nepriehľadný a slabšie farby sú na ňom nahradené textom, ktorého kontrast stráži kontrast.test.ts', () => {
    const styl = /\.listok \{([^}]*)\}/.exec(text('app/src/moduly/windows/Listok.svelte'))![1]!
    for (const r of ['background: var(--f-plocha);', '--papier: var(--f-plocha);', '--text-3: var(--text-2);', '--obrys: var(--text-2);']) expect(styl).toContain(r)
  })
  it('nemá právo zavolať nič: žiadny zoznam práv ho nespomína', () => {
    const { security } = JSON.parse(text('src-tauri/tauri.windows.conf.json')).app
    expect(security.capabilities).toEqual(['windows'])
    const prava = readdirSync(join(koren, 'src-tauri/capabilities')).map((s) => JSON.parse(text(`src-tauri/capabilities/${s}`)))
    expect(prava.map((p) => p.identifier).sort()).toEqual(['android', 'windows'])
    for (const p of prava) expect(p.windows).toEqual(['main'])
  })
  it('strop lístkov má stránka aj obal rovnaký', () => {
    expect(/const NAJVIAC: u8 = (\d+);/.exec(text('src-tauri/src/windows/listky.rs'))?.[1]).toBe(String(NAJVIAC_LISTKOV))
  })
})
