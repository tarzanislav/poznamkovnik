// SPDX-License-Identifier: MPL-2.0
//
// Opakovanie a miestny čas. Správne dátumy vypočítala iná knižnica (vektory/README.md) alebo sú spočítané ručne z kalendára.

import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { casTerminu, dalsiVyskyt, opisOpakovania, pravidloNaText, pravidloZTextu, terminZCasu } from '../src/pripomienky'
import { datumZoDna, denZDatumu, posunPasma } from '../src/pripomienky/cas'
import { posunPoVybaveni, vyskyty } from '../src/pripomienky/opakovanie'
import type { MiestnyTermin } from '../src/rozhranie'
import { Nahoda } from './pomocky/nahoda'

const PASMO = 'Europe/Bratislava'
const VEKTORY = JSON.parse(readFileSync(new URL('./vektory/opakovanie.json', import.meta.url), 'utf8')) as {
  readonly pravidla: readonly { readonly od: string; readonly pravidlo: string; readonly do: string; readonly dni: string }[]
  readonly okamihy: readonly { readonly pasmo: string; readonly casy: string }[]
}
const utc = (text: string): number => Date.parse(`${text}Z`)
const miestny = (datum: string, cas?: string, pasmo = PASMO): MiestnyTermin => (cas === undefined ? { datum, pasmo } : { datum, cas, pasmo })
/** Prvých niekoľko výskytov tak, ako ich vidí obrazovka: vždy najbližší po predošlom. */
function dalsie(t: MiestnyTermin, pravidlo: string, kolko: number): string[] {
  const von = [t.datum]
  for (let x: MiestnyTermin | undefined = t; von.length < kolko && x !== undefined; ) {
    x = dalsiVyskyt(t, pravidlo, casTerminu(x))
    if (x !== undefined) von.push(x.datum)
  }
  return von
}

describe('opakovanie na tri roky podľa inej knižnice', () => {
  expect(VEKTORY.pravidla.length).toBeGreaterThanOrEqual(40)
  test.each(VEKTORY.pravidla)('R27 $pravidlo od $od', ({ od, pravidlo, do: koniec, dni }) => {
    const t = miestny(od, '07:00')
    const maju = dni.split(' ')
    const p = pravidloZTextu(pravidlo)
    const po = denZDatumu(koniec)!
    const odDna = (den: number): string[] => {
      const von: string[] = []
      for (const v of vyskyty(t, p, den)) {
        if (v.den > po) break
        von.push(datumZoDna(v.den))
      }
      return von
    }
    expect(odDna(-Infinity)).toEqual(maju)
    // Začiatok uprostred preskočí celé obdobia; výsledok musí byť ten istý.
    const n = new Nahoda(maju.length)
    for (let i = 0; i < 20; i++) {
      const den = denZDatumu(od)! + n.cele(po - denZDatumu(od)! + 1)
      expect(odDna(den)).toEqual(maju.filter((d) => denZDatumu(d)! >= den))
    }
    // Vybavovanie posúva začiatok pravidla. Pri každom výskyte sa vybaví hodinu po termíne.
    let teraz: { readonly termin: MiestnyTermin; readonly opakovanie: string } | undefined = { termin: t, opakovanie: pravidlo }
    for (const d of maju.slice(0, 60)) {
      expect(teraz?.termin.datum).toBe(d)
      teraz = posunPoVybaveni(teraz!.termin, teraz!.opakovanie, casTerminu(teraz!.termin) + 3_600_000, PASMO)
    }
    if (maju.length <= 60 && p?.koniec !== undefined) expect(teraz).toBeUndefined()
  })
})

