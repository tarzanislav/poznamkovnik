// SPDX-License-Identifier: MPL-2.0
//
// Rozpočet bez zariadení (0013): súčty, mesiac od zvoleného dňa, splatnosti platieb a kedy sa čo ozve.

import { describe, expect, test } from 'vitest'
import { planUpozorneni } from '../src/pripomienky'
import { datumZoDna, denZDatumu } from '../src/pripomienky/cas'
import { kamVedie } from '../src/pripomienky/plan'
import { neplati, planDoTelefonu } from '../src/pripomienky/telefon'
import { vyberNaServer } from '../src/pripomienky/vyber'
import type { KategoriaRozpoctu, LimitRozpoctu, NastaveniaPlanu, PravidelnaPlatba, Transakcia, Upozornenie, Zaznelo } from '../src/rozhranie'
import { dalsiaSplatnost, KATEGORIE_ROZPOCTU, kategoriaTransakcie, mesiaceGrafu, mesiacovPlatby, mesiacRozpoctu, opakovaniePlatby, posunMesiac, prehladMesiaca, splatnosti } from '../src/rozpocet'
import { dosiahnuteLimity } from '../src/rozpocet/pocty'
import { Nahoda } from './pomocky/nahoda'
import { texty } from './pomocky/push'

const spolocne = { vytvorene: 0, upravene: 0, vytvoril: 'ja', priestor: 'p', okruh: 'vsetci' } as const
let cislo = 0
const kategoria = (id: string, navyse: Partial<KategoriaRozpoctu> = {}): KategoriaRozpoctu => ({ ...spolocne, id, nazov: '', druh: KATEGORIE_ROZPOCTU[id as 'mzda'] ?? 'vydavok', ...navyse })
const VSTAVANE = Object.keys(KATEGORIE_ROZPOCTU).map((id) => kategoria(id))
const sLimitom = (id: string, limit: number): KategoriaRozpoctu[] => VSTAVANE.map((k) => (k.id === id ? { ...k, limit } : k))
const tr = (datum: string, suma: number, kam: string, navyse: Partial<Transakcia> = {}): Transakcia => ({ ...spolocne, id: `t${++cislo}`, datum, suma, kategoria: kam, druh: KATEGORIE_ROZPOCTU[kam as 'mzda'] ?? 'vydavok', ...navyse })
const DECEMBER = mesiacRozpoctu('2026-12-23', 1)

describe('mesiac rozpočtu', () => {
  test('R58 každý deň patrí práve jednému mesiacu, pri každom začiatku od 1. do 28.', () => {
    for (let zaciatok = 1; zaciatok <= 28; zaciatok++) {
      let m = mesiacRozpoctu('2026-01-01', zaciatok)
      for (let den = denZDatumu('2026-01-01')!; den <= denZDatumu('2028-12-31')!; den++) {
        const datum = datumZoDna(den)
        if (datum > m.po) m = posunMesiac(m, 1)
        expect(mesiacRozpoctu(datum, zaciatok)).toEqual(m)
        expect(datum >= m.od && datum <= m.po && Number(m.od.slice(8)) === zaciatok).toBe(true)
      }
    }
    expect(DECEMBER).toEqual({ od: '2026-12-01', po: '2026-12-31' })
    expect(mesiacRozpoctu('2027-01-03', 15)).toEqual({ od: '2026-12-15', po: '2027-01-14' })
    expect(posunMesiac(mesiacRozpoctu('2027-01-20', 15), -13)).toEqual({ od: '2025-12-15', po: '2026-01-14' })
    expect(mesiacRozpoctu('2028-03-01', 28)).toEqual({ od: '2028-02-28', po: '2028-03-27' })
  })
})

