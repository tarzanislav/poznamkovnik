// SPDX-License-Identifier: MPL-2.0
//
// Kedy a na čo zariadenie upozorní (0009 A). Časy sú spočítané ručne; Bratislava má v zime UTC + 1, v lete UTC + 2.

import { describe, expect, test } from 'vitest'
import { casTerminu, koniecTichychHodin, planUpozorneni } from '../src/pripomienky'
import { dalsiTerminDo, platneDo, platnyTermin } from '../src/pripomienky/zaznamy'
import { type KategoriaTerminu, type NastaveniaPlanu, PREDSTIH_TERMINU, type Pripomienka, type Termin, type Upozornenie, type Zaznelo } from '../src/rozhranie'

const PASMO = 'Europe/Bratislava'
const DEN = 86_400_000
const HODINA = 3_600_000
const utc = (text: string): number => Date.parse(`${text}Z`)
/** Streda 13. 1. 2027, 10:00 miestneho času */
const TERAZ = utc('2027-01-13T09:00')
const TICHO = [{ od: '22:00', do: '07:00', dni: [1, 2, 3, 4, 5, 6, 7] }]

const spolocne = { vytvorene: 0, upravene: 0, vytvoril: 'ja', priestor: 'p', okruh: 'vsetci' } as const
let cislo = 0
const pripomienka = (datum: string, cas: string | undefined, navyse: Partial<Pripomienka> = {}): Pripomienka => ({ ...spolocne, id: `p${++cislo}`, nazov: 'vec', termin: cas === undefined ? { datum, pasmo: PASMO } : { datum, cas, pasmo: PASMO }, predstihy: [0], stupnovanie: 'vypnute', stav: 'aktivna', ...navyse })
const termin = (kategoria: KategoriaTerminu, do_: string, navyse: Partial<Termin> = {}): Termin => ({ ...spolocne, id: `t${++cislo}`, kategoria, nazov: 'termín', do: do_, vybavenia: [], ...navyse })

const plan = (zaznamy: readonly (Pripomienka | Termin)[], teraz = TERAZ, navyse: Partial<NastaveniaPlanu> = {}): readonly Upozornenie[] =>
  planUpozorneni(teraz, { pripomienky: zaznamy.filter((z) => 'termin' in z), terminy: zaznamy.filter((z) => 'do' in z) }, { ja: 'ja', pasmo: PASMO, tiche_hodiny: TICHO, zaznelo: new Map(), ...navyse })
const cas = (u: Upozornenie): string => new Date(u.kedy).toISOString().slice(0, 16)
const casy = (p: readonly Upozornenie[]): string[] => p.map(cas)

/** Prehrá čas po hodinách tak, ako beží otvorená aplikácia: ukáže, čo je na rade, a ohlási, že zaznelo. */
function prehraj(zaznamy: readonly (Pripomienka | Termin)[], od: number, po: number, o: { readonly odozvaPo?: number; readonly krok?: number } = {}): { readonly kedy: string; readonly uroven: number; readonly druh: string; readonly kluce: readonly string[] }[] {
  const zaznelo = new Map<string, Zaznelo>()
  const von: { kedy: string; uroven: number; druh: string; kluce: readonly string[] }[] = []
  for (let teraz = od; teraz <= po; teraz += o.krok ?? 5 * 60_000) {
    for (const u of plan(zaznamy, teraz, { zaznelo })) {
      if (u.kedy > teraz) break
      von.push({ kedy: new Date(u.kedy).toISOString().slice(0, 16), uroven: u.uroven, druh: u.druh, kluce: u.kluce })
      for (const k of u.kluce) zaznelo.set(k, o.odozvaPo !== undefined && von.length >= o.odozvaPo ? { kedy: teraz, odozva: teraz } : { kedy: teraz })
    }
  }
  return von
}