describe('opakovanie ručne z kalendára', () => {
  test.each<[string, MiestnyTermin, string, string[]]>([
    ['posledný deň v mesiaci', miestny('2027-01-31', '18:00'), 'FREQ=MONTHLY;BYMONTHDAY=-1', ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31']],
    ['31. deň sa v kratšom mesiaci vynechá', miestny('2027-01-31', '18:00'), 'FREQ=MONTHLY', ['2027-01-31', '2027-03-31', '2027-05-31', '2027-07-31', '2027-08-31']],
    ['prvý pondelok', miestny('2027-01-04', '18:00'), 'FREQ=MONTHLY;BYDAY=1MO', ['2027-01-04', '2027-02-01', '2027-03-01', '2027-04-05', '2027-05-03']],
    ['posledný piatok', miestny('2027-01-29', '18:00'), 'FREQ=MONTHLY;BYDAY=-1FR', ['2027-01-29', '2027-02-26', '2027-03-26', '2027-04-30', '2027-05-28']],
    ['každé dva týždne', miestny('2026-12-29', '18:00'), 'FREQ=WEEKLY;INTERVAL=2;BYDAY=TU', ['2026-12-29', '2027-01-12', '2027-01-26', '2027-02-09']],
    ['Deň matiek', miestny('2027-05-09'), 'FREQ=YEARLY;BYMONTH=5;BYDAY=2SU', ['2027-05-09', '2028-05-14', '2029-05-13']],
    ['29. február', miestny('2028-02-29'), 'FREQ=YEARLY', ['2028-02-29', '2032-02-29', '2036-02-29']],
    ['posledný deň februára', miestny('2028-02-29'), 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1', ['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']],
    ['koniec po troch', miestny('2027-01-04', '18:00'), 'FREQ=WEEKLY;COUNT=3', ['2027-01-04', '2027-01-11', '2027-01-18']],
    ['koniec do dátumu vrátane', miestny('2027-01-04', '18:00'), 'FREQ=WEEKLY;UNTIL=20270118', ['2027-01-04', '2027-01-11', '2027-01-18']],
    ['koniec do chvíle pred výskytom', miestny('2027-01-04', '18:00'), 'FREQ=WEEKLY;UNTIL=20270118T165900Z', ['2027-01-04', '2027-01-11']],
    ['termín mimo pravidla je prvý výskyt', miestny('2027-01-06', '18:00'), 'FREQ=WEEKLY;BYDAY=MO;COUNT=3', ['2027-01-06', '2027-01-11', '2027-01-18']],
  ])('R27 ručne: %s', (_, t, pravidlo, maju) => {
    expect(dalsie(t, pravidlo, 5).slice(0, maju.length)).toEqual(maju)
    if (/COUNT|UNTIL/u.test(pravidlo)) expect(dalsie(t, pravidlo, 9)).toEqual(maju)
  })

  test('R27 nemožné pravidlo sa skončí, nezacyklí', () => {
    expect(dalsie(miestny('2027-02-10', '07:00'), 'FREQ=MONTHLY;INTERVAL=12;BYMONTHDAY=31', 3)).toEqual(['2027-02-10'])
    expect(dalsie(miestny('2027-02-10', '07:00'), 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30', 3)).toEqual(['2027-02-10'])
  })

  test('R27 vybavenie po dovolenke skočí na najbližší budúci výskyt, nie na zmeškaný', () => {
    const t = miestny('2027-07-01', '07:00')
    // Štvrtok 15. 7. o 9:00: dnešných 7:00 už prešlo.
    expect(posunPoVybaveni(t, 'FREQ=DAILY', utc('2027-07-15T07:00'), PASMO)?.termin.datum).toBe('2027-07-16')
    expect(posunPoVybaveni(t, 'FREQ=DAILY;COUNT=20', utc('2027-07-15T07:00'), PASMO)).toEqual({ termin: miestny('2027-07-16', '07:00'), opakovanie: 'FREQ=DAILY;COUNT=5' })
    // Celodenná vec: dnešok ešte trvá, preto je na rade dnes. Vybavená dnešná prejde na zajtra.
    expect(posunPoVybaveni(miestny('2027-07-01'), 'FREQ=DAILY', utc('2027-07-15T07:00'), PASMO)?.termin.datum).toBe('2027-07-15')
    expect(posunPoVybaveni(miestny('2027-07-15'), 'FREQ=DAILY', utc('2027-07-15T07:00'), PASMO)?.termin.datum).toBe('2027-07-16')
    // Vybavené vopred: tento týždeň sa už neozve.
    expect(posunPoVybaveni(miestny('2027-07-19', '18:00'), 'FREQ=WEEKLY', utc('2027-07-18T09:00'), PASMO)?.termin.datum).toBe('2027-07-26')
    expect(posunPoVybaveni(t, 'FREQ=DAILY;COUNT=3', utc('2027-07-15T07:00'), PASMO)).toBeUndefined()
  })
})

describe('text pravidla', () => {
  test.each([
    ...VEKTORY.pravidla.map((p) => p.pravidlo),
    'FREQ=WEEKLY;BYDAY=TU;UNTIL=20270630T160000Z',
  ])('%s sa prečíta a zapíše rovnako', (text) => {
    expect(pravidloNaText(pravidloZTextu(text)!)).toBe(text)
  })

  test.each([
    '', 'FREQ', 'FREQ=', 'FREQ=HOURLY', 'FREQ=DAILY;FREQ=DAILY', 'FREQ=DAILY;INTERVAL=0', 'FREQ=DAILY;INTERVAL=1.5', 'FREQ=DAILY;INTERVAL=1,2', 'FREQ=DAILY;BYDAY=MO', 'FREQ=WEEKLY;BYDAY=1MO', 'FREQ=WEEKLY;BYDAY=XX',
    'FREQ=WEEKLY;WKST=SU', 'FREQ=MONTHLY;BYDAY=MO', 'FREQ=MONTHLY;BYDAY=6MO', 'FREQ=MONTHLY;BYMONTHDAY=0', 'FREQ=MONTHLY;BYMONTHDAY=32', 'FREQ=MONTHLY;BYMONTHDAY=-2', 'FREQ=MONTHLY;BYMONTHDAY=1;BYDAY=1MO', 'FREQ=MONTHLY;BYMONTH=5',
    'FREQ=MONTHLY;BYDAY=MO;BYSETPOS=1', 'FREQ=YEARLY;BYDAY=1MO', 'FREQ=YEARLY;BYMONTH=13', 'FREQ=DAILY;COUNT=0', 'FREQ=DAILY;COUNT=5;UNTIL=20270101', 'FREQ=DAILY;UNTIL=20270229', 'FREQ=DAILY;UNTIL=20270101T100000', 'RRULE:FREQ=DAILY', 'FREQ=DAILY;X-NIECO=1',
  ])('„%s“ nepoznáme', (text) => expect(pravidloZTextu(text)).toBeUndefined())

  test('opis doplní deň z termínu', () => {
    expect(opisOpakovania(miestny('2027-03-23'), 'FREQ=WEEKLY')).toEqual({ kazde: 'tyzden', interval: 1, dni: [2] })
    expect(opisOpakovania(miestny('2027-03-23'), 'FREQ=MONTHLY;INTERVAL=2')).toEqual({ kazde: 'mesiac', interval: 2, dniMesiaca: [23] })
    expect(opisOpakovania(miestny('2027-03-23'), 'FREQ=MONTHLY;BYDAY=1MO,-1FR')).toEqual({ kazde: 'mesiac', interval: 1, poradia: [{ kolky: 1, den: 1 }, { kolky: -1, den: 5 }] })
    expect(opisOpakovania(miestny('2027-03-23'), 'FREQ=YEARLY;UNTIL=20300101')).toEqual({ kazde: 'rok', interval: 1, mesiace: [3], dniMesiaca: [23], koniec: { do: '2030-01-01' } })
    expect(opisOpakovania(miestny('2027-03-23'), 'FREQ=MINUTELY')).toBeUndefined()
  })
})

describe('miestny čas', () => {
  test.each(VEKTORY.okamihy)('R28 okamihy v pásme $pasmo podľa inej knižnice', ({ pasmo, casy }) => {
    for (const x of casy.split(' ')) {
      const [text, minuta] = x.split('=') as [string, string]
      const [datum, cas] = text.split('T') as [string, string]
      const okamih = casTerminu({ datum, cas, pasmo })
      expect(`${text} ${okamih / 60_000}`).toBe(`${text} ${minuta}`)
      expect(terminZCasu(okamih, pasmo)).toEqual({ datum, cas, pasmo })
    }
  })

  test('R28 noc na letný čas: 2:30 neexistuje a je o 3:00; deň predtým aj potom ostáva miestna hodina', () => {
    const o = (datum: string, cas: string, pasmo = PASMO): string => new Date(casTerminu({ datum, cas, pasmo })).toISOString().slice(0, 16)
    expect(o('2027-03-27', '02:30')).toBe('2027-03-27T01:30')
    for (const cas of ['02:00', '02:01', '02:30', '02:59', '03:00']) expect(o('2027-03-28', cas)).toBe('2027-03-28T01:00')
    expect(o('2027-03-28', '01:59')).toBe('2027-03-28T00:59')
    expect(o('2027-03-28', '03:01')).toBe('2027-03-28T01:01')
    expect(o('2027-03-29', '02:30')).toBe('2027-03-29T00:30')
    expect(o('2027-03-14', '02:30', 'America/New_York')).toBe('2027-03-14T07:00')
    expect(o('2027-10-03', '02:15', 'Australia/Lord_Howe')).toBe('2027-10-02T15:30')
  })

  test('R28 noc na zimný čas: 2:30 je dvakrát, platí prvé', () => {
    expect(casTerminu(miestny('2027-10-31', '02:30'))).toBe(utc('2027-10-31T00:30'))
    expect(casTerminu(miestny('2027-10-31', '03:00'))).toBe(utc('2027-10-31T02:00'))
  })

  test('R28 denne o 7:00 je o 7:00 aj po zmene času, celodenná vec sa ozve o 8:00', () => {
    const t = miestny('2027-03-27', '07:00')
    const zajtra = dalsiVyskyt(t, 'FREQ=DAILY', casTerminu(t))!
    expect([casTerminu(t), casTerminu(zajtra)]).toEqual([utc('2027-03-27T06:00'), utc('2027-03-28T05:00')])
    expect(casTerminu(miestny('2027-03-28'))).toBe(utc('2027-03-28T06:00'))
    expect(casTerminu(miestny('2027-03-28'), 'America/New_York')).toBe(utc('2027-03-28T12:00'))
  })

  test('R28 neznáme pásmo a pokazený dátum nič nezhodia', () => {
    expect(posunPasma('Mars/Olympus', 0)).toBe(posunPasma(new Intl.DateTimeFormat().resolvedOptions().timeZone, 0))
    expect(casTerminu(miestny('nezmysel', '07:00'))).toBeLessThan(utc('1970-01-02T00:00'))
    expect(dalsiVyskyt(miestny('nezmysel', '07:00'), 'FREQ=DAILY', 0)).toBeUndefined()
  })
})
