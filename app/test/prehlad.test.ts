// SPDX-License-Identifier: MPL-2.0
import { dniRoka, najblizsieDni, type Osoba, type Pripomienka, sviatky, type Termin } from '@poznamkovnik/jadro'
import { describe, expect, it } from 'vitest'
import cz from '../../obsah/meniny/cz.json'
import skMeniny from '../../obsah/meniny/sk.json'
import { doStlpcov, dniAgendy, krajinaPodla, rozdelUlohy } from '../src/moduly/prehlad/logika'
import { meniny } from '../src/moduly/prehlad/meniny'
import register from '../src/moduly/prehlad/panely.ts?raw'
import { druhPocasia, obrazokPocasia, platna, type Predpoved, trebaStiahnut } from '../src/moduly/prehlad/pocasie'
import { popisSviatku } from '../src/moduly/prehlad/popis'
import { sk } from '../src/texty/prehlad/sk'

const PASMO = Intl.DateTimeFormat().resolvedOptions().timeZone
/** Streda 23. 12. 2026 o 17:00. */
const TERAZ = new Date(2026, 11, 23, 17).getTime()

const pripomienka = (id: string, datum: string, cas?: string, zmena: object = {}) =>
  ({ id, nazov: id, priestor: 'rodina', stav: 'aktivna', termin: { datum, cas, pasmo: PASMO }, predstihy: [0], ...zmena }) as unknown as Pripomienka
const termin = (id: string, dokedy: string, zmena: object = {}) => ({ id, nazov: id, priestor: 'rodina', do: dokedy, kategoria: 'ine', ...zmena }) as unknown as Termin

describe('čo je v ktorom paneli', () => {
  const pripomienky = [
    pripomienka('rano', '2026-12-23', '08:00'),
    pripomienka('vecer', '2026-12-23', '20:00'),
    pripomienka('cely den', '2026-12-23'),
    pripomienka('siedmy den', '2026-12-29', '09:00'),
    pripomienka('osmy den', '2026-12-30', '09:00'),
    pripomienka('mne', '2027-02-01', '09:00', { komu: 'ja', pridelil: 'otec' }),
    pripomienka('mne neskoro', '2026-12-22', '09:00', { komu: 'ja', pridelil: 'otec' }),
    pripomienka('otcovi', '2026-12-23', '20:00', { komu: 'otec', pridelil: 'ja' }),
    pripomienka('hotova', '2026-12-23', '20:00', { stav: 'hotova' }),
    pripomienka('odlozena', '2026-12-20', '20:00', { stav: 'odlozena', odlozene_do: new Date(2026, 11, 24, 8).getTime() }),
  ]
  const terminy = [termin('pas', '2026-12-24'), termin('stk', '2026-12-21'), termin('poistka', '2026-12-25', { hotovo_kedy: 1 })]
  const rozdel = (vypnute: readonly string[] = []) => {
    const v = rozdelUlohy(pripomienky, terminy, TERAZ, () => 'ja', (id) => !vypnute.includes(id))
    return { poTermine: v.poTermine.map((z) => z.id), moje: v.moje.map((z) => z.id), tyzden: v.tyzden.map((z) => z.id) }
  }
  it('každá vec je práve v jednom, pridelená inému a vybavená v žiadnom', () => {
    expect(rozdel()).toEqual({
      poTermine: ['stk', 'mne neskoro', 'rano'],
      moje: ['mne'],
      tyzden: ['cely den', 'vecer', 'pas', 'odlozena', 'siedmy den'],
    })
  })
  it('vypnutý panel svoje veci pustí ďalej', () => {
    expect(rozdel(['po_termine']).moje).toEqual(['mne neskoro', 'mne'])
    expect(rozdel(['po_termine']).tyzden).toContain('rano')
    expect(rozdel(['po_termine', 'moje']).tyzden).not.toContain('mne neskoro')
  })
  it('agenda je po dňoch aj so sviatkami, prázdny deň chýba', () => {
    const { tyzden } = rozdelUlohy(pripomienky, terminy, TERAZ, () => 'ja', () => true)
    expect(dniAgendy(tyzden, sviatky('SK', '2026-12-23', 7)).map((d) => [d.datum.slice(5), d.sviatky.map((s) => s.id), d.veci.length])).toEqual([
      ['12-23', [], 2], ['12-24', ['stedry_den'], 2], ['12-25', ['prvy_vianocny'], 0], ['12-26', ['druhy_vianocny'], 0], ['12-29', [], 1],
    ])
  })
})

