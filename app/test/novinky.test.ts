// SPDX-License-Identifier: MPL-2.0
import { expect, it } from 'vitest'
import balik from '../package.json'
import novinky from '../src/texty/novinky.json'
import novinkyWindows from '../src/texty/novinky-windows.json'
import { JAZYKY } from '../src/texty/jazyky'

it('každá verzia má „Čo je nové“ v piatich jazykoch, dve až tri krátke vety', () => {
  expect(Object.keys(novinky)).toContain(balik.version)
  expect(Object.keys(novinky)).toEqual(expect.arrayContaining(Object.keys(novinkyWindows)))
  for (const [verzia, texty] of [...Object.entries(novinky), ...Object.entries(novinkyWindows)]) {
    expect(Object.keys(texty).sort(), verzia).toEqual([...JAZYKY].sort())
    for (const vety of Object.values(texty)) {
      expect(vety.length).toBeGreaterThanOrEqual(2)
      expect(vety.length).toBeLessThanOrEqual(3)
      for (const v of vety) expect(v).toMatch(/^.{10,120}[.!]$/)
    }
  }
})
