// SPDX-License-Identifier: MPL-2.0
// Čo z rozpočtu vidno: tabuľka pre Excel, limit slovom, platby na zaplatenie, zápisy po dňoch a upozornenia bez súm.
import { KATEGORIE_ROZPOCTU, type KategoriaRozpoctu, type PravidelnaPlatba, type Transakcia, type Upozornenie } from '@poznamkovnik/jadro'
import { describe, expect, it } from 'vitest'
import { slovaUpozorneni } from '../src/moduly/pripomienky/upozornenie'
import { tabulka } from '../src/moduly/rozpocet/csv'
import { menoObdobia, naposledyPouzite, naZaplatenie, podielPruhu, poDnoch, popisLimitu, sumaSoZnamienkom, sumaZapisu } from '../src/moduly/rozpocet/logika'
import { sk as psk } from '../src/texty/pripomienky/sk'
import { en } from '../src/texty/en'
import { en as ben } from '../src/texty/rozpocet/en'
import { sk as bsk } from '../src/texty/rozpocet/sk'
import { sk } from '../src/texty/sk'

const zaznam = { vytvorene: 0, upravene: 0, vytvoril: '', priestor: 'p', okruh: 'vsetci' as const }
const kategorie = Object.entries(KATEGORIE_ROZPOCTU).map(([id, druh]): KategoriaRozpoctu => ({ ...zaznam, id, nazov: '', druh }))
const t = (id: string, datum: string, suma: number, x: Partial<Transakcia> = {}): Transakcia => ({ ...zaznam, id, datum, suma, druh: 'vydavok', kategoria: 'potraviny', ...x })
const p = (id: string, dalsia: string, x: Partial<PravidelnaPlatba> = {}): PravidelnaPlatba => ({ ...zaznam, id, nazov: 'Nájom', suma: 55_000, opakovanie: 'FREQ=MONTHLY;BYMONTHDAY=5', dalsia, ...x })
const vidno = (x: string) => x.replace(/[\u00a0\u202f]/g, ' ')

describe('tabuľka pre Excel', () => {
  const okolie = { t: bsk, mena: 'EUR' as const, kategoria: () => 'Potraviny', platil: () => 'Eva' }
  it('BOM, bodkočiarky, mínus pri výdavku a presné centy', () => {
    const v = tabulka([t('b', '2026-12-05', 5, { druh: 'vratka' }), t('a', '2026-12-01', 123_450, { poznamka: 'nákup; "veľký"' }), t('c', '2026-12-09', 100_000, { druh: 'prijem', mena: 'CZK' })], okolie, 'sk-SK')
    expect(v).toBe('\uFEFFDátum;Typ;Kategória;Suma;Mena;Poznámka;Kto platí\r\n2026-12-01;Výdavok;Potraviny;-1234,50;EUR;"nákup; ""veľký""";Eva\r\n2026-12-05;Vratka;Potraviny;0,05;EUR;;Eva\r\n2026-12-09;Príjem;Potraviny;1000,00;CZK;;Eva\r\n')
  })
  it('poznámka, ktorá vyzerá ako vzorec, sa v tabuľke nespustí', () => {
    for (const zla of ['=1+1', '+420', '-5', '@SUM(A1)', '\tx']) expect(tabulka([t('a', '2026-12-01', 100, { poznamka: zla })], okolie, 'sk-SK').split('\r\n')[1]).toContain(`;'${zla}`)
  })
  it('angličtina má desatinnú bodku', () => {
    expect(tabulka([t('a', '2026-12-01', 150)], { ...okolie, t: ben }, 'en-GB')).toContain(';-1.50;')
  })
})

