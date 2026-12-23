// SPDX-License-Identifier: MPL-2.0
//
// Súbor .ics podľa RFC 5545. Že ho prečíta aj cudzí program a vyjdú mu tie isté okamihy, sa 23. 12. 2026 overilo
// knižnicami icalendar 6.3.2 a python-dateutil 2.9.0 (docs/testy-jadra.md); tu sa stráži jeho tvar.

import { describe, expect, test } from 'vitest'
import { doKalendara } from '../src/pripomienky'
import type { MiestnyTermin, Pripomienka, Termin } from '../src/rozhranie'

const TERAZ = Date.UTC(2026, 11, 23, 14)
const spolocne = { vytvorene: 0, upravene: Date.UTC(2026, 11, 20, 8, 30, 15), vytvoril: 'ja', priestor: 'p', okruh: 'vsetci' } as const
const pripomienka = (termin: MiestnyTermin, navyse: Partial<Pripomienka> = {}): Pripomienka => ({ ...spolocne, id: 'p1', nazov: 'Krúžok', termin, predstihy: [0], stupnovanie: 'vypnute', stav: 'aktivna', ...navyse })
const PASMO = 'Europe/Bratislava'
const v = (pripomienky: readonly Pripomienka[], terminy: readonly Termin[] = [], pasmo = PASMO): string => doKalendara({ pripomienky, terminy }, { teraz: TERAZ, pasmo })
/** Riadky po spojení zalomených. */
const riadky = (ics: string): string[] => ics.replaceAll('\r\n ', '').split('\r\n')
const udalost = (ics: string): string[] => {
  const r = riadky(ics)
  return r.slice(r.indexOf('BEGIN:VEVENT') + 1, r.indexOf('END:VEVENT'))
}

