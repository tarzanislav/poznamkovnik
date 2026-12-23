// SPDX-License-Identifier: MPL-2.0
//
// Návrat na predošlú verziu servera: tabuľky už rozšírila novšia verzia a dnešný server nad nimi musí ďalej
// prijímať, posielať aj spravovať rodinu. Cloudflare pri návrate vráti len kód, dáta ostanú novšie.

import { type SkusobnyServer, spustiSkusobnyServer } from '@poznamkovnik/server/skusobny'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { pockaj, skutocnyCas } from './pomocky/cas'
import { nazvy, rodinny, sukromny } from './pomocky/scenare'
import { SkutocnaSiet } from './pomocky/skutocny'
import { pridajClena, sparuj, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'
import { tabulky } from './zlate/server'

skutocnyCas()
let server: SkusobnyServer
beforeAll(async () => void (server = await spustiSkusobnyServer({ nastavenia: { UCTY_MAX: '1000' } })))
afterAll(() => server.zastav())

test('A9 server nad tabuľkami, ktoré rozšírila novšia verzia, prijíma, posiela a spravuje rodinu', async () => {
  const siet = new SkutocnaSiet(server.url)
  const [a, b, c, d] = ['A', 'B', 'C', 'D'].map((m) => new Zariadenie(m, siet)) as [Zariadenie, Zariadenie, Zariadenie, Zariadenie]
  await a.novyUcet('Mama')
  await pockaj(a.jadro.rodina.zaloz('Naša rodina'))
  await zosynchronizovane(a)
  await pridajClena(a, b, 'Otec', 'dospely')
  await sparuj(a, d)
  await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'pred' }))
  await zosynchronizovane(a, b, d)

  const [moj, r] = [sukromny(a).kontext.id, rodinny(a).kontext.id]
  for (const p of [moj, r]) {
    const sql = <T>(q: string, ...h: (string | number | null)[]): Promise<T[]> => server.sql<T>(p, q, ...h)
    const stare = await tabulky(sql)
    expect(stare).toEqual(['clenstvo', 'kluce', 'meta', 'nahrobky', 'zablokovane', 'zariadenia', 'zmeny_0', 'zmeny_1'])
    for (const t of stare) await sql(`ALTER TABLE "${t}" ADD COLUMN z_novsej TEXT`)
    await sql('CREATE TABLE novinka(id INTEGER PRIMARY KEY, data BLOB)')
    await sql("INSERT INTO novinka VALUES(1, x'00')")
    await sql("INSERT INTO meta(k, v) VALUES('neznamy_kluc', 'x')")
    await server.prerus(p)
  }
  const sqlBrany = <T>(q: string, ...h: (string | number | null)[]): Promise<T[]> => server.sqlSchranky<T>('brana', q, ...h)
  for (const t of await tabulky(sqlBrany)) await sqlBrany(`ALTER TABLE "${t}" ADD COLUMN z_novsej TEXT`)

  // Obálky, náhrobok, zariadenie, nový člen (záznam a balík kľúča), zmena roly a zablokovanie zariadenia.
  const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'po návrate' }))
  await pockaj(rodinny(b).zoznamy.pridajPolozky(rodinny(b).zoznamy.predvoleny.hodnota(), [{ nazov: 'mlieko' }]))
  await zosynchronizovane(a, b, d)
  expect(await nazvy(rodinny(a))).toEqual(['mlieko'])
  await pockaj(sukromny(d).poznamky.zmaz(p.id))
  await pridajClena(a, c, 'Teta', 'dospely')
  await zosynchronizovane(a, b, c, d)
  expect(await nazvy(rodinny(c))).toEqual(['mlieko'])
  await pockaj(a.jadro.rodina.zmenRolu(c.jadro.toto.ucet.idClena, 'dieta'))
  await pockaj(a.jadro.ucet.zablokujZariadenie(d.jadro.toto.kluce.id))
  await zosynchronizovane(a, b, c)
  expect((await pockaj(sukromny(a).poznamky.hlavicky.pripravene())).map((x) => x.nazov)).toEqual(['pred'])
  expect(await server.sql(moj, 'SELECT clen FROM zablokovane')).toHaveLength(1)
  expect(await server.sql(r, 'SELECT id FROM novinka')).toEqual([{ id: 1 }])
  for (const z of [a, b, c]) await pockaj(z.jadro.zatvor())
}, 120_000)
