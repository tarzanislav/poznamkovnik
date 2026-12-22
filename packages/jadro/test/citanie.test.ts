// SPDX-License-Identifier: MPL-2.0
//
// Čo človek zažije, keď priestor dnes minul podiel čítania (0002 §9): nové zariadenie počká so zvyškom do rána
// a dovtedy sa v ňom dá písať.

import { type SkusobnyServer, spustiSkusobnyServer } from '@poznamkovnik/server/skusobny'
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest'
import { kym, pockaj, skutocnyCas } from './pomocky/cas'
import { sukromny } from './pomocky/scenare'
import { SkutocnaSiet } from './pomocky/skutocny'
import { sparuj, stav, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

skutocnyCas()

const DEN = 86_400_000
let server: SkusobnyServer
const otvorene: Zariadenie[] = []
beforeAll(async () => {
  server = await spustiSkusobnyServer()
})
afterAll(() => server.zastav())
afterEach(async () => {
  for (const z of otvorene) await z.jadro?.zatvor().catch(() => {})
})

test('V18 vyčerpané čítanie: nové zariadenie je pozastavené, píše ďalej a po polnoci dostane všetko', async () => {
  const siet = new SkutocnaSiet(server.url)
  const [a, b] = [new Zariadenie('A', siet), new Zariadenie('B', siet)]
  otvorene.push(a, b)
  await a.novyUcet('Mama')
  const id = sukromny(a).kontext.id
  // Viac než krátky koniec radu, ktorý prejde aj nad podielom.
  let hodiny = 0
  for (let i = 0; i < 510; i++) {
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: `n${i}` }))
    if (i % 100 === 99) {
      hodiny += 61_000
      await server.posunHodiny(hodiny)
      siet.posunHodiny(hodiny)
      await zosynchronizovane(a)
    }
  }
  await zosynchronizovane(a)
  const den = Math.floor((Date.now() + hodiny) / DEN)
  await server.sql(id, "INSERT OR REPLACE INTO meta VALUES('citane', ?)", `${den}:300000:300000`)
  await server.uspi(id)
  await sparuj(a, b)
  await kym(() => b.stavSync.stav === 'pozastavene', 'pozastavené')
  await pockaj(sukromny(b).poznamky.vytvor({ nazov: 'napísané v noci' }))
  expect(b.stavSync.stav).toBe('pozastavene')
  expect(b.stavSync.caka).toBeGreaterThan(0)
  // Staršie zariadenie má všetko a pracuje ďalej.
  await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'z A' }))
  await zosynchronizovane(a)
  await server.posunHodiny(DEN + 3_600_000)
  siet.posunHodiny(DEN + 3_600_000)
  await b.restart()
  await zosynchronizovane(a, b)
  await kym(async () => (await pockaj(sukromny(a).poznamky.hlavicky.pripravene())).length === 512, 'všetky poznámky')
  expect(await stav(a)).toEqual(await stav(b))
}, 120_000)
