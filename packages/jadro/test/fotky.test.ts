// SPDX-License-Identifier: MPL-2.0
//
// Fotky pre rodinu (0017): R80 až R88 a R94 až R99 z docs/testy-jadra.md.

import { dekodujObalku } from '@poznamkovnik/protokol'
import { expect, test } from 'vitest'
import { PODIEL_FOTIEK } from '../src/dokumenty/fotky'
import { objekt } from '../src/dokumenty/hodnoty'
import type { IdPrilohy, Poznamka } from '../src/rozhranie'
import { kym, pockaj, posun, simulovanyCas } from './pomocky/cas'
import { bajty, DEN, dni, obrazok, originalTu, riadkyFotiek, vidi, zive } from './pomocky/fotky'
import { dveZariadenia, nazvy, pis, rodina, rodinny, sukromny } from './pomocky/scenare'
import { sparuj, stav, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

type P = ReturnType<typeof sukromny>
async function sFotkou(z: Zariadenie, p: P, nahlad = obrazok(3000), nazov = 'bloček', okruh: 'vsetci' | 'dospeli' = 'vsetci'): Promise<{ n: Poznamka; id: IdPrilohy; mala: Uint8Array; zdielana: boolean }> {
  const n = await pockaj(p.poznamky.vytvor({ nazov, text: 'text' }, { okruh }))
  const f = await pridaj(z, p, n.id, nahlad)
  return { n, id: f.id, mala: (await bajty(nahlad))!, zdielana: f.zdielana }
}
const pridaj = (z: Zariadenie, p: P, id: string, nahlad = obrazok(3000)) =>
  pockaj(z.jadro.prilohy.uloz(obrazok(9000), nahlad, { priestor: p.kontext.id, druh: 'poznamka', id }, { sirka: 1600, vyska: 1200 }))
const zaznam = async (p: P, id: string) => pockaj(p.poznamky.jedna(id).pripravene())

test('R80 fotku v rodinnej poznámke prečítajú všetci, čo vidia poznámku, a na vlastnom druhom zariadení tiež; originál ostáva doma', async () => {
  const { s, a, b, d, r } = await rodina({ b: 'dospely', d: 'dieta' })
  const f = await sFotkou(a, rodinny(a), obrazok(70_000))
  const tajna = await sFotkou(a, rodinny(a), obrazok(4000), 'darček', 'dospeli')
  await zosynchronizovane(a, b, d)
  for (const z of [a, b, d]) {
    expect(await vidi(z, f.id, f.n.id)).toEqual(f.mala)
    expect((await zaznam(rodinny(z), f.n.id))!.prilohy).toEqual([f.id])
  }
  expect(await pockaj(b.jadro.prilohy.info(f.id, f.n.id).pripravene())).toMatchObject({ zdielana: true, originalTu: false, zariadenie: a.jadro.toto.kluce.id, sirka: 1600 })
  expect(await pockaj(b.jadro.prilohy.obsah(f.id))).toBeUndefined()
  // Čo je pre dospelých, dieťa nemá ani ako dokument.
  expect(await vidi(b, tajna.id, tajna.n.id)).toEqual(tajna.mala)
  expect(await vidi(d, tajna.id)).toBeUndefined()
  expect(riadkyFotiek(d, r)).toHaveLength(1)
  // Fotka nešla von nešifrovaná a jej hlavička neprezradí, že je to fotka.
  const latin = (u: Uint8Array): string => new TextDecoder('latin1').decode(u)
  const vsetko = s.ramce.map((x) => (typeof x.data === 'string' ? x.data : latin(x.data))).join('')
  expect(vsetko).not.toContain(latin(f.mala.subarray(100, 116)))
  expect(vsetko).not.toContain('obrazok')
  // Vlastné druhé zariadenie a reštart.
  const a2 = new Zariadenie('A2', s)
  await sparuj(a, a2)
  await zosynchronizovane(a, a2, b, d)
  await kym(async () => (await vidi(a2, f.id)) !== undefined, 'fotka na druhom zariadení')
  await b.restart()
  expect(await vidi(b, f.id, f.n.id)).toEqual(f.mala)
  await zosynchronizovane(a, a2, b, d)
  expect((await stav(a, { priestor: r })).odtlacok).toBe((await stav(b, { priestor: r })).odtlacok)
})

test('R81 odstránená fotka zmizne všade a po 30 dňoch uvoľní miesto na serveri; text poznámky ostane', async () => {
  const { s, a, b, r } = await rodina({ b: 'dospely' })
  const f = await sFotkou(a, rodinny(a), obrazok(60_000))
  const druha = await pridaj(a, rodinny(a), f.n.id)
  await zosynchronizovane(a, b)
  const server = s.priestory.get(r)!
  const plny = server.velkost
  // Odstrániť ju smie aj ten, kto ju nepridal.
  await pockaj(b.jadro.prilohy.zmaz(f.id, f.n.id))
  await zosynchronizovane(a, b)
  for (const z of [a, b]) {
    expect((await zaznam(rodinny(z), f.n.id))!.prilohy).toEqual([druha.id])
    expect(z.jadro.prilohy.info(f.id, f.n.id).hodnota()).toBeUndefined()
    expect(zive(z, r)).toHaveLength(1)
  }
  // Kým ju server nezmaže, miesto zaberá; aplikácia to o ňom vie.
  expect(a.jadro.prilohy.miesto(r)).toMatchObject({ pocet: 1 })
  expect(a.jadro.prilohy.miesto(r).pouzite).toBeGreaterThan(60_000)
  await dni(33, s, a, b)
  expect(server.velkost).toBeLessThan(plny - 58_000)
  for (const z of [a, b]) {
    expect(z.jadro.prilohy.miesto(r).pouzite).toBeLessThan(6000)
    expect(await pockaj(rodinny(z).poznamky.text(f.n.id))).toBe('text')
    expect(await vidi(z, druha.id)).toBeDefined()
    expect(z.udalosti.map((u) => u.druh)).not.toContain('podozrivy_server')
  }
})

test('R94 fotka odišla, ale potvrdenie sa v zariadení neuložilo; odstránenie sa aj tak dozvedia všetci', async () => {
  const { a, b, r } = await rodina({ b: 'dospely' })
  const f = await sFotkou(a, rodinny(a), obrazok(6000))
  await zosynchronizovane(a, b)
  expect(zive(b, r)).toHaveLength(1)
  // Zápis potvrdenia zlyhal a dokument sa potom načítal znova: riadok hovorí, že fotka ešte neodišla, kurzor je už za ňou.
  const [riadok] = riadkyFotiek(a, r)
  delete riadok!.odoslane
  riadok!.spinavy = true
  await pockaj(a.jadro.prilohy.zmaz(f.id, f.n.id))
  await zosynchronizovane(a, b)
  expect(zive(b, r)).toEqual([])
  expect((await stav(a, { priestor: r })).odtlacok).toBe((await stav(b, { priestor: r })).odtlacok)
  // Fotka, ktorá naozaj neodišla, po sebe nenechá nič.
  a.vypniSiet()
  const g = await sFotkou(a, rodinny(a), obrazok(6000), 'druhý')
  await pockaj(a.jadro.prilohy.zmaz(g.id, g.n.id))
  a.zapniSiet()
  await zosynchronizovane(a, b)
  expect(riadkyFotiek(a, r)).toHaveLength(1)
  expect(riadkyFotiek(b, r)).toHaveLength(1)
})

test('R117 odstránenie neposlanej fotky: keď sa neuložilo, fotka ostane; čo sa do nej zapíše popri mazaní, odíde', async () => {
  const { a, b, r } = await rodina({ b: 'dospely' })
  await zosynchronizovane(a, b)
  a.vypniSiet()
  const f = await sFotkou(a, rodinny(a), obrazok(6000))
  const { spravca } = a.jadro
  const { prijimac } = a.jadro.zlozkaRodiny!
  const [riadok] = riadkyFotiek(a, r)
  const kam = { priestor: r, dok: riadok!.dok, okruh: 0, druh: 'fotka' } as const
  const odstran = (): Promise<unknown> => spravca.pouzi(kam, (d) => spravca.zmen(d, 'fotka', (doc) => doc.getMap('hlavicka').set('zmazane', Date.now())))
  const { db } = spravca
  const zapis = db.zapis.bind(db)
  // Odstránenie sa neuložilo a zariadenie práve vtedy chystá dávku na odoslanie.
  let zahodene: Promise<void> | undefined
  db.zapis = (async () => {
    db.zapis = zapis
    queueMicrotask(() => void (zahodene = prijimac.zahodNeposlanuFotku(riadok!)))
    await Promise.resolve()
    throw new Error('úložisko')
  }) as typeof db.zapis
  await expect(pockaj(odstran())).rejects.toThrow()
  await pockaj(zahodene!)
  await posun(100)
  expect(zive(a, r)).toEqual([riadok])
  expect(await vidi(a, f.id, f.n.id)).toEqual(f.mala)
  // Druhý raz sa podarí. Kým sa dokument maže z úložiska, niekto ho otvorí znova a zapíše doň.
  await pockaj(odstran())
  db.zapis = (async (sklady: never, g: never) => {
    db.zapis = zapis
    await new Promise((x) => setTimeout(x, 50))
    return zapis(sklady, g)
  }) as typeof db.zapis
  const maze = prijimac.zahodNeposlanuFotku(riadok!)
  await posun(10, 10)
  const otvoreny = spravca.pouzi(kam, async (d) => {
    await spravca.zmen(d, 'fotka', (doc) => doc.getMap('hlavicka').set('mime', 'image/webp'))
    return d.riadok
  })
  await pockaj(maze)
  expect(await pockaj(otvoreny)).toBe(spravca.riadok(r, kam.dok))
  expect(riadkyFotiek(a, r)).toHaveLength(1)
})

test('R82 presun poznámky s fotkami do rodiny a späť: fotky idú s ňou, z pôvodného miesta zmiznú až s poznámkou', async () => {
  const { s, a, b, r } = await rodina({ b: 'dospely' })
  const f = await sFotkou(a, sukromny(a), obrazok(5000))
  await zosynchronizovane(a, b)
  expect(await vidi(b, f.id)).toBeUndefined()
  const vRodine = await pockaj(sukromny(a).poznamky.presun(f.n.id, { priestor: r }))
  await zosynchronizovane(a, b)
  expect(await vidi(b, f.id, vRodine)).toEqual(f.mala)
  expect(b.jadro.prilohy.info(f.id, vRodine).hodnota()).toMatchObject({ zdielana: true })
  // Späť si ju berie ten, kto ju nepridal, k sebe: originál nemá, čitateľnú fotku áno.
  const uB = await pockaj(rodinny(b).poznamky.presun(vRodine, { priestor: sukromny(b).kontext.id }))
  await zosynchronizovane(a, b)
  expect(await vidi(b, f.id, uB)).toEqual(f.mala)
  expect((await zaznam(rodinny(a), vRodine))!.zmazane).toBeDefined()
  // Odstráni ju zo svojej kópie; v pôvodnej poznámke v koši ostáva a po obnovení je tam znova.
  await pockaj(b.jadro.prilohy.zmaz(f.id, uB))
  expect((await zaznam(sukromny(b), uB))!.prilohy).toEqual([])
  await pockaj(rodinny(b).poznamky.obnov(vRodine))
  await zosynchronizovane(a, b)
  for (const z of [a, b]) expect(await vidi(z, f.id, vRodine)).toEqual(f.mala)
  // Pôvodná súkromná poznámka zmizne natrvalo a fotka po nej tiež, bez zásahu človeka.
  expect(zive(a, sukromny(a).kontext.id)).toHaveLength(1)
  await dni(33, s, a, b)
  expect(zive(a, sukromny(a).kontext.id)).toHaveLength(0)
  await dni(33, s, a, b)
  expect(riadkyFotiek(a, sukromny(a).kontext.id).every((x) => x.zmazaneTrvalo)).toBe(true)
  for (const z of [a, b]) expect(await vidi(z, f.id, vRodine)).toEqual(f.mala)
  expect(await bajty(await pockaj(a.jadro.prilohy.obsah(f.id)))).toHaveLength(9000)
})

test('R83 kôš: poznámka s fotkou sa vráti aj s fotkou, aj keď ju zmazal a vrátil niekto iný', async () => {
  const { s, a, b, r } = await rodina({ b: 'dospely' })
  const f = await sFotkou(a, rodinny(a))
  await zosynchronizovane(a, b)
  await pockaj(b.jadro.rodina.priestor.hodnota()!.poznamky.zmaz(f.n.id))
  await dni(20, s, a, b)
  await pockaj(rodinny(a).poznamky.obnov(f.n.id))
  await dni(20, s, a, b)
  for (const z of [a, b]) expect(await vidi(z, f.id, f.n.id)).toEqual(f.mala)
  expect(zive(b, r)).toHaveLength(1)
})

test('R84 súbežne a bez internetu: fotky od dvoch ľudí, text, otočenie a odstránenie sa spoja', async () => {
  const { a, b, r } = await rodina({ b: 'dospely' })
  const f = await sFotkou(a, rodinny(a))
  await zosynchronizovane(a, b)
  a.vypniSiet()
  b.vypniSiet()
  const [odA, odB] = [await pridaj(a, rodinny(a), f.n.id), await pridaj(b, rodinny(b), f.n.id)]
  await pockaj(b.jadro.prilohy.otoc(f.id, f.n.id))
  await pockaj(b.jadro.prilohy.otoc(odB.id, f.n.id))
  await pockaj(rodinny(a).poznamky.uprav(f.n.id, { nazov: 'bloček z potravín' }))
  await pockaj(a.jadro.prilohy.zmaz(f.id, f.n.id))
  a.zapniSiet()
  b.zapniSiet()
  await zosynchronizovane(a, b)
  for (const z of [a, b]) {
    const n = (await zaznam(rodinny(z), f.n.id))!
    expect(n.nazov).toBe('bloček z potravín')
    expect([...n.prilohy].sort()).toEqual([odA.id, odB.id].sort())
    for (const id of n.prilohy) expect(await vidi(z, id, n.id)).toBeDefined()
    expect(z.jadro.prilohy.info(odB.id, n.id).hodnota()?.otocenie).toBe(90)
    expect(zive(z, r)).toHaveLength(2)
  }
  for (let i = 0; i < 3; i++) await pockaj(a.jadro.prilohy.otoc(odB.id, f.n.id))
  await zosynchronizovane(a, b)
  expect(b.jadro.prilohy.info(odB.id, f.n.id).hodnota()?.otocenie).toBeUndefined()
})

test('R85 plné miesto na fotky: ďalšia ostane v zariadení a dá sa poslať neskôr; text a nákup idú vždy', async () => {
  const { s, a, b } = await dveZariadenia()
  s.kvota = 100_000
  await a.restart()
  await b.restart()
  await zosynchronizovane(a, b)
  const p = sukromny(a)
  const prva = await sFotkou(a, p, obrazok(20_000))
  const druha = await pridaj(a, p, prva.n.id, obrazok(20_000))
  const tretia = await pridaj(a, p, prva.n.id, obrazok(20_000))
  expect([prva.zdielana, druha.zdielana, tretia.zdielana]).toEqual([true, true, false])
  await zosynchronizovane(a, b)
  expect(await vidi(b, tretia.id)).toBeUndefined()
  expect(b.jadro.prilohy.info(tretia.id, prva.n.id).hodnota()).toMatchObject({ zdielana: false, originalTu: false })
  expect(await vidi(a, tretia.id)).toBeDefined()
  const { volne, najviac } = b.jadro.prilohy.miesto(p.kontext.id)
  expect(najviac).toBe(100_000 * PODIEL_FOTIEK)
  expect(volne).toBeLessThan(20_000)
  await expect(pockaj(a.jadro.prilohy.zdielaj(tretia.id, obrazok(20_000), prva.n.id))).rejects.toMatchObject({ kod: 'plne' })
  // Všetko ostatné funguje, nikto netvrdí, že je server plný.
  await pockaj(p.poznamky.vytvor({ nazov: 'dlhá', text: 'text '.repeat(3000) }))
  await pockaj(p.zoznamy.pridajPolozky(p.zoznamy.predvoleny.hodnota(), [{ nazov: 'mlieko' }]))
  await zosynchronizovane(a, b)
  expect(await nazvy(sukromny(b))).toEqual(['mlieko'])
  expect(a.stavSync).toMatchObject({ plne: false, caka: 0, fotkyBezMiesta: 0 })
  // Po odstránení a 30 dňoch sa miesto uvoľní a čakajúca fotka odíde sama.
  await pockaj(b.jadro.prilohy.zmaz(prva.id, prva.n.id))
  await zosynchronizovane(a, b)
  await dni(33, s, a, b)
  await kym(async () => (await vidi(b, tretia.id, prva.n.id)) !== undefined, 'fotka, ktorá čakala na miesto')
  expect(a.jadro.prilohy.info(tretia.id, prva.n.id).hodnota()).toMatchObject({ zdielana: true })
})

test('R85 (časť) fotka spred tejto verzie sa neposiela sama, len na pokyn', async () => {
  const { a, b, r } = await rodina({ b: 'dospely' })
  const n = await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'stará' }))
  // Verzia 0.1.2 si odložila len malý náhľad a do poznámky napísala záznam bez `pre_vsetkych`.
  const f = await pridaj(a, rodinny(a), n.id, new Blob([]))
  await zosynchronizovane(a, b)
  await a.restart()
  await zosynchronizovane(a, b)
  expect(a.jadro.prilohy.info(f.id, n.id).hodnota()).toMatchObject({ zdielana: false, preVsetkych: false, originalTu: true })
  expect(await vidi(b, f.id, n.id)).toBeUndefined()
  await pockaj(a.jadro.prilohy.zdielaj(f.id, obrazok(3000), n.id))
  await zosynchronizovane(a, b)
  expect(await vidi(b, f.id, n.id)).toHaveLength(3000)
  // Fotky ostanú v poradí, v akom ich niekto pridal, na každom zariadení.
  const pridane = [f.id]
  for (let i = 0; i < 5; i++) {
    pridane.push((await pridaj(i % 2 === 0 ? a : b, rodinny(i % 2 === 0 ? a : b), n.id)).id)
    await zosynchronizovane(a, b)
  }
  for (const z of [a, b]) expect((await zaznam(rodinny(z), n.id))!.prilohy).toEqual(pridane)
  expect(zive(b, r)).toHaveLength(6)
})