describe('súčty', () => {
  test('R58 desaťtisíc náhodných zápisov: súčty sedia do centa a mesiace dajú spolu celok', () => {
    const n = new Nahoda(58)
    const moje = [...sLimitom('potraviny', 40_000), kategoria('vlastna', { nazov: 'Včely' })]
    const kam = [...moje.map((k) => k.id), 'zmazana', undefined]
    const vsetky = Array.from({ length: 10_000 }, () => {
      const k = n.vyber(kam)
      return tr(datumZoDna(20_454 + n.cele(365)), 1 + n.cele(n.ano(0.01) ? 1_000_000_000 : 50_000), k ?? 'ostatne', { kategoria: k, ...(n.ano(0.05) ? { druh: 'vratka' as const } : n.ano(0.1) ? { druh: 'prijem' as const } : {}), ...(n.ano(0.02) ? { mena: 'CZK' as const } : {}) })
    })
    // Nezávislý výpočet v celých číslach bez hornej hranice.
    const sucet = (t: readonly Transakcia[], ktore: (t: Transakcia) => boolean): bigint => t.filter((x) => x.mena === undefined && ktore(x)).reduce((s, x) => s + (x.druh === 'vratka' ? -1n : 1n) * BigInt(x.suma), 0n)
    const podlaId = new Map(moje.map((k) => [k.id, k]))
    for (const zaciatok of [1, 15, 28]) {
      let [prijate, minute] = [0n, 0n]
      for (let i = 0, m = mesiacRozpoctu('2026-01-01', zaciatok); i < 13; i++, m = posunMesiac(m, 1)) {
        const vMesiaci = vsetky.filter((t) => t.datum >= m.od && t.datum <= m.po)
        const p = prehladMesiaca(vsetky, moje, m, 'EUR')
        expect(BigInt(p.minute)).toBe(sucet(vMesiaci, (t) => t.druh !== 'prijem'))
        expect(BigInt(p.prijate)).toBe(sucet(vMesiaci, (t) => t.druh === 'prijem'))
        expect(p.ostava).toBe(p.prijate === 0 ? undefined : p.prijate - p.minute)
        for (const r of [...p.vydavky, ...p.prijmy]) expect(BigInt(r.suma)).toBe(sucet(vMesiaci, (t) => kategoriaTransakcie(t, podlaId).id === r.kategoria.id))
        for (const riadky of [p.vydavky, p.prijmy]) expect(riadky.map((r) => r.suma)).toEqual(riadky.map((r) => r.suma).sort((a, b) => b - a))
        expect(mesiaceGrafu(vsetky, m, 6, 'EUR').at(-1)).toEqual({ ...m, prijate: p.prijate, minute: p.minute })
        prijate += BigInt(p.prijate)
        minute += BigInt(p.minute)
      }
      expect([prijate, minute]).toEqual([sucet(vsetky, (t) => t.druh === 'prijem'), sucet(vsetky, (t) => t.druh !== 'prijem')])
    }
  })

  test('R58 vratka, limit, bez príjmu, zmazaná kategória a iná mena', () => {
    const kategorie = sLimitom('potraviny', 40_000).filter((k) => k.id !== 'zvierata')
    const p = prehladMesiaca([tr('2026-12-01', 30_000, 'potraviny'), tr('2026-12-31', 5000, 'potraviny', { druh: 'vratka' }), tr('2026-12-05', 1200, 'zvierata'), tr('2026-12-05', 90_000, 'byvanie', { mena: 'CZK' }), tr('2027-01-01', 1, 'potraviny')], kategorie, DECEMBER, 'EUR')
    expect(p).toMatchObject({ prijate: 0, minute: 26_200 })
    // Kto príjmy nezapisuje, nemá vidieť záporné „ostáva“.
    expect(p).not.toHaveProperty('ostava')
    expect(p.vydavky.map((r) => [r.kategoria.id, r.suma, r.ostava, r.pocet])).toEqual([['potraviny', 25_000, 15_000, 2], ['ostatne', 1200, undefined, 1]])
    // Limit je vidieť, aj keď sa ešte nič neminulo; prekročený je záporný.
    expect(prehladMesiaca([], kategorie, DECEMBER, 'EUR').vydavky.map((r) => [r.kategoria.id, r.ostava])).toEqual([['potraviny', 40_000]])
    expect(prehladMesiaca([tr('2026-12-02', 40_001, 'potraviny')], kategorie, DECEMBER, 'EUR').vydavky[0]!.ostava).toBe(-1)
    // Príjem v kategórii výdavkov patrí medzi iné príjmy.
    expect(prehladMesiaca([tr('2026-12-02', 5, 'potraviny', { druh: 'prijem' })], kategorie, DECEMBER, 'EUR').prijmy.map((r) => r.kategoria.id)).toEqual(['ine_prijmy'])
  })

  test('R58 limit sa ohlási od 80 % a od 100 %, na cent presne', () => {
    const pri = (suma: number): unknown => {
      const p = prehladMesiaca([tr('2026-12-02', suma, 'potraviny')], sLimitom('potraviny', 33_333), DECEMBER, 'EUR')
      return dosiahnuteLimity('r', p, DECEMBER).map((l) => [l.id, l.mesiac, l.percent])
    }
    expect([26_666, 26_667, 33_332, 33_333].map(pri)).toEqual([[], [['r:potraviny', '2026-12-01', 80]], [['r:potraviny', '2026-12-01', 80]], [['r:potraviny', '2026-12-01', 100]]])
  })
  test('R58 päťtisíc zápisov sa spočíta hneď', () => {
    const vsetky = Array.from({ length: 5000 }, (_, i) => tr(datumZoDna(20_600 + (i % 180)), 100 + i, 'potraviny'))
    prehladMesiaca(vsetky, VSTAVANE, DECEMBER, 'EUR')
    const od = performance.now()
    prehladMesiaca(vsetky, VSTAVANE, DECEMBER, 'EUR')
    mesiaceGrafu(vsetky, DECEMBER, 6, 'EUR')
    expect(performance.now() - od).toBeLessThan(100)
  })
})