describe('pripomienky', () => {
  test('R29 pre koho: moje, spoločné a mne pridelené; cudzie, vybavené, zrušené a zmazané nie', () => {
    const maju = [pripomienka('2027-01-14', '10:00'), pripomienka('2027-01-14', '10:00', { komu: 'ja' }), termin('stk', '2027-01-16'), termin('stk', '2027-01-16', { komu: 'ja' })]
    const nemaju = [
      pripomienka('2027-01-14', '10:00', { komu: 'otec' }),
      pripomienka('2027-01-14', '10:00', { stav: 'hotova', hotovo_kedy: 5 }),
      pripomienka('2027-01-14', '10:00', { stav: 'zrusena' }),
      pripomienka('2027-01-14', '10:00', { zmazane: 5 }),
      termin('stk', '2027-01-16', { komu: 'otec' }),
      termin('stk', '2027-01-16', { hotovo_kedy: 5 }),
      termin('stk', '2027-01-16', { zmazane: 5 }),
      pripomienka('1970-01-01', '10:00'),
      termin('stk', '1970-01-01'),
    ]
    expect(new Set(plan([...maju, ...nemaju]).flatMap((u) => u.polozky.map((x) => x.zaznam.id)))).toEqual(new Set(maju.map((x) => x.id)))
  })

  test('R29 predstih, celodenná vec, 14 dní dopredu a stabilný kľúč', () => {
    const p = pripomienka('2027-01-15', '18:00', { predstihy: [0, 1440, 30, 30] })
    const u = plan([p])
    expect(casy(u)).toEqual(['2027-01-14T17:00', '2027-01-15T16:30', '2027-01-15T17:00'])
    expect(u.map((x) => x.kluc)).toEqual([1440, 30, 0].map((x) => `${p.id}|2027-01-15T18:00|${x}`))
    expect(u.every((x) => x.kluce.length === 1 && x.kluce[0] === x.kluc && x.uroven === 1 && x.druh === 'pripomienka')).toBe(true)
    // O deň neskôr a po premenovaní sú to tie isté upozornenia, po zmene termínu iné.
    expect(plan([{ ...p, nazov: 'iné' }], TERAZ + HODINA).map((x) => x.kluc)).toEqual(u.map((x) => x.kluc))
    expect(plan([{ ...p, termin: { ...p.termin, cas: '19:00' } }]).some((x) => u.some((y) => y.kluc === x.kluc))).toBe(false)
    expect(casy(plan([pripomienka('2027-01-15', undefined, { predstihy: [] })]))).toEqual(['2027-01-15T07:00'])
    expect(casy(plan([pripomienka('2027-01-27', '10:00'), pripomienka('2027-01-27', '10:01'), pripomienka('2027-01-28', '10:00', { predstihy: [1440, 0] })]))).toEqual(['2027-01-27T09:00', '2027-01-27T09:00'])
  })

  test('R29 opakovaná: každý výskyt raz, cez zmenu času o tej istej hodine', () => {
    const u = plan([pripomienka('2027-03-26', '07:30', { opakovanie: 'FREQ=DAILY' })], utc('2027-03-26T12:00'), { zaznelo: new Map() })
    expect(u.filter((x) => x.druh !== 'zmeskane').slice(0, 3).map(cas)).toEqual(['2027-03-27T06:30', '2027-03-28T05:30', '2027-03-29T05:30'])
    expect(new Set(u.map((x) => x.kluc)).size).toBe(u.length)
    expect(u.filter((x) => x.druh !== 'zmeskane')).toHaveLength(14)
    const v = prehraj([pripomienka('2027-01-14', '10:00', { opakovanie: 'FREQ=WEEKLY;BYDAY=MO,TH;COUNT=4' })], TERAZ, TERAZ + 30 * DEN)
    expect(v.map((x) => x.kedy)).toEqual(['2027-01-14T09:00', '2027-01-18T09:00', '2027-01-21T09:00', '2027-01-25T09:00'])
  })

  test('R29 odložená: do tej chvíle mlčí, potom raz zaznie a ďalšie výskyty ostávajú', () => {
    const p = pripomienka('2027-01-13', '09:30', { predstihy: [0], stav: 'odlozena', odlozene_do: TERAZ + 2 * HODINA })
    expect(casy(plan([p]))).toEqual(['2027-01-13T11:00'])
    expect(prehraj([p], TERAZ, TERAZ + 5 * DEN)).toHaveLength(1)
    const denne = { ...p, opakovanie: 'FREQ=DAILY' }
    const u = plan([denne], TERAZ)
    expect(casy(u).slice(0, 3)).toEqual(['2027-01-13T11:00', '2027-01-14T08:30', '2027-01-15T08:30'])
    // Odložené cez ďalší výskyt: ten sa neozve zvlášť a upozornenie patrí jemu.
    const cez = plan([{ ...denne, odlozene_do: utc('2027-01-14T10:00') }])
    expect(casy(cez).slice(0, 2)).toEqual(['2027-01-14T10:00', '2027-01-15T08:30'])
    expect(cez[0]!.polozky[0]!.vyskyt.datum).toBe('2027-01-14')
  })

  test('R29 stupňovanie: ešte o 15 minút a o hodinu, po odozve už nie', () => {
    const p = pripomienka('2027-01-13', '12:00', { stupnovanie: 'bezne' })
    expect(prehraj([p], TERAZ, TERAZ + DEN).map((x) => [x.kedy, x.uroven])).toEqual([['2027-01-13T11:00', 1], ['2027-01-13T11:15', 2], ['2027-01-13T12:00', 3]])
    expect(prehraj([p], TERAZ, TERAZ + DEN, { odozvaPo: 1 })).toHaveLength(1)
    expect(prehraj([p], TERAZ, TERAZ + DEN, { odozvaPo: 2 })).toHaveLength(2)
    expect(prehraj([{ ...p, stupnovanie: 'vypnute' }], TERAZ, TERAZ + DEN)).toHaveLength(1)
    // Zavretie upozornenia hodinu vopred stupňovanie nezruší.
    const kluce = new Map([[`${p.id}|2027-01-13T12:00|60`, { kedy: TERAZ, odozva: TERAZ }]])
    expect(plan([{ ...p, predstihy: [60, 0] }], TERAZ, { zaznelo: kluce })).toHaveLength(3)
  })
})

