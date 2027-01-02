// SPDX-License-Identifier: MPL-2.0
// Lístky na ploche bez okien (0023): čo sa pamätá a že dva editory nad jednou poznámkou nič nestratia.
import type { OtvorenaPoznamka } from '@poznamkovnik/jadro'
import { LoroDoc, LoroList, LoroMap, LoroText, UndoManager } from 'loro-crdt'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { type Listok, NAJVIAC_CASTI, NAJVIAC_LISTKOV, overCasti, overListky, prilep, PREDVOLENA_FARBA, volnaFarba, volnaKresba, zmen } from '../src/moduly/windows/listky'
import { type DoListka, type OdListka, poRade, precitaj as precitajSpravu } from '../src/listok/spravy'
import { type TextNaListku, textNaListku } from '../src/listok/text-na-listku'
import { textUOkna } from '../src/listok/text-u-okna'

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
  it('nový lístok má inú farbu než tie, čo už na ploche sú', () => {
    let l: readonly Listok[] = []
    for (let i = 0; i < NAJVIAC_LISTKOV; i++) l = prilep(l, 'poznamka', `p${i}`, volnaFarba(l))!
    expect(new Set(l.map((x) => x.farba)).size).toBe(NAJVIAC_LISTKOV)
    expect([0, 0.4, 0.999].map((n) => volnaFarba([], () => n))).toEqual([0, 3, 6])
    // Žltú a sivú dostane, až keď iné nie sú.
    expect(l.slice(0, 6).some((x) => x.farba === 2 || x.farba === 7)).toBe(false)
  })
  it('poznámka má náhodnú kresbu, ktorú iný lístok nemá; ostatné druhy svoju a čomu nerozumie, to nepoužije', () => {
    let l: readonly Listok[] = []
    for (let i = 0; i < NAJVIAC_LISTKOV; i++) l = prilep(l, 'poznamka', `p${i}`, 0, volnaKresba(l, 'poznamka'))!
    expect(new Set(l.map((x) => x.kresba)).size).toBe(NAJVIAC_LISTKOV)
    expect(volnaKresba([], 'zoznam')).toBeUndefined()
    expect([0, 0.9999].map((n) => volnaKresba([], 'poznamka', () => n))).toEqual(['zapisnik', 'siva-macka'])
    const z = (kresba: unknown) => overListky([{ cislo: 1, druh: 'poznamka', id: 'a', farba: 3, kresba }])[0]
    expect([z('macka')!.kresba, z('')!.kresba, 'kresba' in z('../x')!]).toEqual(['macka', '', false])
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

describe('časti aplikácie na spoločnom lístku', () => {
  it('každá je raz, adresa nikdy nevedie von z aplikácie a je ich rozumne veľa', () => {
    const sach = { kam: 'hry/sach', nazov: 'Šach' }
    expect(overCasti([sach, sach, { kam: 'recepty/cast/s_masom', nazov: 'S mäsom' }, { kam: 'https://x.sk', nazov: 'x' }, { kam: 'hry/../x', nazov: 'x' }, { kam: 'hry/go' }, null, 5])).toEqual([sach, { kam: 'recepty/cast/s_masom', nazov: 'S mäsom' }])
    expect(overCasti(undefined)).toEqual([])
    expect(overCasti(Array.from({ length: 99 }, (_, i) => ({ kam: `hry/h${i}`, nazov: '' })))).toHaveLength(NAJVIAC_CASTI)
  })
  it('recept, jedálniček a časti sa uložia a prečítajú ako ostatné druhy', () => {
    const l = prilep(prilep(prilep([], 'recept', 'zb-halusky', 1)!, 'jedalnicek', 'rodina', 2)!, 'casti', 'vsetko', 4, volnaKresba([], 'casti'))!
    expect(overListky(JSON.parse(JSON.stringify(l)))).toEqual(l)
  })
})

describe('text na lístku a v hlavnom okne', () => {
  /** Poznámka v jadre a lístok nad ňou; správy medzi nimi chodia s oneskorením a dajú sa zadržať. */
  function spoj() {
    const hlavny = new LoroDoc()
    const telo = hlavny.getMap('telo')
    const odsek = telo.setContainer('children', new LoroList()).insertContainer(0, new LoroMap())
    odsek.setContainer('children', new LoroList()).insertContainer(0, new LoroText())
    hlavny.commit()
    const s = { zlyha: false, doListka: [] as DoListka[], odListka: [] as OdListka[], stavy: [] as boolean[] }
    const o = {
      id: 'p', dokument: hlavny, kontajner: telo, lenNaCitanie: false,
      async prijmi(b: Uint8Array) {
        if (s.zlyha) throw new Error('plný disk')
        // Ako jadro: čo nemá na čom stáť, neprijme.
        if ((hlavny.import(b).pending?.size ?? 0) > 0) throw new Error('chýba základ')
      },
      async zatvor() {},
    } as unknown as OtvorenaPoznamka
    let listok: TextNaListku | undefined
    const chvila = () => new Promise((h) => setTimeout(h, 2))
    const okno = textUOkna(o, (sprava) => {
      s.doListka.push(sprava)
      void chvila().then(() => {
        if (sprava.co === 'text') listok?.pridaj(sprava.zmeny)
        if (sprava.co === 'ulozene') listok?.ulozene(sprava.verzia)
        if (sprava.co === 'zlyhalo') listok?.neulozene()
      })
    })
    const prvy = s.doListka[0] as Extract<DoListka, { co: 'text' }>
    listok = textNaListku(prvy.zmeny, prvy.lenCitanie, (sprava) => {
      s.odListka.push(sprava)
      if (sprava.co === 'zmena') void chvila().then(() => okno.prijmi(sprava)).catch(() => listok!.neulozene())
    }, (ano) => s.stavy.push(ano))
    return { hlavny, listok, doc: listok.otvorena.dokument as LoroDoc, okno, s }
  }
  const obsah = (d: LoroDoc) => ((d.getMap('telo').get('children') as LoroList).get(0) as LoroMap).get('children') as LoroList
  const pis = (d: LoroDoc, kde: number, co: string) => ((obsah(d).get(0) as LoroText).insert(kde, co), d.commit({ origin: 'loroSyncPlugin' }))
  const precitaj = (d: LoroDoc) => (obsah(d).get(0) as LoroText).toString()
  const ustaleno = () => new Promise((h) => setTimeout(h, 40))

  it('čo sa napíše v jednom, je aj v druhom a nič neobieha dokola', async () => {
    const { hlavny, listok, doc, s } = spoj()
    for (const [i, z] of [...'lístok'].entries()) pis(doc, i, z)
    await listok.dopis()
    expect(precitaj(hlavny)).toBe('lístok')
    pis(hlavny, 0, 'okno ')
    await ustaleno()
    expect(precitaj(doc)).toBe('okno lístok')
    // Celá poznámka, jedna zmena z okna; z vlastných zmien sa lístku nevráti nič.
    expect(s.doListka.filter((x) => x.co === 'text').length).toBe(2)
    // Kým sa čaká na potvrdenie, ďalšie písmená sa zbierajú; nejde správa za každé.
    expect(s.odListka.filter((x) => x.co === 'zmena').length).toBeLessThan(4)
    expect(s.stavy.at(-1)).toBe(false)
  })
  it('naraz napísané ostane oboje a krok späť na lístku vezme len svoje', async () => {
    const { hlavny, listok, doc } = spoj()
    const kroky = new UndoManager(doc, {})
    pis(hlavny, 0, 'A')
    pis(doc, 0, 'B')
    await ustaleno()
    expect([...precitaj(hlavny)].sort().join('')).toBe('AB')
    expect(precitaj(doc)).toBe(precitaj(hlavny))
    kroky.undo()
    doc.commit()
    await listok.dopis()
    await ustaleno()
    expect([precitaj(doc), precitaj(hlavny)]).toEqual(['A', 'A'])
  })
  it('keď sa uloženie nepodarí, lístok o tom vie a text príde s ďalším pokusom celý', async () => {
    const { hlavny, listok, doc, s } = spoj()
    s.zlyha = true
    pis(doc, 0, 'jeden')
    await ustaleno()
    expect([precitaj(hlavny), s.stavy.at(-1)]).toEqual(['', true])
    s.zlyha = false
    pis(doc, 5, ' dva')
    await listok.dopis()
    expect([precitaj(hlavny), s.stavy.at(-1)]).toEqual(['jeden dva', false])
  })
  it('neuložený text skúsi znova sám, aj keď už človek nič nenapíše', async () => {
    vi.useFakeTimers()
    try {
      const { hlavny, doc, s } = spoj()
      s.zlyha = true
      pis(doc, 0, 'jeden')
      await vi.advanceTimersByTimeAsync(100)
      s.zlyha = false
      expect(precitaj(hlavny)).toBe('')
      await vi.advanceTimersByTimeAsync(5_100)
      expect([precitaj(hlavny), s.stavy.at(-1)]).toEqual(['jeden', false])
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('správy z lístka', () => {
  it('prejde len to, čo lístok smie, a v rozumných hraniciach', () => {
    const z = (x: unknown) => precitajSpravu(JSON.stringify(x))
    expect(z({ co: 'odskrtni', id: 'a', ano: true, zoznam: 'iny' })).toEqual({ co: 'odskrtni', id: 'a', ano: true })
    expect(z({ co: 'farba', farba: 7 })).toEqual({ co: 'farba', farba: 7 })
    for (const zla of [{ co: 'zmaz' }, { co: 'odskrtni', id: 5, ano: true }, { co: 'farba', farba: 8 }, { co: 'farba', farba: 1.5 }, { co: 'kresba', kresba: '../tajne' }, { co: 'zvuk', ano: 'áno' }, { co: 'pridaj', text: 'x'.repeat(2001) }, { co: 'zmena', zmeny: 'x' }, null, 5, 'som_tu']) expect(z(zla), JSON.stringify(zla)?.slice(0, 40)).toBeUndefined()
    expect(precitajSpravu('{')).toBeUndefined()
  })
  it('idú po poradí, aj keď prvá trvá dlhšie, a neúspech nezastaví ďalšie', async () => {
    const odoslane: number[] = []
    const posli = poRade(async (n: number) => {
      await new Promise((h) => setTimeout(h, 10 - n))
      if (n === 2) throw new Error('nejde')
      odoslane.push(n)
    })
    expect(await Promise.all([posli(1), posli(2), posli(3)])).toEqual([true, false, true])
    expect(odoslane).toEqual([1, 3])
  })
})

describe('okno lístka', () => {
  it('papier je nepriehľadný a slabšie farby sú na ňom nahradené textom, ktorého kontrast stráži kontrast.test.ts', () => {
    const styl = /\.listok \{([^}]*)\}/.exec(text('app/src/listok/Listok.svelte'))![1]!
    for (const r of ['background: var(--f-listok);', '--papier: var(--f-listok);', '--text-3: var(--text-2);', '--obrys: var(--text-2);']) expect(styl).toContain(r)
  })
  it('smie volať len svoje štyri príkazy a hlavné okno lístkové nie', () => {
    const { security } = JSON.parse(text('src-tauri/tauri.windows.conf.json')).app
    expect(security.capabilities).toEqual(['windows', 'listok'])
    const prava = readdirSync(join(koren, 'src-tauri/capabilities')).map((s) => JSON.parse(text(`src-tauri/capabilities/${s}`)))
    expect(prava.map((p) => [p.identifier, p.windows, p.permissions]).sort()).toEqual([
      ['android', ['main'], ['obal:default', 'core:app:allow-register-listener', 'core:app:allow-remove-listener']],
      ['listok', ['listok-*'], ['listok:default']],
      ['windows', ['main'], ['obal:default']],
    ])
    const prikazy = ['posun', 'povedz', 'pripoj', 'tahaj']
    const slova = (t: string) => [...t.matchAll(/\w+/g)].map(([m]) => m).sort()
    expect(slova(/const LISTOK: &\[&str\] = &\[([^\]]*)\]/.exec(text('src-tauri/build.rs'))![1]!)).toEqual(prikazy)
    expect(slova(/generate_handler!\[([^\]]*)\]/.exec(text('src-tauri/src/windows/listky.rs'))![1]!)).toEqual(prikazy)
    const volane = new Set([...text('app/src/listok/stav.svelte.ts').matchAll(/plugin:(\w+)\|(\w+)/g)].map(([, d, p]) => `${d}|${p}`))
    expect([...volane].sort()).toEqual(prikazy.map((p) => `listok|${p}`))
  })
  it('nemá prístup na internet, do úložiska hlavného okna ani k jadru', () => {
    const pravidla = /const PRAVIDLA: &str =([^;]*(?:;[^"]*)*?)";/.exec(text('src-tauri/src/windows/listky.rs'))![1]!.replace(/\\\s*/g, '')
    expect(/connect-src ([^;]*)/.exec(pravidla)![1]).toBe("'self' https://ipc.localhost")
    expect(pravidla).toContain("default-src 'none'")
    expect(text('src-tauri/src/windows/listky.rs')).toContain('const STRANKA: &str = "listok://localhost/listok.html";')
    // Stránka lístka si smie z jadra vziať len typy.
    for (const s of readdirSync(join(koren, 'app/src/listok'))) for (const [riadok] of text(`app/src/listok/${s}`).matchAll(/^.*from '@poznamkovnik\/jadro'.*$/gm)) expect(riadok, s).toMatch(/^\s*import type /)
  })
  it('strop lístkov má stránka aj obal rovnaký', () => {
    expect(/const NAJVIAC: u8 = (\d+);/.exec(text('src-tauri/src/windows/listky.rs'))?.[1]).toBe(String(NAJVIAC_LISTKOV))
  })
})
