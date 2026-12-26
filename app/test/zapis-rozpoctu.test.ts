// SPDX-License-Identifier: MPL-2.0
// Výdavok, príjem a vratka jedným riadkom v piatich jazykoch. Je streda 23. 12. 2026.
import { KATEGORIE_ROZPOCTU, type KategoriaRozpoctu, type Transakcia } from '@poznamkovnik/jadro'
import { describe, expect, it } from 'vitest'
import { rozpoznajZapis, sumaZCisla } from '../src/moduly/rozpocet/rozpoznaj'
import { SLOVA_ROZPOCTU } from '../src/moduly/rozpocet/slova'
import { type Jazyk, JAZYKY } from '../src/texty/jazyky'
import { cs } from '../src/texty/pripomienky/cs'
import { de } from '../src/texty/pripomienky/de'
import { en } from '../src/texty/pripomienky/en'
import { ru } from '../src/texty/pripomienky/ru'
import { sk } from '../src/texty/pripomienky/sk'

const TEXTY = { sk, cs, en, de, ru }
const zaznam = { vytvorene: 0, upravene: 0, vytvoril: '', priestor: '', okruh: 'vsetci' as const }
const VLASTNE: readonly KategoriaRozpoctu[] = [{ ...zaznam, id: 'c1', nazov: 'Chata', druh: 'vydavok' }, { ...zaznam, id: 'c2', nazov: 'Med', druh: 'prijem' }]
const kategorie: readonly KategoriaRozpoctu[] = [...Object.entries(KATEGORIE_ROZPOCTU).map(([id, druh]) => ({ ...zaznam, id, nazov: '', druh })), ...VLASTNE]
const zapis = (poznamka: string, kategoria: string, upravene: number): Transakcia => ({ ...zaznam, id: poznamka + upravene, datum: '2026-12-01', suma: 100, druh: 'vydavok', kategoria, poznamka, upravene })

/** „suma [mena] druh kategoria [deň] [„poznámka“]“; výdavok a dnešok sa vynechajú. */
function v(text: string, jazyk: Jazyk = 'sk', zapisy: readonly Transakcia[] = [], mesiacPrvy = false): string {
  const r = rozpoznajZapis(text, { jazyk, dnes: new Date(2026, 11, 23), kategorie, nazov: (k) => k.nazov || TEXTY[jazyk].kategorieRozpoctu[k.id as 'potraviny'], zapisy, mesiacPrvy })
  return [r.suma ?? '?', r.mena, r.druh === 'vydavok' ? undefined : r.druh, r.kategoria, r.datum === '2026-12-23' ? undefined : r.datum, r.poznamka && `„${r.poznamka}“`].filter((x) => x !== undefined).join(' ')
}

