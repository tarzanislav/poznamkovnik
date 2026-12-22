// SPDX-License-Identifier: MPL-2.0
import type { Polozka } from '@poznamkovnik/jadro'
import { describe, expect, it } from 'vitest'
import { citajMnozstvo, navrhy, planPridania, poradieOddeleni, rozober, rozoberPolozku, spojDvojnikov, textMnozstva, zapamatajCaste, zorad } from '../src/moduly/nakupy/logika'
import { oddeleniePodlaNazvu, ODDELENIA } from '../src/moduly/nakupy/slovnik'

const polozka = (nazov: string, zvysok: Partial<Polozka> = {}): Polozka => ({ id: nazov, nazov, odskrtnute: false, pridal: 'mama', ...zvysok })
const J = { ks: 'ks', kg: 'kg', g: 'g', l: 'l', ml: 'ml', bal: 'bal.' }

describe('rozbor napísaného', () => {
  it('viac vecí naraz', () => {
    expect(rozober('mlieko 2 l, chlieb, 6 vajec')).toEqual([
      { nazov: 'Mlieko', mnozstvo: '2', jednotka: 'l' },
      { nazov: 'Chlieb' },
      { nazov: 'Vajcia', mnozstvo: '6' },
    ])
  })
  it('desatinná čiarka nie je oddeľovač', () => {
    expect(rozober('zemiaky 1,5 kg,maslo')).toEqual([{ nazov: 'Zemiaky', mnozstvo: '1.5', jednotka: 'kg' }, { nazov: 'Maslo' }])
    expect(rozober('maslo 2, 6 vajec')).toEqual([{ nazov: 'Maslo', mnozstvo: '2' }, { nazov: 'Vajcia', mnozstvo: '6' }])
  })
  it('prilepený zoznam s odrážkami', () => {
    expect(rozober('- rožky 10ks\n• syr\n[ ] šunka 20 dkg\n\n☐ pivo 6x\n').map((p) => [p.nazov, p.mnozstvo, p.jednotka])).toEqual([
      ['Rožky', '10', 'ks'], ['Syr', undefined, undefined], ['Šunka', '200', 'g'], ['Pivo', '6', 'ks'],
    ])
  })
  it.each([
    ['2x maslo', { nazov: 'Maslo', mnozstvo: '2', jednotka: 'ks' }],
    ['2 × maslo', { nazov: 'Maslo', mnozstvo: '2', jednotka: 'ks' }],
    ['1,5 l mlieka', { nazov: 'Mlieko', mnozstvo: '1.5', jednotka: 'l' }],
    ['smotana 2 dl', { nazov: 'Smotana', mnozstvo: '200', jednotka: 'ml' }],
    ['2x mlieko 1 l', { nazov: 'Mlieko', mnozstvo: '2', jednotka: 'ks', poznamka: '1 l' }],
    ['3 kyslé uhorky', { nazov: 'Kyslé uhorky', mnozstvo: '3' }],
    ['5 krumplí', { nazov: 'Krumplí', mnozstvo: '5' }],
    ['zošit 524', { nazov: 'Zošit 524' }],
    ['mlieko 1,5% tuku', { nazov: 'Mlieko 1,5% tuku' }],
    ['100% džús', { nazov: '100% džús' }],
    ['3-vrstvový papier', { nazov: '3-vrstvový papier' }],
    ['vitamín B12', { nazov: 'Vitamín B12' }],
    ['kola 0', { nazov: 'Kola 0' }],
    ['ľad', { nazov: 'Ľad' }],
  ])('%s', (text, vysledok) => expect(rozoberPolozku(text)).toEqual(vysledok))
  it('prázdne a nezmyselné vstupy', () => {
    for (const t of ['', '  ', ',', '-', ' , ; \n', '…']) expect(rozober(t)).toEqual([])
  })
  it('po česky', () => {
    expect(rozober('10 rohlíků, vejce 6 ks', 'cs')).toEqual([
      { nazov: 'Rohlíky', mnozstvo: '10' }, { nazov: 'Vejce', mnozstvo: '6', jednotka: 'ks' },
    ])
  })
  it('veľmi dlhý text sa rozoberie rýchlo', () => {
    const start = performance.now()
    rozober('a '.repeat(50_000) + '1'.repeat(5000))
    expect(performance.now() - start).toBeLessThan(1500)
  })
})

describe('množstvo', () => {
  it('zobrazenie a čítanie', () => {
    expect(textMnozstva({ mnozstvo: '1.5', jednotka: 'l' }, J)).toBe('1,5 l')
    expect(textMnozstva({ mnozstvo: '6' }, J)).toBe('6×')
    expect(textMnozstva({}, J)).toBe('')
    expect(citajMnozstvo('0,50')).toBe('0.5')
    for (const zle of ['', '0', 'dva', '-1', '1,2,3']) expect(citajMnozstvo(zle)).toBeUndefined()
  })
})

