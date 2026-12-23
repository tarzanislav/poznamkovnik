// SPDX-License-Identifier: MPL-2.0
//
// Skupina A z docs/testy-jadra.md: prechod úložiska na novú verziu a návrat späť. Budúcu verziu tu
// zastupuje pridaný krok schémy; skutočné staré verzie skúša test S7 (test/zlate).

import { IDBFactory } from 'fake-indexeddb'
import { describe, expect, test } from 'vitest'
import { CITATEL_MIN, Databaza, KROKY, type KrokSchemy, OBCHODY } from '../src/ulozisko/databaza'
import { dobehni, pockaj, simulovanyCas } from './pomocky/cas'
import { polozky, sukromny } from './pomocky/scenare'
import { ServerVPamati } from './pomocky/server'
import { sparuj, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'
import { pohlad, rozdiely } from './zlate/pohlad'
import { vypisDatabazu } from './zlate/vypis'

simulovanyCas()

async function ucetSDatami(s = new ServerVPamati()): Promise<Zariadenie> {
  const a = new Zariadenie('A', s)
  await a.novyUcet('Mama')
  const p = sukromny(a)
  for (let i = 0; i < 5; i++) await pockaj(p.poznamky.vytvor({ nazov: `poznámka ${i}`, text: `text ${i}` }))
  await pockaj(p.zoznamy.pridajPolozky(p.zoznamy.predvoleny.hodnota(), [{ nazov: 'mlieko' }, { nazov: 'chlieb' }]))
  await zosynchronizovane(a)
  // Zmena, ktorá ešte neodišla, je pri prechode najzraniteľnejšia.
  a.vypniSiet()
  await pockaj(p.poznamky.vytvor({ nazov: 'neodoslaná', text: 'len v tomto zariadení' }))
  return a
}
const zatvor = async (z: Zariadenie): Promise<void> => {
  await pockaj(z.jadro.zatvor())
  await dobehni()
}

/** Budúca verzia: nový obchod, index nad starým a pár zápisov. `zlyhaj` ju preruší pred úkonom s daným poradím. */
function buducaVerzia(zlyhaj = Infinity, ako: 'chyba' | 'zrusenie' = 'chyba'): { kroky: KrokSchemy[]; ukonov: () => number } {
  let n = 0
  const krok: KrokSchemy = (db, t) => {
    const ukon = (f: () => void): void => {
      if (n++ === zlyhaj) {
        if (ako === 'chyba') throw new DOMException('plné', 'QuotaExceededError')
        t.abort()
      }
      if (n <= zlyhaj) f()
    }
    ukon(() => void db.createObjectStore('novinka', { keyPath: 'id' }))
    ukon(() => void t.objectStore('dokumenty').createIndex('druh', 'druh'))
    for (let i = 0; i < 4; i++) ukon(() => void t.objectStore('novinka').put({ id: i, text: `údaj ${i}` }))
    ukon(() => void t.objectStore('miestne').put('hodnota novej verzie', 'novinka'))
  }
  return { kroky: [...KROKY, krok], ukonov: () => n }
}

describe('A1 prechod úložiska je celý alebo žiadny', () => {
  test('A1 prerušenie pred každým úkonom: úložisko ostane do posledného bajtu rovnaké a stará verzia beží', async () => {
    const a = await ucetSDatami()
    const vidno = await pohlad(a.jadro)
    await zatvor(a)
    const pred = await vypisDatabazu(a.idb)
    expect(pred.verzia).toBe(KROKY.length)

    const pokus = buducaVerzia()
    ;(await Databaza.otvor(new IDBFactory(), pokus.kroky)).zatvor()
    const ukonov = pokus.ukonov()
    expect(ukonov).toBe(7)
    for (const ako of ['chyba', 'zrusenie'] as const) {
      for (let i = 0; i < ukonov; i++) {
        await expect(pockaj(Databaza.otvor(a.idb, buducaVerzia(i, ako).kroky)), `${ako} pri úkone ${i}`).rejects.toMatchObject({ name: 'ChybaJadra' })
        expect(await vypisDatabazu(a.idb), `${ako} pri úkone ${i}`).toEqual(pred)
      }
    }
    await a.znova()
    expect(rozdiely(vidno, await pohlad(a.jadro))).toEqual([])
  })

  test('A2 po úspešnom prechode je všetko staré na mieste a pribudlo len nové', async () => {
    const a = await ucetSDatami()
    await zatvor(a)
    const pred = await vypisDatabazu(a.idb)
    ;(await pockaj(Databaza.otvor(a.idb, buducaVerzia().kroky))).zatvor()
    const po = await vypisDatabazu(a.idb)
    expect(po.verzia).toBe(pred.verzia + 1)
    for (const o of OBCHODY) expect(po.obchody[o]!.riadky, o).toEqual(expect.arrayContaining([...pred.obchody[o]!.riadky]))
    expect(po.obchody['novinka']!.riadky).toHaveLength(4)
  })

  test('A3 vydaný krok schémy sa nemení', async () => {
    const idb = new IDBFactory()
    ;(await Databaza.otvor(idb, KROKY.slice(0, 1))).zatvor()
    const { obchody } = await vypisDatabazu(idb)
    expect(Object.fromEntries(Object.entries(obchody).map(([k, o]) => [k, [o.keyPath, o.autoIncrement, o.indexy]]))).toEqual({
      dokumenty: [['priestor', 'dok'], false, {}],
      snimky: [['priestor', 'dok'], false, {}],
      zmeny: ['n', true, { dokument: ['priestor', 'dok'] }],
      odlozene: [['priestor', 'okruh', 'por'], false, { dokument: ['priestor', 'dok'] }],
      priestory: ['priestor', false, {}],
      clenstvo: [['priestor', 'n'], false, {}],
      prilohy: ['id', false, { dokument: ['priestor', 'dok'] }],
      miestne: [null, false, {}],
      kluce: [null, false, {}],
    })
  })
})

describe('A4 návrat na predošlú verziu', () => {
  /** Úložisko, ktoré už používala novšia verzia: vyššie číslo, nový obchod a neznáme polia v každom riadku. */
  async function poNovsejVerzii(a: Zariadenie): Promise<void> {
    await zatvor(a)
    const db = await pockaj(Databaza.otvor(a.idb, buducaVerzia().kroky))
    await db.zapis(OBCHODY, async (t) => {
      for (const o of ['dokumenty', 'snimky', 'zmeny', 'priestory', 'clenstvo'] as const) for (const r of await t.vsetky(o)) t.uloz(o, { ...r, z_novsej: 'neznáme' } as never)
      // Novšia verzia má iný tvar výťahu na zoznamy; stará si ho musí postaviť znova.
      for (const r of await t.vsetky('dokumenty')) t.uloz('dokumenty', { ...r, z_novsej: 'neznáme', verziaProjekcie: 99, ...(r.hlavicka === undefined ? {} : { hlavicka: { iny: 'tvar' } }) } as never)
    })
    db.zatvor()
  }

  test('A4 stará verzia otvorí úložisko, ktoré videla novšia, pracuje v ňom a nič neznáme nestratí', async () => {
    const s = new ServerVPamati()
    const a = await ucetSDatami(s)
    const vidno = await pohlad(a.jadro)
    await poNovsejVerzii(a)

    await a.znova()
    await dobehni(40)
    expect(rozdiely(vidno, await pohlad(a.jadro))).toEqual([])
    const p = sukromny(a)
    const [prva] = await pockaj(p.poznamky.hlavicky.pripravene())
    await pockaj(p.poznamky.uprav(prva!.id, { nazov: 'zmenené v starej verzii' }))
    await pockaj(p.poznamky.vytvor({ nazov: 'nové v starej verzii' }))
    a.zapniSiet()
    await zosynchronizovane(a)
    await zatvor(a)

    const po = await vypisDatabazu(a.idb)
    expect(po.obchody['novinka']!.riadky).toHaveLength(4)
    expect(po.obchody['miestne']!.riadky).toContainEqual(['novinka', 'hodnota novej verzie'])
    const zmenene = po.obchody['dokumenty']!.riadky.map(([, h]) => h as Record<string, unknown>).find((h) => h['dok'] === prva!.id)
    expect(zmenene).toMatchObject({ z_novsej: 'neznáme', verziaProjekcie: 1 })
    for (const [, h] of po.obchody['priestory']!.riadky) expect(h).toMatchObject({ z_novsej: 'neznáme' })

    // A znova novšia verzia: vidí aj to, čo medzitým urobila stará.
    ;(await pockaj(Databaza.otvor(a.idb, buducaVerzia().kroky))).zatvor()
    await a.znova()
    const nazvy = (await pockaj(sukromny(a).poznamky.hlavicky.pripravene())).map((x) => x.nazov)
    expect(nazvy).toEqual(expect.arrayContaining(['zmenené v starej verzii', 'nové v starej verzii', 'neodoslaná']))

    // Druhé zariadenie dostalo všetko.
    const b = new Zariadenie('B', s)
    await sparuj(a, b)
    await zosynchronizovane(a, b)
    expect((await pockaj(sukromny(b).poznamky.hlavicky.pripravene())).map((x) => x.nazov).sort()).toEqual([...nazvy].sort())
  })

  test('A5 úložisku, ktoré stará verzia nevie čítať, neublíži a zrozumiteľne to povie', async () => {
    const a = await ucetSDatami()
    const vidno = await pohlad(a.jadro)
    await zatvor(a)
    const nova: KrokSchemy = (_, t) => void t.objectStore('miestne').put(KROKY.length + 1, CITATEL_MIN)
    ;(await pockaj(Databaza.otvor(a.idb, [...KROKY, nova]))).zatvor()
    const pred = await vypisDatabazu(a.idb)
    await expect(pockaj(a.otvor())).rejects.toMatchObject({ kod: 'novsie_ulozisko' })
    await expect(pockaj(a.otvor())).rejects.toMatchObject({ kod: 'novsie_ulozisko' })
    expect(await vypisDatabazu(a.idb)).toEqual(pred)

    // Verzia, ktorá ho čítať vie, otvorí všetko.
    const db = await pockaj(Databaza.otvor(a.idb, [...KROKY, nova]))
    await db.zapis(['miestne'], (t) => t.zmaz('miestne', CITATEL_MIN))
    db.zatvor()
    await a.znova()
    expect(rozdiely(vidno, await pohlad(a.jadro))).toEqual([])
  })

  test('A6 „zmazať všetko“ v starej verzii nenechá ani to, čo pridala novšia', async () => {
    const a = await ucetSDatami()
    await poNovsejVerzii(a)
    const db = await pockaj(Databaza.otvor(a.idb))
    await db.zmazVsetko()
    db.zatvor()
    for (const [meno, o] of Object.entries((await vypisDatabazu(a.idb)).obchody)) expect(o.riadky, meno).toEqual([])
  })
})

describe('A7 plné úložisko', () => {
  test('A7 plné miesto pri prechode je chyba „plne“ alebo „ine“ a po uvoľnení miesta sa prechod dokončí', async () => {
    const a = await ucetSDatami()
    const vidno = await pohlad(a.jadro)
    await zatvor(a)
    await expect(pockaj(Databaza.otvor(a.idb, buducaVerzia(3).kroky))).rejects.toMatchObject({ name: 'ChybaJadra' })
    ;(await pockaj(Databaza.otvor(a.idb, buducaVerzia().kroky))).zatvor()
    await a.znova()
    expect(rozdiely(vidno, await pohlad(a.jadro))).toEqual([])
    expect((await polozky(sukromny(a))).map((x) => x.nazov).sort()).toEqual(['chlieb', 'mlieko'])
  })
})

test('A8 aktualizácia nikde nemaže úložisko', async () => {
  const { readFileSync } = await import('node:fs')
  const { join } = await import('node:path')
  const koren = join(import.meta.dirname, '../../..')
  const zdroje = [
    'app/src/lib/aktualizacia.ts', 'app/src/lib/miesto.ts', 'app/src/lib/pokoj.ts', 'app/src/platforma/web-verzia.ts', 'app/src/platforma/android-most.ts',
    'app/public/zachrana.js', 'app/zostavenie/sw.js', 'packages/jadro/src/otvor.ts',
    'src-tauri/gen/android/app/src/main/java/app/poznamkovnik/Aktualizacia.kt',
  ]
  for (const z of zdroje) expect(readFileSync(join(koren, z), 'utf8'), z).not.toMatch(/deleteDatabase|deleteObjectStore|zmazVsetko|zmazMiestne|vyprazdniUschovu|localStorage\.clear|clearApplicationUserData|deleteSharedPreferences/)
  // Krok schémy smie len pridávať.
  expect(KROKY.map(String).join('\n')).not.toMatch(/delete/)
})