test('R86 fotky pridané bez internetu nad miesto počkajú v zariadení, text a nákup odídu; odstránená čakajúca nejde nikam', async () => {
  const { s, a, b } = await dveZariadenia()
  s.kvota = 100_000
  const p = sukromny(a)
  const ids: IdPrilohy[] = []
  const n = await pockaj(p.poznamky.vytvor({ nazov: 'výlet' }))
  // Zariadenie o malej kvóte ešte nevie, preto pustí všetky.
  for (let i = 0; i < 5; i++) ids.push((await pridaj(a, p, n.id, obrazok(24_000))).id)
  await a.restart()
  await pockaj(sukromny(a).zoznamy.pridajPolozky(sukromny(a).zoznamy.predvoleny.hodnota(), [{ nazov: 'mlieko' }]))
  await zosynchronizovane(a, b)
  expect(await nazvy(sukromny(b))).toEqual(['mlieko'])
  expect(a.stavSync).toMatchObject({ stav: 'synchronizovane', plne: false, caka: 0, fotkyBezMiesta: 2 })
  const uB = async () => (await Promise.all(ids.map((id) => vidi(b, id)))).filter((x) => x !== undefined).length
  expect(await uB()).toBe(3)
  // Pre text ostala rezerva.
  await pockaj(sukromny(a).poznamky.uprav(n.id, { nazov: 'výlet na hrad' }))
  await zosynchronizovane(a, b)
  expect((await zaznam(sukromny(b), n.id))!.nazov).toBe('výlet na hrad')
  const cakajuce = zive(a, p.kontext.id).filter((r) => r.odoslane === undefined).map((r) => String(objekt(r.hlavicka)['priloha']))
  expect(cakajuce).toHaveLength(2)
  // Pri fotke, ktorá čaká na miesto, sa netvrdí, že ju ostatní majú.
  for (const id of ids) expect(a.jadro.prilohy.info(id, n.id).hodnota()).toMatchObject({ zdielana: !cakajuce.includes(id), preVsetkych: true, originalTu: true })
  const pred = s.priestory.get(p.kontext.id)!.velkost
  await pockaj(a.jadro.prilohy.zmaz(cakajuce[0]!, n.id))
  await zosynchronizovane(a, b)
  expect(a.stavSync.fotkyBezMiesta).toBe(1)
  expect(s.priestory.get(p.kontext.id)!.velkost - pred).toBeLessThan(2000)
  // Uvoľní sa miesto a čakajúca odíde sama.
  await pockaj(a.jadro.prilohy.zmaz(ids.find((x) => !cakajuce.includes(x))!, n.id))
  await zosynchronizovane(a, b)
  await dni(33, s, a, b)
  await a.restart()
  await zosynchronizovane(a, b)
  await kym(async () => (await vidi(b, cakajuce[1]!)) !== undefined, 'čakajúca fotka')
  expect(a.stavSync.fotkyBezMiesta).toBe(0)
})