describe('tiché hodiny', () => {
  test('R30 čo v nich vychádza, príde po ich konci v jednom súhrne; jediná vec ostane sama sebou', () => {
    const [a, b, c] = [pripomienka('2027-01-13', '23:00'), pripomienka('2027-01-14', '06:59'), pripomienka('2027-01-14', '07:00')]
    const u = plan([a, b, c])
    expect(u.map((x) => [cas(x), x.druh, x.polozky.length])).toEqual([['2027-01-14T06:00', 'pripomienka', 1], ['2027-01-14T06:00', 'po_tichu', 2]])
    const suhrn = u.find((x) => x.druh === 'po_tichu')!
    expect(suhrn.kluc).toBe('ticho|2027-01-14T07:00')
    expect(suhrn.kluce).toEqual([`${a.id}|2027-01-13T23:00|0`, `${b.id}|2027-01-14T06:59|0`])
    // Keď jednu niekto vybaví, zo súhrnu zmizne a druhá sa ukáže ako obyčajná.
    expect(plan([a, c]).map((x) => [cas(x), x.druh])).toEqual([['2027-01-14T06:00', 'pripomienka'], ['2027-01-14T06:00', 'pripomienka']])
    expect(prehraj([a, b, c], TERAZ, TERAZ + 3 * DEN).map((x) => x.druh).sort()).toEqual(['po_tichu', 'pripomienka'])
    // Tri pokusy tej istej pripomienky v noci sú jedna položka.
    const [r] = plan([pripomienka('2027-01-13', '23:00', { stupnovanie: 'bezne', predstihy: [30, 0] })])
    expect(r).toMatchObject({ druh: 'pripomienka', uroven: 3 })
    expect(r!.polozky).toHaveLength(1)
    expect(r!.kluce).toHaveLength(4)
  })

  test('R30 intervaly podľa dní, cez polnoc, nadväzujúce, celý deň a zmena času', () => {
    const k = (kedy: string, i = TICHO): string | undefined => {
      const v = koniecTichychHodin(utc(kedy), i, PASMO)
      return v === undefined ? undefined : new Date(v).toISOString().slice(0, 16)
    }
    expect(k('2027-01-13T20:59')).toBeUndefined()
    expect(k('2027-01-13T21:00')).toBe('2027-01-14T06:00')
    expect(k('2027-01-14T05:59')).toBe('2027-01-14T06:00')
    expect(k('2027-01-14T06:00')).toBeUndefined()
    // Noc z piatka 15. na sobotu 16. patrí piatku.
    const lenPiatok = [{ od: '22:00', do: '09:00', dni: [5] }]
    expect(k('2027-01-15T23:30', lenPiatok)).toBe('2027-01-16T08:00')
    expect(k('2027-01-16T21:30', lenPiatok)).toBeUndefined()
    expect(k('2027-01-15T04:00', lenPiatok)).toBeUndefined()
    // Popoludnie nadväzuje na noc.
    const nadvazne = [{ od: '13:00', do: '15:00', dni: [3] }, { od: '15:00', do: '16:30', dni: [3] }]
    expect(k('2027-01-13T12:10', nadvazne)).toBe('2027-01-13T15:30')
    // Celá nedeľa; a ticho stále, ktoré nesmie upozornenia zjesť navždy.
    expect(k('2027-01-17T12:00', [{ od: '00:00', do: '00:00', dni: [7] }])).toBe('2027-01-17T23:00')
    const stale = [{ od: '00:00', do: '00:00', dni: [1, 2, 3, 4, 5, 6, 7] }]
    expect(k('2027-01-13T09:00', stale)).toBe('2027-01-17T23:00')
    expect(k('2027-03-28T12:00', stale)).toBe('2027-03-28T22:00')
    expect(k('2027-11-01T12:00', stale)).toBe('2027-11-07T23:00')
    for (const [teraz, maju] of [[TERAZ, '2027-01-17T23:00'], [utc('2027-11-01T12:00'), '2027-11-07T23:00']] as const) {
      const [u] = plan([pripomienka(new Date(teraz + DEN).toISOString().slice(0, 10), '10:00')], teraz, { tiche_hodiny: stale })
      expect(cas(u!)).toBe(maju)
    }
    // Noc na letný a na zimný čas: vždy do miestnej siedmej.
    expect(k('2027-03-27T23:00')).toBe('2027-03-28T05:00')
    expect(k('2027-10-30T22:00')).toBe('2027-10-31T06:00')
    expect(k('2027-01-13T21:00', [])).toBeUndefined()
    expect(k('2027-01-13T21:00', [{ od: 'x', do: '07:00', dni: [3] }])).toBeUndefined()
  })
})

