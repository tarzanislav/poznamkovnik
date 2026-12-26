// SPDX-License-Identifier: MPL-2.0
//
// Rozpočet medzi zariadeniami: S23, časť R2 a U6, R60 až R62 (docs/testy-jadra.md, 0013). Mená a sumy sú vymyslené.

import { dekodujObalku, naB64, naHex } from '@poznamkovnik/protokol'
import { describe, expect, test } from 'vitest'
import type { RozpocetJadra } from '../src/moduly/rozpocty'
import { opakovaniePlatby } from '../src/rozpocet'
import type { Novy, PravidelnaPlatba, Sledovane, Transakcia } from '../src/rozhranie'
import { kym, pockaj, posun, simulovanyCas } from './pomocky/cas'
import { SkusobnyPush } from './pomocky/push'
import { dveZariadenia, rodina, rodinny, sukromny } from './pomocky/scenare'
import { ServerVPamati } from './pomocky/server'
import { dokonciParovanie, sparuj, spojQr, stav, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const moj = (z: Zariadenie): RozpocetJadra => sukromny(z).rozpocty.rozpocet!
const spolocny = (z: Zariadenie): RozpocetJadra => rodinny(z).rozpocty.rozpocet!
const daj = <T>(s: Sledovane<T>): Promise<T> => pockaj(s.pripravene())
const vydavok = (datum: string, suma: number, navyse: Partial<Novy<Transakcia>> = {}): Novy<Transakcia> => ({ datum, suma, druh: 'vydavok', kategoria: 'potraviny', ...navyse })
const vMesiaci = async (r: RozpocetJadra, mesiac: string): Promise<readonly Transakcia[]> => [...(await daj(r.transakcie(`${mesiac}-01`, `${mesiac}-28`)))].sort((a, b) => a.suma - b.suma)
const vRozsahu = async (r: RozpocetJadra, od: string, po: string): Promise<readonly Transakcia[]> => [...(await daj(r.transakcie(od, po)))].sort((a, b) => a.suma - b.suma)
const sumy = (t: readonly Transakcia[]): number[] => t.map((x) => x.suma)
const najom = (dalsia: string): Novy<PravidelnaPlatba> => ({ nazov: 'Nájom', suma: 55_000, kategoria: 'byvanie', dalsia, opakovanie: opakovaniePlatby(1, dalsia) })
const druhy = (z: Zariadenie, priestor: string): string[] => [...(z.jadro.spravca.riadky.get(priestor)?.values() ?? [])].map((r) => r.druh).filter((d) => d.startsWith('rozpocet')).sort()

async function naraz(a: Zariadenie, b: Zariadenie, urob: () => Promise<unknown>): Promise<void> {
  a.vypniSiet()
  b.vypniSiet()
  await pockaj(urob())
  a.zapniSiet()
  b.zapniSiet()
  await posun(5000)
  await zosynchronizovane(a, b)
  const priestor = (rodinny(a) ?? sukromny(a)).kontext.id
  expect((await stav(a, { priestor })).text).toBe((await stav(b, { priestor })).text)
}

describe('rozpočet', () => {
  test('R60 prvý zápis na dvoch zariadeniach bez internetu: jeden rozpočet, obe sumy a zmeny po poliach', async () => {
    const { a, b } = await dveZariadenia()
    expect(await daj(sukromny(a).rozpocty.vsetky)).toMatchObject([{ id: moj(a).id, mena: 'EUR', zaciatok_mesiaca: 1, vytvorene: 0 }])
    let id = ''
    await naraz(a, b, async () => {
      await sukromny(a).rozpocty.uprav(moj(a).id, { mena: 'CZK' })
      id = (await moj(a).pridajTransakciu(vydavok('2026-12-22', 2340))).id
      await moj(b).pridajTransakciu(vydavok('2026-12-21', 1200, { poznamka: 'chlieb' }))
    })
    for (const z of [a, b]) {
      expect(sumy(await vMesiaci(moj(z), '2026-12'))).toEqual([1200, 2340])
      expect((await daj(moj(z).hlavicka))!).toEqual({ ...(await daj(moj(a).hlavicka))!, vytvorene: expect.any(Number) })
      expect(druhy(z, sukromny(z).kontext.id)).toEqual(['rozpocet', 'rozpocet-zaklad'])
    }
    await naraz(a, b, async () => {
      await moj(a).upravTransakciu(id, { poznamka: 'trh', druh: 'vratka' })
      await moj(b).upravTransakciu(id, { suma: 2500, kategoria: 'deti' })
      await moj(a).kategorie.uprav('potraviny', { limit: 40_000 })
      await moj(b).kategorie.pridaj({ nazov: 'Včely', druh: 'vydavok', limit: 100 })
    })
    for (const z of [a, b]) {
      expect((await vMesiaci(moj(z), '2026-12'))[1]).toMatchObject({ id, poznamka: 'trh', druh: 'vratka', suma: 2500, kategoria: 'deti' })
      const kategorie = await daj(moj(z).kategorie.vsetky)
      expect(kategorie.find((k) => k.id === 'potraviny')).toMatchObject({ nazov: '', druh: 'vydavok', limit: 40_000 })
      expect(kategorie.find((k) => k.nazov === 'Včely')).toMatchObject({ limit: 100 })
      expect(kategorie.find((k) => k.id === 'mzda')).toMatchObject({ druh: 'prijem' })
    }
  })

  test('S23 oprava dátumu cez prelom roka: v novom roku je, v starom ani v koši nie, Id ostáva', async () => {
    const { a, b } = await dveZariadenia()
    const { id } = await pockaj(moj(a).pridajTransakciu(vydavok('2026-12-31', 4200, { poznamka: 'ohňostroj' })))
    await zosynchronizovane(a, b)
    await pockaj(moj(b).upravTransakciu(id, { datum: '2027-01-01', suma: 4300 }))
    await zosynchronizovane(a, b)
    for (const z of [a, b]) {
      expect(await vRozsahu(moj(z), '2026-12-01', '2026-12-31')).toEqual([])
      expect(await vRozsahu(moj(z), '2027-01-01', '2027-01-31')).toMatchObject([{ id, datum: '2027-01-01', suma: 4300, poznamka: 'ohňostroj' }])
      expect(await vRozsahu(moj(z), '2026-12-15', '2027-01-14')).toHaveLength(1)
      expect(await daj(moj(z).kosTransakcii)).toEqual([])
    }
    // Aj s oneskoreným zmazaním na druhom zariadení a naspäť do starého roka.
    await naraz(a, b, async () => {
      await moj(a).upravTransakciu(id, { datum: '2026-12-30' })
      await moj(b).upravTransakciu(id, { poznamka: 'petardy' })
    })
    for (const z of [a, b]) expect(await vRozsahu(moj(z), '2026-12-01', '2027-01-31')).toHaveLength(1)
    await a.restart()
    expect(await vRozsahu(moj(a), '2026-12-01', '2026-12-31')).toMatchObject([{ id, datum: '2026-12-30' }])
  })

  test('S23 dvaja opravia ten istý dátum naraz: každý do iného roka, alebo jeden tam a späť; výdavok je všade raz', async () => {
    const { a, b } = await dveZariadenia()
    const { id } = await pockaj(moj(a).pridajTransakciu(vydavok('2026-12-31', 4200)))
    await zosynchronizovane(a, b)
    await naraz(a, b, async () => {
      await moj(a).upravTransakciu(id, { datum: '2027-01-01' })
      await posun(10)
      await moj(b).upravTransakciu(id, { datum: '2025-12-31' })
    })
    // Každý mesiac zvlášť, ako na obrazovke; platí neskoršia oprava.
    const kde = async (z: Zariadenie): Promise<number[]> => [(await vRozsahu(moj(z), '2027-01-01', '2027-01-31')).length, (await vRozsahu(moj(z), '2026-12-01', '2026-12-31')).length, (await vRozsahu(moj(z), '2025-12-01', '2025-12-31')).length]
    for (const z of [a, b]) expect(await kde(z)).toEqual([0, 0, 1])
    await naraz(a, b, async () => {
      await moj(a).upravTransakciu(id, { datum: '2026-05-05' })
      await moj(a).upravTransakciu(id, { datum: '2025-12-30' })
      await moj(b).upravTransakciu(id, { datum: '2026-06-06' })
    })
    for (const z of [a, b]) expect((await kde(z)).reduce((x, y) => x + y) + (await vRozsahu(moj(z), '2026-05-01', '2026-06-30')).length).toBe(1)
    await pockaj(moj(b).zmazTransakciu(id))
    await zosynchronizovane(a, b)
    for (const z of [a, b]) {
      expect(await vRozsahu(moj(z), '2025-01-01', '2027-12-31')).toEqual([])
      expect(await daj(moj(z).kosTransakcii)).toHaveLength(1)
    }
    await pockaj(moj(a).obnovTransakciu(id))
    await zosynchronizovane(a, b)
    for (const z of [a, b]) expect(await vRozsahu(moj(z), '2025-01-01', '2027-12-31')).toHaveLength(1)
  })

  test('R60 zmazanie, vrátenie a kôš z viacerých rokov; neplatný zápis sa odmietne a chyba neprezradí sumu', async () => {
    const { a, b } = await dveZariadenia()
    const r = moj(a)
    const [stara, nova] = [await pockaj(r.pridajTransakciu(vydavok('2024-03-05', 100))), await pockaj(r.pridajTransakciu(vydavok('2026-12-05', 200)))]
    await pockaj((await pockaj(r.zmazTransakciu(nova.id))).vrat())
    expect(sumy(await vMesiaci(r, '2026-12'))).toEqual([200])
    await pockaj(r.zmazTransakciu(stara.id))
    await pockaj(r.zmazTransakciu(nova.id))
    await zosynchronizovane(a, b)
    // Druhé zariadenie rok 2024 nikdy neotvorilo.
    expect(sumy([...(await daj(moj(b).kosTransakcii))].sort((x, y) => x.suma - y.suma))).toEqual([100, 200])
    await pockaj(moj(b).obnovTransakciu(stara.id))
    await zosynchronizovane(a, b)
    expect(sumy(await daj(r.kosTransakcii))).toEqual([200])
    expect(sumy(await vMesiaci(r, '2024-03'))).toEqual([100])
    for (const zle of [{ suma: 0 }, { suma: 12.5 }, { suma: -5 }, { suma: 1_000_000_001 }, { datum: '2026-02-30' }, { datum: '1999-12-31' }, { druh: 'dar' as never }, { mena: 'USD' as never }])
      await expect(pockaj(r.pridajTransakciu({ ...vydavok('2026-12-01', 777), ...zle })), JSON.stringify(zle)).rejects.toMatchObject({ kod: 'neplatne', message: expect.not.stringMatching(/\d/) })
    await expect(pockaj(r.kategorie.zmaz('ostatne'))).rejects.toMatchObject({ kod: 'neplatne' })
    await expect(pockaj(r.kategorie.uprav('potraviny', { limit: 0 }))).rejects.toMatchObject({ kod: 'neplatne' })
    await expect(pockaj(sukromny(a).rozpocty.uprav(r.id, { zaciatok_mesiaca: 29 }))).rejects.toMatchObject({ kod: 'neplatne' })
    await expect(pockaj(r.pravidelne.pridaj({ ...najom('2027-01-05'), opakovanie: 'FREQ=WEEKLY' }))).rejects.toMatchObject({ kod: 'neplatne' })
    await expect(pockaj(r.upravTransakciu('nie-je', { suma: 5 }))).rejects.toMatchObject({ kod: 'nenajdene' })
  })

  test('R60 neznáme polia, druh aj platba z novšej verzie ostanú a nič nezhodia', async () => {
    const { a, b } = await dveZariadenia()
    const t = await pockaj(moj(a).pridajTransakciu(vydavok('2026-12-05', 200)))
    const cudzia = await pockaj(moj(a).pridajTransakciu(vydavok('2026-12-06', 300)))
    const p = await pockaj(moj(a).pravidelne.pridaj(najom('2027-01-05')))
    const { spravca } = a.jadro
    const riadok = [...spravca.riadky.get(sukromny(a).kontext.id)!.values()].find((r) => r.druh === 'rozpocet')!
    await pockaj(spravca.pouzi({ priestor: riadok.priestor, dok: riadok.dok, okruh: 0, druh: 'rozpocet' }, (d) => spravca.zmen(d, 'skuska', (doc) => {
      doc.getMap('transakcie').ensureMergeableMap(t.id).set('blocek', 'ostane')
      doc.getMap('transakcie').ensureMergeableMap(cudzia.id).set('druh', 'prevod')
    })))
    await pockaj(spravca.pouzi(moj(a).pravidelne.kam, (d) => spravca.zmen(d, 'skuska', (doc) => doc.getMap('pravidelne').ensureMergeableMap(p.id).set('opakovanie', 'FREQ=MONTHLY;BYDAY=1MO'))))
    await zosynchronizovane(a, b)
    await pockaj(moj(b).upravTransakciu(t.id, { suma: 250 }))
    await expect(pockaj(moj(b).zaplat(p.id))).rejects.toMatchObject({ kod: 'len_na_citanie' })
    await zosynchronizovane(a, b)
    // Druh, ktorému táto verzia nerozumie, sa neráta: nevie, či peniaze pribudli, alebo ubudli.
    expect(sumy(await vMesiaci(moj(b), '2026-12'))).toEqual([250])
    expect((await stav(a, { priestor: sukromny(a).kontext.id })).text).toMatch(/ostane[\s\S]*prevod|prevod[\s\S]*ostane/)
  })
})

describe('pravidelná platba', () => {
  test('R61 „Zaplatené“ od oboch naraz je jeden výdavok ku dňu splatnosti; vrátenie, ďalší mesiac, zmena dátumu', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const { id } = await pockaj(spolocny(a).pravidelne.pridaj(najom('2026-12-31')))
    await zosynchronizovane(a, b)
    const dalsia = async (z: Zariadenie): Promise<string> => (await daj(spolocny(z).pravidelne.vsetky)).find((p) => p.id === id)!.dalsia
    await naraz(a, b, () => Promise.all([spolocny(a).zaplat(id), spolocny(b).zaplat(id)]))
    for (const z of [a, b]) {
      expect(await vRozsahu(spolocny(z), '2026-12-01', '2026-12-31')).toMatchObject([{ datum: '2026-12-31', suma: 55_000, kategoria: 'byvanie', poznamka: 'Nájom', pravidelna: id }])
      expect(await dalsia(z)).toBe('2027-01-31')
    }
    // Jeden zaplatí jeden mesiac, druhý bez internetu dva; platí ďalší z nich a mesiac nie je dvakrát.
    await naraz(a, b, async () => {
      await spolocny(a).zaplat(id)
      await spolocny(b).zaplat(id)
      await spolocny(b).zaplat(id)
    })
    for (const z of [a, b]) {
      expect(await dalsia(z)).toBe('2027-03-31')
      expect((await vRozsahu(spolocny(z), '2027-01-01', '2027-12-31')).map((t) => t.datum).sort()).toEqual(['2027-01-31', '2027-02-28'])
    }
    const v = await pockaj(spolocny(a).zaplat(id))
    expect(await dalsia(a)).toBe('2027-04-30')
    await pockaj(v.vrat())
    expect([await dalsia(a), (await vRozsahu(spolocny(a), '2027-03-01', '2027-03-31')).length]).toEqual(['2027-03-31', 0])
    await pockaj(spolocny(a).pravidelne.uprav(id, { dalsia: '2027-02-10', opakovanie: opakovaniePlatby(1, '2027-02-10') }))
    await zosynchronizovane(a, b)
    expect(await dalsia(b)).toBe('2027-02-10')
    await pockaj(spolocny(b).zaplat(id))
    await zosynchronizovane(a, b)
    expect(await dalsia(a)).toBe('2027-03-10')
  })

  test('R61 plán zariadenia: platba, limit z tohto mesiaca, vypnutý modul, zmazaná platba', async () => {
    const { a, b } = await dveZariadenia()
    const plan = async (z: Zariadenie): Promise<string[]> => {
      await posun(200)
      return (await daj(z.jadro.upozornenia.plan)).filter((u) => u.druh === 'platba' || u.druh === 'limit').map((u) => u.kluc.split('|').slice(1).join(' '))
    }
    const { id } = await pockaj(moj(a).pravidelne.pridaj(najom('2026-12-31')))
    await pockaj(moj(a).kategorie.uprav('potraviny', { limit: 10_000 }))
    await pockaj(moj(a).pridajTransakciu(vydavok('2026-11-30', 90_000)))
    expect(await plan(a)).toEqual(['2026-12-31 3'])
    await pockaj(moj(a).pridajTransakciu(vydavok('2026-12-05', 8_500)))
    expect(await plan(a)).toEqual(['2026-12-01 80', '2026-12-31 3'])
    await pockaj(a.jadro.upozornenia.zaznelo((await daj(a.jadro.upozornenia.plan))[0]!.kluce))
    await pockaj(moj(a).pridajTransakciu(vydavok('2026-12-06', 100)))
    expect(await plan(a)).toEqual(['2026-12-31 3'])
    await zosynchronizovane(a, b)
    expect(await plan(b)).toEqual(['2026-12-01 80', '2026-12-31 3'])
    await pockaj(a.jadro.nastavenia.nastavModul('rozpocet', false))
    expect(await plan(a)).toEqual([])
    await pockaj(a.jadro.nastavenia.nastavModul('rozpocet', true))
    await pockaj(moj(a).pravidelne.zmaz(id))
    expect(await plan(a)).toEqual([])
  })

  test('R39 (časť) R61 platba z počítača: zavretý telefón upozorní, server nevidí názov, sumu ani kategóriu', async () => {
    const s = new ServerVPamati()
    s.dorucuje = true
    const [a, b] = [new Zariadenie('A', s), new Zariadenie('B', s)]
    await a.novyUcet('Mama')
    await zosynchronizovane(a)
    await sparuj(a, b)
    await zosynchronizovane(a, b)
    const pb = new SkusobnyPush('mozno').pripoj(b)
    new SkusobnyPush('mozno').pripoj(a)
    await posun(500)
    await pockaj(b.jadro.upozornenia.dorucovanie.zapni())
    await zosynchronizovane(a, b)
    await pockaj(b.jadro.zatvor())
    const { id } = await pockaj(moj(a).pravidelne.pridaj({ ...najom('2026-12-31'), nazov: 'KANARIK-nájom', suma: 9_137_731 }))
    await pockaj(moj(a).pridajTransakciu(vydavok('2026-12-05', 9_137_731, { poznamka: 'KANARIK-poznámka' })))
    const zoznam = () => s.priestor(sukromny(a).kontext.id).budiky.get(b.jadro.toto.kluce.id)
    await kym(() => (zoznam()?.zoznam.length ?? 0) >= 1, 'balík pre telefón')
    const prvy = await pb.otvor({ adresa: zoznam()!.adresa, balik: zoznam()!.zoznam[0]!.balik })
    expect(prvy.navigate.split('#')[1]).toBe(`/rozpocet/platby/${id}`)
    expect(JSON.stringify(prvy)).not.toContain('9137731')
    const rec = (x: Uint8Array): string => Array.from(x, (c) => String.fromCharCode(c)).join('')
    const videl = [...s.ramce.map((r) => (typeof r.data === 'string' ? r.data : rec(r.data as Uint8Array))), ...zoznam()!.zoznam.map((x) => rec(x.balik))].join('\n')
    expect(videl).toContain(zoznam()!.adresa)
    for (const x of ['KANARIK', '9137731', 'potraviny', 'rozpocet', 'byvanie']) expect(videl.includes(x), x).toBe(false)
  })
})