test('R87 pomalá sieť: nákup pridaný po fotkách príde skôr než ony a fotka, ktorá neprejde, spojenie neblokuje', async () => {
  const { s, a, b } = await dveZariadenia()
  const p = sukromny(a)
  a.vypniSiet()
  const n = await pockaj(p.poznamky.vytvor({ nazov: 'fotky' }))
  for (let i = 0; i < 4; i++) await pridaj(a, p, n.id, obrazok(80_000))
  s.pomali.add('A')
  s.rychlost = 5 // 5 kB za sekundu: jedna fotka ide 16 s
  a.zapniSiet()
  await posun(3000)
  await pockaj(p.zoznamy.pridajPolozky(p.zoznamy.predvoleny.hodnota(), [{ nazov: 'mlieko' }]))
  const od = Date.now()
  await kym(async () => (await nazvy(sukromny(b))).includes('mlieko'), 'nákup', 60_000)
  expect(Date.now() - od).toBeLessThan(30_000)
  const u = s.spravy.flatMap(({ kto, m }) => (kto === 'A' && m.typ === 'posli' ? [m.obalky.map((o) => dekodujObalku(o).dok)] : []))
  const fotky = new Set(riadkyFotiek(a, p.kontext.id).map((r) => r.dok))
  // Fotka ide vždy sama.
  expect(u.every((doky) => doky.length === 1 || !doky.some((x) => fotky.has(x)))).toBe(true)
  // Skoro žiadny signál: fotky počkajú, nákup prejde.
  s.rychlost = 0.6
  await pockaj(p.zoznamy.pridajPolozky(p.zoznamy.predvoleny.hodnota(), [{ nazov: 'chlieb' }]))
  await kym(async () => (await nazvy(sukromny(b))).includes('chlieb'), 'nákup pri mizernom signáli', 600_000)
  s.rychlost = 0
  s.pomali.clear()
  // Keď sa sieť spamätá, fotky odídu samé, najneskôr do štvrťhodiny.
  await kym(async () => riadkyFotiek(b, p.kontext.id).length === 4, 'všetky fotky', 16 * 60_000)
  await zosynchronizovane(a, b)
})

