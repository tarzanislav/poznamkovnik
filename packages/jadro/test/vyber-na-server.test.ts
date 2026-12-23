// SPDX-License-Identifier: MPL-2.0
//
// Čo z plánu ide na server (0009 B1, Dosah): počet, dosah, výzva a to, že sa zoznam zbytočne nemení.
import { BUDIKY } from '@poznamkovnik/protokol'
import { describe, expect, test } from 'vitest'
import { type ZariadenieVyberu, vyberNaServer } from '../src/pripomienky/vyber'
import type { Pripomienka, Termin, ZaznamyPlanu } from '../src/rozhranie'

const [MINUTA, HODINA, DEN] = [60_000, 3_600_000, 86_400_000]
const PASMO = 'Europe/Bratislava'
const TERAZ = Date.UTC(2026, 11, 23, 11)
const zariadenie: ZariadenieVyberu = { ja: 'ja', pasmo: PASMO, tiche_hodiny: [], odozvy: new Map(), dnes: 0 }
let n = 0
const spolocne = { priestor: 'p', okruh: 'vsetci', vytvorene: 0, upravene: 0, vytvoril: 'ja' } as const
const prip = (datum: string, cas: string | undefined, z: Partial<Pripomienka> = {}): Pripomienka => ({ ...spolocne, id: `p${++n}`, nazov: `vec ${n}`, termin: { datum, ...(cas === undefined ? {} : { cas }), pasmo: PASMO }, predstihy: [0], stupnovanie: 'vypnute', stav: 'aktivna', ...z })
const term = (do_: string, z: Partial<Termin> = {}): Termin => ({ ...spolocne, id: `t${++n}`, nazov: `termín ${n}`, kategoria: 'stk', do: do_, vybavenia: [], ...z })
const len = (...pripomienky: Pripomienka[]): ZaznamyPlanu => ({ pripomienky, terminy: [] })
const lieky = len(...['07:00', '13:00', '20:00'].map((cas) => prip('2026-12-01', cas, { opakovanie: 'FREQ=DAILY' })))
const vyber = (z: ZaznamyPlanu, teraz = TERAZ, co: Partial<ZariadenieVyberu> = {}) => vyberNaServer(teraz, z, { ...zariadenie, ...co })
const dni = (cas: number, teraz = TERAZ) => (cas - teraz) / DEN

