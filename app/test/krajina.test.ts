// SPDX-License-Identifier: MPL-2.0
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { krajina, obdobie } from '../src/lib/krajina'

it('ročné obdobie sa zmení prvého v mesiaci', () => {
  const dni = ['2026-02-28', '2026-03-01', '2026-05-31', '2026-06-01', '2026-08-31', '2026-09-01', '2026-11-30', '2026-12-01', '2027-01-15']
  expect(dni.map((d) => obdobie(new Date(`${d}T12:00:00`)))).toEqual(['zima', 'jar', 'jar', 'leto', 'leto', 'jesen', 'jesen', 'zima', 'zima'])
})

it('každé obdobie má obraz aj náhľad na deň a noc', () => {
  for (const o of ['jar', 'leto', 'jesen', 'zima'])
    for (const r of ['den', 'noc'] as const) {
      const subor = join(import.meta.dirname, `../src/obrazky/obdobie-${o}-${r}`)
      expect(existsSync(`${subor}.webp`), `${o} ${r}`).toBe(true)
      expect(statSync(`${subor}-nahlad.webp`).size).toBeLessThanOrEqual(3_000)
    }
  expect(krajina('noc', false, new Date('2026-07-10T12:00:00'))).toContain('obdobie-leto-noc.webp')
  expect(krajina('den', true, new Date('2026-10-10T12:00:00'))).toContain('obdobie-jesen-den-nahlad.webp')
})
