// SPDX-License-Identifier: MPL-2.0
import { describe, expect, test } from 'vitest'
import { VRATIT_DO_MS } from '../src/index'
import { vratitelne } from '../src/moduly/kontext'
import { pockaj, posun, simulovanyCas } from './pomocky/cas'
import { dveZariadenia, nazvy, sukromny } from './pomocky/scenare'
import { zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

describe('Vrátiť', () => {
  const krok = () => {
    let teraz = 1_000_000
    let vratene = 0
    const v = vratitelne({ teraz: () => teraz }, async () => void vratene++)
    return { v, posun: (ms: number) => (teraz += ms), kolko: () => vratene }
  }
  test('do konca času krok vráti práve raz', async () => {
    const k = krok()
    k.posun(VRATIT_DO_MS)
    await k.v.vrat()
    await k.v.vrat()
    expect(k.kolko()).toBe(1)
  })
  test('po uplynutí času to povie, nie že ticho nič neurobí', async () => {
    const k = krok()
    k.posun(VRATIT_DO_MS + 1)
    await expect(k.v.vrat()).rejects.toMatchObject({ kod: 'neskoro' })
    expect(k.kolko()).toBe(0)
  })
  test('zmazaná vec sa po štyroch minútach vráti na svoje miesto, aj keď už zmazanie dávno odišlo', async () => {
    const { a, b } = await dveZariadenia()
    const { zoznamy } = sukromny(a)
    const l = zoznamy.predvoleny.hodnota()
    await pockaj(zoznamy.pridajPolozky(l, [{ nazov: 'a' }, { nazov: 'b' }, { nazov: 'c' }]))
    await zosynchronizovane(a, b)
    const b1 = (await pockaj(zoznamy.polozky(l).pripravene())).find((p) => p.nazov === 'b')!
    const v = await pockaj(zoznamy.zmazPolozku(l, b1.id))
    await posun(4 * 60_000)
    expect(await nazvy(sukromny(b))).toEqual(['a', 'c'])
    await pockaj(v.vrat())
    await zosynchronizovane(a, b)
    expect(await nazvy(sukromny(a))).toEqual(['a', 'b', 'c'])
    expect(await nazvy(sukromny(b))).toEqual(['a', 'b', 'c'])
  })
})