describe('ľudia v agende', () => {
  it('deň s narodeninami je v agende, aj keď v ňom nič iné nie je', () => {
    const dni = dniRoka({ osoby: [{ id: 'o', meno: 'Katka', narodeniny: '12-27', meniny: '12-24', vytvorene: 0 }] as unknown as Osoba[], prilezitosti: [], darceky: [] }, { kroky_narodenin: [0], kroky_menin: [0] })
    const agenda = dniAgendy([], sviatky('SK', '2026-12-24', 3), najblizsieDni(dni, '2026-12-23', 7))
    expect(agenda.map((d) => [d.datum.slice(5), d.ludia.map((v) => v.den.druh)])).toEqual([['12-24', ['meniny']], ['12-25', []], ['12-26', []], ['12-27', ['narodeniny']]])
  })
})

describe('krajina sviatkov a menín', () => {
  it('zvolená má prednosť, inak podľa jazyka; keď sa to nevie, treba sa opýtať', () => {
    expect(krajinaPodla('CZ', 'sk', ['sk-SK'])).toBe('CZ')
    expect(krajinaPodla('', 'sk', ['sk-SK'])).toBe('')
    expect(krajinaPodla(null, 'sk', ['en-US'])).toBe('SK')
    expect(krajinaPodla(null, 'cs', [])).toBe('CZ')
    expect(krajinaPodla(null, 'de', ['de-AT', 'de'])).toBe('AT')
    expect(krajinaPodla(null, 'de', ['de'])).toBe('DE')
    expect(krajinaPodla(null, 'ru', ['ru-RU', 'sk-SK'])).toBe('SK')
    expect(krajinaPodla(null, 'en', ['en-GB'])).toBeUndefined()
    expect(krajinaPodla('XX', 'en', ['en-GB'])).toBeUndefined()
  })
})

describe('meniny', () => {
  const dni = Array.from({ length: 366 }, (_, i) => new Date(Date.UTC(2028, 0, 1 + i)).toISOString().slice(5, 10))
  it.each([['SK', skMeniny, ['01-01', '05-01', '11-02', '12-25']], ['CZ', cz, ['01-01', '05-01', '05-08', '07-06', '12-25']]] as const)('%s: 366 dní, prázdne sú len známe sviatky', (_k, kalendar, prazdne) => {
    const { _popis, ...mena } = kalendar as Record<string, string>
    expect(Object.keys(mena)).toEqual(dni)
    expect(dni.filter((d) => mena[d] === '')).toEqual(prazdne)
    for (const [d, m] of Object.entries(mena)) if (m) expect(m, d).toMatch(/^\p{Lu}\p{Ll}+(, \p{Lu}\p{Ll}+)*$/u)
  })
  it('známe dni v oboch krajinách', () => {
    expect([meniny('SK', '2026-12-26'), meniny('CZ', '2026-12-26'), meniny('SK', '2028-02-29'), meniny('CZ', '2026-09-28'), meniny('DE', '2026-12-26')]).toEqual(['Štefan', 'Štěpán', 'Radomír', 'Václav, Václava', ''])
  })
})

