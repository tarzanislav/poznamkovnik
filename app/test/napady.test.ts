// SPDX-License-Identifier: MPL-2.0
// Nápady bez obrazovky: kedy sa pripomenú, čo povie upozornenie a kde má zariadenie mikrofón.
import { describe, expect, it, vi } from 'vitest'
import { kedyPripomenut, sposobDiktovania } from '../src/moduly/napady/logika'
import { slovaUpozorneni } from '../src/moduly/pripomienky/upozornenie'
import { sk } from '../src/texty/pripomienky/sk'

vi.mock('../src/platforma', () => ({ platforma: {} }))

describe('kedy sa nápad pripomenie', () => {
  const v = (co: 'tyzden' | 'mesiac' | 'prazdniny', ...teraz: [number, number, number, number?]) => {
    const d = new Date(kedyPripomenut(co, new Date(...teraz)))
    return `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
  }
  it('o týždeň a o mesiac ráno o 9:00, aj cez Nový rok a krátky mesiac', () => {
    expect(v('tyzden', 2026, 11, 28, 23)).toBe('4. 1. 2027 9:00')
    expect(v('tyzden', 2026, 11, 28, 0)).toBe('4. 1. 2027 9:00')
    expect(v('mesiac', 2026, 11, 24)).toBe('24. 1. 2027 9:00')
    expect(v('mesiac', 2027, 0, 31)).toBe('28. 2. 2027 9:00')
    expect(v('mesiac', 2028, 0, 30)).toBe('29. 2. 2028 9:00')
    // Medzi 24. 3. a 24. 4. 2027 sa mení čas; ostane 9:00.
    expect(v('mesiac', 2027, 2, 24)).toBe('24. 4. 2027 9:00')
  })
  it('na prázdniny je najbližší 1. júl o 9:00', () => {
    expect(v('prazdniny', 2026, 11, 24)).toBe('1. 7. 2027 9:00')
    expect(v('prazdniny', 2027, 6, 1, 8)).toBe('1. 7. 2027 9:00')
    expect(v('prazdniny', 2027, 6, 1, 9)).toBe('1. 7. 2028 9:00')
    expect(v('prazdniny', 2027, 7, 15)).toBe('1. 7. 2028 9:00')
  })
})

it('upozornenie povie, čo to bolo za nápad; kto text skrýva, vidí len „Máš pripomienku“', () => {
  const u = { kluc: 'k', kedy: 0, druh: 'napad', uroven: 1, kluce: ['k'], polozky: [{ co: 'napad', zaznam: { id: 'n', nazov: 'Karavan na leto', kedy: 0 }, vyskyt: { datum: '2027-07-01', cas: '09:00', pasmo: 'Europe/Bratislava' } }] } as const
  const slova = slovaUpozorneni(sk, 'sk-SK')
  expect(slova.upozornenie(u, { pasmo: 'Europe/Bratislava', skryty: false })).toEqual({ nadpis: 'Karavan na leto', text: sk.napad })
  expect(slova.upozornenie(u, { pasmo: 'Europe/Bratislava', skryty: true })).toEqual({ nadpis: 'Máš pripomienku', text: '' })
})

it('mikrofón: iPhone, iPad, Android, Windows a Mac; inde sa tlačidlo neukáže', () => {
  const kde = (userAgent: string, maxTouchPoints = 0) => sposobDiktovania({ userAgent, maxTouchPoints })
  expect(kde('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15', 5)).toBe('iphone')
  expect(kde('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', 5)).toBe('iphone')
  expect(kde('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15')).toBe('mac')
  expect(kde('Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Mobile', 5)).toBe('android')
  expect(kde('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 10)).toBe('windows')
  expect(kde('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36')).toBeUndefined()
})
