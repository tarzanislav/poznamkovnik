// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Karticka } from '@poznamkovnik/jadro'
import { VLASTNA_VYZVA } from '@poznamkovnik/jadro'
import { describe, expect, it } from 'vitest'
import { jeSymbol } from '../src/lib/symboly'
import { cesticka, ID_VYZIEV, inaUloha, kolkoHotovych, NAJVIAC_ULOH, NALEPKY, naRade, obrazokVyzvy, riadkyUloh, SKUPINY_VYZIEV, symbolVyzvy, VLASTNA, vyberNalepku, VYZVY, vyzvaNaDnes } from '../src/lib/vyzvy'
import { JAZYKY } from '../src/texty/jazyky'
import { cs } from '../src/texty/vyzvy/cs'
import { de } from '../src/texty/vyzvy/de'
import { en } from '../src/texty/vyzvy/en'
import { ru } from '../src/texty/vyzvy/ru'
import { sk, type TextyVyziev } from '../src/texty/vyzvy/sk'

type Obsah = Record<string, { nazov: string; veta: string; zaver: string; ulohy: Record<string, string> }>
const obsah = (jazyk: string): Obsah => JSON.parse(readFileSync(join(import.meta.dirname, `../../obsah/vyzvy/vyzvy-${jazyk}.json`), 'utf8')) as Obsah
const OKNO: Readonly<Record<string, TextyVyziev>> = { sk, cs, en, de, ru }

const ja = 'a'.repeat(32)
const mama = 'b'.repeat(32)
const karta = (navyse: Partial<Karticka> = {}): Karticka => ({ id: 'k', nastenka: 'hlavna', druh: 'vyzva', vyzva: 'bez-obrazovky', nazov: 'Výzva', poradie: 'V', vytvorene: 1, upravene: 1, vytvoril: mama, priestor: 'r', okruh: 'vsetci', ...navyse })

describe('výzvy: Id a znenie', () => {
  it('Id výziev, úloh a nálepiek sú v dokumentoch rodín, preto sa nemenia ani nemažú', () => {
    expect(ID_VYZIEV.slice(0, 12)).toEqual(['foto', 'kreslenie', 'tvorive-ruky', 'pohyb', 'priroda', 'citanie', 'dobre-skutky', 'kuchyna-sveta', 'pokusy', 'bez-obrazovky', 'poriadok', 'odvaha'])
    expect(ID_VYZIEV.slice(0, 12).map((id) => VYZVY[id].ulohy.length)).toEqual([14, 14, 10, 14, 14, 10, 14, 10, 10, 7, 14, 14])
    expect(VYZVY['bez-obrazovky']).toMatchObject({ ulohy: ['1', '2', '3', '4', '5', '6', '7'], nahradne: ['8', '9'] })
    expect(NALEPKY.slice(0, 24)).toEqual(['hviezda', 'slnko', 'duha', 'motyl', 'lienka', 'vcielka', 'kvet', 'balon', 'raketa', 'koruna', 'diamant', 'srdce', 'liska', 'panda', 'jezko', 'tucniak', 'zajac', 'sova', 'dinosaurus', 'rybka', 'bublina', 'blesk', 'mesiac', 'maslicka'])
    // Rovnaké pravidlo má jadro; iné Id by neuložilo.
    for (const id of [...ID_VYZIEV, ...NALEPKY, VLASTNA]) expect(id).toMatch(/^[a-z0-9][a-z0-9-]{0,39}$/)
    expect(VLASTNA).toBe(VLASTNA_VYZVA)
    expect(Object.values(SKUPINY_VYZIEV).flat().sort()).toEqual([...ID_VYZIEV].sort())
    // Symbol je v kartičke pre staršiu verziu, tá pozná len týchto 120.
    for (const id of ID_VYZIEV) expect(jeSymbol(symbolVyzvy(id).symbol), id).toBe(true)
    for (const id of NALEPKY) expect(jeSymbol(id), id).toBe(true)
    for (const id of [undefined, 'z-buducnosti', 'constructor']) expect([obrazokVyzvy(id), symbolVyzvy(id).symbol]).toEqual([undefined, 'hviezda'])
  })
  it('každá výzva a každá úloha má znenie vo všetkých jazykoch; žiadne dve nie sú rovnaké a zmestia sa na kartičku', () => {
    for (const jazyk of JAZYKY) {
      const o = obsah(jazyk)
      expect(Object.keys(o), jazyk).toEqual([...ID_VYZIEV])
      const znenia: string[] = []
      for (const id of ID_VYZIEV) {
        const { nazov, veta, zaver, ulohy } = o[id]!
        expect(Object.keys(ulohy), `${jazyk} ${id}`).toEqual([...VYZVY[id].ulohy, ...VYZVY[id].nahradne])
        for (const t of [nazov, veta, zaver, ...Object.values(ulohy)]) {
          expect(t, `${jazyk} ${id}`).toBe(t.trim())
          expect(t.length, t).toBeGreaterThan(2)
        }
        expect(nazov.length, nazov).toBeLessThanOrEqual(32)
        for (const t of [veta, zaver]) expect(t.length, t).toBeLessThanOrEqual(90)
        for (const t of Object.values(ulohy)) expect(t.length, t).toBeLessThanOrEqual(95)
        znenia.push(nazov, ...Object.values(ulohy))
      }
      expect(new Set(znenia).size, jazyk).toBe(znenia.length)
      expect(new Set(Object.values(OKNO[jazyk]!.nalepky)).size, jazyk).toBe(NALEPKY.length)
      expect(Object.keys(OKNO[jazyk]!.nalepky)).toEqual([...NALEPKY])
    }
  })
  it('nikoho nedelí podľa toho, kto je, nehovorí o tele a v slovenčine a češtine neháda rod', () => {
    for (const jazyk of ['sk', 'cs']) {
      const text = JSON.stringify(obsah(jazyk))
      expect(text).not.toMatch(/(pre|pro) (ženy|dievčat|dívk|holk|chlap|kluk|muž)/iu)
      expect(text).not.toMatch(/kalóri|schud|zhub|váh[aou]|diét|dieta|postav[ay] tela/iu)
      expect(text).not.toMatch(/\p{L}+l[aio]? si\b|\brád[a ]|\bsám\b|\bsama\b|mal by|měl by/iu)
    }
    expect(JSON.stringify(sk.skupiny) + JSON.stringify(en.skupiny)).not.toMatch(/žen|chlap|dievč|women|girls|boys/iu)
  })
})