test('R88 staršia verzia v rodine: fotku, ktorú odstránila alebo presunula bez obrázka, dá do poriadku novšia', async () => {
  const { s, a, b, r } = await rodina({ b: 'dospely' })
  const [f, g] = [await sFotkou(a, rodinny(a)), await sFotkou(a, rodinny(a), obrazok(2000), 'oznam')]
  await zosynchronizovane(a, b)
  a.vypniSiet()
  // Verzia 0.1.2 pri odstránení fotky zmení len záznam v poznámke a pri presune skopíruje len ten.
  const { spravca } = b.jadro
  const kam = (dok: string) => ({ priestor: r, dok, okruh: 0 as const, druh: 'poznamka' })
  await pockaj(spravca.pouzi(kam(f.n.id), (d) => spravca.zmen(d, 'priloha', (doc) => {
    doc.getMap('prilohy_info').ensureMergeableMap(f.id).set('zmazane', Date.now())
    doc.getMap('hlavicka').ensureMergeableMap('prilohy').set(f.id, false)
  })))
  const fotkyB = b.jadro.prilohy
  const povodne = fotkyB.presunDo.bind(fotkyB)
  fotkyB.presunDo = async () => {}
  const nova = await pockaj(rodinny(b).poznamky.presun(g.n.id, { priestor: r, okruh: 'dospeli' }))
  fotkyB.presunDo = povodne
  await zosynchronizovane(b)
  expect(b.jadro.prilohy.info(g.id, nova).hodnota()).toMatchObject({ zdielana: false })
  a.zapniSiet()
  await zosynchronizovane(a, b)
  await kym(() => b.jadro.prilohy.info(g.id, nova).hodnota()?.zdielana === true && zive(b, r).every((x) => objekt(x.hlavicka)['priloha'] === g.id), 'zosúladenie')
  expect(await vidi(b, g.id, nova)).toEqual(g.mala)
  await zosynchronizovane(a, b)
  expect(b.udalosti.map((u) => u.druh)).not.toContain('podozrivy_server')
  expect(s.priestory.get(r)!.rady[1].length).toBeGreaterThan(0)
})

