// SPDX-License-Identifier: MPL-2.0
//
// S38 z docs/testy-jadra.md: rodina, v ktorej jeden už má novšiu verziu s ďalšími modulmi a druhý ešte nie.

import type { IdHex } from '@poznamkovnik/protokol'
import { expect, test } from 'vitest'
import { kym, pockaj, posun, simulovanyCas } from './pomocky/cas'
import { nazvy, rodina, rodinny } from './pomocky/scenare'
import { sparuj, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const DEN = 86_400_000
const nahodneId = (): IdHex => [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('')

test('S38 druhy záznamov z novšej verzie: staršia ich prenesie, nič neukáže, nespadne a po aktualizácii sú celé', async () => {
  const { s, a, r, b } = await rodina({ b: 'dospely' })
  // Kolekcia (dôležité dni), celý dokument, ktorý má kôš (rozpočet), a druh, o ktorom dnes ešte nikto nevie.
  const veci = (['ludia', 'rozpocet-zaklad', 'este-nikto-nepozna'] as const).map((druh) => ({ priestor: r, dok: nahodneId(), okruh: 0 as const, druh }))
  const zmen = (z: Zariadenie, i: number, polia: Record<string, unknown>): Promise<void> =>
    pockaj(
      z.jadro.spravca.pouzi(veci[i]!, (d) =>
        z.jadro.spravca.zmen(d, 'skuska', (doc) => {
          for (const [k, h] of Object.entries(polia)) h === undefined ? doc.getMap('hlavicka').delete(k) : doc.getMap('hlavicka').set(k, h as string)
          doc.getMap('zaznamy').ensureMergeableMap('zaznam-1').set('text', `KANARIK ${String(polia['nazov'] ?? '')}`)
        }),
      ),
    )
  const obsah = (z: Zariadenie, i: number): Promise<unknown> => pockaj(z.jadro.spravca.pouzi(veci[i]!, (d) => d.doc.toJSON() as unknown))
  for (const i of [0, 1, 2]) await zmen(a, i, { nazov: `vec ${i}` })
  await pockaj(rodinny(a).zoznamy.pridajPolozky(rodinny(a).zoznamy.predvoleny.hodnota(), [{ nazov: 'mlieko' }]))
  await zosynchronizovane(a, b)

  // Staršia verzia pracuje ďalej, akoby nič: zoznam, poznámky, hľadanie aj export.
  expect(await nazvy(rodinny(b))).toEqual(['mlieko'])
  expect(await pockaj(rodinny(b).poznamky.hlavicky.pripravene())).toEqual([])
  expect(await pockaj(rodinny(b).poznamky.kos.pripravene())).toEqual([])
  expect(await pockaj(b.jadro.hladanie.hladaj('KANARIK'))).toEqual([])
  expect((await pockaj(b.jadro.zaloha.exportuj())).size).toBeGreaterThan(0)
  await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'od staršej', text: 'text' }))
  await zosynchronizovane(a, b)
  await b.restart()
  await zosynchronizovane(a, b)
  expect(b.jadro.synchronizacia.stav.hodnota()).toMatchObject({ stav: 'synchronizovane', caka: 0 })
  expect(b.udalosti.map((u) => u.druh).filter((d) => d === 'podozrivy_server' || d === 'obnovene_po_zmazani')).toEqual([])
  for (const i of [0, 1, 2]) expect(await obsah(b, i)).toEqual(await obsah(a, i))

  // Zmazanie v novšej verzii: staršia ho prenesie a po 30 dňoch obsah zmizne aj z nej.
  await zmen(a, 1, { nazov: 'vec 1', zmazane: Date.now() })
  await zosynchronizovane(a, b)
  await posun(DEN)
  await zosynchronizovane(a, b)
  expect(b.udalosti.map((u) => u.druh)).not.toContain('podozrivy_server')
  // Nové zariadenie, ktoré vstúpi cez staršie, dostane všetko.
  const c = new Zariadenie('C', s)
  await sparuj(b, c)
  await zosynchronizovane(b, c)
  await kym(() => c.jadro.rodina.priestor.hodnota() !== undefined, 'rodina na novom zariadení')
  await zosynchronizovane(a, b, c)
  expect(await obsah(c, 0)).toEqual(await obsah(a, 0))
  expect(await obsah(c, 2)).toEqual(await obsah(a, 2))
  expect(await nazvy(rodinny(c))).toEqual(['mlieko'])
})