describe('výzvy: priebeh', () => {
  it('cestička je každého zvlášť; vymenená úloha drží nálepku na svojom mieste a neznáme z novšej verzie nič nepokazí', () => {
    const k = karta({ nalepky: { [ja]: { 1: 'motyl', 3: 'z-buducnosti', 99: 'duha' }, [mama]: { 1: 'duha' } }, vymenene: { [ja]: { 1: '8', 2: '77' } } })
    const moja = cesticka(k, ja)
    expect(moja.map((m) => [m.id, m.uloha, m.nalepka])).toEqual([['1', '8', 'motyl'], ['2', '2', undefined], ['3', '3', 'z-buducnosti'], ...['4', '5', '6', '7'].map((i) => [i, i, undefined])])
    expect([kolkoHotovych(moja), naRade(moja)?.id, kolkoHotovych(cesticka(k, mama)), kolkoHotovych(cesticka(k, 'c'))]).toEqual([2, '2', 1, 0])
    expect(cesticka(karta({ vyzva: 'z-buducnosti' }), ja)).toEqual([])
    expect(naRade(cesticka(karta({ nalepky: { [ja]: Object.fromEntries(VYZVY['bez-obrazovky'].ulohy.map((u) => [u, 'duha'])) } }), ja))).toBeUndefined()
  })
  it('„Túto nie“ sa nikdy neminie, dokola príde aj pôvodná a žiadna úloha nie je na cestičke dvakrát', () => {
    let k = karta()
    const videne = [1, 2, 3, 4].map(() => {
      const ina = inaUloha(k, ja, '2')!
      k = karta({ vymenene: { [ja]: { 2: ina } } })
      return ina
    })
    expect(videne).toEqual(['8', '9', '2', '8'])
    expect(inaUloha(karta({ vymenene: { [ja]: { 1: '8' } } }), ja, '2')).toBe('9')
    // Obe náhradné sú už inde: vymeniť nie je za čo.
    expect(inaUloha(karta({ vymenene: { [ja]: { 1: '8', 3: '9' } } }), ja, '2')).toBeUndefined()
    expect(inaUloha(karta({ vyzva: VLASTNA, text: 'a\nb' }), ja, '1')).toBeUndefined()
  })
  it('vlastná výzva: čo riadok, to úloha; prázdne riadky a priveľa úloh nevadí', () => {
    expect(riadkyUloh(' Jedna \n\n Dva\n')).toEqual(['Jedna', 'Dva'])
    expect(riadkyUloh(undefined)).toEqual([])
    expect(riadkyUloh('x\n'.repeat(50)).length).toBe(NAJVIAC_ULOH)
    expect(cesticka(karta({ vyzva: VLASTNA, text: 'Jedna\nDva', nalepky: { [ja]: { 2: 'duha' } } }), ja)).toEqual([{ id: '1', uloha: '1' }, { id: '2', uloha: '2', nalepka: 'duha' }])
  })
  it('nálepka sa vyberie sama a neopakuje sa, kým je z čoho', () => {
    const pouzite: string[] = []
    for (let i = 0; i < NALEPKY.length; i++) pouzite.push(vyberNalepku(pouzite, () => 0.5))
    expect(new Set(pouzite).size).toBe(NALEPKY.length)
    expect(NALEPKY).toContain(vyberNalepku(pouzite, () => 0.999))
  })
  it('na Prehľade je nanajvýš jedna: moja, nehotová a dnes ešte nesplnená ani zavretá', () => {
    const dnes = '2027-01-02'
    const nadnes = (karticky: Karticka[], naposledy: Record<string, string> = {}) => vyzvaNaDnes(karticky.map((karticka) => ({ karticka, ja })), dnes, naposledy)
    // Cudzia, ku ktorej som sa nepridal, nie.
    expect(nadnes([karta()])).toBeUndefined()
    const pridana = karta({ id: 'p', nalepky: { [ja]: { 1: 'duha' } } })
    expect(nadnes([pridana])?.miesto.id).toBe('2')
    const zacata = karta({ id: 'z', vytvoril: ja, vytvorene: 5 })
    expect(nadnes([pridana, zacata])?.karticka.id).toBe('z')
    // Včerajšok nič neznamená, dnešok ju do zajtra schová.
    expect(nadnes([zacata], { z: '2027-01-01' })?.karticka.id).toBe('z')
    expect(nadnes([zacata], { z: dnes })).toBeUndefined()
    expect(nadnes([karta({ vytvoril: ja, druh: 'oznam' })])).toBeUndefined()
  })
})