describe('kalendár', () => {
  test('R35 opakovaná pripomienka s pásmom: celý súbor', () => {
    expect(doKalendara({ pripomienky: [pripomienka({ datum: '2027-01-04', cas: '18:00', pasmo: PASMO }, { opakovanie: 'FREQ=WEEKLY;INTERVAL=2;UNTIL=20270630', predstihy: [1500, 0] })], terminy: [] }, { teraz: TERAZ, pasmo: PASMO, nazov: 'Naše veci' })).toBe(
      [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Poznamkovnik//Pripomienky//SK', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Naše veci', 'X-WR-TIMEZONE:Europe/Bratislava',
        'BEGIN:VTIMEZONE', 'TZID:Europe/Bratislava',
        'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0100', 'END:STANDARD',
        'BEGIN:DAYLIGHT', 'DTSTART:20270328T020000', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
        'BEGIN:STANDARD', 'DTSTART:20271031T030000', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
        'END:VTIMEZONE',
        'BEGIN:VEVENT', 'UID:p1@poznamkovnik', 'DTSTAMP:20261223T140000Z', 'LAST-MODIFIED:20261220T083015Z', 'SUMMARY:Krúžok',
        'DTSTART;TZID=Europe/Bratislava:20270104T180000',
        // Posledný deň je 30. júna 18:00 letného času, v súbore musí byť v UTC.
        'RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO;UNTIL=20270630T160000Z',
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Krúžok', 'TRIGGER:-P1DT1H', 'END:VALARM',
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Krúžok', 'TRIGGER:PT0M', 'END:VALARM',
        'END:VEVENT', 'END:VCALENDAR', '',
      ].join('\r\n'),
    )
  })

  test('R35 jednorazová je presný okamih bez pásma; celodenná je dátum a koniec opakovania tiež', () => {
    expect(udalost(v([pripomienka({ datum: '2027-07-01', cas: '07:30', pasmo: PASMO })]))).toContain('DTSTART:20270701T053000Z')
    expect(v([pripomienka({ datum: '2027-07-01', cas: '07:30', pasmo: PASMO })])).not.toContain('VTIMEZONE')
    const cela = udalost(v([pripomienka({ datum: '2027-07-01', pasmo: PASMO }, { opakovanie: 'FREQ=MONTHLY;UNTIL=20271001', predstihy: [1440, 0] })]))
    expect(cela).toEqual(expect.arrayContaining(['DTSTART;VALUE=DATE:20270701', 'TRANSP:TRANSPARENT', 'RRULE:FREQ=MONTHLY;BYMONTHDAY=1;UNTIL=20271001', 'TRIGGER:-PT16H', 'TRIGGER:PT8H']))
    // Pravidlo z novšej verzie nevieme preložiť; do kalendára ide aspoň najbližší termín.
    const neznama = udalost(v([pripomienka({ datum: '2027-07-01', cas: '07:30', pasmo: PASMO }, { opakovanie: 'FREQ=HOURLY' })]))
    expect(neznama.filter((r) => r.startsWith('RRULE'))).toEqual([])
    expect(neznama).toContain('DTSTART:20270701T053000Z')
  })

  test('R35 termín Strážcu: miesto, čo vziať a upozornenia o 8:00', () => {
    const t: Termin = { ...spolocne, id: 't1', kategoria: 'stk', nazov: 'STK', do: '2027-02-10', miesto: 'stanica; Žilina', vziat: 'techničák, kľúče', preco: 'C:\\auto', vybavenia: [] }
    const u = udalost(v([], [t]))
    expect(u).toEqual(expect.arrayContaining(['DTSTART;VALUE=DATE:20270210', 'LOCATION:stanica\\; Žilina', 'DESCRIPTION:C:\\\\auto\\ntechničák\\, kľúče', 'TRIGGER:-P29DT16H', 'TRIGGER:-P2DT16H', 'TRIGGER:PT8H']))
    expect(riadky(doKalendara({ pripomienky: [], terminy: [t] }, { teraz: TERAZ, pasmo: PASMO, popis: (z) => `Vziať: ${(z as Termin).vziat}` }))).toContain('DESCRIPTION:Vziať: techničák\\, kľúče')
  })

  test('R35 dlhé riadky sa zalomia do 75 bajtov a znak sa nerozdelí; text sa do iných riadkov nedostane', () => {
    const nazov = `Žltučký kôň 😀 ${'úpel ďábelské ódy '.repeat(12)}\r\nEND:VEVENT\nBEGIN:VEVENT\u0007`
    const ics = v([pripomienka({ datum: '2027-07-01', cas: '07:30', pasmo: PASMO }, { nazov })])
    const kodovac = new TextEncoder()
    for (const r of ics.split('\r\n')) expect(kodovac.encode(r).length).toBeLessThanOrEqual(75)
    expect(ics.replaceAll('\r\n', '')).not.toMatch(/[\r\n\u0007\ufffd]/u)
    expect(riadky(ics).filter((r) => r === 'BEGIN:VEVENT')).toHaveLength(1)
    expect(riadky(ics).find((r) => r.startsWith('SUMMARY:'))).toBe(`SUMMARY:Žltučký kôň 😀 ${'úpel ďábelské ódy '.repeat(12)}\\nEND:VEVENT\\nBEGIN:VEVENT`)
  })

  test('R35 viac vecí: každé pásmo raz, zmazané a nečitateľné sa vynechajú', () => {
    const t = { datum: '2027-01-04', cas: '18:00', pasmo: 'America/New_York' }
    const r = riadky(v([
      pripomienka(t, { id: 'a', opakovanie: 'FREQ=DAILY' }),
      pripomienka(t, { id: 'b', opakovanie: 'FREQ=WEEKLY' }),
      pripomienka({ ...t, pasmo: 'Asia/Kolkata' }, { id: 'c', opakovanie: 'FREQ=WEEKLY' }),
      pripomienka(t, { id: 'd', zmazane: 5 }),
      pripomienka({ ...t, datum: 'zle' }, { id: 'e', opakovanie: 'FREQ=DAILY' }),
    ]))
    expect(r.filter((x) => x.startsWith('TZID:'))).toEqual(['TZID:America/New_York', 'TZID:Asia/Kolkata'])
    expect(r.filter((x) => x.startsWith('UID:'))).toEqual(['UID:a@poznamkovnik', 'UID:b@poznamkovnik', 'UID:c@poznamkovnik'])
    expect(r).toEqual(expect.arrayContaining(['RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU', 'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU', 'TZOFFSETTO:+0530']))
    expect(riadky(v([])).filter((x) => x.startsWith('BEGIN'))).toEqual(['BEGIN:VCALENDAR'])
  })
})
