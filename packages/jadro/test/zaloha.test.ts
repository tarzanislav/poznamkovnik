// SPDX-License-Identifier: MPL-2.0
import { naB64, naHex } from '@poznamkovnik/protokol'
import { expect, test } from 'vitest'
import { rozbalZip } from '../src/zip'
import { pockaj, simulovanyCas } from './pomocky/cas'
import { nazvy, polozky, rodina, rodinny, sukromny } from './pomocky/scenare'
import { ServerVPamati } from './pomocky/server'
import { Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const jpeg = Uint8Array.from({ length: 900 }, (_, i) => (i === 0 ? 0xff : i === 1 ? 0xd8 : (i * 37) & 255))

// Zdravie, recepty a ostatné druhy prídu neskôr; `automatickaZaloha()` je zatiaľ to isté čo export.
test('U6 (časť) export a import všetkého, čo v prvej verzii je', async () => {
  const { a, b, s } = await rodina({ b: 'dospely' })
  const [doma, spolu] = [sukromny(a), rodinny(a)]
  const zosit = await pockaj(doma.poznamky.zosity.pridaj({ nazov: 'Výlety', poradie: 'k', farba: 3 }))
  const stitok = await pockaj(doma.poznamky.stitky.pridaj({ nazov: 'leto' }))
  const n = await pockaj(doma.poznamky.vytvor({ nazov: 'Čo zbaliť?', text: 'stan\nspacák', zosit: zosit.id, stitky: [stitok.id], farba: 2 }))
  await pockaj(doma.poznamky.uprav(n.id, { pripnuta: true }))
  await pockaj(a.jadro.prilohy.uloz(new Blob([jpeg], { type: 'image/jpeg' }), new Blob([jpeg.slice(0, 50)], { type: 'image/jpeg' }), { priestor: doma.kontext.id, druh: 'poznamka', id: n.id }, { sirka: 4, vyska: 3 }))
  await pockaj(doma.poznamky.vytvor({ nazov: 'Čo zbaliť?', text: 'druhá s rovnakým názvom' }))
  const vKosi = await pockaj(doma.poznamky.vytvor({ nazov: 'v koši' }))
  await pockaj(doma.poznamky.zmaz(vKosi.id))
  const l = await pockaj(doma.zoznamy.hlavicky.pridaj({ nazov: 'Záhrada', triedenie: 'rucne' }))
  await pockaj(doma.zoznamy.pridajPolozky(l.id, [{ nazov: 'hlina', mnozstvo: '2', jednotka: 'bal', poznamka: 'tmavá' }, { nazov: 'črepník' }]))
  await pockaj(doma.zoznamy.odskrtni(l.id, (await polozky(doma, l.id))[1]!.id, true))
  await pockaj(doma.zoznamy.pridajPolozky(doma.zoznamy.predvoleny.hodnota(), [{ nazov: 'mlieko' }]))
  await pockaj(doma.zoznamy.kategorie.pridaj({ nazov: 'Pre psa', poradie: 'z' }))
  await pockaj(doma.zoznamy.obchody.pridaj({ nazov: 'Trh', poradie_kategorii: ['ovocie'] }))
  await pockaj(doma.zoznamy.zapamataj('mlieko', { kategoria: 'mliecne' }))
  await pockaj(spolu.poznamky.vytvor({ nazov: 'rodinná', text: 'pre všetkých' }))
  await pockaj(spolu.poznamky.vytvor({ nazov: 'len dospelí', text: 'prekvapenie' }, { okruh: 'dospeli' }))
  await zosynchronizovane(a, b)

  const zip = await pockaj(a.jadro.zaloha.exportuj())
  const subory = await rozbalZip(zip)
  const citaj = (o: Uint8Array): string => new TextDecoder().decode(o)
  expect(subory.map((x) => x.nazov)).toEqual(expect.arrayContaining(['poznamkovnik.json', 'poznamky/Moje/Čo zbaliť.md', 'poznamky/Moje/Čo zbaliť (2).md', 'poznamky/Naša rodina/rodinná.md', 'zoznamy/Moje/Záhrada.md']))
  expect(citaj(subory.find((x) => x.nazov === 'poznamky/Moje/Čo zbaliť.md')!.obsah)).toContain('stan')
  expect(citaj(subory.find((x) => x.nazov === 'zoznamy/Moje/Záhrada.md')!.obsah)).toBe('- [ ] 2 bal hlina (tmavá)\n- [x] črepník\n')

  // V súbore nie je žiadny kľúč: ani účtu, ani rodiny, ani fotiek, ani záchranný kód.
  const { ucet, kluce } = a.jadro.toto
  const tajne: Uint8Array[] = [ucet.koren, ucet.identita.tajny, ucet.kx.tajny, ucet.sukromny.kluc, ucet.sukromny.semienko, kluce.podpis.tajny, kluce.kx.tajny]
  for (const o of [0, 1] as const) {
    const k = a.jadro.zlozkaRodiny!.stav!.okruh(o)!
    tajne.push(k.semienko, ...k.kluce.map((x) => x.kluc))
  }
  const vsetko = subory.map((x) => new TextDecoder('latin1').decode(x.obsah)).join('\n')
  for (const t of tajne) for (const podoba of [naHex(t), naB64(t), new TextDecoder('latin1').decode(t)]) expect(vsetko).not.toContain(podoba)
  const kod = await pockaj(a.jadro.ucet.zachrannyKod())
  expect(vsetko).not.toContain(kod)
  expect(vsetko).not.toContain(kod.replaceAll('-', ''))
  expect(citaj(subory[0]!.obsah)).not.toMatch(/kluc|semienko|klucenka|koren/u)

  // Dovoz na čistom účte bez siete.
  const c = new Zariadenie('C', new ServerVPamati())
  c.vypniSiet()
  await c.novyUcet()
  const v = await pockaj(c.jadro.zaloha.importuj(zip))
  expect(v.chyby).toEqual([])
  const ciel = sukromny(c)
  const po = await pockaj(ciel.poznamky.hlavicky.pripravene())
  expect(po.map((x) => x.nazov).sort()).toEqual(['len dospelí', 'rodinná', 'Čo zbaliť?', 'Čo zbaliť?'])
  const kopia = po.find((x) => x.pripnuta)!
  expect(kopia).toMatchObject({ zosit: zosit.id, stitky: [stitok.id], farba: 2, vytvorene: n.vytvorene })
  expect(await pockaj(ciel.poznamky.text(kopia.id))).toBe('stan\nspacák')
  expect(kopia.prilohy).toHaveLength(1)
  const fotka = (await pockaj(c.jadro.prilohy.obsah(kopia.prilohy[0]!)))!
  expect(fotka.type).toBe('image/jpeg')
  expect(new Uint8Array(await fotka.arrayBuffer())).toEqual(jpeg)
  expect((await polozky(ciel, l.id)).map((x) => [x.nazov, x.mnozstvo, x.jednotka, x.poznamka, x.odskrtnute])).toEqual([['hlina', '2', 'bal', 'tmavá', false], ['črepník', undefined, undefined, undefined, true]])
  expect(await nazvy(ciel)).toEqual(['mlieko'])
  expect((await pockaj(ciel.zoznamy.kategorie.vsetky.pripravene())).map((x) => x.nazov)).toContain('Pre psa')
  expect((await pockaj(ciel.zoznamy.obchody.vsetky.pripravene())).find((x) => x.nazov === 'Trh')?.poradie_kategorii).toEqual(['ovocie'])
  expect((await pockaj(ciel.zoznamy.pamat.pripravene())).get('mlieko')).toEqual({ kategoria: 'mliecne' })

  // Druhý dovoz nič nepridá.
  const pred = await pockaj(c.jadro.zaloha.exportuj())
  const druhy = await pockaj(c.jadro.zaloha.importuj(zip))
  expect(druhy).toMatchObject({ pridane: 0, chyby: [] })
  const bezCasu = async (z: Blob): Promise<string> => citaj((await rozbalZip(z))[0]!.obsah).replace(/"vytvorene": \d+,\n "priestory"/u, '')
  expect(await bezCasu(await pockaj(c.jadro.zaloha.exportuj()))).toBe(await bezCasu(pred))

  // Cudzí a poškodený súbor.
  await expect(pockaj(c.jadro.zaloha.importuj(new Blob(['toto nie je zip'])))).rejects.toMatchObject({ kod: 'neplatne' })
  expect(s.ramce.some((x) => typeof x.data !== 'string' && new TextDecoder('latin1').decode(x.data).includes('spacák'))).toBe(false)
})

test('V5 (časť) prílohy vypnuté: originál ostáva v zariadení, inde je zmenšená fotka', async () => {
  const { s, a, b, r } = await rodina({ b: 'dospely' })
  const p = await pockaj(rodinny(a).poznamky.vytvor({ nazov: 's fotkou' }))
  const f = await pockaj(a.jadro.prilohy.uloz(new Blob([jpeg], { type: 'image/jpeg' }), new Blob([jpeg.slice(0, 50)], { type: 'image/jpeg' }), { priestor: r, druh: 'poznamka', id: p.id }, { sirka: 40, vyska: 30 }))
  expect(f).toMatchObject({ mime: 'image/jpeg', bajty: 900, sirka: 40, vyska: 30, nahrate: false, originalTu: true, zdielana: true })
  await zosynchronizovane(a, b)
  expect(await pockaj(b.jadro.prilohy.info(f.id).pripravene())).toMatchObject({ originalTu: false, nahrate: false, zariadenie: a.jadro.toto.kluce.id })
  expect(await pockaj(b.jadro.prilohy.obsah(f.id))).toBeUndefined()
  expect(new Uint8Array(await (await pockaj(b.jadro.prilohy.nahlad(f.id)))!.arrayBuffer())).toEqual(jpeg.slice(0, 50))
  expect(new Uint8Array(await (await pockaj(a.jadro.prilohy.obsah(f.id)))!.arrayBuffer())).toEqual(jpeg)
  expect(s.ramce.some((x) => x.url.includes('/p/'))).toBe(false)
  // V úložisku zariadenia je fotka zašifrovaná.
  const ulozene = await a.jadro.spravca.db.citaj(['prilohy'], (t) => t.vsetky('prilohy'))
  expect(naHex(new Uint8Array(ulozene.flatMap((x) => Object.values(x)).filter((x): x is Uint8Array => x instanceof Uint8Array).reduce((v, x) => (x.length > v.length ? x : v), new Uint8Array())))).not.toContain(naHex(jpeg.slice(100, 140)))
  // Presunutá poznámka si fotku nechá, aj keď sa pôvodná zmaže natrvalo.
  const nova = await pockaj(rodinny(a).poznamky.presun(p.id, { priestor: sukromny(a).kontext.id }))
  await zosynchronizovane(a, b)
  const [id] = (await pockaj(sukromny(a).poznamky.jedna(nova).pripravene()))!.prilohy
  expect(new Uint8Array(await (await pockaj(a.jadro.prilohy.obsah(id!)))!.arrayBuffer())).toEqual(jpeg)
  // Odstráni sa z tejto poznámky; pôvodná v koši si ju nechá, kým sa neodstráni aj z nej.
  await pockaj(a.jadro.prilohy.zmaz(id!, nova))
  expect(a.jadro.prilohy.info(id!, nova).hodnota()).toBeUndefined()
  expect(a.jadro.prilohy.info(id!, p.id).hodnota()).toMatchObject({ originalTu: true })
  await pockaj(a.jadro.prilohy.zmaz(id!))
  expect(await pockaj(a.jadro.prilohy.obsah(id!))).toBeUndefined()
  const velka = new Blob([new Uint8Array(1_000_001)], { type: 'image/webp' })
  await expect(pockaj(a.jadro.prilohy.uloz(velka, new Blob([]), { priestor: sukromny(a).kontext.id, druh: 'poznamka', id: nova }))).rejects.toMatchObject({ kod: 'plne' })
})

test('fotka zo zálohy ide ostatným vždy prekreslená, aj malá: v súbore mohla byť poloha', async () => {
  const a = new Zariadenie('A', new ServerVPamati())
  await a.novyUcet('Mama')
  const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 's fotkou' }))
  await pockaj(a.jadro.prilohy.uloz(new Blob([jpeg], { type: 'image/jpeg' }), new Blob([jpeg.slice(0, 50)], { type: 'image/jpeg' }), { priestor: sukromny(a).kontext.id, druh: 'poznamka', id: p.id }))
  const subor = await pockaj(a.jadro.zaloha.exportuj())
  const c = new Zariadenie('C', new ServerVPamati())
  await c.novyUcet('Otec')
  const prekreslene = new Uint8Array([0xff, 0xd8, 1, 2, 3])
  const dostalo: number[] = []
  await pockaj(c.jadro.zaloha.importuj(subor, { zmensi: async (f) => (dostalo.push(f.size), new Blob([prekreslene], { type: 'image/jpeg' })) }))
  expect(dostalo).toEqual([900])
  const [n] = await pockaj(sukromny(c).poznamky.hlavicky.pripravene())
  expect(new Uint8Array(await (await pockaj(c.jadro.prilohy.nahlad(n!.prilohy[0]!, n!.id)))!.arrayBuffer())).toEqual(prekreslene)
})

test('nečitateľná úschova je chyba, nie prázdne zariadenie', async () => {
  const s = new ServerVPamati()
  const a = new Zariadenie('A', s)
  await a.novyUcet('Mama')
  await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'x' }))
  await zosynchronizovane(a)
  await pockaj(a.jadro.zatvor())
  const nacitaj = a.uschova.nacitaj.bind(a.uschova)
  a.uschova.nacitaj = () => Promise.reject(Object.assign(new Error('uschova'), { kod: 'uschova_nedostupna' }))
  await expect(pockaj(a.otvor())).rejects.toMatchObject({ kod: 'ine', cause: { kod: 'uschova_nedostupna' } })
  // Zámok aj databáza sa uvoľnili; keď je úschova späť, účet je tam.
  a.uschova.nacitaj = nacitaj
  await a.znova()
  expect((await pockaj(sukromny(a).poznamky.hlavicky.pripravene())).map((x) => x.nazov)).toEqual(['x'])
})