test('R88 (časť) zápis prerušený uprostred: fotka bez poznámky ide do koša a poznámka, ktorú si niekto vzal skôr, než fotka prišla, ju dostane', async () => {
  const { s, a, b, r } = await rodina({ b: 'dospely' })
  // A skončilo hneď po tom, čo fotka odišla, a poznámku s ňou nezapísalo. Že už nepríde, vie len ono; B čaká aj po reštarte.
  await zosynchronizovane(a, b)
  a.vypniSiet()
  const { spravca } = b.jadro
  const osirela = 'f0'.repeat(16)
  await pockaj(spravca.pouzi({ priestor: r, dok: osirela, okruh: 0, druh: 'fotka' }, (d) => spravca.zmen(d, 'fotka', (doc) => {
    const h = doc.getMap('hlavicka')
    for (const [k, v] of Object.entries({ poznamka: 'f1'.repeat(16), priloha: 'f2'.repeat(16), mime: 'image/webp', bajty: 3, vytvorene: Date.now(), vytvoril: a.jadro.toto.ucet.idClena, zariadenie: a.jadro.toto.kluce.id })) h.set(k, v)
    doc.getMap('obrazok').set('data', new Uint8Array([1, 2, 3]))
  })))
  await b.restart()
  await zosynchronizovane(b)
  await posun(5000)
  expect(zive(b, r)).toHaveLength(1)
  a.zapniSiet()
  await kym(() => zive(a, r).length === 0 && zive(b, r).length === 0, 'fotka bez poznámky v koši')
  // Na fotku nie je miesto, tak ju má len A. B si poznámku medzitým presunie k sebe.
  s.kvota = 40_000
  await a.restart()
  await zosynchronizovane(a, b)
  const f = await sFotkou(a, rodinny(a), obrazok(20_000))
  expect(f.zdielana).toBe(false)
  await zosynchronizovane(a, b)
  const uB = await pockaj(rodinny(b).poznamky.presun(f.n.id, { priestor: sukromny(b).kontext.id }))
  await zosynchronizovane(a, b)
  expect(await vidi(b, f.id, uB)).toBeUndefined()
  s.kvota = 5_000_000
  await a.restart()
  await b.restart()
  await kym(() => b.jadro.prilohy.info(f.id, uB).hodnota()?.zdielana === true, 'fotka pri presunutej poznámke', 60_000)
  expect(await vidi(b, f.id, uB)).toEqual(f.mala)
  await zosynchronizovane(a, b)
})

