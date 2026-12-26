// SPDX-License-Identifier: MPL-2.0
import type { Polozka } from '@poznamkovnik/jadro'
import { describe, expect, it } from 'vitest'
import udaje from '../../obsah/nakup/slovnik.json'
import { citajMnozstvo, navrhy, novoKupene, planPridania, poradieOddeleni, rozober, rozoberPolozku, zapamatajCaste, zorad } from '../src/moduly/nakupy/logika'
import { spojDvojnikov, textMnozstva } from '../src/moduly/nakupy/veci'
import { oddeleniePodlaNazvu, ODDELENIA } from '../src/moduly/nakupy/slovnik'
import { popisCerstvosti } from '../src/lib/sync'
import { de } from '../src/texty/de'
import { en } from '../src/texty/en'
import { JAZYKY } from '../src/texty/jazyky'
import { ru } from '../src/texty/ru'
import { sk } from '../src/texty/sk'

const polozka = (nazov: string, zvysok: Partial<Polozka> = {}): Polozka => ({ id: nazov, nazov, odskrtnute: false, pridal: 'mama', ...zvysok })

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
  it.each([
    ['en', '2 l of milk, 6 eggs, bread', ['Milk|2|l', 'Eggs|6|', 'Bread||']],
    ['en', 'rice 2 packs, 3 pcs lemons, tomatoes 1.5 kg', ['Rice|2|bal', 'Lemons|3|ks', 'Tomatoes|1.5|kg']],
    ['en', '2 packets of crisps; a dozen eggs; 2x butter', ['Crisps|2|bal', 'A dozen eggs||', 'Butter|2|ks']],
    ['de', '1,5 l Milch, 6 Eier, Brötchen 10 Stk.', ['Milch|1.5|l', 'Eier|6|', 'Brötchen|10|ks']],
    ['de', '2 Packungen Nudeln, 3 Stück Zitronen, 500 Gramm Hackfleisch', ['Nudeln|2|bal', 'Zitronen|3|ks', 'Hackfleisch|500|g']],
    ['ru', '2 л молока, 6 яиц, хлеб', ['Молоко|2|л', 'Яйца|6|', 'Хлеб||']],
    ['ru', 'картофеля 1,5 кг, лимоны 3 шт., 2 пачки риса', ['Картофель|1.5|kg', 'Лимоны|3|ks', 'Рис|2|bal']],
    ['ru', '2х молоко, 500 г творога, сок 200 мл', ['Молоко|2|ks', 'Творог|500|g', 'Сок|200|ml']],
  ] as const)('%s: %s', (jazyk, vstup, vysledok) => {
    expect(rozober(vstup, jazyk).map((p) => [p.nazov, p.mnozstvo ?? '', p.jednotka ?? ''].join('|'))).toEqual(vysledok.map((v) => v.replace('|л', '|l')))
  })
  it('jednotky všetkých jazykov rozumie každý jazyk a príklad v poli funguje', () => {
    for (const j of JAZYKY) {
      expect(rozober('vec 2 pcs\nvec 2 Stk.\nvec 2 шт\nvec 2 ks', j).map((p) => p.jednotka)).toEqual(['ks', 'ks', 'ks', 'ks'])
      expect(rozober('vec 2 кг\nvec 2 л\nvec 2 liters\nvec 2 Pck.', j).map((p) => p.jednotka)).toEqual(['kg', 'l', 'l', 'bal'])
    }
    for (const [j, t] of [['en', en], ['de', de], ['ru', ru]] as const) {
      const v = rozober(t.nakupy.priklad, j)
      expect(v.map((p) => [p.mnozstvo, p.jednotka])).toEqual([['2', 'l'], [undefined, undefined], ['6', undefined]])
      expect(v.map((p) => oddeleniePodlaNazvu(p.nazov))).toEqual(['mliecne', 'pecivo', 'mliecne'])
    }
  })
  it('miery, ktoré nemáme, ostanú v poznámke a neprepočítajú sa', () => {
    expect(rozober('2 lbs potatoes, milk 2 pints, 8 oz of cheese', 'en')).toEqual([
      { nazov: 'Potatoes', poznamka: '2 lbs' }, { nazov: 'Milk', poznamka: '2 pints' }, { nazov: 'Cheese', poznamka: '8 oz' },
    ])
  })
  it('slovo v inom jazyku, než má aplikácia, sa neprekladá', () => {
    expect(rozober('2 l milk, 3 Bananen', 'sk').map((p) => p.nazov)).toEqual(['Milk', 'Bananen'])
  })
  it('veľmi dlhý text sa rozoberie rýchlo', () => {
    const start = performance.now()
    rozober('a '.repeat(50_000) + '1'.repeat(5000))
    expect(performance.now() - start).toBeLessThan(1500)
  })
})