describe('zmeškané', () => {
  test('R30 zmeškané: po dlhšom vypnutí jeden súhrn, každá vec v ňom raz; čo už zaznelo, tam nie je', () => {
    const denne = pripomienka('2027-01-01', '08:00', { opakovanie: 'FREQ=DAILY' })
    const raz = pripomienka('2027-01-10', '12:00')
    const zubar = termin('zubar', '2027-01-11')
    const stara = pripomienka('2026-11-01', '12:00')
    const u = plan([denne, raz, zubar, stara])
    const [prve] = u
    expect(prve).toMatchObject({ druh: 'zmeskane', kedy: TERAZ, uroven: 3 })
    expect(prve!.polozky.map((x) => [x.zaznam.id, x.vyskyt.datum])).toEqual([[denne.id, '2027-01-13'], [raz.id, '2027-01-10'], [zubar.id, '2027-01-11']])
    expect(u.filter((x) => x.druh === 'zmeskane')).toHaveLength(1)
    const zaznelo = new Map(prve!.kluce.map((k) => [k, { kedy: TERAZ }]))
    expect(plan([denne, raz, zubar], TERAZ, { zaznelo }).some((x) => x.druh === 'zmeskane')).toBe(false)
    // Nasledujúce upozornenia idú ďalej podľa plánu.
    expect(cas(plan([denne, raz], TERAZ, { zaznelo })[0]!)).toBe('2027-01-14T07:00')
  })

  test('R30 zmeškané: časovač, ktorý sa oneskoril o pár minút, nie je zmeškanie', () => {
    const p = pripomienka('2027-01-13', '10:00')
    expect(plan([p], TERAZ + 9 * 60_000)).toMatchObject([{ druh: 'pripomienka', kedy: TERAZ }])
    expect(plan([p], TERAZ + 11 * 60_000)).toMatchObject([{ druh: 'zmeskane', kedy: TERAZ + 11 * 60_000 }])
  })

  test('R30 zmeškané: v tichých hodinách počká na ráno a spojí sa s tým, čo príde ráno', () => {
    const noc = utc('2027-01-13T22:00')
    const u = plan([pripomienka('2027-01-12', '10:00'), pripomienka('2027-01-14', '03:00')], noc)
    expect(u).toMatchObject([{ druh: 'zmeskane', kedy: utc('2027-01-14T06:00') }])
    expect(u[0]!.polozky).toHaveLength(2)
    // Aplikácia otvorená o 7:05: zmeškané spred týždňa aj z noci sú jeden súhrn.
    const rano = plan([pripomienka('2027-01-05', '10:00'), pripomienka('2027-01-14', '03:00'), pripomienka('2027-01-14', '04:00')], utc('2027-01-14T06:05'))
    expect(rano.map((x) => [x.druh, x.polozky.length])).toEqual([['zmeskane', 3]])
  })

  test('R30 zmeškané: čo malo zaznieť pred založením alebo pred zmenou dátumu, zmeškané nie je', () => {
    expect(plan([pripomienka('2027-01-14', '10:00', { predstihy: [10_080, 0], vytvorene: TERAZ - HODINA, upravene: TERAZ - HODINA })]).map((x) => x.druh)).toEqual(['pripomienka'])
    const zmenena = (kto: string | undefined, navyse: Partial<Pripomienka> = {}) =>
      plan([pripomienka('2027-01-14', '10:00', { predstihy: [10_080, 0], upravene: TERAZ - HODINA, ...navyse, ...(kto === '' ? {} : { zmena_datumu: { kedy: TERAZ - HODINA, ...(kto === undefined ? {} : { kto }) } }) })]).map((x) => x.druh)
    expect(zmenena('ja')).toEqual(['pripomienka'])
    // „Hotovo“ posunie dátum všetkým.
    expect(zmenena(undefined)).toEqual(['pripomienka'])
    // O zmene od iného človeka ani o tom, že niekto opravil názov, neviem; upozornenie vopred preto neprepadne.
    expect(zmenena('otec')).toEqual(['zmeskane', 'pripomienka'])
    expect(zmenena('')).toEqual(['zmeskane', 'pripomienka'])
    expect(plan([pripomienka('2027-01-13', '09:00', { vytvorene: TERAZ - HODINA / 2 })])).toEqual([])
    // Vec, ktorá mala byť, je zmeškaná, aj keď ju medzitým niekto upravil.
    expect(plan([pripomienka('2027-01-13', '09:00', { upravene: TERAZ - 60_000 })]).map((x) => x.druh)).toEqual(['zmeskane'])
  })
})

