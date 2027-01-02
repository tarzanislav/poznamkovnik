// SPDX-License-Identifier: MPL-2.0
// Čo si Oddych pamätá v zariadení, sa nesmie prepísať skôr, než sa prečíta, ani keď sa prečítať nedá.
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NastaveniaZariadenia } from '../../packages/jadro/src/moduly/nastavenia-zariadenia'
import { Databaza } from '../../packages/jadro/src/ulozisko/databaza'

let db: Databaza
let nastavenia: NastaveniaZariadenia
/** Čítanie čaká, kým ho test nepustí. */
let brana: Promise<void>
let pusti: () => void
let pokazene: boolean
const chyby: string[] = []

const noveZariadenie = () => {
  nastavenia = new NastaveniaZariadenia({
    zapis: db.zapis.bind(db),
    citaj: async (...co: Parameters<Databaza['citaj']>) => {
      await brana
      if (pokazene) throw new Error('disk')
      return db.citaj(...co)
    },
  } as Databaza)
}
const zavriBranu = () => (brana = new Promise((s) => (pusti = s)))
/** Čo je naozaj v zariadení, čítané mimo aplikácie. */
const naDisku = async (kluc: string): Promise<unknown> => new NastaveniaZariadenia(db).nacitajZariadenie<unknown>(kluc, null)
const predtym = (kluc: string, x: unknown) => new NastaveniaZariadenia(db).nastavZariadenie(kluc, x)
const chvilu = (ms = 30) => new Promise((s) => setTimeout(s, ms))

vi.mock('../src/lib/app.svelte', () => ({ jadro: () => ({ nastavenia }) }))
vi.mock('../src/platforma', () => ({ platforma: {} }))
vi.mock('../src/lib/toasty.svelte', () => ({ oznam: () => {}, oznamChybu: () => chyby.push('chyba') }))

beforeEach(async () => {
  vi.resetModules()
  db = await Databaza.otvor(new IDBFactory())
  brana = Promise.resolve()
  pokazene = false
  chyby.length = 0
  noveZariadenie()
})

describe('zbierka objavov', () => {
  it('objav pred dočítaním zbierky neprepíše, čo už bolo objavené', async () => {
    await predtym('m17.objavy', { ornitolog: ['drozd', 'sojka'], rastliny: ['mak'] })
    zavriBranu()
    const { pripravZbierku, zbierka } = await import('../src/moduly/hry/objavy/zbierka.svelte')
    const hotovo = pripravZbierku()
    expect(zbierka.objav('ornitolog', 'straka')).toBe(true)
    expect(zbierka.objavene('ornitolog')).toEqual(['straka'])
    pusti()
    await hotovo
    await chvilu()
    expect(zbierka.objavene('ornitolog')).toEqual(['drozd', 'sojka', 'straka'])
    expect(await naDisku('m17.objavy')).toEqual({ ornitolog: ['drozd', 'sojka', 'straka'], rastliny: ['mak'] })
  })
  it('keď sa zbierka nedá prečítať, nič sa neprepíše a ďalší objav zapíše aj ten predošlý', async () => {
    await predtym('m17.objavy', { ornitolog: ['drozd'] })
    pokazene = true
    const { pripravZbierku, zbierka } = await import('../src/moduly/hry/objavy/zbierka.svelte')
    await pripravZbierku()
    zbierka.objav('ornitolog', 'straka')
    await chvilu(1700)
    expect(await naDisku('m17.objavy')).toEqual({ ornitolog: ['drozd'] })
    pokazene = false
    zbierka.objav('ornitolog', 'sojka')
    await chvilu()
    expect(await naDisku('m17.objavy')).toEqual({ ornitolog: ['drozd', 'straka', 'sojka'] })
  })
})