describe('rodina a presuny', () => {
  test('R2 (časť) dieťa a spoločné zariadenie z rozpočtu dospelých nemajú nič; nový dospelý vidí všetko', async () => {
    const { s, a, b, d, t, r } = await rodina({ b: 'dospely', d: 'dieta', t: 'zariadenie' })
    await pockaj(spolocny(a).pridajTransakciu(vydavok('2026-12-05', 9_137_731, { poznamka: 'prekvapenie' })))
    await pockaj(spolocny(b).pravidelne.pridaj(najom('2026-12-31')))
    await zosynchronizovane(a, b, d, t)
    expect(await vMesiaci(spolocny(b), '2026-12')).toMatchObject([{ suma: 9_137_731, okruh: 'dospeli', vytvoril: a.jadro.toto.ucet.idClena }])
    const tajne = a.jadro.zlozkaRodiny!.stav!.okruh(1)!
    const hladane = ['prekvapenie', '9137731', 'Nájom', naB64(tajne.semienko), naHex(tajne.semienko)]
    for (const z of [d, t]) {
      const { rozpocty } = rodinny(z)
      expect([await daj(rozpocty.vsetky), await daj(rozpocty.platby), await daj(rozpocty.limity), rozpocty.rozpocet]).toEqual([[], [], [], undefined])
      expect(() => rozpocty.otvor(spolocny(a).id)).toThrow(expect.objectContaining({ kod: 'nenajdene' }))
      expect(druhy(z, r)).toEqual([])
      const obchody = ['zmeny', 'snimky', 'miestne', 'dokumenty', 'odlozene'] as const
      const ulozisko = JSON.stringify(await z.jadro.spravca.db.citaj(obchody, (x) => Promise.all(obchody.map((o) => x.vsetky(o)))), (_, h: unknown) => (h instanceof Uint8Array ? `${naHex(h)} ${naB64(h)} ${new TextDecoder().decode(h)}` : h))
      for (const h of hladane) expect(ulozisko.includes(h), h).toBe(false)
    }
    // Všetko, čo server o rozpočte má, je v okruhu dospelých.
    const [vsetci, dospeli] = s.priestor(r).rady
    const ids = new Set([...a.jadro.spravca.riadky.get(r)!.values()].filter((x) => x.druh.startsWith('rozpocet')).map((x) => x.dok))
    expect([ids.size, vsetci.filter((x) => ids.has(x.dok)).length, dospeli.filter((x) => ids.has(x.dok)).length > 0]).toEqual([2, 0, true])
    expect(dospeli.filter((x) => ids.has(x.dok)).every((x) => dekodujObalku(x.bajty).okruh === 1)).toBe(true)

    await pockaj(a.jadro.rodina.zmenRolu(d.jadro.toto.ucet.idClena, 'dospely'))
    await zosynchronizovane(a, b, d, t)
    await kym(async () => (await daj(rodinny(d).rozpocty.platby)).length === 1, 'platby po povýšení')
    expect(sumy(await vMesiaci(spolocny(d), '2026-12'))).toEqual([9_137_731])
    await pockaj(a.jadro.rodina.zmenRolu(d.jadro.toto.ucet.idClena, 'dieta'))
    await zosynchronizovane(a, b, d, t)
    await kym(async () => (await daj(rodinny(d).rozpocty.platby)).length === 0, 'platby po znížení')
    expect([await daj(rodinny(d).rozpocty.vsetky), rodinny(d).rozpocty.rozpocet]).toEqual([[], undefined])
  })

  test('R62 presun jedného výdavku a celého rozpočtu do spoločného: nič sa nestratí ani nezdvojí, v súkromnom neostane', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const [m, sp] = [moj(a), spolocny(a)]
    const rodinnyId = rodinny(a).kontext.id
    const vcely = await pockaj(m.kategorie.pridaj({ nazov: 'Včely', druh: 'vydavok', limit: 500 }))
    const jeden = await pockaj(m.pridajTransakciu(vydavok('2026-12-05', 100, { kategoria: vcely.id })))
    await pockaj(m.presunTransakciu(jeden.id, rodinnyId))
    expect(await vMesiaci(m, '2026-12')).toEqual([])
    expect(await vMesiaci(sp, '2026-12')).toMatchObject([{ id: jeden.id, suma: 100, kategoria: vcely.id, okruh: 'dospeli' }])
    expect((await daj(sp.kategorie.vsetky)).find((k) => k.id === vcely.id)).toMatchObject({ nazov: 'Včely' })

    await pockaj(m.kategorie.uprav('potraviny', { limit: 40_000 }))
    await pockaj(sp.kategorie.uprav('doprava', { limit: 5000 }))
    for (const [d, x] of [['2025-06-01', 200], ['2026-12-06', 300]] as const) await pockaj(m.pridajTransakciu(vydavok(d, x)))
    const platba = await pockaj(m.pravidelne.pridaj(najom('2026-12-31')))
    expect(await pockaj(sukromny(a).rozpocty.presun(m.id, { priestor: rodinnyId }))).toBe(sp.id)
    await zosynchronizovane(a, b)
    for (const z of [a, b]) {
      expect(sumy(await vRozsahu(spolocny(z), '2025-01-01', '2026-12-31'))).toEqual([100, 200, 300])
      expect((await daj(spolocny(z).pravidelne.vsetky)).map((p) => p.id)).toEqual([platba.id])
      expect((await daj(spolocny(z).kategorie.vsetky)).filter((k) => k.limit !== undefined).map((k) => [k.id, k.limit]).sort()).toEqual([['doprava', 5000], ['potraviny', 40_000]])
    }
    expect([await vRozsahu(m, '2025-01-01', '2026-12-31'), await daj(m.pravidelne.vsetky), await daj(m.kosTransakcii), (await daj(m.kategorie.vsetky)).filter((k) => k.limit !== undefined || k.nazov !== '')]).toEqual([[], [], [], []])
    // Čo príde naspäť, je zasa celé.
    await pockaj(sp.presunTransakciu(jeden.id, sukromny(a).kontext.id))
    expect([sumy(await vMesiaci(m, '2026-12')), sumy(await vMesiaci(sp, '2026-12'))]).toEqual([[100], [300]])
    // Dieťa ani cudzí priestor nie je cieľ.
    await expect(pockaj(m.presunTransakciu(jeden.id, 'x'))).rejects.toMatchObject({ kod: 'bez_prava' })
  })

  test('U6 (časť) R62 záloha a spojenie účtov: rovnaké sumy, druhý dovoz nič, iná mena sa do súčtu neprimieša', async () => {
    const { s, a, b } = await dveZariadenia()
    const naplnene = async (z: Zariadenie, mena: 'EUR' | 'CZK', suma: number): Promise<void> => {
      await pockaj(sukromny(z).rozpocty.uprav(moj(z).id, { mena, zaciatok_mesiaca: 10 }))
      await pockaj(moj(z).pridajTransakciu(vydavok('2026-12-05', suma, { platil: z.jadro.toto.ucet.idClena })))
      await pockaj(moj(z).pridajTransakciu(vydavok('2025-12-05', suma + 1)))
      await pockaj(moj(z).pravidelne.pridaj(najom('2026-12-31')))
      await pockaj(moj(z).kategorie.uprav('potraviny', { limit: 40_000 }))
      await pockaj(moj(z).kategorie.pridaj({ nazov: `Vlastná ${mena}`, druh: 'vydavok' }))
    }
    await naplnene(a, 'EUR', 100)
    const zip = await pockaj(a.jadro.zaloha.exportuj())
    const vidno = async (z: Zariadenie): Promise<unknown> => {
      const bez = (x: readonly object[]): object[] => x.map((y) => ({ ...y, vytvorene: 0, upravene: 0, vytvoril: '', priestor: '' }))
      return [(await daj(moj(z).hlavicka))!.zaciatok_mesiaca, bez(await vRozsahu(moj(z), '2025-01-01', '2026-12-31')), bez(await daj(moj(z).pravidelne.vsetky)), bez((await daj(moj(z).kategorie.vsetky)).filter((k) => k.nazov !== '' || k.limit !== undefined))]
    }
    const iny = new Zariadenie('C', new ServerVPamati())
    await iny.novyUcet('Niekto')
    expect(await pockaj(iny.jadro.zaloha.importuj(zip))).toMatchObject({ pridane: 6, chyby: [] })
    expect(await vidno(iny)).toEqual(await vidno(a))
    expect(await pockaj(iny.jadro.zaloha.importuj(zip))).toMatchObject({ pridane: 0, chyby: [] })

    const pc = new Zariadenie('PC', s)
    await pc.novyUcet('PC')
    await naplnene(pc, 'CZK', 900)
    await zosynchronizovane(a, b, pc)
    const { odovzdava, prijima, dokoncene } = await spojQr(a, pc.jadro.ucet.pripojInam(), 'zariadenie', { kto: 'moje' })
    await dokonciParovanie(odovzdava, prijima)
    await pockaj(dokoncene)
    await pc.znova()
    await zosynchronizovane(a, b, pc)
    for (const z of [a, pc]) {
      expect((await vRozsahu(moj(z), '2025-01-01', '2026-12-31')).map((t) => [t.suma, t.mena])).toEqual([[100, undefined], [101, undefined], [900, 'CZK'], [901, 'CZK']])
      expect((await daj(moj(z).kategorie.vsetky)).find((k) => k.id === 'potraviny')!.limit).toBe(40_000)
      expect((await vRozsahu(moj(z), '2025-01-01', '2026-12-31'))[2]!.platil).toBe(a.jadro.toto.ucet.idClena)
      expect((await daj(moj(z).pravidelne.vsetky)).map((p) => p.mena).sort()).toEqual(['CZK', undefined])
      expect((await daj(moj(z).kategorie.vsetky)).filter((k) => k.nazov !== '').map((k) => k.nazov).sort()).toEqual(['Vlastná CZK', 'Vlastná EUR'])
      expect((await daj(moj(z).hlavicka))!.mena).toBe('EUR')
    }

    // Kto v cieľovom účte rozpočet nemal, tomu platí mena toho, ktorý prišiel, a všetko sa ráta.
    const [cisty, tablet] = [new Zariadenie('Čistý', s), new Zariadenie('Tablet', s)]
    await cisty.novyUcet('Čistý')
    await tablet.novyUcet('Tablet')
    await naplnene(tablet, 'CZK', 500)
    await zosynchronizovane(cisty, tablet)
    const druhe = await spojQr(cisty, tablet.jadro.ucet.pripojInam(), 'zariadenie', { kto: 'moje' })
    await dokonciParovanie(druhe.odovzdava, druhe.prijima)
    await pockaj(druhe.dokoncene)
    await tablet.znova()
    await zosynchronizovane(cisty, tablet)
    for (const z of [cisty, tablet]) {
      expect((await daj(moj(z).hlavicka))!).toMatchObject({ mena: 'CZK', zaciatok_mesiaca: 10 })
      expect(sumy(await vRozsahu(moj(z), '2025-01-01', '2026-12-31'))).toEqual([500, 501])
    }
  })

  test('R62 odchod z rodiny s kópiou si rozpočet dospelých nenesie, svoj ostáva', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    await pockaj(spolocny(b).pridajTransakciu(vydavok('2026-12-05', 100)))
    await pockaj(moj(b).pridajTransakciu(vydavok('2026-12-06', 200)))
    await zosynchronizovane(a, b)
    await pockaj(b.jadro.rodina.opusti({ kopia: true }))
    await posun(3000)
    expect(sumy(await vMesiaci(moj(b), '2026-12'))).toEqual([200])
    expect(sumy(await vMesiaci(spolocny(a), '2026-12'))).toEqual([100])
  })
})
