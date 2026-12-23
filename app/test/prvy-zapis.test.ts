// SPDX-License-Identifier: MPL-2.0
// Text z prvého otvorenia (lib/prvy-zapis.ts). To isté v skutočnej aplikácii skúša skusky/skusky.py (časť u).
import type { Jadro } from '@poznamkovnik/jadro'
import { IDBFactory } from 'fake-indexeddb'
import { expect, test, vi } from 'vitest'
import { NastaveniaZariadenia } from '../../packages/jadro/src/moduly/nastavenia-zariadenia'
import { Databaza } from '../../packages/jadro/src/ulozisko/databaza'
import aplikacia from '../src/App.svelte?raw'
import { KLUC_PRVEHO, KLUC_ZAPISU, presunDoZapisu } from '../src/lib/prvy-zapis'

test('U26 text z prvého zápisu je medzi rozpísanými skôr, než sa ukáže okno; neúspech nič nestratí a otvoreniu nebráni', async () => {
  const idb = new IDBFactory()
  let db!: Databaza
  let nastavenia!: NastaveniaZariadenia
  const otvor = async () => {
    db = await Databaza.otvor(idb)
    nastavenia = new NastaveniaZariadenia(db)
  }
  const presun = () => presunDoZapisu({ nastavenia } as unknown as Jadro)
  const texty = async () => [await nastavenia.zariadenie(KLUC_PRVEHO, '').pripravene(), await nastavenia.zariadenie(KLUC_ZAPISU, '').pripravene()]
  await otvor()
  expect(await presun(), 'bežné otvorenie: niet čo presúvať').toBe(false)
  await nastavenia.nastavZariadenie(KLUC_PRVEHO, 'Zavolať lekárovi')
  await nastavenia.nastavZariadenie(KLUC_ZAPISU, 'Lístky')

  // Zlyhá prvý alebo druhý zápis; po novom otvorení je text stále v zariadení a presun sa dokončí bez zdvojenia.
  for (const zlyha of [1, 2]) {
    let zapisov = 0
    const { zapis } = db
    vi.spyOn(db, 'zapis').mockImplementation((...x: Parameters<typeof zapis>) => (++zapisov === zlyha ? Promise.reject(new Error('plné')) : zapis.apply(db, x)) as never)
    await expect(presun()).rejects.toThrow('plné')
    db.zatvor()
    await otvor()
    expect((await texty()).join('\n')).toContain('Zavolať lekárovi')
  }
  expect(await presun()).toBe(true)
  expect(await texty()).toEqual(['', 'Lístky\nZavolať lekárovi'])
  db.zatvor()

  // Okno Rýchly zápis si rozpísané číta pri svojom vzniku a potom ho prepisuje, preto rozhoduje poradie v App.svelte.
  const pripravene = aplikacia.slice(aplikacia.indexOf('async function pripravene('))
  const poradie = ['presunDoZapisu(jadro).catch(', 'if (await presun)', "stav = { stav: 'pripravene', jadro }"].map((x) => pripravene.indexOf(x))
  expect(poradie).not.toContain(-1)
  expect(poradie).toEqual([...poradie].sort((x, y) => x - y))
})