describe('množstvo', () => {
  it('zobrazenie a čítanie', () => {
    expect(textMnozstva({ mnozstvo: '1.5', jednotka: 'l' }, sk)).toBe('1,5 l')
    expect(textMnozstva({ mnozstvo: '6' }, sk)).toBe('6×')
    expect(textMnozstva({}, sk)).toBe('')
    expect(textMnozstva({ mnozstvo: '1.5', jednotka: 'kg' }, en)).toBe('1.5 kg')
    expect([1, 2].map((n) => textMnozstva({ mnozstvo: String(n), jednotka: 'ks' }, en))).toEqual(['1 pc', '2 pcs'])
    expect(textMnozstva({ mnozstvo: '1.5', jednotka: 'kg' }, de)).toBe('1,5 kg')
    expect(textMnozstva({ mnozstvo: '2.5', jednotka: 'l' }, ru)).toBe('2,5 л')
    expect(textMnozstva({ mnozstvo: '1500', jednotka: 'g' }, de)).toBe('1500 g')
    expect(citajMnozstvo('0,50')).toBe('0.5')
    for (const zle of ['', '0', 'dva', '-1', '1,2,3']) expect(citajMnozstvo(zle)).toBeUndefined()
  })
})

describe('oddelenia', () => {
  it.each([
    ['polotučné mlieko', 'mliecne'], ['Paradajkový džús', 'napoje'], ['jablká červené', 'ovocie'], ['zubná pasta', 'drogeria'],
    ['Kakaový prášok', 'trvanlive'], ['toaletný papier', 'drogeria'], ['papier na pečenie', 'domacnost'], ['čosi iné', 'ostatne'], ['chleba', 'pecivo'],
    ['pasta na zuby', 'drogeria'], ['kartónová krabica', 'ostatne'],
    ['skimmed milk', 'mliecne'], ['apple juice', 'napoje'], ['Toothpaste', 'drogeria'], ['cherry tomatoes', 'ovocie'], ['bin bags', 'domacnost'], ['something else', 'ostatne'],
    ['Vollkornbrot', 'pecivo'], ['Erdbeermarmelade', 'trvanlive'], ['Apfelsaft', 'napoje'], ['Haarshampoo', 'drogeria'], ['Käse', 'mliecne'], ['Weißkohl', 'ovocie'], ['Klopapier', 'drogeria'],
    ['чай зелёный', 'napoje'], ['масло подсолнечное', 'korenie'], ['Сливочное масло', 'mliecne'], ['яблочный сок', 'napoje'], ['ТУАЛЕТНАЯ БУМАГА', 'drogeria'], ['корм для кошек', 'zvierata'], ['гречка', 'trvanlive'], ['что-то ещё', 'ostatne'],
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
  it('učia sa z toho, čo kúpil ktokoľvek z rodiny, každý nákup raz', () => {
    const vec = (id: string, kedy?: number) => polozka(id, { odskrtnute: kedy !== undefined, odskrtnute_kedy: kedy })
    const prvy = novoKupene({ iny: { Soľ: 1 } }, 'z', [vec('Kvasnice', 5), vec('Mlieko')])
    expect(prvy).toEqual({ nazvy: ['Kvasnice'], naucene: { iny: { Soľ: 1 }, z: { Kvasnice: 5 } } })
    expect(novoKupene(prvy.naucene, 'z', [vec('Kvasnice', 5), vec('Mlieko')]).nazvy).toEqual([])
    expect(novoKupene(prvy.naucene, 'z', [vec('Kvasnice', 9)]).nazvy).toEqual(['Kvasnice'])
    expect(novoKupene(prvy.naucene, 'z', [vec('Mlieko', 7)]).naucene).toEqual({ iny: { Soľ: 1 }, z: { Mlieko: 7 } })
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
    expect(navrhy('', {}, [], 'en', 3)).toEqual(['Bread', 'Milk', 'Butter'])
    expect(navrhy('', {}, [], 'de', 3)).toEqual(['Brot', 'Milch', 'Butter'])
    expect(navrhy('', {}, [], 'ru', 3)).toEqual(['Хлеб', 'Молоко', 'Сливочное масло'])
    expect(navrhy('kase', {}, [], 'de', 1)).toEqual(['Käse'])
    expect(navrhy('щет', {}, [], 'ru', 3)).toContain('Зубная щётка')
  })
  it('slovník má každú vec vo všetkých jazykoch', () => {
    for (const [oddelenie, riadky] of Object.entries(udaje)) {
      if (oddelenie === '_popis') continue
      for (const r of riadky as string[][]) {
        expect(r, r[0]).toHaveLength(JAZYKY.length)
        for (const s of r) expect(s.split('|').every((t) => t !== '' && t === t.trim()), s).toBe(true)
        expect(r[4], r[0]).toMatch(/^[\p{Script=Cyrillic}\p{Script=Common}]+$/u)
      }
    }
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

describe('čerstvosť zoznamu', () => {
  const teraz = new Date(2026, 11, 23, 15, 0).getTime()
  const ostatnyRaz = new Date(2026, 11, 23, 14, 32).getTime()
  it('aktuálny je len overený stav; bez internetu povie, z kedy je', () => {
    expect(popisCerstvosti({ aktualne: true, caka: [] }, 'z', 'synchronizovane', teraz, sk)).toEqual({ aktualne: true, ikona: 'odoslane', text: 'Aktuálne' })
    expect(popisCerstvosti({ aktualne: false, k: ostatnyRaz, caka: [] }, 'z', 'offline', teraz, sk).text).toBe('Bez internetu, stav z 14:32')
    expect(popisCerstvosti({ aktualne: false, k: ostatnyRaz, caka: [] }, 'z', 'pozastavene', teraz, sk).text).toBe('Stav z 14:32')
    expect(popisCerstvosti({ aktualne: false, caka: [] }, 'z', 'offline', teraz, sk).text).toBe(sk.sync.nestiahnute)
    expect(popisCerstvosti({ aktualne: false, k: ostatnyRaz, caka: [] }, 'z', 'synchronizuje', teraz, sk).text).toBe(sk.sync.overuje)
  })
  it('kto zoznam písal, vidí, že ešte neodišiel; cudzí zoznam ho netrápi', () => {
    expect(popisCerstvosti({ aktualne: false, k: ostatnyRaz, caka: ['z'] }, 'z', 'offline', teraz, sk).neodisiel).toBe(sk.sync.zoznamNeodisiel)
    expect(popisCerstvosti({ aktualne: false, k: ostatnyRaz, caka: ['iny'] }, 'z', 'offline', teraz, sk).neodisiel).toBeUndefined()
    expect(popisCerstvosti({ aktualne: true, caka: ['z'] }, 'z', 'synchronizuje', teraz, sk)).toEqual({ aktualne: true, ikona: 'caka', text: sk.sync.synchronizuje })
  })
})