it('pri sviatku je napísané, či je voľno; cez víkend sa o práci nehovorí', () => {
  const popis = (krajina: 'SK' | 'CZ', datum: string) => sviatky(krajina, datum, 1).map((s) => popisSviatku(s, sk))
  expect(popis('SK', '2027-01-01')).toEqual(['štátny sviatok, voľno'])
  expect(popis('SK', '2027-09-01')).toEqual(['štátny sviatok, bez voľna'])
  expect(popis('SK', '2030-09-01')).toEqual(['štátny sviatok'])
  expect(popis('SK', '2027-12-24')).toEqual(['voľno'])
})

describe('panely', () => {
  it('Id sa ukladajú v zariadeniach ľudí, preto sa nemenia', () => {
    expect([...register.matchAll(/id: '(\w+)'/g)].map((m) => m[1])).toEqual(['dnes', 'dni', 'pocasie', 'po_termine', 'moje', 'agenda', 'varime', 'nakupy', 'pripnute', 'napady', 'rozpocet', 'skola'])
  })
  it('do stĺpcov sa rozdávajú zľava', () => {
    expect(doStlpcov([1, 2, 3, 4, 5], 3)).toEqual([[1, 4], [2, 5], [3]])
    expect(doStlpcov([1], 1)).toEqual([[1]])
  })
})

describe('počasie', () => {
  const HODINA = 3_600_000
  const p: Predpoved = {
    stiahnute: TERAZ,
    teraz: { teplota: -2, kod: 3, noc: true },
    dni: ['23', '24', '25'].map((d) => ({ datum: `2026-12-${d}`, kod: 71, najviac: 1, najmenej: -5, zrazky: 60 })),
  }
  it('sťahuje najviac raz za polhodinu, po chybe najskôr o desať minút', () => {
    expect(trebaStiahnut(null, 0, TERAZ)).toBe(true)
    expect(trebaStiahnut(p, 0, TERAZ + 29 * 60_000)).toBe(false)
    expect(trebaStiahnut(p, 0, TERAZ + 30 * 60_000)).toBe(true)
    expect(trebaStiahnut(null, TERAZ, TERAZ + 9 * 60_000)).toBe(false)
    expect(trebaStiahnut(null, TERAZ, TERAZ + 10 * 60_000)).toBe(true)
  })
  it('stará predpoveď netvrdí, koľko je teraz, ani neukazuje včerajšok', () => {
    expect(platna(p, '2026-12-23', TERAZ + HODINA).teraz?.teplota).toBe(-2)
    expect(platna(p, '2026-12-24', TERAZ + 20 * HODINA)).toEqual({ teraz: undefined, dni: p.dni.slice(1) })
    expect(platna(p, '2027-01-05', TERAZ + 300 * HODINA).dni).toEqual([])
  })
  it('každý kód WMO má svoje slovo', () => {
    expect([0, 1, 2, 3, 45, 48, 51, 57, 61, 66, 71, 77, 80, 82, 85, 86, 95, 99].map(druhPocasia)).toEqual([
      'jasno', 'polojasno', 'polojasno', 'zamracene', 'hmla', 'hmla', 'mrholenie', 'mrznuci', 'dazd', 'mrznuci', 'sneh', 'sneh', 'prehanky', 'prehanky', 'sneh', 'sneh', 'burka', 'burka',
    ])
  })
  it('každý kód WMO má svoj obrázok, vo dne aj v noci, a žiadny nie je navyše', () => {
    const subory = Object.keys(import.meta.glob('../src/obrazky/pocasie-*.webp')).map((s) => s.replace(/^.*pocasie-|\.webp$/g, ''))
    const kody = [0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99]
    expect([...new Set([false, true].flatMap((noc) => kody.map((k) => obrazokPocasia(k, noc))))].sort()).toEqual(subory.sort())
    expect([2, 57, 67, 81, 86, 99].map((k) => obrazokPocasia(k, true))).toEqual(['polojasno-noc', 'mrznuce-mrholenie', 'mrznuci-dazd', 'prehanky-noc', 'snehove-prehanky-noc', 'burka-s-krupobitim'])
  })
})