describe('výber upozornení na server', () => {
  test('R38 (časť) lieky trikrát denne vystačia 10 až 13 dní a posledný balík je výzva', () => {
    for (let h = 0; h < 14 * 24; h++) {
      const teraz = TERAZ + h * HODINA
      const v = vyber(lieky, teraz)
      expect(v.upozornenia.length).toBeLessThan(BUDIKY.naZariadenie)
      expect(v.vyzva).toBeGreaterThan(v.upozornenia.at(-1)!.kedy)
      expect(dni(v.vyzva!, teraz)).toBeGreaterThan(9.5)
      expect(dni(v.vyzva!, teraz)).toBeLessThan(13.5)
      // Nič nechýba: od teraz po výzvu sú to tri za deň.
      expect(v.upozornenia[0]!.kedy - teraz).toBeLessThanOrEqual(11 * HODINA)
      for (const [i, u] of v.upozornenia.slice(1).entries()) expect(u.kedy - v.upozornenia[i]!.kedy).toBeLessThanOrEqual(11 * HODINA)
    }
  })

  test('R38 (časť) zoznam sa plynutím času mení len občas, inak z neho len ubúda', () => {
    const doplneni = (z: ZaznamyPlanu, dniSpolu: number): number => {
      let maServer = new Set<string>()
      let zmien = 0
      for (let h = 0; h < dniSpolu * 24; h++) {
        const v = vyber(z, TERAZ + h * HODINA)
        const kluce = [...v.upozornenia.map((u) => u.kluc), `vyzva ${v.vyzva}`]
        if (kluce.some((k) => !maServer.has(k))) zmien++
        maServer = new Set(kluce)
      }
      return zmien
    }
    expect(doplneni(lieky, 60)).toBeLessThanOrEqual(21)
    expect(doplneni(len(prip('2026-12-01', '07:00', { opakovanie: 'FREQ=DAILY' })), 60)).toBeLessThanOrEqual(10)
    expect(doplneni(len(prip('2027-06-01', '07:00')), 60)).toBeLessThanOrEqual(10)
  })

  test('R38 (časť) vzdialená vec: výzva príde včas a potom už samotné upozornenie', () => {
    const z = len(prip('2027-02-20', '09:00'))
    const [vec] = z.pripomienky
    const v = vyber(z)
    expect(v.upozornenia).toEqual([])
    expect(v.neskor.has(vec!.id)).toBe(true)
    expect(dni(v.vyzva!)).toBeGreaterThan(22)
    expect(dni(v.vyzva!)).toBeLessThanOrEqual(30)
    expect(new Date(v.vyzva!).toISOString()).toMatch(/T09:00/u) // 10:00 v Bratislave
    // Kto ju poslúchne, dostane sa k termínu bez medzery.
    const potom = vyber(z, v.vyzva!)
    expect(potom.vyzva).toBeGreaterThan(v.vyzva!)
    const blizko = vyber(z, Date.UTC(2027, 1, 1))
    expect(blizko.upozornenia.map((u) => u.polozky[0]!.zaznam.id)).toEqual([vec!.id])
    expect(blizko.vyzva).toBeUndefined()
    expect(vyber({ pripomienky: [], terminy: [term('2027-08-01')] }).vyzva).toBeDefined()
    expect(vyber({ pripomienky: [], terminy: [term('2027-08-01', { hotovo_kedy: 1 })] }).vyzva).toBeUndefined()
  })

  test('R38 (časť) na jeden deň najviac 19 a výzva; čo dnes už odišlo, sa ráta', () => {
    const zajtra = len(...Array.from({ length: 25 }, (_, i) => prip('2026-12-24', `${String(8 + Math.floor(i / 4)).padStart(2, '0')}:${['00', '15', '30', '45'][i % 4]}`)))
    const v = vyber(zajtra)
    expect(v.upozornenia).toHaveLength(BUDIKY.zaDen - 1)
    expect(v.vynechane).toHaveLength(25 - BUDIKY.zaDen + 1)
    expect(v.vynechane[0]!.kedy).toBeGreaterThan(v.upozornenia.at(-1)!.kedy)
    const dnes = len(...Array.from({ length: 5 }, (_, i) => prip('2026-12-23', `15:0${i}`)))
    expect(vyber(dnes, TERAZ, { dnes: 17 }).upozornenia).toHaveLength(2)
    expect(vyber(dnes, TERAZ, { dnes: 20 }).upozornenia).toHaveLength(0)
    // Viac než štyridsať v troch dňoch: skráti sa na celý deň, nikdy sa nevynechá uprostred.
    const husto = len(...['08', '10', '12', '14', '16', '18'].flatMap((h) => ['00', '30'].map((m) => prip('2026-12-24', `${h}:${m}`, { opakovanie: 'FREQ=DAILY' }))))
    const h = vyber(husto)
    expect(h.upozornenia).toHaveLength(36)
    expect(h.vyzva! - h.upozornenia.at(-1)!.kedy).toBe(13.5 * HODINA)
  })

  test('R38 (časť) zmeškané ani cudzie na server nejdú a súhrn po tichých hodinách sa pre ne nestratí', () => {
    const ticho = [{ od: '22:00', do: '07:00', dni: [1, 2, 3, 4, 5, 6, 7] }]
    const z = len(prip('2026-12-20', '08:00'), prip('2026-12-24', '05:30'), prip('2026-12-24', '06:00'), prip('2026-12-24', '09:00', { komu: 'niekto' }), prip('2026-12-24', '10:00', { stav: 'hotova', hotovo_kedy: 1 }))
    // Aj uprostred tichých hodín, keď by zmeškané a tiché splynuli do jedného súhrnu.
    for (const teraz of [TERAZ, Date.UTC(2026, 11, 23, 23), Date.UTC(2026, 11, 24, 5, 45)]) {
      const v = vyber(z, teraz, { tiche_hodiny: ticho })
      expect(v.upozornenia.map((u) => [u.druh, new Date(u.kedy).toISOString(), u.polozky.length])).toEqual([['po_tichu', '2026-12-24T06:00:00.000Z', 2]])
    }
    // Poradie záznamov má každé zariadenie iné, zoznam musí vyjsť rovnaký.
    const naopak = vyber(len(...[...z.pripomienky].reverse()), TERAZ, { tiche_hodiny: ticho }).upozornenia
    expect(naopak.map((u) => u.polozky)).toEqual(vyber(z, TERAZ, { tiche_hodiny: ticho }).upozornenia.map((u) => u.polozky))
    // Výzva v tichých hodinách neruší.
    const cely = [{ od: '09:00', do: '11:30', dni: [1, 2, 3, 4, 5, 6, 7] }]
    expect(new Date(vyber(len(prip('2027-06-01', '07:00')), TERAZ, { tiche_hodiny: cely }).vyzva!).toISOString()).toMatch(/T10:30/u)
  })

  test('R38 (časť) odozva zruší opakované upozornenie Strážcu a pásmo je pásmo zariadenia, ktorému zoznam patrí', () => {
    const t = term('2027-01-25')
    const kluce = (co: Partial<ZariadenieVyberu>) => vyber({ pripomienky: [], terminy: [t] }, TERAZ, co).upozornenia.map((u) => u.kluc)
    expect(kluce({})).toContain(`${t.id}|${t.do}|znova`)
    expect(kluce({ odozvy: new Map([[`${t.id}|${t.do}|30`, { kedy: TERAZ, odozva: TERAZ }]]) })).not.toContain(`${t.id}|${t.do}|znova`)
    const cely = len(prip('2026-12-25', undefined))
    expect(vyber(cely, TERAZ, { pasmo: 'America/New_York' }).upozornenia[0]!.kedy - vyber(cely).upozornenia[0]!.kedy).toBe(6 * HODINA)
  })

  test('R38 dosah nikdy neprekročí, čo server prijme', () => {
    const vsetko: ZaznamyPlanu = { pripomienky: [...lieky.pripomienky, prip('2026-12-25', '10:00', { predstihy: [1440, 60, 0], opakovanie: 'FREQ=WEEKLY' })], terminy: [term('2027-01-10'), term('2027-03-01')] }
    for (const z of [vsetko, len(prip('2027-06-01', '07:00')), len(prip('2026-12-01', '10:00', { opakovanie: 'FREQ=WEEKLY' }))]) {
      for (let h = 0; h < 40 * 24; h += 5) {
        const teraz = TERAZ + h * HODINA + 7 * MINUTA
        const v = vyber(z, teraz)
        const casy = [...v.upozornenia.map((u) => u.kedy), ...(v.vyzva === undefined ? [] : [v.vyzva])]
        expect(casy.length).toBeLessThanOrEqual(BUDIKY.naZariadenie)
        for (const c of casy) expect(c > teraz && c <= teraz + BUDIKY.dopredu).toBe(true)
        const zaDen = new Map<number, number>()
        for (const c of casy) zaDen.set(Math.floor(c / DEN), (zaDen.get(Math.floor(c / DEN)) ?? 0) + 1)
        expect(Math.max(0, ...zaDen.values())).toBeLessThanOrEqual(BUDIKY.zaDen)
      }
    }
  })
})