const odlozenych = (z: Zariadenie) => z.jadro.spravca.db.citaj(['prilohy'], async (t) => (await t.kluce('prilohy')).length)

test('R95 originál ostáva v zariadení, kde vznikol, aj keď poznámku presunie iné zariadenie; s odstránenou fotkou zmizne', async () => {
  const { s, a, b, r } = await rodina({ b: 'dospely' })
  const nova = await sFotkou(a, rodinny(a), obrazok(4000))
  // Fotka spred 0.2.0 je len tu; keby sa zmazala s pôvodnou poznámkou, nemal by ju nikto.
  const stara = await pridaj(a, rodinny(a), nova.n.id, new Blob([]))
  await zosynchronizovane(a, b)
  const dospeli = await pockaj(rodinny(b).poznamky.presun(nova.n.id, { priestor: r, okruh: 'dospeli' }))
  await zosynchronizovane(a, b)
  await dni(33, s, a, b)
  await a.restart()
  await zosynchronizovane(a, b)
  expect(a.jadro.spravca.riadok(r, nova.n.id)?.zmazaneTrvalo).toBe(true)
  expect([await originalTu(a, nova.id), await originalTu(a, stara.id)]).toEqual([true, true])
  // Odstráni ju niekto iný: nesmie ostať ani v zariadení, kde vznikla.
  await pockaj(b.jadro.prilohy.zmaz(nova.id, dospeli))
  await zosynchronizovane(a, b)
  await kym(async () => (await odlozenych(a)) === 1, 'originál odstránenej fotky je preč')
  expect(await originalTu(a, stara.id)).toBe(true)
})