test('R32 kam vec posunulo „Hotovo“: platí najďalej, pokazený údaj sa neráta a koniec opakovania ostáva koncom', () => {
  const t = (datum: string, cas?: string) => ({ datum, ...(cas === undefined ? {} : { cas }), pasmo: PASMO })
  const rano = t('2027-03-26', '07:00')
  const kam = (posunute: string[], pravidlo: string | undefined = 'FREQ=DAILY', termin = rano) => {
    const v = platnyTermin(termin, pravidlo, posunute)
    return [v.termin.datum, v.opakovanie]
  }
  expect(kam([])).toEqual(['2027-03-26', 'FREQ=DAILY'])
  expect(kam(['2027-03-25T07:00', '2027-03-26T07:00'])).toEqual(['2027-03-26', 'FREQ=DAILY'])
  // Cez noc zmeny času.
  expect(kam(['2027-03-29T07:00', '2027-03-28T07:00'])).toEqual(['2027-03-29', 'FREQ=DAILY'])
  expect(kam(['2027-03-29'], 'FREQ=DAILY', t('2027-03-26'))).toEqual(['2027-03-29', 'FREQ=DAILY'])
  expect(kam(['2027-03-28T07:00'], 'FREQ=DAILY;COUNT=5')).toEqual(['2027-03-28', 'FREQ=DAILY;COUNT=3'])
  // Iný medzitým zmenil pravidlo: platí jeho najbližší výskyt.
  expect(kam(['2027-03-28T07:00'], 'FREQ=WEEKLY;BYDAY=FR')).toEqual(['2027-04-02', 'FREQ=WEEKLY;BYDAY=FR'])
  expect(kam(['2027-03-28T07:00'], 'FREQ=DAILY;UNTIL=20270327')).toEqual(['2027-03-26', 'FREQ=DAILY;UNTIL=20270327'])
  expect(kam(['2027-03-28T07:00'], 'FREQ=HOURLY')).toEqual(['2027-03-26', 'FREQ=HOURLY'])
  expect(platnyTermin(rano, undefined, ['2027-03-28T07:00']).termin).toEqual(rano)
  expect(kam(['zzz', '2027-13-40T07:00', '2027-03-28T99:00', '2027-03-28T07:00Tx', ''])).toEqual(['2027-03-26', 'FREQ=DAILY'])
  expect(platneDo('2027-01-31', ['2027-03-31', '2027-02-28', 'zzz'])).toBe('2027-03-31')
})