describe('slovom', () => {
  it('sumy podľa jazyka', () => {
    expect(vidno(sumaSoZnamienkom(123_450, 'EUR', 'sk-SK'))).toBe('1 234,50 €')
    expect(vidno(sumaSoZnamienkom(-500, 'EUR', 'en-GB'))).toBe('−€5')
    expect(vidno(sumaZapisu({ suma: 1500, druh: 'vratka' }, 'CZK', 'cs-CZ'))).toBe('+15 Kč')
    expect(vidno(sumaZapisu({ suma: 1500, druh: 'vydavok', mena: 'CZK' }, 'EUR', 'sk-SK'))).toBe('15 Kč')
  })
  it('limit: ostáva, vyčerpaný a prekročený', () => {
    const r = (suma: number) => ({ kategoria: { ...kategorie[0]!, limit: 20_000 }, suma, pocet: 1, ostava: 20_000 - suma })
    const v = (suma: number) => vidno(popisLimitu(r(suma), 'EUR', 'sk-SK', bsk)!)
    expect([v(16_000), v(20_000), v(21_250)]).toEqual(['ostáva 40 € z 200 €', 'limit 200 € je vyčerpaný', 'prekročené o 12,50 €, limit je 200 €'])
    expect([podielPruhu(r(16_000), 99_999), podielPruhu(r(30_000), 1), podielPruhu(r(-100), 1)]).toEqual([0.8, 1, 0])
    expect(podielPruhu({ kategoria: kategorie[0]!, suma: 50, pocet: 1 }, 200)).toBe(0.25)
    expect(podielPruhu({ kategoria: kategorie[0]!, suma: 0, pocet: 1 }, 0)).toBe(0)
  })
  it('mesiac, ktorý nezačína prvým, sa povie od – do', () => {
    expect(menoObdobia({ od: '2026-12-01', po: '2026-12-31' }, sk)).toBe('december 2026')
    expect(vidno(menoObdobia({ od: '2026-12-10', po: '2027-01-09' }, en))).toMatch(/10 December – 9 January/)
  })
})

describe('čo sa kde ukáže', () => {
  it('na zaplatenie je, čo je po splatnosti alebo sa už pripomenulo', () => {
    const platby = [p('neskor', '2026-12-28'), p('o3', '2026-12-26'), p('tyzden', '2026-12-30', { kroky: [7] }), p('po', '2026-12-01'), p('ticha', '2026-12-25', { kroky: [] })]
    expect(naZaplatenie(platby, '2026-12-23').map((x) => x.id)).toEqual(['po', 'ticha', 'o3', 'tyzden'])
  })
  it('naposledy použité: tri rôzne, najnovšia prvá', () => {
    const zapisy = ['deti', 'doprava', 'deti', 'zdravie', 'skola', 'skola', 'zmazana'].map((k, i) => t(`t${i}`, '2026-12-01', 1, { kategoria: k, vytvorene: i }))
    expect(naposledyPouzite(zapisy, kategorie).map((k) => k.id)).toEqual(['ostatne', 'skola', 'zdravie'])
  })
  it('zápisy po dňoch od najnovšieho', () => {
    expect(poDnoch([t('a', '2026-12-01', 1), t('c', '2026-12-02', 1, { vytvorene: 1 }), t('b', '2026-12-02', 1, { vytvorene: 2 })], 2).map((d) => [d.datum, d.zapisy.map((x) => x.id)])).toEqual([['2026-12-02', ['b', 'c']]])
  })
})

describe('upozornenie na platbu', () => {
  const texty = slovaUpozorneni(psk, 'sk-SK')
  const u = (polozky: Upozornenie['polozky']): Upozornenie => ({ kluc: 'k', kedy: Date.UTC(2027, 0, 2, 8), druh: 'platba', uroven: 1, polozky, kluce: [] })
  const platba = { co: 'platba' as const, zaznam: p('n', '2027-01-05'), vyskyt: { datum: '2027-01-05', cas: '08:00', pasmo: 'Europe/Bratislava' } }
  const v = (x: Upozornenie, skryty = false) => texty.upozornenie(x, { pasmo: 'Europe/Bratislava', skryty })
  it('povie, za čo je a kedy, nikdy nie koľko', () => {
    expect(v(u([platba]))).toEqual({ nadpis: 'Nájom', text: 'Pravidelná platba, o 3 dni' })
    expect(v(u([platba]), true)).toEqual({ nadpis: 'Pravidelná platba', text: '' })
    expect(JSON.stringify([v(u([platba])), v(u([platba, platba])), v(u([platba, platba]), true)])).not.toMatch(/550|€|Kč/)
  })
  it('limit povie kategóriu a percentá', () => {
    const limit = (percent: 80 | 100, nazov = '') => ({ co: 'limit' as const, zaznam: { id: 'r:potraviny', kategoria: 'potraviny', nazov, mesiac: '2027-01-01', percent }, vyskyt: { datum: '2027-01-01', pasmo: 'Europe/Bratislava' } })
    expect(v(u([limit(80)]))).toEqual({ nadpis: 'Potraviny', text: 'Minutých je 80 % limitu' })
    expect(v(u([limit(100, 'Chata')]))).toEqual({ nadpis: 'Chata', text: 'Limit je vyčerpaný' })
  })
})