test('R95 (časť) pridanie, ktoré sa pre plné zariadenie neuložilo, po sebe nenechá fotku bez poznámky', async () => {
  const { a } = await dveZariadenia()
  const n = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'bloček' }))
  const { db } = a.jadro.spravca
  const povodny = db.zapis.bind(db)
  let i = 0
  db.zapis = ((obchody: never, f: (t: never) => unknown) =>
    povodny(obchody, (i++ === 1 ? async (t: { kluce(o: string): Promise<unknown> }) => { await f(t as never); await t.kluce(obchody[0]); throw new DOMException('plno', 'QuotaExceededError') } : f) as never)) as typeof db.zapis
  await expect(pridaj(a, sukromny(a), n.id)).rejects.toMatchObject({ kod: 'plne' })
  db.zapis = povodny
  expect((await zaznam(sukromny(a), n.id))!.prilohy).toEqual([])
  expect(await odlozenych(a)).toBe(0)
})

test('R96 fotka spred 0.2.0 sa rodine nepošle sama, ani keď ju mám pri inej poznámke poslanú na svoje zariadenia', async () => {
  const { a, b, r } = await rodina({ b: 'dospely' })
  const n = await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'stará' }))
  const f = await pridaj(a, rodinny(a), n.id, new Blob([]))
  await zosynchronizovane(a, b)
  const moja = await pockaj(rodinny(a).poznamky.presun(n.id, { priestor: sukromny(a).kontext.id }))
  await pockaj(a.jadro.prilohy.zdielaj(f.id, obrazok(3000), moja))
  await zosynchronizovane(a, b)
  await pockaj(rodinny(b).poznamky.obnov(n.id))
  await zosynchronizovane(a, b)
  await a.restart()
  await zosynchronizovane(a, b)
  await posun(10_000)
  await zosynchronizovane(a, b)
  expect(await vidi(b, f.id, n.id)).toBeUndefined()
  expect(riadkyFotiek(b, r)).toHaveLength(0)
  expect(await vidi(a, f.id, moja)).toBeDefined()
})