describe('pridelené mne', () => {
  const od = (kedy: number) => ({ vytvorene: kedy, upravene: kedy, vytvoril: 'otec', komu: 'ja', pridelil: 'otec', pridelene: kedy })

  test('R30 predstih, ktorý prešiel skôr, než mi vec niekto pridelil, príde hneď a raz', () => {
    const p = pripomienka('2027-01-16', '10:00', { predstihy: [10_080, 7200, 0], ...od(TERAZ - 60_000) })
    const u = plan([p])
    expect(u.map((x) => [x.kluc, x.druh, cas(x)])).toEqual([[`${p.id}|2027-01-16T10:00|7200`, 'pripomienka', '2027-01-13T08:59'], [`${p.id}|2027-01-16T10:00|0`, 'pripomienka', '2027-01-16T09:00']])
    // Kto mal aplikáciu zavretú, nájde ho medzi zmeškanými; na tom istom zariadení sa nezopakuje.
    expect(plan([p], TERAZ + HODINA).map((x) => x.druh)).toEqual(['zmeskane', 'pripomienka'])
    expect(prehraj([p], TERAZ, TERAZ + 5 * DEN).map((x) => x.kedy)).toEqual(['2027-01-13T08:59', '2027-01-16T09:00'])
    // Kto si ju pridelil sám, o nej vie; kto ju má spoločnú, tomu ju nikto nepridelil.
    expect(plan([{ ...p, pridelil: 'ja' }]).map((x) => x.druh)).toEqual(['pripomienka'])
    // Z opakovanej veci jedno upozornenie, nie za každý ďalší deň.
    const denne = plan([pripomienka('2027-01-14', '10:00', { opakovanie: 'FREQ=DAILY', predstihy: [10_080], ...od(TERAZ - 60_000) })]).filter((x) => x.kedy < TERAZ)
    expect(denne).toHaveLength(1)
  })

  test('R31 Strážca: termín pridelený po prvom upozornení sa ozve hneď, o tri dni znova a potom ako vždy', () => {
    const t = termin('poistka', '2027-02-20', od(TERAZ))
    expect(prehraj([t], TERAZ, utc('2027-02-20T12:00'), { krok: HODINA }).map((x) => [x.kedy, x.uroven])).toEqual([
      ['2027-01-13T09:00', 1], ['2027-01-16T07:00', 2], ['2027-02-17T07:00', 2], ['2027-02-18T07:00', 2], ['2027-02-19T07:00', 2], ['2027-02-20T07:00', 3],
    ])
    // Pridelené skôr, než sa mal ozvať: nič navyše.
    expect(prehraj([{ ...t, ...od(TERAZ - 60 * DEN) }], TERAZ - 60 * DEN, TERAZ, { krok: HODINA }).map((x) => x.kedy)).toEqual(['2026-12-22T07:00', '2026-12-25T07:00'])
  })
})