describe('pravidelné platby', () => {
  const platba = (dalsia: string, opakovanie = opakovaniePlatby(1, dalsia), navyse: Partial<PravidelnaPlatba> = {}): PravidelnaPlatba => ({ ...spolocne, id: `platba${++cislo}`, nazov: 'Nájom', suma: 55_000, dalsia, opakovanie, ...navyse })
  const prvych = (p: PravidelnaPlatba, kolko: number): string[] => {
    const g = splatnosti(p)
    return Array.from({ length: kolko }, () => g.next().value as string)
  }

  test('R59 31. je v kratšom mesiaci posledný deň a potom zasa 31.; štvrťrok, rok a 29. február', () => {
    expect(prvych(platba('2027-12-31'), 5)).toEqual(['2027-12-31', '2028-01-31', '2028-02-29', '2028-03-31', '2028-04-30'])
    // Po „Zaplatené“ vo februári je platba posunutá, deň v mesiaci si však pamätá.
    expect(prvych(platba('2027-02-28', 'FREQ=MONTHLY;BYMONTHDAY=31'), 3)).toEqual(['2027-02-28', '2027-03-31', '2027-04-30'])
    expect(prvych(platba('2027-02-28', 'FREQ=MONTHLY;BYMONTHDAY=-1'), 3)).toEqual(['2027-02-28', '2027-03-31', '2027-04-30'])
    expect(prvych(platba('2026-11-30', opakovaniePlatby(3, '2026-11-30')), 3)).toEqual(['2026-11-30', '2027-02-28', '2027-05-30'])
    expect(prvych(platba('2028-02-29', opakovaniePlatby(12, '2028-02-29')), 5)).toEqual(['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29'])
    expect(prvych(platba('2027-05-10', 'FREQ=YEARLY'), 2)).toEqual(['2027-05-10', '2028-05-10'])
    expect([1, 3, 6, 12].map((m) => mesiacovPlatby(platba('2027-01-05', opakovaniePlatby(m, '2027-01-05'))))).toEqual([1, 3, 6, 12])
  })
  test('R59 pravidlo z novšej verzie sa neposunie, len sa ukáže', () => {
    for (const o of ['FREQ=WEEKLY', 'FREQ=MONTHLY;BYDAY=1MO', 'FREQ=MONTHLY;COUNT=3', 'FREQ=MONTHLY;BYMONTHDAY=1,15', 'nezmysel']) {
      expect([mesiacovPlatby(platba('2027-01-05', o)), dalsiaSplatnost(platba('2027-01-05', o)), [...splatnosti(platba('2027-01-05', o))]], o).toEqual([undefined, undefined, ['2027-01-05']])
    }
  })

  const PASMO = 'Europe/Bratislava'
  const DEN = 86_400_000
  const TICHO = [{ od: '22:00', do: '07:00', dni: [1, 2, 3, 4, 5, 6, 7] }]
  const utc = (t: string): number => Date.parse(`${t}Z`)
  const plan = (z: { platby?: readonly PravidelnaPlatba[]; limity?: readonly LimitRozpoctu[] }, teraz: string, navyse: Partial<NastaveniaPlanu> = {}): readonly Upozornenie[] =>
    planUpozorneni(utc(teraz), { pripomienky: [], terminy: [], ...z }, { ja: 'ja', pasmo: PASMO, tiche_hodiny: TICHO, zaznelo: new Map(), ...navyse })
  const kratko = (p: readonly Upozornenie[]): string[] => p.map((u) => `${new Date(u.kedy).toISOString().slice(0, 16)} ${u.kluc.split('|').slice(1).join(' ')} ${u.druh}`)

  test('R59 tri dni vopred o 8:00; aj na ďalší mesiac, keď „Zaplatené“ nikto neťukol; kto otvorí neskoro, dozvie sa raz', () => {
    const najom = platba('2027-01-05')
    expect(kratko(plan({ platby: [najom] }, '2026-12-24T12:00', { dopredu: 45 * DEN }))).toEqual(['2027-01-02T07:00 2027-01-05 3 platba', '2027-02-02T07:00 2027-02-05 3 platba'])
    expect(kratko(plan({ platby: [najom] }, '2027-01-04T12:00'))).toEqual(['2027-01-04T12:00 2027-01-05 3 platba'])
    expect(kratko(plan({ platby: [najom] }, '2027-01-07T12:00'))).toEqual(['2027-01-07T12:00 2027-01-05 3 platba'])
    expect(plan({ platby: [najom] }, '2027-01-08T12:00')).toEqual([])
    expect(plan({ platby: [najom] }, '2027-01-04T12:00', { lenBuduce: true })).toEqual([])
    const zaznelo = new Map<string, Zaznelo>(plan({ platby: [najom] }, '2027-01-04T12:00').flatMap((u) => u.kluce.map((k) => [k, { kedy: 0 }])))
    expect(plan({ platby: [najom] }, '2027-01-04T13:00', { zaznelo })).toEqual([])
  })
  test('R59 viac krokov, vypnuté upozornenie, práve zapísaná platba', () => {
    expect(kratko(plan({ platby: [platba('2027-01-05', undefined, { kroky: [0, 7] })] }, '2026-12-24T12:00'))).toEqual(['2026-12-29T07:00 2027-01-05 7 platba', '2027-01-05T07:00 2027-01-05 0 platba'])
    expect(plan({ platby: [platba('2027-01-05', undefined, { kroky: [] })] }, '2027-01-04T12:00')).toEqual([])
    expect(plan({ platby: [platba('2027-01-05', undefined, { vytvorene: utc('2027-01-04T11:00') })] }, '2027-01-04T12:00')).toEqual([])
  })
  test('R59 limit najviac raz za mesiac, v tichých hodinách po nich a nikdy do zavretej aplikácie', () => {
    const limit = (percent: 80 | 100, mesiac = '2026-12-01'): LimitRozpoctu => ({ id: 'r:potraviny', kategoria: 'potraviny', nazov: '', mesiac, percent })
    const osemdesiat = plan({ limity: [limit(80)] }, '2026-12-24T12:00')
    expect(kratko(osemdesiat)).toEqual(['2026-12-24T12:00 2026-12-01 80 limit'])
    const zaznelo = new Map<string, Zaznelo>(osemdesiat[0]!.kluce.map((k) => [k, { kedy: 0 }]))
    expect(plan({ limity: [limit(80)] }, '2026-12-25T12:00', { zaznelo })).toEqual([])
    const sto = plan({ limity: [limit(100)] }, '2026-12-25T12:00', { zaznelo })
    expect(kratko(sto)).toEqual(['2026-12-25T12:00 2026-12-01 100 limit'])
    // Kto prešiel rovno cez sto percent, nedostane potom ešte osemdesiat, keď niečo vráti.
    for (const k of sto[0]!.kluce) zaznelo.set(k, { kedy: 0 })
    expect(plan({ limity: [limit(80)] }, '2026-12-26T12:00', { zaznelo })).toEqual([])
    expect(plan({ limity: [limit(80, '2027-01-01')] }, '2027-01-26T12:00', { zaznelo })).toHaveLength(1)
    expect(kratko(plan({ limity: [limit(80)] }, '2026-12-24T22:30'))).toEqual(['2026-12-25T06:00 2026-12-01 80 limit'])
    expect(plan({ limity: [limit(100)] }, '2026-12-24T12:00', { lenBuduce: true })).toEqual([])
  })
  test('R59 ťuknutie vedie k platbe, viac platieb do ich zoznamu, limit na rozpočet', () => {
    const [a, b] = [platba('2027-01-05'), platba('2027-01-05')]
    const [jedna] = plan({ platby: [a] }, '2026-12-30T12:00')
    expect(kamVedie(jedna)).toEqual(['rozpocet', 'platby', a.id])
    const spolu = plan({ platby: [a, b] }, '2026-12-30T12:00', { tiche_hodiny: [{ od: '20:00', do: '10:00', dni: [1, 2, 3, 4, 5, 6, 7] }] })
    expect([spolu.length, kamVedie(spolu[0])]).toEqual([1, ['rozpocet', 'platby']])
    expect(kamVedie(plan({ limity: [{ id: 'r:x', kategoria: 'x', nazov: '', mesiac: '2026-12-01', percent: 80 }] }, '2026-12-30T12:00')[0])).toEqual(['rozpocet'])
  })
  test('R44 (časť) R59 do telefónu a na server ide platba bez sumy, po zaplatení zhasne a po zozname príde výzva', () => {
    const najom = platba('2027-01-05')
    const zaznamy = { pripomienky: [], terminy: [], platby: [najom] }
    const v = { teraz: utc('2026-12-24T12:00'), ja: 'ja', pasmo: PASMO, zaznelo: new Map() }
    const { plan: p, neskor } = planDoTelefonu(zaznamy, { ...v, nastavenia: { tiche_hodiny: TICHO, skryt_text_upozorneni: false } }, texty('sk'))
    expect(p.budiky.map((b) => [new Date(b.kedy).toISOString().slice(0, 10), b.zaznam, b.odlozit])).toEqual([['2027-01-02', `rozpocet/platby/${najom.id}`, false], ['2027-01-22', '', false]])
    expect(neskor.has(najom.id)).toBe(true)
    expect(JSON.stringify(p)).not.toMatch(/55000|550/)
    expect(JSON.stringify(planDoTelefonu(zaznamy, { ...v, nastavenia: { tiche_hodiny: TICHO, skryt_text_upozorneni: true } }, texty('sk')).plan)).not.toContain('Nájom')
    const naServer = vyberNaServer(v.teraz, zaznamy, { ja: 'ja', pasmo: PASMO, tiche_hodiny: TICHO, odozvy: new Map(), dnes: 0 })
    expect([naServer.upozornenia.length, naServer.vyzva !== undefined]).toEqual([1, true])
    const { kluc } = naServer.upozornenia[0]!
    expect(neplati(kluc, zaznamy, 'ja', v.teraz)).toBe(false)
    expect(neplati(kluc, { ...zaznamy, platby: [{ ...najom, dalsia: '2027-02-05' }] }, 'ja', v.teraz)).toBe(true)
    expect(neplati(kluc, { ...zaznamy, platby: [] }, 'ja', v.teraz)).toBe(true)
  })
})
