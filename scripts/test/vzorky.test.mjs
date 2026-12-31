// SPDX-License-Identifier: MPL-2.0
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, expect, it } from 'vitest'
import { ODTLACKY, odtlackyVzoriek, skontrolujVzorky, VZORKY } from '../kontrola-vzoriek.mjs'

const docasne = []
afterEach(() => docasne.splice(0).forEach((p) => rmSync(p, { recursive: true })))
function repozitar(subory) {
  const p = mkdtempSync(join(tmpdir(), 'vzorky-'))
  docasne.push(p)
  for (const [s, obsah] of Object.entries(subory)) {
    mkdirSync(join(p, VZORKY, s, '..'), { recursive: true })
    writeFileSync(join(p, VZORKY, s), obsah)
  }
  zapis(p)
  return p
}
const zapis = (p) => writeFileSync(join(p, ODTLACKY), JSON.stringify(odtlackyVzoriek(p)))

it('vzorky v repozitári sedia s odtlačkami', () => {
  expect(skontrolujVzorky(fileURLToPath(new URL('../..', import.meta.url)))).toEqual([])
})

it('novú vzorku pridať smie, starú zmeniť ani zmazať nie, ani spolu s odtlačkami', () => {
  const zaklad = repozitar({ '0.1.0/a.json': '1', '0.1.0/b.json': '2' })
  const zmena = (f) => {
    const p = mkdtempSync(join(tmpdir(), 'vzorky-'))
    docasne.push(p)
    cpSync(zaklad, p, { recursive: true })
    f(join(p, VZORKY))
    zapis(p)
    return skontrolujVzorky(p, zaklad)
  }
  expect(zmena(() => {})).toEqual([])
  expect(zmena((k) => { mkdirSync(join(k, '0.2.0')); writeFileSync(join(k, '0.2.0/a.json'), 'x') })).toEqual([])
  expect(zmena((k) => writeFileSync(join(k, '0.1.0/a.json'), 'x'))).toEqual(['0.1.0/a.json: vzorka vydanej verzie sa nesmie zmeniť'])
  expect(zmena((k) => rmSync(join(k, '0.1.0/b.json')))).toEqual(['0.1.0/b.json: vzorka vydanej verzie sa nesmie zmazať'])
  expect(zmena((k) => rmSync(join(k, '0.1.0'), { recursive: true }))).toHaveLength(2)
  expect(zmena((k) => writeFileSync(join(k, '0.1.0/kluc.txt'), 'x'))).toHaveLength(1)
})

it('zmena bez nového odtlačku sa zistí aj bez základnej vetvy', () => {
  const p = repozitar({ '0.1.0/a.json': '1' })
  writeFileSync(join(p, VZORKY, '0.1.0/a.json'), '2')
  expect(skontrolujVzorky(p)).toHaveLength(1)
})

it('žiadosť o zlúčenie s novou verziou musí mať jej vzorku; pri vývoji a bez novej verzie nie', () => {
  const zaklad = repozitar({ '0.2.0/a.json': '1' })
  const nova = repozitar({ '0.2.0/a.json': '1' })
  const verzia = (p, version) => writeFileSync(join(p, 'package.json'), JSON.stringify({ version }))
  verzia(zaklad, '0.2.0')
  verzia(nova, '0.2.0')
  expect(skontrolujVzorky(nova, zaklad, true)).toEqual([])
  verzia(nova, '0.2.1')
  expect(skontrolujVzorky(nova, zaklad)).toEqual([])
  expect(skontrolujVzorky(nova, zaklad, true)).toEqual([expect.stringContaining('0.2.1: nová verzia nemá vzorku')])
  mkdirSync(join(nova, VZORKY, '0.2.1'))
  writeFileSync(join(nova, VZORKY, '0.2.1/a.json'), 'x')
  zapis(nova)
  expect(skontrolujVzorky(nova, zaklad, true)).toEqual([])
})