describe('Strážca termínov', () => {
  /** Dni pred termínom, kedy sa Strážca ozve, a ako výrazne. */
  const kedy = (t: Termin, o: { readonly odozvaPo?: number } = {}): (readonly [number, number])[] => {
    const cielovy = casTerminu({ datum: t.do, pasmo: PASMO })
    return prehraj([t], cielovy - 80 * DEN, cielovy + 30 * DEN, { ...o, krok: HODINA }).map((x) => {
      const dni = (cielovy - utc(x.kedy)) / DEN
      return [Math.round(dni), x.uroven] as const
    })
  }
  const KONIEC = [[3, 2], [2, 2], [1, 2], [0, 3], [-1, 3], [-2, 3], [-3, 3], [-4, 3], [-5, 3], [-6, 3], [-7, 3]] as const

  test.each(Object.entries(PREDSTIH_TERMINU) as [KategoriaTerminu, number][])('R31 %s: %i dní vopred, po troch dňoch výraznejšie, od troch dní denne, týždeň po termíne', (kategoria, predstih) => {
    expect(kedy(termin(kategoria, '2027-06-15'))).toEqual([[predstih, 1], [predstih - 3, 2], ...KONIEC])
    // Po odozve sa druhé upozornenie vynechá, denné pred termínom nie.
    expect(kedy(termin(kategoria, '2027-06-15'), { odozvaPo: 1 })).toEqual([[predstih, 1], ...KONIEC])
  })

  test('R31 vždy o 8:00 miestneho času, aj cez zmenu času a v inom pásme', () => {
    const v = prehraj([termin('ine', '2027-03-29')], utc('2027-03-10T00:00'), utc('2027-04-20T00:00'), { krok: HODINA })
    expect(new Set(v.map((x) => x.kedy.slice(5)))).toEqual(new Set(['03-15T07:00', '03-18T07:00', '03-26T07:00', '03-27T07:00', '03-28T06:00', '03-29T06:00', '03-30T06:00', '03-31T06:00', '04-01T06:00', '04-02T06:00', '04-03T06:00', '04-04T06:00', '04-05T06:00']))
    expect(casy(plan([termin('ine', '2027-01-16')], TERAZ, { pasmo: 'America/New_York' }).filter((u) => u.druh === 'termin')).slice(0, 2)).toEqual(['2027-01-13T13:00', '2027-01-14T13:00'])
  })

  test('R31 termín založený neskoro sa po prvý raz ozve tri dni vopred; telefón zapnutý neskôr ráta tri dni od chvíle, keď zaznelo', () => {
    const neskoro = termin('stk', '2027-01-26', { vytvorene: TERAZ - HODINA, upravene: TERAZ - HODINA })
    expect(casy(plan([neskoro])).slice(0, 2)).toEqual(['2027-01-23T07:00', '2027-01-24T07:00'])
    const stk = termin('stk', '2027-01-31')
    const [zmeskane, dalsie] = plan([stk])
    expect(zmeskane).toMatchObject({ druh: 'zmeskane', kluce: [`${stk.id}|2027-01-31|30`, `${stk.id}|2027-01-31|znova`] })
    // Druhé upozornenie bolo v tom istom súhrne, ďalšie je tri dni pred termínom, a to je viac než dva týždne.
    expect(dalsie).toBeUndefined()
    const zaznelo = new Map([[`${stk.id}|2027-01-31|30`, { kedy: TERAZ }]])
    expect(casy(plan([stk], TERAZ, { zaznelo }))).toEqual(['2027-01-16T07:00'])
  })

  test('R31 kategória z novšej verzie sa správa ako „iné“', () => {
    expect(kedy(termin('dovolenka' as KategoriaTerminu, '2027-06-15'))[0]).toEqual([PREDSTIH_TERMINU.ine, 1])
  })

  test('R31 ďalší termín po vybavení: prehliadky odo dňa návštevy, výročia od pôvodného dátumu', () => {
    const d = (kategoria: KategoriaTerminu, do_: string, mesiacov: number | undefined): string | undefined => dalsiTerminDo({ kategoria, do: do_, opakovat_po_mesiacoch: mesiacov }, TERAZ, PASMO)
    expect(d('zubar', '2027-01-20', 6)).toBe('2027-07-13')
    expect(d('stk', '2027-01-01', 24)).toBe('2029-01-13')
    expect(d('poistka', '2027-02-20', 12)).toBe('2028-02-20')
    expect(d('poistka', '2027-01-13', 12)).toBe('2028-01-13')
    expect(d('licencia', '2026-10-31', 1)).toBe('2027-01-31')
    expect(d('ine', '2027-01-31', 1)).toBe('2027-02-28')
    expect(d('lekar', '2027-01-20', undefined)).toBeUndefined()
  })
})

