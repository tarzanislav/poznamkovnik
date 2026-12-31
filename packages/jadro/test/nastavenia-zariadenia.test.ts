// SPDX-License-Identifier: MPL-2.0
import { IDBFactory } from 'fake-indexeddb'
import { describe, expect, it } from 'vitest'
import { NastaveniaZariadenia } from '../src/moduly/nastavenia-zariadenia'
import { Databaza } from '../src/ulozisko/databaza'

describe('nastavenia zariadenia', () => {
  it('U29 rýchle ťuknutia za sebou: každé počíta z predošlého a nič sa nestratí', async () => {
    const idb = new IDBFactory()
    const db = await Databaza.otvor(idb)
    const n = new NastaveniaZariadenia(db)
    const poradie = n.zariadenie<readonly string[]>('m0.lista', ['a', 'b', 'c', 'd'])
    await poradie.pripravene()
    const vyssie = (co: string) => {
      const teraz = [...poradie.hodnota()]
      const i = teraz.indexOf(co)
      return n.nastavZariadenie('m0.lista', [...teraz.slice(0, i - 1), co, teraz[i - 1]!, ...teraz.slice(i + 1)])
    }
    await Promise.all([vyssie('d'), vyssie('d'), vyssie('d')])
    expect(poradie.hodnota()).toEqual(['d', 'a', 'b', 'c'])
    db.zatvor()
    const znova = new NastaveniaZariadenia(await Databaza.otvor(idb))
    expect(await znova.zariadenie('m0.lista', []).pripravene()).toEqual(['d', 'a', 'b', 'c'])
  })

  it('U29 keď sa zápis nepodarí, vráti sa predošlá hodnota; novšiu zmenu neprepíše', async () => {
    const db = await Databaza.otvor(new IDBFactory())
    let pokazene = false
    const n = new NastaveniaZariadenia({ citaj: db.citaj.bind(db), zapis: (...co: Parameters<Databaza['zapis']>) => (pokazene ? Promise.reject(new Error('plné')) : db.zapis(...co)) } as Databaza)
    const h = n.zariadenie('m0.skuska', 'nič')
    await n.nastavZariadenie('m0.skuska', 'prvá')
    pokazene = true
    await expect(n.nastavZariadenie('m0.skuska', 'druhá')).rejects.toThrow('plné')
    expect(h.hodnota()).toBe('prvá')
    const tretia = expect(n.nastavZariadenie('m0.skuska', 'tretia')).rejects.toThrow('plné')
    pokazene = false
    await n.nastavZariadenie('m0.skuska', 'štvrtá')
    await tretia
    expect(h.hodnota()).toBe('štvrtá')
  })

  it('U29 keď sa uložené nedá prečítať, kto podľa neho zapisuje, dostane chybu a nie prázdno', async () => {
    const idb = new IDBFactory()
    const stara = await Databaza.otvor(idb)
    await new NastaveniaZariadenia(stara).nastavZariadenie('m12.subory', { a: ['súbor'] })
    let pokazene = true
    const n = new NastaveniaZariadenia({ zapis: stara.zapis.bind(stara), citaj: (...co: Parameters<Databaza['citaj']>) => (pokazene ? Promise.reject(new Error('disk')) : stara.citaj(...co)) } as Databaza)
    expect(await n.zariadenie('m12.subory', {}).pripravene()).toEqual({})
    await expect(n.nacitajZariadenie('m12.subory', {})).rejects.toThrow('disk')
    pokazene = false
    expect(await n.nacitajZariadenie('m12.subory', {})).toEqual({ a: ['súbor'] })
    expect(n.zariadenie('m12.subory', {}).hodnota()).toEqual({ a: ['súbor'] })
    expect(await n.nacitajZariadenie('m0.nove', 5)).toBe(5)
  })
})