describe('výdavok jedným riadkom', () => {
  it.each([
    ['23,40 potraviny', '2340 potraviny'],
    ['nájom 550', '55000 byvanie „Nájom“'],
    ['mzda 1 200', '120000 prijem mzda'],
    ['12.50 obed', '1250 potraviny „Obed“'],
    ['12.10 káva', '1210 volny_cas „Káva“'],
    ['kava 1,5', '150 volny_cas „Kava“'],
    ['1.234,50 € hypotéka', '123450 EUR byvanie „Hypotéka“'],
    ['auto 12 500 Kč', '1250000 CZK doprava „Auto“'],
    ['€20 kino', '2000 EUR volny_cas „Kino“'],
    ['taxi 7€', '700 EUR doprava „Taxi“'],
    ['5 eur zmrzlina', '500 EUR ostatne „Zmrzlina“'],
    ['350,- topánky', '35000 oblecenie „Topánky“'],
    // Množstvo nie je suma.
    ['2 ks chlieb 3,20', '320 potraviny „2 ks chlieb“'],
    ['chlieb 2 ks 4', '400 potraviny „Chlieb 2 ks“'],
    ['3x káva 6', '600 volny_cas „3x káva“'],
    ['mlieko 1,5 l 2', '200 potraviny „Mlieko 1,5 l“'],
    ['2 pizze 18', '1800 ostatne „2 pizze“'],
    ['natural 95 45,20', '4520 ostatne „Natural 95“'],
    ['60 benzín 95', '6000 doprava „Benzín 95“'],
    ['0,250 kg syr', '? ostatne „0,250 kg syr“'],
    // Deň.
    ['včera 8,90 lekáreň', '890 zdravie 2026-12-22 „Lekáreň“'],
    ['predvčerom taxi 12', '1200 doprava 2026-12-21 „Taxi“'],
    ['20. 12. darčeky 45', '4500 darceky 2026-12-20'],
    ['45 darček mame 20.12.', '4500 darceky 2026-12-20 „Darček mame“'],
    ['12.10 nájom 550', '55000 byvanie 2026-10-12 „Nájom“'],
    ['5. 1. 60 internet', '6000 energie 2027-01-05 „Internet“'],
    ['30. novembra 14 kvety', '1400 byvanie 2026-11-30 „Kvety“'],
    ['31. 12. 2025 oprava 70', '7000 byvanie 2025-12-31 „Oprava“'],
    ['nájom január 550', '55000 byvanie „Nájom január“'],
    // Smer.
    ['+50 predaj bicykla', '5000 prijem ine_prijmy „Predaj bicykla“'],
    ['+30 potraviny', '3000 prijem ine_prijmy „Potraviny“'],
    ['vratka 15 topánky', '1500 vratka oblecenie „Topánky“'],
    ['vrátené tričko 15', '1500 vratka oblecenie „Vrátené tričko“'],
    ['vratka 9,99', '999 vratka ostatne'],
    // Vlastná kategória aj s koncovkou, a pred vstavanou.
    ['elektrina na chatu 80', '8000 c1 „Elektrina na chatu“'],
    ['chata 25', '2500 c1'],
    ['med 40', '4000 prijem c2'],
    ['medveď 40', '4000 ostatne „Medveď“'],
    ['lidl 34,20', '3420 potraviny „Lidl“'],
    ['12', '1200 ostatne'],
    ['neviem čo', '? ostatne „Neviem čo“'],
    ['99 999 999 omyl', '? ostatne „99 999 999 omyl“'],
  ])('%s → %s', (text, ma) => expect(v(text)).toBe(ma))

  it('pamätá si, kam to človek dal naposledy', () => {
    const zapisy = [zapis('Zmrzlina', 'deti', 1), zapis('zmrzlina', 'volny_cas', 2), zapis('Lidl', 'zmazana', 3)]
    expect(v('zmrzlina 5', 'sk', zapisy)).toBe('500 volny_cas „Zmrzlina“')
    expect(v('lidl 5', 'sk', zapisy)).toBe('500 potraviny „Lidl“')
  })

  it.each([
    ['cs', 'nájem 12 500', '1250000 byvanie „Nájem“'],
    ['cs', 'včera kafe 65 Kč', '6500 CZK ostatne 2026-12-22 „Kafe“'],
    ['cs', 'výplata 32 000', '3200000 prijem mzda „Výplata“'],
    ['cs', 'vratka 300 boty', '30000 vratka oblecenie „Boty“'],
    ['en', 'rent 1,200', '120000 byvanie „Rent“'],
    ['en', '1,234.50 mortgage', '123450 byvanie „Mortgage“'],
    ['en', 'yesterday lunch 12.10', '1210 potraviny 2026-12-22 „Lunch“'],
    ['en', 'groceries 34.20', '3420 potraviny'],
    ['en', 'dec 5 cinema 12', '1200 volny_cas 2026-12-05 „Cinema“'],
    ['de', 'Miete 850', '85000 byvanie „Miete“'],
    ['de', 'gestern Bäcker 4,80', '480 potraviny 2026-12-22 „Bäcker“'],
    ['de', 'Gehalt 2.450,00', '245000 prijem mzda'],
    ['de', 'Kindergeld 255', '25500 prijem prispevky „Kindergeld“'],
    ['ru', 'продукты 45,30', '4530 potraviny'],
    ['ru', 'вчера кофе 3 евро', '300 EUR volny_cas 2026-12-22 „Кофе“'],
    ['ru', 'возврат 20 куртка', '2000 vratka oblecenie „Куртка“'],
  ] as const)('%s: %s → %s', (jazyk, text, ma) => expect(v(text, jazyk)).toBe(ma))

  it('v Spojených štátoch je prvý mesiac', () => {
    expect(v('12/3 taxi 9', 'en', [], true)).toBe('900 doprava 2026-12-03 „Taxi“')
    expect(v('12/3 taxi 9', 'en')).toBe('900 doprava 2027-03-12 „Taxi“')
  })
})

describe('slovník', () => {
  it('každá kategória okrem Ostatných má slová v každom jazyku', () => {
    for (const j of JAZYKY) expect(Object.keys(SLOVA_ROZPOCTU[j].kategorie), j).toEqual(Object.keys(KATEGORIE_ROZPOCTU).filter((k) => k !== 'ostatne'))
  })
  it('názov každej kategórie ju nájde v každom jazyku', () => {
    for (const j of JAZYKY) for (const [id, nazov] of Object.entries(TEXTY[j].kategorieRozpoctu)) expect(v(`${nazov} 10`, j), `${j} ${nazov}`).toMatch(new RegExp(`^1000 (?:prijem )?${id}$`))
  })
})

describe('suma', () => {
  it.each([
    ['0,01', 1], ['0.1', 10], ['19,99', 1999], ['1 234,50', 123450], ['1.234', 123400], ['1,234', 123400], ['1.234.567,89', 123456789], ['1’234.50', 123450], ['10000000', 1_000_000_000], ['007,50', 750],
    ['0', undefined], ['0,250', undefined], ['10000000,01', undefined], ['12,345,6', undefined], ['1.2.3', undefined], ['', undefined], ['12a', undefined],
  ])('%s → %s', (text, ma) => expect(sumaZCisla(text)).toBe(ma))
  it('každá suma od centu po tisíc eur sa prečíta presne', () => {
    for (let i = 1; i <= 100_000; i++) if (sumaZCisla(`${Math.floor(i / 100)},${String(i % 100).padStart(2, '0')}`) !== i) throw new Error(String(i))
  })
})