describe('oddelenia', () => {
  it.each([
    ['polotučné mlieko', 'mliecne'], ['Paradajkový džús', 'napoje'], ['jablká červené', 'ovocie'], ['zubná pasta', 'drogeria'],
    ['Kakaový prášok', 'trvanlive'], ['toaletný papier', 'drogeria'], ['papier na pečenie', 'domacnost'], ['čosi iné', 'ostatne'], ['chleba', 'pecivo'],
  ])('%s → %s', (nazov, kde) => expect(oddeleniePodlaNazvu(nazov)).toBe(kde))
  it('triedi podľa poradia obchodu, kúpené dá dole od naposledy kúpeného', () => {
    const v = zorad(
      [polozka('Mlieko'), polozka('Chlieb'), polozka('Jablká'), polozka('Syr', { odskrtnute: true, odskrtnute_kedy: 1 }), polozka('Soľ', { odskrtnute: true, odskrtnute_kedy: 2 })],
      'kategoria', poradieOddeleni(['mliecne', 'pecivo']), undefined,
    )
    expect(v.kupit.map((s) => s.oddelenie)).toEqual(['mliecne', 'pecivo', 'ovocie'])
    expect(v.kupene.map((p) => p.nazov)).toEqual(['Soľ', 'Syr'])
  })
  it('ručné preradenie má prednosť a neznáme oddelenie sa nestratí', () => {
    const pamat = new Map([['mlieko', { kategoria: 'napoje' }]])
    expect(zorad([polozka('Mlieko')], 'kategoria', ODDELENIA, pamat).kupit[0]?.oddelenie).toBe('napoje')
    expect(zorad([polozka('Mlieko', { kategoria: 'z-novsej-verzie' })], 'kategoria', ODDELENIA, undefined).kupit[0]?.oddelenie).toBe('ostatne')
  })
  it('vlastné poradie nikdy žiadne oddelenie nevynechá', () => {
    expect([...poradieOddeleni(['napoje', 'neznáme'])].sort()).toEqual([...ODDELENIA].sort())
  })
})

describe('pridávanie bez dvojníkov', () => {
  it('sčíta rovnakú jednotku', () => {
    const v = planPridania([polozka('Mlieko', { mnozstvo: '2', jednotka: 'l' })], rozober('mlieko 1 l'))
    expect(v.nove).toEqual([])
    expect(v.existujuce).toMatchObject([{ zmena: { mnozstvo: '3', jednotka: 'l' }, vratit: false }])
  })
  it('rôzne jednotky nechá ako dve veci', () => {
    expect(planPridania([polozka('Mlieko', { mnozstvo: '2', jednotka: 'l' })], rozober('mlieko 1 bal')).nove).toHaveLength(1)
  })
  it('bez množstva nič nezmení', () => {
    expect(planPridania([polozka('Mlieko', { mnozstvo: '2' })], rozober('mlieko')).existujuce).toMatchObject([{ zmena: undefined, vratit: false }])
  })
  it('kúpenú vec vráti na zoznam', () => {
    const v = planPridania([polozka('Mlieko', { mnozstvo: '2', odskrtnute: true })], rozober('mlieko'))
    expect(v.existujuce).toMatchObject([{ zmena: { mnozstvo: null, jednotka: null }, vratit: true }])
  })
  it('zdvojené vo vstupe spojí', () => {
    expect(planPridania([], rozober('mlieko 1 l, mlieko 2 l, mlieko')).nove).toEqual([{ nazov: 'Mlieko', mnozstvo: '3', jednotka: 'l' }])
  })
})

describe('návrhy', () => {
  it('najprv časté veci, bez toho, čo už čaká', () => {
    const caste = zapamatajCaste(zapamatajCaste({}, ['Mlieko', 'Müsli s orechmi'], 1), ['Müsli s orechmi'], 2)
    const v = navrhy('chlieb, mu', caste, [polozka('Múka')], 'sk')
    expect(v[0]).toBe('Müsli s orechmi')
    expect(v).not.toContain('Múka')
  })
  it('pamäť nerastie donekonečna', () => {
    const vela = zapamatajCaste({}, Array.from({ length: 400 }, (_, i) => `vec ${i}`), 1)
    expect(Object.keys(vela)).toHaveLength(300)
  })
})

describe('návrhy pred písaním', () => {
  it('ponúkne základ v zvolenom jazyku a vynechá, čo už na zozname je', () => {
    expect(navrhy('', {}, [polozka('Chlieb')], 'sk', 3)).toEqual(['Mlieko', 'Maslo', 'Vajcia'])
    expect(navrhy('', {}, [], 'cs', 5)).toEqual(['Chleba', 'Mléko', 'Máslo', 'Vejce', 'Rohlíky'])
  })
})

describe('tá istá vec pridaná dvoma ľuďmi bez internetu', () => {
  it('ukáže sa raz, na každom zariadení ten istý záznam', () => {
    const mama = polozka('Banány', { id: 'b2' })
    const otec = polozka('banany', { id: 'b1', pridal: 'otec' })
    for (const poradie of [[mama, otec], [otec, mama]]) {
      const v = spojDvojnikov([polozka('Soľ'), ...poradie])
      expect(v.polozky.map((p) => p.id)).toEqual(['Soľ', 'b1'])
      expect(v.dvojnici).toEqual(new Map([['b1', ['b2']]]))
    }
  })
  it('iné množstvo, poznámka alebo stav ostanú zvlášť', () => {
    const veci = [
      polozka('Mlieko', { id: '1' }),
      polozka('Mlieko', { id: '2', mnozstvo: '2', jednotka: 'l' }),
      polozka('Mlieko', { id: '3', poznamka: 'polotučné' }),
      polozka('Mlieko', { id: '4', odskrtnute: true }),
    ]
    const v = spojDvojnikov(veci)
    expect(v.polozky).toBe(veci)
    expect(v.dvojnici.size).toBe(0)
  })
})