test('R97 jeden fotku odstráni, druhý bez internetu poznámku presunie medzi všetkých: z kópie zmizne tiež', async () => {
  const { a, b, d, r } = await rodina({ b: 'dospely', d: 'dieta' })
  const f = await sFotkou(a, rodinny(a), obrazok(4000), 'len pre dospelých', 'dospeli')
  const druha = await pridaj(a, rodinny(a), f.n.id, obrazok(4000))
  await zosynchronizovane(a, b, d)
  b.vypniSiet()
  await pockaj(a.jadro.prilohy.zmaz(f.id, f.n.id))
  await zosynchronizovane(a, d)
  const kopia = await pockaj(rodinny(b).poznamky.presun(f.n.id, { priestor: r, okruh: 'vsetci' }))
  b.zapniSiet()
  await zosynchronizovane(a, b, d)
  await posun(5000)
  await zosynchronizovane(a, b, d)
  for (const z of [a, b, d]) {
    expect((await zaznam(rodinny(z), kopia))!.prilohy).toEqual([druha.id])
    expect(await vidi(z, f.id, kopia)).toBeUndefined()
    expect(await vidi(z, druha.id, kopia)).toBeDefined()
  }
})

test('R98 kto bol dlho bez internetu a hneď píše do poznámky, cudziu fotku v nej nezahodí', async () => {
  const { a, b, r } = await rodina({ b: 'dospely' })
  const n = await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'výlet', text: 'text' }))
  await zosynchronizovane(a, b)
  b.vypniSiet()
  const f = await pridaj(a, rodinny(a), n.id)
  await zosynchronizovane(a)
  a.vypniSiet()
  await posun(2 * DEN, 3_600_000)
  await b.restart()
  const o = await pockaj(rodinny(b).poznamky.otvor(n.id))
  b.zapniSiet()
  for (let i = 0; i < 8; i++) {
    pis(o, 'x')
    o.oznamPisanie()
    await posun(1000)
  }
  expect(riadkyFotiek(b, r)).toHaveLength(1)
  expect(zive(b, r)).toHaveLength(1)
  await pockaj(o.zatvor())
  await zosynchronizovane(b)
  await posun(10_000)
  expect((await zaznam(rodinny(b), n.id))!.prilohy).toEqual([f.id])
  expect(await vidi(b, f.id, n.id)).toBeDefined()
})

test('R99 pomalá sieť: text pre dospelých nečaká na fotky pre všetkých', async () => {
  const { s, a, b, r } = await rodina({ b: 'dospely' })
  a.vypniSiet()
  const n = await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'fotky' }))
  for (let i = 0; i < 5; i++) await pridaj(a, rodinny(a), n.id, obrazok(80_000))
  await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'pre dospelých' }, { okruh: 'dospeli' }))
  s.pomali.add('A')
  s.rychlost = 5
  a.zapniSiet()
  await kym(async () => (await pockaj(rodinny(b).poznamky.hlavicky.pripravene())).some((x) => x.nazov === 'pre dospelých'), 'text pre dospelých', 60_000)
  expect(riadkyFotiek(b, r)).toHaveLength(0)
  s.rychlost = 0
  s.pomali.clear()
  // Fotka, ktorá na slabej sieti neprešla, sa skúsi znova o štvrť hodiny.
  await posun(16 * 60_000)
  await zosynchronizovane(a, b)
  expect(zive(b, r)).toHaveLength(5)
})