describe('postup úloh', () => {
  it('Historik: kolo dohrané pred dočítaním sa spojí s uloženým a lepší výsledok ostane', async () => {
    zavriBranu()
    const { postup } = await import('../src/moduly/hry/historik/postup.svelte')
    const { KOLA } = await import('../src/moduly/hry/historik/logika')
    const [prve, druhe] = [KOLA[0]!.id, KOLA[1]!.id]
    await predtym('m17.historik', { kola: { [prve]: 3 }, rekord: 12, vyjavy: [] })
    const hotovo = postup.priprav()
    postup.kolo(prve, 1)
    postup.kolo(druhe, 2)
    postup.bezKonca(5)
    pusti()
    await hotovo
    await chvilu()
    expect(await naDisku('m17.historik')).toEqual({ kola: { [prve]: 3, [druhe]: 2 }, rekord: 12, vyjavy: [] })
  })
  it('zápis po dočítaní ide hneď, aby ho telefón stihol aj pri odchode', async () => {
    const { uklad } = await import('../src/moduly/hry/ulozene')
    const prijate: unknown[] = []
    const u = uklad('m17.skuska', (x) => prijate.push(x))
    await u.nacitaj()
    const zapis = vi.spyOn(nastavenia, 'nastavZariadenie')
    void u.uloz(() => ['a'])
    expect(zapis).toHaveBeenCalledWith('m17.skuska', ['a'])
    await u.nacitaj()
    expect(prijate).toEqual([null])
  })
})

describe('kresby a stavby', () => {
  it('zmena pred dočítaním počká a zapíše až spojený stav', async () => {
    await predtym('m17.mandala', { tahy: 5 })
    zavriBranu()
    const { nacitaj, ukladac } = await import('../src/moduly/hry/tvorive/ulozenie')
    let kresba: unknown = { tahy: 0 }
    void nacitaj('mandala').then((x) => (kresba = x))
    const u = ukladac('mandala')
    u.zmena(() => kresba)
    u.hned()
    await chvilu()
    pusti()
    await chvilu()
    expect(await naDisku('m17.mandala')).toEqual({ tahy: 5 })
  })
  it('keď sa uložená kresba nedala prečítať, nová ju neprepíše a človek sa to dozvie raz', async () => {
    await predtym('m17.mandala', { tahy: 5 })
    pokazene = true
    const { nacitaj, ukladac } = await import('../src/moduly/hry/tvorive/ulozenie')
    expect(await nacitaj('mandala')).toBeNull()
    pokazene = false
    const u = ukladac('mandala')
    for (const tahy of [1, 2]) {
      u.zmena(() => ({ tahy }))
      u.hned()
      await chvilu()
    }
    expect(await naDisku('m17.mandala')).toEqual({ tahy: 5 })
    expect(chyby).toHaveLength(1)
  })
  it('keď po nevydarenom čítaní nič uložené nie je, zapisuje sa ďalej', async () => {
    pokazene = true
    const { nacitaj, ukladac } = await import('../src/moduly/hry/tvorive/ulozenie')
    await nacitaj('mandala')
    pokazene = false
    const u = ukladac('mandala')
    u.zmena(() => ({ tahy: 1 }))
    u.hned()
    await chvilu()
    expect(await naDisku('m17.mandala')).toEqual({ tahy: 1 })
    expect(chyby).toEqual([])
  })
})

describe('záznamy hier', () => {
  const hra = { id: 'had', vysledok: 'body', obtaznosti: ['lahka'] } as unknown as Parameters<typeof import('../src/moduly/hry/zaznam').nacitajZaznam>[0]
  it('po nevydarenom čítaní ostanú najlepšie výsledky', async () => {
    await predtym('m17.had', { obtaznost: 'lahka', najlepsie: { lahka: 90, tazka: 40 } })
    pokazene = true
    const { nacitajZaznam, ulozZaznam } = await import('../src/moduly/hry/zaznam')
    expect(await nacitajZaznam(hra)).toEqual({})
    pokazene = false
    await ulozZaznam(hra, { obtaznost: 'lahka', najlepsie: { lahka: 30 } })
    await ulozZaznam(hra, { obtaznost: 'lahka', najlepsie: { lahka: 95 } })
    expect(await naDisku('m17.had')).toMatchObject({ najlepsie: { lahka: 95, tazka: 40 } })
  })
  it('zoznam naposledy otvorených sa po nevydarenom čítaní neprepíše', async () => {
    await predtym('m17.naposledy', ['sach', 'had'])
    pokazene = true
    const { zapisOtvorenie } = await import('../src/moduly/hry/naposledy')
    await zapisOtvorenie('mlyn')
    expect(await naDisku('m17.naposledy')).toEqual(['sach', 'had'])
  })
})