test('R36 500 pripomienok sa spočíta rýchlo', () => {
  const zaznamy: (Pripomienka | Termin)[] = []
  const pravidla = ['FREQ=DAILY', 'FREQ=WEEKLY;BYDAY=MO,WE,FR', 'FREQ=WEEKLY;INTERVAL=2;BYDAY=TU', 'FREQ=MONTHLY;BYDAY=1MO', 'FREQ=MONTHLY;BYMONTHDAY=-1', 'FREQ=YEARLY']
  for (let i = 0; i < 500; i++) {
    const datum = new Date(TERAZ + ((i % 60) - 40) * DEN).toISOString().slice(0, 10)
    const cas = `${String(6 + (i % 17)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}`
    zaznamy.push(pripomienka(datum, cas, { predstihy: [1440, 60, 0], stupnovanie: i % 2 === 0 ? 'bezne' : 'vypnute', ...(i % 3 === 0 ? {} : { opakovanie: pravidla[i % 6]! }) }))
  }
  const zmeraj = (): number => {
    const od = performance.now()
    expect(plan(zaznamy).length).toBeGreaterThan(500)
    return performance.now() - od
  }
  const merania = Array.from({ length: 15 }, zmeraj)
  const [stred] = [...merania].sort((a, b) => a - b).slice(7)
  // Slabý telefón je asi desaťkrát pomalší než tento stroj; meranie v spomalenom prehliadači je v docs/testy-jadra.md.
  expect(stred, `prvý výpočet ${merania[0]!.toFixed(1)} ms, stred ${stred!.toFixed(1)} ms`).toBeLessThan(50)
})
