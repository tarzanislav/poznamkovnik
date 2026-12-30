// SPDX-License-Identifier: MPL-2.0
//
// Vlastná fotka pri recepte (0021): R110 až R115 z docs/testy-jadra.md.

import { expect, test } from 'vitest'
import { objekt } from '../src/dokumenty/hodnoty'
import type { IdPrilohy, NovyRecept, Priloha, Recept } from '../src/rozhranie'
import { rozbalZip } from '../src/zip'
import { kym, pockaj, posun, simulovanyCas } from './pomocky/cas'
import { bajty, dni, obrazok, originalTu, riadkyFotiek, vidi, zive } from './pomocky/fotky'
import { dveZariadenia, nazvy, rodina, rodinny, sukromny } from './pomocky/scenare'
import { ServerVPamati } from './pomocky/server'
import { sparuj, stav, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

type P = ReturnType<typeof sukromny>
const novy = (nazov: string): NovyRecept => ({ nazov, porcie: 4, jedla_dna: [], stitky: [], suroviny: [{ nazov: 'múka', mnozstvo: '250', jednotka: 'g' }], kroky: [{ text: 'Upeč.' }] })
const recept = (p: P, id: string): Promise<Recept | undefined> => pockaj(p.recepty.jeden(id).pripravene())
const prilohy = async (p: P, id: string): Promise<readonly IdPrilohy[]> => (await recept(p, id))!.prilohy
const pridaj = (z: Zariadenie, p: P, id: string, nahlad = obrazok(3000)): Promise<Priloha> =>
  pockaj(z.jadro.prilohy.uloz(obrazok(9000), nahlad, { priestor: p.kontext.id, druh: 'recept', id }, { sirka: 1600, vyska: 1200 }))
/** Tak to robí aplikácia: najprv nová, až potom preč s doterajšou. */
async function vymen(z: Zariadenie, p: P, id: string, stara: IdPrilohy): Promise<IdPrilohy> {
  const nova = await pridaj(z, p, id)
  await pockaj(z.jadro.prilohy.zmaz(stara, id))
  return nova.id
}
async function sFotkou(z: Zariadenie, p: P, nahlad = obrazok(3000), nazov = 'Bábovka'): Promise<{ r: Recept; id: IdPrilohy; mala: Uint8Array; zdielana: boolean }> {
  const r = await pockaj(p.recepty.vytvor(novy(nazov)))
  const f = await pridaj(z, p, r.id, nahlad)
  return { r, id: f.id, mala: (await bajty(nahlad))!, zdielana: f.zdielana }
}
/** Zápis, aký by urobila staršia verzia: len do dokumentu receptu. */
const zapis = (z: Zariadenie, priestor: string, id: string, f: Parameters<typeof z.jadro.spravca.zmen>[2]) =>
  pockaj(z.jadro.spravca.pouzi({ priestor, dok: id, okruh: 0, druh: 'recept' }, (d) => z.jadro.spravca.zmen(d, 'uprav', f)))

test('R110 fotku rodinného receptu vidia všetci, čo vidia recept, aj moje druhé zariadenie; úprava receptu ju nechá a väčšia ostáva doma', async () => {
  const { s, a, b, d, r } = await rodina({ b: 'dospely', d: 'dieta' })
  const f = await sFotkou(a, rodinny(a), obrazok(70_000))
  const moja = await sFotkou(a, sukromny(a), obrazok(4000), 'Tajný koláč')
  expect(f.r.prilohy).toEqual([])
  await zosynchronizovane(a, b, d)
  for (const z of [a, b, d]) {
    expect(await prilohy(rodinny(z), f.r.id)).toEqual([f.id])
    expect(await vidi(z, f.id, f.r.id)).toEqual(f.mala)
    // V zozname je fotka pri tom istom recepte ako v detaile a z receptov sa nič nestratilo.
    expect((await pockaj(rodinny(z).recepty.vlastne.pripravene())).map((x) => [x.nazov, x.prilohy, x.suroviny.length])).toEqual([['Bábovka', [f.id], 1]])
  }
  expect(b.jadro.prilohy.info(f.id, f.r.id).hodnota()).toMatchObject({ zdielana: true, originalTu: false, zariadenie: a.jadro.toto.kluce.id })
  expect(await originalTu(b, f.id)).toBe(false)
  expect(await vidi(b, moja.id)).toBeUndefined()
  expect(riadkyFotiek(b, r)).toHaveLength(1)
  // Von nejde nič čitateľné.
  const latin = (u: Uint8Array): string => new TextDecoder('latin1').decode(u)
  const vsetko = s.ramce.map((x) => (typeof x.data === 'string' ? x.data : latin(x.data))).join('')
  for (const x of [latin(f.mala.subarray(100, 116)), 'Bábovka', 'prilohy_info']) expect(vsetko).not.toContain(x)
  // Úprava od iného člena, otočenie a reštart.
  await pockaj(rodinny(b).recepty.uprav(f.r.id, { nazov: 'Bábovka od mamy', suroviny: [{ nazov: 'cukor' }] }))
  await pockaj(d.jadro.prilohy.otoc(f.id, f.r.id))
  const a2 = new Zariadenie('A2', s)
  await sparuj(a, a2)
  await zosynchronizovane(a, a2, b, d)
  await kym(async () => (await vidi(a2, moja.id, moja.r.id)) !== undefined, 'fotka súkromného receptu na druhom zariadení')
  await b.restart()
  await zosynchronizovane(a, a2, b, d)
  for (const z of [a, a2, b, d]) {
    expect(await recept(rodinny(z), f.r.id)).toMatchObject({ nazov: 'Bábovka od mamy', prilohy: [f.id], suroviny: [{ nazov: 'cukor' }] })
    expect(z.jadro.prilohy.info(f.id, f.r.id).hodnota()?.otocenie).toBe(90)
    expect(await vidi(z, f.id, f.r.id)).toEqual(f.mala)
  }
  expect((await stav(a, { priestor: r })).odtlacok).toBe((await stav(b, { priestor: r })).odtlacok)
})

test('R111 recept s fotkou: presun medzi „len ja“ a rodinou, kôš a vrátenie, odchod z rodiny s kópiou, trvalé zmazanie', async () => {
  const { s, a, b, r } = await rodina({ b: 'dospely' })
  const f = await sFotkou(a, sukromny(a), obrazok(5000))
  await zosynchronizovane(a, b)
  expect(await vidi(b, f.id)).toBeUndefined()
  const vRodine = await pockaj(sukromny(a).recepty.presun(f.r.id, { priestor: r }))
  await zosynchronizovane(a, b)
  expect(await prilohy(rodinny(b), vRodine)).toEqual([f.id])
  expect(await vidi(b, f.id, vRodine)).toEqual(f.mala)
  // Kôš: zmaže jeden, po 20 dňoch vráti druhý.
  await pockaj(rodinny(b).recepty.zmaz(vRodine))
  await dni(20, s, a, b)
  await pockaj(rodinny(a).recepty.obnov(vRodine))
  await dni(20, s, a, b)
  for (const z of [a, b]) expect(await vidi(z, f.id, vRodine)).toEqual(f.mala)
  // Súkromný recept po presune zmizol natrvalo aj s fotkou; väčšia patrí živému a ostala.
  expect(a.jadro.spravca.riadok(sukromny(a).kontext.id, f.r.id)?.zmazaneTrvalo).toBe(true)
  await dni(33, s, a, b)
  expect(riadkyFotiek(a, sukromny(a).kontext.id).every((x) => x.zmazaneTrvalo)).toBe(true)
  expect(await originalTu(a, f.id)).toBe(true)
  // Kto z rodiny odíde s kópiou, má v nej aj fotku; z jeho kópie sa dá odstrániť bez toho, aby zmizla rodine.
  await pockaj(b.jadro.rodina.opusti({ kopia: true }))
  await posun(3000)
  await zosynchronizovane(a, b)
  const [kopia] = await pockaj(sukromny(b).recepty.vlastne.pripravene())
  expect(kopia).toMatchObject({ nazov: 'Bábovka', prilohy: [f.id] })
  expect(await vidi(b, f.id, kopia!.id)).toEqual(f.mala)
  await pockaj(b.jadro.prilohy.zmaz(f.id, kopia!.id))
  await zosynchronizovane(a, b)
  expect(await prilohy(sukromny(b), kopia!.id)).toEqual([])
  expect(await vidi(a, f.id, vRodine)).toEqual(f.mala)
  // Trvalé zmazanie receptu uvoľní aj miesto po fotke, bez zásahu človeka.
  const plny = s.priestory.get(r)!.velkost
  await pockaj(rodinny(a).recepty.zmaz(vRodine))
  await zosynchronizovane(a)
  await dni(33, s, a)
  await kym(() => zive(a, r).length === 0, 'fotka zmazaného receptu v koši')
  await zosynchronizovane(a)
  await dni(33, s, a)
  expect(s.priestory.get(r)!.velkost).toBeLessThan(plny - 5000)
  expect(await originalTu(a, f.id)).toBe(false)
  for (const z of [a, b]) expect(z.udalosti.map((u) => u.druh)).not.toContain('podozrivy_server')
})

test('R112 bez internetu vymenia fotku dvaja naraz: ostanú obe nové, všade tá istá hlavná, stará nikde a prebytočná sa dá odstrániť', async () => {
  const { s, a, b, r } = await rodina({ b: 'dospely' })
  const f = await sFotkou(a, rodinny(a), obrazok(40_000))
  await zosynchronizovane(a, b)
  a.vypniSiet()
  b.vypniSiet()
  const odA = await vymen(a, rodinny(a), f.r.id, f.id)
  await posun(1000)
  const odB = await vymen(b, rodinny(b), f.r.id, f.id)
  await pockaj(rodinny(a).recepty.uprav(f.r.id, { porcie: 8 }))
  await pockaj(b.jadro.prilohy.otoc(odB, f.r.id))
  a.zapniSiet()
  b.zapniSiet()
  await zosynchronizovane(a, b)
  for (const z of [a, b]) {
    // Hlavná je posledná: tá, ktorú niekto pridal neskôr.
    expect(await recept(rodinny(z), f.r.id)).toMatchObject({ porcie: 8, prilohy: [odA, odB] })
    for (const id of [odA, odB]) expect(await vidi(z, id, f.r.id)).toHaveLength(3000)
    expect(z.jadro.prilohy.info(odB, f.r.id).hodnota()?.otocenie).toBe(90)
    expect(z.jadro.prilohy.info(f.id, f.r.id).hodnota()).toBeUndefined()
    expect(zive(z, r)).toHaveLength(2)
  }
  // Jeden hlavnú odstráni, druhý ju bez internetu otočí: odstránenie platí a na jej mieste je tá druhá.
  b.vypniSiet()
  await pockaj(a.jadro.prilohy.zmaz(odB, f.r.id))
  await pockaj(b.jadro.prilohy.otoc(odB, f.r.id))
  b.zapniSiet()
  await zosynchronizovane(a, b)
  for (const z of [a, b]) expect(await prilohy(rodinny(z), f.r.id)).toEqual([odA])
  // Jeden recept hodí do koša, druhý mu bez internetu pridá fotku: po vrátení je pri ňom.
  b.vypniSiet()
  await pockaj(rodinny(a).recepty.zmaz(f.r.id))
  const neskora = await pridaj(b, rodinny(b), f.r.id)
  b.zapniSiet()
  await zosynchronizovane(a, b)
  await pockaj(rodinny(a).recepty.obnov(f.r.id))
  await zosynchronizovane(a, b)
  for (const z of [a, b]) {
    expect(await prilohy(rodinny(z), f.r.id)).toEqual([odA, neskora.id])
    expect(await vidi(z, neskora.id, f.r.id)).toHaveLength(3000)
  }
  // Vymenená fotka uvoľní miesto na serveri.
  await dni(33, s, a, b)
  expect(a.jadro.prilohy.miesto(r).pouzite).toBeLessThan(12_000)
  // Poradie, a teda aj ktorá je hlavná, určuje pridanie, nie náhodné Id.
  const vsetky = [odA, neskora.id]
  for (const z of [a, b, a, b, a]) {
    vsetky.push((await pridaj(z, rodinny(z), f.r.id)).id)
    await zosynchronizovane(a, b)
  }
  for (const z of [a, b]) expect(await prilohy(rodinny(z), f.r.id)).toEqual(vsetky)
  expect((await stav(a, { priestor: r })).odtlacok).toBe((await stav(b, { priestor: r })).odtlacok)
})

test('R113 plné miesto na fotky: fotka receptu ostane tu, recept aj nákup odídu a po uvoľnení odíde sama; počíta sa spolu s fotkami v poznámkach', async () => {
  const { s, a, b } = await dveZariadenia()
  s.kvota = 100_000
  await a.restart()
  await b.restart()
  await zosynchronizovane(a, b)
  const p = sukromny(a)
  const n = await pockaj(p.poznamky.vytvor({ nazov: 'bloček' }))
  const vPoznamke = await pockaj(a.jadro.prilohy.uloz(obrazok(9000), obrazok(20_000), { priestor: p.kontext.id, druh: 'poznamka', id: n.id }))
  const prva = await sFotkou(a, p, obrazok(20_000), 'Prvý')
  const druha = await sFotkou(a, p, obrazok(20_000), 'Druhý')
  expect([vPoznamke.zdielana, prva.zdielana, druha.zdielana]).toEqual([true, true, false])
  await pockaj(p.zoznamy.pridajPolozky(p.zoznamy.predvoleny.hodnota(), [{ nazov: 'múka' }]))
  await zosynchronizovane(a, b)
  expect(await nazvy(sukromny(b))).toEqual(['múka'])
  expect(a.stavSync).toMatchObject({ plne: false, caka: 0 })
  // Na druhom zariadení recept je a o fotke hovorí pravdu.
  expect(await recept(sukromny(b), druha.r.id)).toMatchObject({ nazov: 'Druhý', prilohy: [druha.id] })
  expect(await vidi(b, druha.id, druha.r.id)).toBeUndefined()
  expect(b.jadro.prilohy.info(druha.id, druha.r.id).hodnota()).toMatchObject({ zdielana: false, originalTu: false, preVsetkych: true })
  expect(await vidi(a, druha.id, druha.r.id)).toEqual(druha.mala)
  await pockaj(b.jadro.prilohy.zmaz(vPoznamke.id, n.id))
  await zosynchronizovane(a, b)
  await dni(33, s, a, b)
  await kym(async () => (await vidi(b, druha.id, druha.r.id)) !== undefined, 'fotka receptu, ktorá čakala na miesto')
  expect(a.jadro.prilohy.info(druha.id, druha.r.id).hodnota()).toMatchObject({ zdielana: true })
})

test('R114 staršia verzia v rodine: recept s fotkou upraví, presunie aj zmaže fotku len v zázname; novšia dá zvyšok do poriadku', async () => {
  const { a, b, r } = await rodina({ b: 'dospely' })
  const [f, g] = [await sFotkou(a, rodinny(a)), await sFotkou(a, rodinny(a), obrazok(2000), 'Guláš')]
  await zosynchronizovane(a, b)
  a.vypniSiet()
  // Fotku odstránila a obrázok nechala tak.
  await zapis(b, r, f.r.id, (doc) => doc.getMap('prilohy_info').ensureMergeableMap(f.id).set('zmazane', Date.now()))
  // Presunula recept k sebe skôr, než k nemu obrázok prišiel, alebo ho skopírovať nevedela.
  const fotkyB = b.jadro.prilohy
  const povodne = fotkyB.presunDo.bind(fotkyB)
  fotkyB.presunDo = async () => {}
  const uB = await pockaj(rodinny(b).recepty.presun(g.r.id, { priestor: sukromny(b).kontext.id }))
  fotkyB.presunDo = povodne
  a.zapniSiet()
  await zosynchronizovane(a, b)
  await kym(() => b.jadro.prilohy.info(g.id, uB).hodnota()?.zdielana === true, 'doplnená fotka v presunutom recepte')
  expect(await vidi(b, g.id, uB)).toEqual(g.mala)
  await kym(() => zive(a, r).every((x) => objekt(x.hlavicka)['priloha'] === g.id), 'fotka, ktorú recept už nemá, je v koši')
  await zosynchronizovane(a, b)
  for (const z of [a, b]) expect(await recept(rodinny(z), f.r.id)).toMatchObject({ nazov: 'Bábovka', prilohy: [] })
  // Neznáme pole pri fotke od ešte novšej verzie prežije úpravu, výmenu aj presun.
  const h = await sFotkou(a, rodinny(a), obrazok(2000), 'Lečo')
  await zapis(a, r, h.r.id, (doc) => doc.getMap('prilohy_info').ensureMergeableMap(h.id).set('popis', 'z novšej verzie'))
  const presunuty = await pockaj(rodinny(a).recepty.presun(h.r.id, { priestor: sukromny(a).kontext.id }))
  const zaznam = objekt(objekt(objekt(a.jadro.spravca.riadok(sukromny(a).kontext.id, presunuty)?.hlavicka)['prilohy_info'])[h.id])
  expect(zaznam).toMatchObject({ popis: 'z novšej verzie', pre_vsetkych: true })
})

test('R115 záloha: recept sa vráti aj s otočenou fotkou, do rodiny aj na iné zariadenia ide vždy prekreslená a druhý dovoz nepridá nič', async () => {
  const { a, b } = await rodina({ b: 'dospely' })
  const f = await sFotkou(a, rodinny(a), obrazok(5000))
  await pockaj(a.jadro.prilohy.otoc(f.id, f.r.id))
  await zosynchronizovane(a, b)
  // Zálohu robí ten, kto fotku nepridal: má v nej aspoň čitateľnú.
  const zip = await pockaj(b.jadro.zaloha.exportuj())
  const subory = await rozbalZip(zip)
  expect(subory.map((x) => x.nazov)).toEqual(expect.arrayContaining(['recepty/Naša rodina/Bábovka.md', `prilohy/${f.id}`]))
  const c = new Zariadenie('C', new ServerVPamati())
  await c.novyUcet('Teta')
  const prekreslene = new Uint8Array([0xff, 0xd8, 1, 2, 3])
  const dostalo: number[] = []
  const zmensi = async (x: Blob): Promise<Blob> => (dostalo.push(x.size), new Blob([prekreslene], { type: 'image/jpeg' }))
  expect(await pockaj(c.jadro.zaloha.importuj(zip, { zmensi }))).toMatchObject({ pridane: 1, chyby: [] })
  expect(dostalo).toEqual([5000])
  const [r] = await pockaj(sukromny(c).recepty.vlastne.pripravene())
  expect(r).toMatchObject({ nazov: 'Bábovka', porcie: 4 })
  expect(r!.prilohy).toHaveLength(1)
  expect(await vidi(c, r!.prilohy[0]!, r!.id)).toEqual(prekreslene)
  expect(await bajty(await pockaj(c.jadro.prilohy.obsah(r!.prilohy[0]!)))).toEqual(f.mala)
  expect(c.jadro.prilohy.info(r!.prilohy[0]!, r!.id).hodnota()?.otocenie).toBe(90)
  expect(await pockaj(c.jadro.zaloha.importuj(zip, { zmensi }))).toMatchObject({ pridane: 0, chyby: [] })
  expect(await prilohy(sukromny(c), r!.id)).toHaveLength(1)
})
