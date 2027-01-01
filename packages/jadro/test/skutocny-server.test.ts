// SPDX-License-Identifier: MPL-2.0
//
// Celé jadro proti skutočnému Workeru v miestnom workerd. Podrobné prípady skúšajú testy so serverom
// v pamäti; tu ide o to, či sa obe strany zhodnú na protokole aj po výpadku, strate dát a limite.

import { cestaPriestoru, cestaZachrany, dekodujObalku, dekodujSpravuServera, kodujSpravuKlienta, naB64, naHex, textNaBajty, textZaloz, VERZIA_PROTOKOLU, zB64, zHex } from '@poznamkovnik/protokol'
import { type SkusobnyServer, spustiSkusobnuSluzbu, spustiSkusobnyServer } from '@poznamkovnik/server/skusobny'
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest'
import { overKartu } from '../src/sifrovanie/karta'
import { podpis } from '../src/sifrovanie/primitiva'
import { Retaz } from '../src/sifrovanie/retaz'
import { vyrokZablokuj } from '../src/sifrovanie/vyroky'
import { kluceZachrany, podpisanyPrepis, textNaKod } from '../src/sifrovanie/zachrana'
import { kym, pockaj, posun, skutocnyCas } from './pomocky/cas'
import { overListok } from './pomocky/prehliadac'
import { SkusobnyPush } from './pomocky/push'
import { nazvy, pis, rodinny, sukromny } from './pomocky/scenare'
import { SkutocnaSiet } from './pomocky/skutocny'
import { dokonciParovanie, naKrok, pridajClena, sparuj, spojQr, stav, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

skutocnyCas()

const DEN = 86_400_000
let server: SkusobnyServer
let siet: SkutocnaSiet
let otvorene: Zariadenie[] = []

beforeAll(async () => {
  server = await spustiSkusobnyServer({ nastavenia: { UCTY_MAX: '1000' } })
})
afterAll(() => server.zastav())
afterEach(async () => {
  for (const z of otvorene) await z.jadro?.zatvor().catch(() => {})
  otvorene = []
  await server.dennyLimit(false)
  await server.posunHodiny(0)
})

const zariadenie = (meno: string): Zariadenie => {
  const z = new Zariadenie(meno, siet)
  otvorene.push(z)
  return z
}
const novaSiet = (): void => void (siet = new SkutocnaSiet(server.url))

async function dve(): Promise<{ a: Zariadenie; b: Zariadenie; id: string }> {
  novaSiet()
  const [a, b] = [zariadenie('A'), zariadenie('B')]
  await a.novyUcet('Mama')
  await zosynchronizovane(a)
  await sparuj(a, b)
  await zosynchronizovane(a, b)
  return { a, b, id: sukromny(a).kontext.id }
}
async function rodinaNaServeri(clenovia: Record<string, 'dospely' | 'dieta' | 'zariadenie'>): Promise<{ a: Zariadenie; ini: Record<string, Zariadenie>; r: string }> {
  novaSiet()
  const a = zariadenie('A')
  await a.novyUcet('Mama')
  await pockaj(a.jadro.rodina.zaloz('Naša rodina'))
  await zosynchronizovane(a)
  const ini: Record<string, Zariadenie> = {}
  for (const [meno, rola] of Object.entries(clenovia)) await pridajClena(a, (ini[meno] = zariadenie(meno)), `Osoba ${meno}`, rola)
  await zosynchronizovane(a, ...Object.values(ini))
  return { a, ini, r: rodinny(a).kontext.id }
}
const idClena = (z: Zariadenie): string => z.jadro.toto.ucet.idClena
const epocha = async (r: string, okruh: 0 | 1): Promise<number> => (await server.sql<{ e: number }>(r, 'SELECT max(epocha) e FROM kluce WHERE okruh = ?', okruh))[0]!.e
const obalky = (id: string, okruh: 0 | 1 = 0) => server.sql<{ por: number; dok: { hex: string }; druh: number; dlzka: number }>(id, `SELECT por, dok, druh, length(data) dlzka FROM zmeny_${okruh} ORDER BY por`)
const poznamky = async (p: ReturnType<typeof sukromny>): Promise<string[]> => (await pockaj(p.poznamky.hlavicky.pripravene())).map((x) => x.nazov).sort()

describe('jadro a skutočný Worker', () => {
  test('dve zariadenia: poznámky, zoznam, offline úpravy, výpadok a uspatý objekt', async () => {
    const { a, b, id } = await dve()
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'spolu', text: 'začiatok' }))
    const l = sukromny(a).zoznamy.predvoleny.hodnota()
    await pockaj(sukromny(a).zoznamy.pridajPolozky(l, [{ nazov: 'mlieko' }, { nazov: 'chlieb' }]))
    await zosynchronizovane(a, b)
    expect(await nazvy(sukromny(b))).toEqual(['mlieko', 'chlieb'])
    siet.vypni('A')
    siet.vypni('B')
    for (const [z, text] of [[a, ' od A'], [b, ' od B']] as const) {
      const o = await pockaj(sukromny(z).poznamky.otvor(p.id))
      pis(o, text)
      await pockaj(o.zatvor())
      await pockaj(sukromny(z).zoznamy.pridajPolozky(l, [{ nazov: `z ${z.meno}` }]))
    }
    a.zapniSiet()
    b.zapniSiet()
    await zosynchronizovane(a, b)
    expect(await stav(a)).toEqual(await stav(b))
    const text = await pockaj(sukromny(a).poznamky.text(p.id))
    expect(text).toContain('od A')
    expect(text).toContain('od B')
    // Uspatý objekt stratí pamäť, spojenia ostanú.
    await server.uspi(id)
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'po uspatí' }))
    await zosynchronizovane(a, b)
    await kym(async () => (await poznamky(sukromny(b))).includes('po uspatí'), 'zmena po uspatí')
    await server.prerus(id)
    await pockaj(sukromny(b).poznamky.vytvor({ nazov: 'po výpadku' }))
    await kym(async () => (await poznamky(sukromny(a))).includes('po výpadku'), 'zmena po výpadku')
    await a.restart()
    await zosynchronizovane(a, b)
    expect(await stav(a)).toEqual(await stav(b))
    // Každá obálka je jeden riadok a nič sa neposiela dvakrát.
    const riadky = await obalky(id)
    expect(riadky.map((x) => x.por)).toEqual(riadky.map((_, i) => i + 1))
  })

  test('rodina: roly, okruhy, odobratie, odchod a výmena kľúčov', async () => {
    const { a, ini, r } = await rodinaNaServeri({ b: 'dospely', d: 'dieta', t: 'zariadenie' })
    const { b, d, t } = ini as { b: Zariadenie; d: Zariadenie; t: Zariadenie }
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'pre dospelých' }, { okruh: 'dospeli' }))
    await pockaj(rodinny(d).poznamky.vytvor({ nazov: 'od dieťaťa' }))
    await pockaj(rodinny(t).zoznamy.pridajPolozky(rodinny(t).zoznamy.predvoleny.hodnota(), [{ nazov: 'z tabletu' }]))
    await zosynchronizovane(a, b, d, t)
    await kym(async () => (await poznamky(rodinny(a))).length === 2 && (await nazvy(rodinny(a))).length === 1, 'zmeny od ostatných')
    expect(await stav(a, { priestor: r })).toEqual(await stav(b, { priestor: r }))
    expect(await stav(d, { priestor: r, okruh: 0 })).toEqual(await stav(t, { priestor: r, okruh: 0 }))
    expect(await poznamky(rodinny(d))).toEqual(['od dieťaťa'])
    expect(await epocha(r, 1)).toBe(0)
    // Povýšené dieťa uvidí aj staré.
    await pockaj(a.jadro.rodina.zmenRolu(idClena(d), 'dospely'))
    await kym(async () => (await poznamky(rodinny(d))).length === 2, 'staré dáta')
    // Odobratie: nové kľúče, odobratý sa to dozvie s dôkazom.
    await pockaj(a.jadro.rodina.odober(idClena(d)))
    await kym(() => d.udalost('odobrali_ma').length === 1, 'odobrali_ma')
    expect(d.udalost('podozrivy_server')).toEqual([])
    await zosynchronizovane(a, b, t)
    expect([await epocha(r, 0), await epocha(r, 1)]).toEqual([1, 1])
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'nová' }))
    await zosynchronizovane(a, b, t)
    await kym(async () => (await poznamky(rodinny(t))).includes('nová'), 'nová epocha')
    // Odchod s kópiou.
    await pockaj(b.jadro.rodina.opusti({ kopia: true }))
    expect(await poznamky(sukromny(b))).toEqual(['nová', 'od dieťaťa'])
    await zosynchronizovane(a, t)
    await kym(async () => (await epocha(r, 0)) === 2, 'výmena po odchode')
    // Svoj nový kľúč si hlavný účet vyzdvihne zo servera, až keď ho ten prijal.
    await kym(() => a.jadro.zlozkaRodiny!.stav!.najvyssiaEpocha(0) === 2, 'nový kľúč hlavného účtu')
    for (const z of [a, b, t]) expect(z.udalost('podozrivy_server')).toEqual([])
  })

  test('dvaja hlavní naraz odoberú člena a skončia pri rovnakom kľúči', async () => {
    const { a, ini, r } = await rodinaNaServeri({ b: 'dospely', c: 'dospely' })
    const { b, c } = ini as { b: Zariadenie; c: Zariadenie }
    await pockaj(a.jadro.rodina.zmenRolu(idClena(b), 'hlavny'))
    await zosynchronizovane(a, b, c)
    await Promise.allSettled([pockaj(a.jadro.rodina.odober(idClena(c))), pockaj(b.jadro.rodina.odober(idClena(c)))])
    await kym(async () => (await epocha(r, 0)) === 1 && (await epocha(r, 1)) === 1, 'výmena')
    await zosynchronizovane(a, b)
    const kluc = (z: Zariadenie, o: 0 | 1): string => naHex(z.jadro.zlozkaRodiny!.stav!.kluc(o, 1)!)
    for (const o of [0, 1] as const) expect(kluc(a, o)).toBe(kluc(b, o))
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'po výmene' }))
    await kym(async () => (await poznamky(rodinny(b))).includes('po výmene'), 'nový kľúč funguje')
  })

  test('párovanie: kód, zlý kód, sníma staršie zariadenie, vstup do rodiny s údajmi', async () => {
    const { a, r } = await rodinaNaServeri({})
    // Existujúci účet s poznámkou vstúpi do rodiny.
    const e = zariadenie('E')
    await e.novyUcet('Oco')
    await pockaj(sukromny(e).poznamky.vytvor({ nazov: 'moja' }))
    await zosynchronizovane(e)
    const x = await spojQr(a, e.jadro.ucet.pripojInam(), 'clen', { kto: 'clen', meno: 'Oco', rola: 'dospely' })
    await dokonciParovanie(x.odovzdava, x.prijima)
    await pockaj(x.dokoncene)
    await kym(() => e.jadro.rodina.priestor.hodnota() !== undefined, 'rodina')
    await zosynchronizovane(a, e)
    expect(rodinny(e).kontext.id).toBe(r)
    expect(await poznamky(sukromny(e))).toEqual(['moja'])
    // Tablet sa pripojí tak, že jeho QR sníma staršie zariadenie.
    const tablet = zariadenie('Tablet')
    await sparuj(e, tablet, 'stare')
    await zosynchronizovane(e, tablet)
    await kym(() => tablet.jadro.rodina.priestor.hodnota() !== undefined, 'rodina v tablete')
    expect(await poznamky(sukromny(tablet))).toEqual(['moja'])
    // Zle opísaný kód účet nevydá.
    const cudzi = zariadenie('X')
    const y = await spojQr(a, await cudzi.zaciatok(), 'zariadenie', { kto: 'moje' })
    y.dokoncene.catch(() => {})
    const { kontrolnyKod } = await naKrok(y.prijima, 'caka_na_potvrdenie')
    await naKrok(y.odovzdava, 'caka_na_potvrdenie')
    const zly = `${kontrolnyKod![0] === '1' ? '2' : '1'}${kontrolnyKod!.slice(1)}`
    await expect(pockaj(y.prijima.potvrd())).rejects.toMatchObject({ kod: 'neplatne' })
    for (let i = 0; i < 3; i++) await expect(pockaj(y.odovzdava.potvrd({ kod: zly }))).rejects.toMatchObject({ kod: 'neplatne' })
    await naKrok(y.odovzdava, 'zlyhalo')
    await naKrok(y.prijima, 'zlyhalo')
    expect((await pockaj(cudzi.otvor())).stav).toBe('uz_otvorene')
    expect(cudzi.uschova.obsah.size).toBe(0)
  })

  test('záchranný kód: obnova účtu na novom zariadení, nový kód zruší starý', async () => {
    novaSiet()
    const a = zariadenie('A')
    await a.novyUcet('Mama')
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'zachránená' }))
    await zosynchronizovane(a)
    const stary = await pockaj(a.jadro.ucet.zachrannyKod())
    await kym(async () => (await fetch(siet.ramce.find((x) => x.url.includes('/k/'))?.url ?? `${server.url}/k/nic`)).ok, 'záloha')
    const n = zariadenie('N')
    n.prevezmi(await pockaj((await n.zaciatok()).obnovZKodu(stary)))
    await zosynchronizovane(a, n)
    expect(await poznamky(sukromny(n))).toEqual(['zachránená'])
    const novy = await pockaj(n.jadro.ucet.novyZachrannyKod())
    await zosynchronizovane(a, n)
    const x = zariadenie('X')
    const zaciatok = await x.zaciatok()
    await expect(pockaj(zaciatok.obnovZKodu(stary))).rejects.toMatchObject({ kod: 'neplatne' })
    x.prevezmi(await pockaj(zaciatok.obnovZKodu(novy)))
    await zosynchronizovane(x)
    expect(await poznamky(sukromny(x))).toEqual(['zachránená'])
    expect(await pockaj(a.jadro.ucet.zachrannyKod())).toBe(novy)
  })

  test('kôš: po 31 dňoch server obsah vyprázdni a nové zariadenie to pochopí', async () => {
    const { a, b, id } = await dve()
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'na zmazanie', text: 'preč' }))
    const ostane = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'ostane' }))
    await zosynchronizovane(a, b)
    await pockaj(sukromny(b).poznamky.zmaz(p.id))
    await pockaj(sukromny(b).poznamky.zmaz(ostane.id))
    await zosynchronizovane(a, b)
    await pockaj(sukromny(a).poznamky.obnov(ostane.id))
    await zosynchronizovane(a, b)
    await server.posunHodiny(31 * DEN)
    siet.posunHodiny(31 * DEN)
    expect(await server.budik(id)).not.toBeNull()
    const po = await obalky(id)
    const prazdne = po.filter((x) => x.dok.hex === p.id && x.druh === 1)
    expect(prazdne.length).toBeGreaterThan(0)
    const najmensia = Math.min(...po.filter((x) => x.dok.hex === ostane.id && x.druh === 1).map((x) => x.dlzka))
    for (const x of prazdne) expect(x.dlzka).toBeLessThan(najmensia)
    for (const z of [a, b]) await z.restart()
    const c = zariadenie('C')
    await sparuj(a, c)
    await zosynchronizovane(a, b, c)
    for (const z of [a, b, c]) {
      expect(await poznamky(sukromny(z))).toEqual(['ostane'])
      expect(await pockaj(sukromny(z).poznamky.kos.pripravene())).toEqual([])
      expect(z.udalost('podozrivy_server')).toEqual([])
    }
    expect(await stav(c)).toEqual(await stav(a))
    const { kurzor } = c.jadro.zlozkaSukromneho!.prijimac.stavOkruhu(0)
    expect(kurzor).toBe((await obalky(id)).length)
  })

  test('R80, R85 (server) fotky po plný podiel, text ide ďalej a po odstránení sa miesto uvoľní aj na serveri', async () => {
    const { a, b, id } = await dve()
    const p = sukromny(a)
    const obrazok = (bajtov: number) => {
      const b = new Uint8Array(bajtov)
      for (let i = 0; i < bajtov; i += 65_536) crypto.getRandomValues(b.subarray(i, i + 65_536))
      return new Blob([b], { type: 'image/webp' })
    }
    const n = await pockaj(p.poznamky.vytvor({ nazov: 'výlet' }))
    const pridaj = () => pockaj(a.jadro.prilohy.uloz(obrazok(9000), obrazok(78_000), { priestor: id, druh: 'poznamka', id: n.id }, { sirka: 1600, vyska: 1200 }))
    const nove: string[] = []
    let posledna = await pridaj()
    while (posledna.zdielana && nove.length < 60) {
      nove.push(posledna.id)
      posledna = await pridaj()
    }
    await zosynchronizovane(a, b)
    const zabera = async () => (await server.sql<{ b: number }>(id, 'SELECT sum(length(data)) b FROM zmeny_0'))[0]!.b
    const plno = await zabera()
    console.log(`R85: ${nove.length} fotiek po 78 kB v súkromnom priestore, na serveri ${plno} B`)
    expect(nove.length).toBeGreaterThanOrEqual(30)
    expect(plno).toBeLessThan(2_600_000)
    // Druhé zariadenie ich má všetky, okrem tej, na ktorú nebolo miesto.
    expect((await Promise.all(nove.map((x) => pockaj(b.jadro.prilohy.nahlad(x))))).filter((x) => x?.size === 78_000)).toHaveLength(nove.length)
    expect(await pockaj(b.jadro.prilohy.nahlad(posledna.id))).toBeUndefined()
    await pockaj(p.zoznamy.pridajPolozky(p.zoznamy.predvoleny.hodnota(), [{ nazov: 'mlieko' }]))
    await zosynchronizovane(a, b)
    expect(await nazvy(sukromny(b))).toEqual(['mlieko'])
    expect(a.stavSync).toMatchObject({ plne: false, caka: 0 })
    for (const x of nove.slice(0, 5)) await pockaj(b.jadro.prilohy.zmaz(x, n.id))
    await zosynchronizovane(a, b)
    expect((await pridaj()).zdielana).toBe(false)
    await server.posunHodiny(31 * DEN)
    siet.posunHodiny(31 * DEN)
    expect(await server.budik(id)).not.toBeNull()
    expect(plno - (await zabera())).toBeGreaterThan(350_000)
    for (const z of [a, b]) await z.restart()
    await zosynchronizovane(a, b)
    const po = await pockaj(sukromny(a).poznamky.jedna(n.id).pripravene())
    expect(po!.prilohy).not.toContain(nove[0])
    const dalsia = await pridaj()
    expect(dalsia.zdielana).toBe(true)
    await zosynchronizovane(a, b)
    expect((await pockaj(b.jadro.prilohy.nahlad(dalsia.id)))?.size).toBe(78_000)
    expect(await stav(a)).toEqual(await stav(b))
  }, 180_000)

  test('server príde o priestor aj o časť radu: zariadenia všetko vrátia', async () => {
    const { a, b, id } = await dve()
    for (let i = 0; i < 5; i++) await pockaj(sukromny(a).poznamky.vytvor({ nazov: `p${i}`, text: 'x' }))
    await zosynchronizovane(a, b)
    const pred = await stav(a)
    await server.zabudni(id)
    await pockaj(sukromny(b).poznamky.vytvor({ nazov: 'po strate' }))
    await kym(async () => (await poznamky(sukromny(a))).includes('po strate'), 'obnova')
    await zosynchronizovane(a, b)
    expect((await stav(a)).text).toEqual((await stav(b)).text)
    expect(await poznamky(sukromny(a))).toEqual(['p0', 'p1', 'p2', 'p3', 'p4', 'po strate'])
    // Vrátenie v čase: koniec radu zmizne a namiesto neho pribudne niečo iné.
    for (const z of [a, b]) siet.vypni(z.meno)
    const max = (await obalky(id)).length
    await server.sql(id, 'DELETE FROM zmeny_0 WHERE por > ?', max - 3)
    await server.prerus(id)
    await pockaj(sukromny(b).poznamky.vytvor({ nazov: 'po vrátení' }))
    b.zapniSiet()
    await kym(async () => (await obalky(id)).length >= max - 3, 'zápis po vrátení')
    await posun(500)
    a.zapniSiet()
    await kym(async () => (await poznamky(sukromny(a))).includes('po vrátení'), 'obnova po vrátení')
    await zosynchronizovane(a, b)
    expect(await stav(a)).toEqual(await stav(b))
    // Nové zariadenie dostane všetko, teda server má naozaj celý obsah.
    const c = zariadenie('C')
    await sparuj(a, c)
    await zosynchronizovane(a, b, c)
    expect((await stav(c)).text).toEqual((await stav(a)).text)
    expect(JSON.parse(pred.text)).toBeTypeOf('object')
  })

  test('denný limit uprostred zápisu: nič sa nestratí ani nezdvojí', async () => {
    const { a, b, id } = await dve()
    await server.dennyLimit(true, 2)
    for (let i = 0; i < 6; i++) await pockaj(sukromny(a).poznamky.vytvor({ nazov: `limit ${i}` }))
    a.jadro.zlozkaSukromneho!.sync.hned()
    await kym(() => a.stavSync.stav === 'pozastavene', 'pozastavené')
    expect(a.stavSync.caka).toBeGreaterThan(0)
    await server.dennyLimit(false)
    // Zariadenie čaká do polnoci UTC a ešte najviac pol hodiny.
    await server.posunHodiny(DEN + 3_600_000)
    siet.posunHodiny(DEN + 3_600_000)
    await a.restart()
    await zosynchronizovane(a, b)
    await kym(async () => (await poznamky(sukromny(b))).length === 6, 'všetky poznámky')
    expect(await stav(a)).toEqual(await stav(b))
    const riadky = await obalky(id)
    expect(riadky.map((x) => x.por)).toEqual(riadky.map((_, i) => i + 1))
  })

  test('viac než 120 obálok za minútu: klient počká a pošle zvyšok', async () => {
    const { a, b } = await dve()
    siet.vypni('A')
    for (let i = 0; i < 150; i++) await pockaj(sukromny(a).poznamky.vytvor({ nazov: `n${i}` }))
    a.zapniSiet()
    await kym(() => a.stavSync.caka > 0 && a.stavSync.caka < 60, 'prvá dávka')
    await posun(500)
    expect(a.stavSync.caka).toBeGreaterThan(0)
    await server.posunHodiny(61_000)
    siet.posunHodiny(61_000)
    a.jadro.synchronizacia.teraz()
    await zosynchronizovane(a, b)
    await kym(async () => (await poznamky(sukromny(b))).length === 150, 'všetky poznámky')
    expect(await stav(a)).toEqual(await stav(b))
  })

  test('zablokované zariadenie sa vymaže, zmazaný účet na serveri nič nenechá', async () => {
    const { a, b, id } = await dve()
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'x' }))
    const c = zariadenie('C')
    await sparuj(a, c)
    await zosynchronizovane(a, b, c)
    await pockaj(a.jadro.ucet.zablokujZariadenie(c.jadro.toto.kluce.id))
    // Udalosť príde, až keď sa dá zariadenie otvoriť znova.
    await kym(() => c.udalost('zablokovane').length === 1, 'vymazanie zablokovaného')
    expect(c.uschova.obsah.size).toBe(0)
    expect((await pockaj(c.otvor())).stav).toBe('prazdne')
    siet.vypni('B')
    await pockaj(a.jadro.ucet.zmazUcet())
    expect(a.uschova.obsah.size).toBe(0)
    expect(await obalky(id).catch(() => [])).toEqual([])
    b.zapniSiet()
    await kym(() => b.udalost('priestor_zmazany').length === 1, 'priestor_zmazany')
    expect(await poznamky(sukromny(b))).toEqual(['x'])
    expect(b.udalost('podozrivy_server')).toEqual([])
  })

  describe('ochrana 2 (0026)', () => {
    const ochrana = (z: Zariadenie) => z.jadro.zlozkaSukromneho!.sync.ochrana
    const naServeri = async (id: string) => (await server.sql<{ v: number }>(id, "SELECT v FROM meta WHERE k = 'ochrana'"))[0]?.v ?? 1
    const bezPodozrenia = (...z: Zariadenie[]) => { for (const x of z) expect(x.udalost('podozrivy_server')).toEqual([]) }

    test('prechod účtu: nič sa nestratí ani neposiela znova, ostatné zariadenia prejdú samy, záloha aj kód platia ďalej', async () => {
      const { a, b, id } = await dve()
      await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'pred' }))
      await zosynchronizovane(a, b)
      const kod = await pockaj(a.jadro.ucet.zachrannyKod())
      siet.vypni('B')
      await pockaj(sukromny(b).poznamky.vytvor({ nazov: 'neodoslaná' }))
      const pred = (await obalky(id)).length
      await pockaj(a.jadro.prejdiNaOchranu2())
      await zosynchronizovane(a)
      expect([ochrana(a), await naServeri(id), ochrana(b)]).toEqual([2, 2, 1])
      // Pribudli len zmeny dokumentu účtu, ktorý si prechod pamätá.
      expect((await obalky(id)).slice(pred).map((x) => x.druh)).toEqual((await obalky(id)).slice(pred).map(() => 1))
      expect((await obalky(id)).length - pred).toBeLessThanOrEqual(3)
      b.zapniSiet()
      await zosynchronizovane(a, b)
      expect(ochrana(b)).toBe(2)
      expect(await stav(a)).toEqual(await stav(b))
      expect(await poznamky(sukromny(a))).toEqual(['neodoslaná', 'pred'])
      // Druhé volanie nič nepokazí a po reštarte sa prihlási rovno po novom.
      await pockaj(a.jadro.prejdiNaOchranu2())
      await a.restart()
      await zosynchronizovane(a, b)
      expect(ochrana(a)).toBe(2)

      // Zálohu už starým kľúčom nikto neprepíše ani nezruší; kód vráti účet rovno s ochranou 2.
      const zachrana = kluceZachrany(textNaKod(kod)!)
      const url = `${server.url}${cestaZachrany(zachrana.id)}`
      await kym(async () => (await fetch(url, { method: 'PUT', body: podpisanyPrepis(zachrana.id, a.jadro.toto.ucet.identita, new Uint8Array(3), Date.now() + 60_000) })).status === 403, 'záloha s ochranou 2')
      const n = zariadenie('N')
      n.prevezmi(await pockaj((await n.zaciatok()).obnovZKodu(kod)))
      await zosynchronizovane(a, n)
      expect([ochrana(n), await poznamky(sukromny(n))]).toEqual([2, ['neodoslaná', 'pred']])
      expect(await pockaj(n.jadro.ucet.novyZachrannyKod())).not.toBe(kod)
      const c = zariadenie('C')
      // Ochranu účtu vie nové zariadenie už z párovania, nie až od servera.
      await sparuj(a, c)
      expect(ochrana(c)).toBe(2)
      await zosynchronizovane(a, b, n, c)
      expect(await stav(c)).toEqual(await stav(a))
      bezPodozrenia(a, b, n, c)
    })

    test('server prišiel o priestor a obnovilo ho staré zariadenie: nové ho samo prevedie znova', async () => {
      const { a, b, id } = await dve()
      await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'x' }))
      await pockaj(a.jadro.prejdiNaOchranu2())
      await zosynchronizovane(a, b)
      siet.vypni('A')
      siet.vypni('B')
      await server.zabudni(id)
      // Zariadenie s vydanou verziou pozná len protokol 1.
      const { ucet, kluce, osvedcenie, karta } = b.jadro.toto
      const ws = new WebSocket(`${server.url.replace('http', 'ws')}${cestaPriestoru(id)}`)
      ws.binaryType = 'arraybuffer'
      await new Promise<void>((hotovo) => ws.addEventListener('message', (e) => {
        const m = dekodujSpravuServera(new Uint8Array(e.data as ArrayBuffer))
        if (m.typ === 'vyzva') ws.send(kodujSpravuKlienta({ typ: 'zaloz', protokol: 1, aplikacia: '0.5.0', druh: 'sukromny', karta, osvedcenie, podpis: podpis(kluce.podpis.tajny, textZaloz(ucet.sukromny.id, m.nonce, 'sukromny', karta, new Uint8Array(32))), zaznamy: [] }))
        if (m.typ === 'vitaj') hotovo()
      }))
      ws.close()
      expect(await naServeri(id)).toBe(1)
      a.zapniSiet()
      b.zapniSiet()
      await kym(async () => (await naServeri(id)) === 2, 'opakovaný prechod')
      await zosynchronizovane(a, b)
      const c = zariadenie('C')
      await sparuj(a, c)
      await zosynchronizovane(a, b, c)
      expect(await poznamky(sukromny(c))).toEqual(['x'])
      bezPodozrenia(a, b, c)
    })

    test('ten istý priestor, ktorý zrazu tvrdí, že ochranu 2 nemá, je podozrivý a nič sa mu nepošle', async () => {
      const { a, id } = await dve()
      siet.vypni('B')
      await pockaj(a.jadro.prejdiNaOchranu2())
      await zosynchronizovane(a)
      const pred = (await obalky(id)).length
      await server.sql(id, "DELETE FROM meta WHERE k IN ('ochrana', 'karta2')")
      await server.prerus(id)
      await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'tajná' }))
      await kym(() => a.udalost('podozrivy_server').length > 0, 'podozrivý server')
      expect((await obalky(id)).length).toBe(pred)
    })

    test('zablokovanie po prechode: platí výrok podpísaný po novom, výrok podpísaný po starom zariadenie nevymaže', async () => {
      const { a, b, id } = await dve()
      const c = zariadenie('C')
      await sparuj(a, c)
      await pockaj(a.jadro.prejdiNaOchranu2())
      await zosynchronizovane(a, b, c)
      const hex = naHex(vyrokZablokuj(a.jadro.toto.ucet.identita, b.jadro.toto.kluce.id, 5))
      await server.sql(id, `INSERT INTO zablokovane(clen, zariadenie, vyrok) VALUES(?, ?, x'${hex}')`, idClena(b), b.jadro.toto.kluce.id)
      await server.prerus(id)
      await kym(() => b.udalost('podozrivy_server').length > 0, 'neplatný výrok')
      expect(b.uschova.obsah.size).toBeGreaterThan(0)
      await zosynchronizovane(a, c)
      await pockaj(a.jadro.ucet.zablokujZariadenie(c.jadro.toto.kluce.id))
      await kym(() => c.udalost('zablokovane').length === 1, 'vymazanie zablokovaného')
      expect(c.uschova.obsah.size).toBe(0)
      siet.vypni('B')
      await pockaj(a.jadro.ucet.zmazUcet())
      expect(await obalky(id).catch(() => [])).toEqual([])
    })

    test('rodina s ochranou 1, v ktorej jeden účet už prešiel, funguje ďalej a odpojené zariadenie sa vymaže', async () => {
      const { a, ini, r } = await rodinaNaServeri({ b: 'dospely' })
      const b = ini['b']!
      const a2 = zariadenie('A2')
      await sparuj(a, a2)
      await zosynchronizovane(a, a2, b)
      await pockaj(a.jadro.prejdiNaOchranu2())
      await zosynchronizovane(a, a2, b)
      expect([ochrana(a), ochrana(a2), ochrana(b), await naServeri(r)]).toEqual([2, 2, 1, 1])
      await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'od otca' }))
      await kym(async () => (await poznamky(rodinny(a2))).includes('od otca'), 'poznámka v rodine')
      await pockaj(a.jadro.ucet.zablokujZariadenie(a2.jadro.toto.kluce.id))
      await kym(() => a2.udalost('zablokovane').length === 1, 'vymazanie zablokovaného')
      expect((await server.sql<{ n: number }>(r, 'SELECT count(*) n FROM zablokovane'))[0]!.n).toBe(1)
      const c = zariadenie('C')
      await pridajClena(a, c, 'Teta', 'dospely')
      await pockaj(a.jadro.rodina.odober(idClena(c)))
      await kym(() => c.udalost('odobrali_ma').length === 1, 'odobrali_ma')
      await zosynchronizovane(a, b)
      bezPodozrenia(a, b, c)
    })

    const ochranaRodiny = (z: Zariadenie) => z.jadro.zlozkaRodiny!.stav!.retaz.stav.ochrana
    const odtlacokBalikov = async (r: string) => (await server.sql<{ hex: string }>(r, 'SELECT hex(substr(data, 1, 1)) hex FROM kluce')).map((x) => x.hex)

    test('prechod rodiny: čaká na posledného, potom prejde sama; kľúče oboch okruhov sú nové a staré veci sa čítajú ďalej', async () => {
      const { a, ini, r } = await rodinaNaServeri({ b: 'dospely', d: 'dieta', t: 'zariadenie' })
      const { b, d, t } = ini as { b: Zariadenie; d: Zariadenie; t: Zariadenie }
      await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'spred prechodu' }))
      await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'pre dospelých' }, { okruh: 'dospeli' }))
      await zosynchronizovane(a, b, d, t)
      await pockaj(a.jadro.prejdiNaOchranu2())
      await pockaj(b.jadro.prejdiNaOchranu2())
      await zosynchronizovane(a, b, d, t)
      // Spoločné zariadenie sa prihlási samo, dieťa ešte neprešlo.
      await kym(() => a.jadro.ucet.ochrana.hodnota().rodina?.cakaNa.length === 1, 'čaká sa na jedného')
      expect(a.jadro.ucet.ochrana.hodnota()).toEqual({ ucet: 2, rodina: { ochrana: 1, cakaNa: [idClena(d)] } })
      expect(ochranaRodiny(a)).toBe(1)
      siet.vypni('b')
      await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'neodoslaná od otca' }))
      await pockaj(d.jadro.prejdiNaOchranu2())
      await kym(async () => (await naServeri(r)) === 2, 'prechod rodiny')
      await zosynchronizovane(a, d, t)
      b.zapniSiet()
      await zosynchronizovane(a, b, d, t)
      await kym(() => [a, b, d, t].every((z) => ochranaRodiny(z) === 2), 'všetci vedia o prechode')
      expect([await epocha(r, 0), await epocha(r, 1)]).toEqual([1, 1])
      // Na serveri neostal ani jeden balík po starom a nové má každý, aj k starej epoche.
      await kym(async () => (await odtlacokBalikov(r)).every((x) => x === '02') && (await odtlacokBalikov(r)).length === 2 * 4 + 2 * 2, 'balíky vo formáte 2')
      await kym(async () => (await poznamky(rodinny(d))).length === 2 && (await poznamky(rodinny(a))).length === 3, 'všetky poznámky')
      expect(await poznamky(rodinny(d))).toEqual(['neodoslaná od otca', 'spred prechodu'])
      expect(await stav(a, { priestor: r })).toEqual(await stav(b, { priestor: r }))
      expect(await stav(d, { priestor: r, okruh: 0 })).toEqual(await stav(t, { priestor: r, okruh: 0 }))
      expect(a.jadro.ucet.ochrana.hodnota()).toEqual({ ucet: 2, rodina: { ochrana: 2, cakaNa: [] } })
      expect(a.jadro.rodina.clenovia.hodnota().filter((c) => c.odobrany !== undefined)).toEqual([])

      // Nové zariadenie účtu, nový člen s novým účtom, odobratie a výmena kľúčov už len po novom.
      const [a2, n] = [zariadenie('A2'), zariadenie('N')]
      await sparuj(a, a2)
      await pridajClena(a, n, 'Babka', 'dospely')
      await zosynchronizovane(a, a2, b, d, t, n)
      await kym(() => ochrana(n) === 2 && ochranaRodiny(n) === 2, 'nový člen prešiel sám')
      await kym(async () => (await poznamky(rodinny(n))).length === 3 && (await poznamky(rodinny(a2))).length === 3, 'staré poznámky u nových')
      await pockaj(a.jadro.rodina.zmenRolu(idClena(d), 'dospely'))
      // Odobratý bol práve bez siete; dozvie sa to s dôkazom, keď sa vráti.
      siet.vypni('b')
      await pockaj(a.jadro.rodina.odober(idClena(b)))
      b.zapniSiet()
      await kym(() => b.udalost('odobrali_ma').length === 1, 'odobrali_ma')
      await pockaj(rodinny(n).poznamky.vytvor({ nazov: 'po odobratí' }))
      await kym(async () => (await poznamky(rodinny(d))).includes('po odobratí'), 'nový kľúč')
      await pockaj(a.jadro.ucet.zablokujZariadenie(a2.jadro.toto.kluce.id))
      await kym(() => a2.udalost('zablokovane').length === 1, 'vymazanie zablokovaného')
      await a.restart()
      await t.restart()
      await zosynchronizovane(a, d, t, n)
      expect((await poznamky(rodinny(t))).includes('po odobratí')).toBe(true)
      bezPodozrenia(a, a2, b, d, t, n)
    }, 120_000)

    test('rodina založená účtom s ochranou 2 ju má od začiatku; server, ktorý o ňu príde, ju dostane späť aj s ňou', async () => {
      novaSiet()
      const a = zariadenie('A')
      await a.novyUcet('Mama')
      await zosynchronizovane(a)
      await pockaj(a.jadro.prejdiNaOchranu2())
      await pockaj(a.jadro.rodina.zaloz('Nová'))
      const b = zariadenie('b')
      await pridajClena(a, b, 'Otec', 'dospely')
      const r = rodinny(a).kontext.id
      await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'prvá' }))
      await zosynchronizovane(a, b)
      await kym(() => ochrana(b) === 2, 'účet nového člena')
      expect([await naServeri(r), ochranaRodiny(a), ochranaRodiny(b)]).toEqual([2, 2, 2])
      expect(new Set(await odtlacokBalikov(r))).toEqual(new Set(['02']))
      await server.zabudni(r)
      await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'po strate' }))
      await kym(async () => (await poznamky(rodinny(b))).includes('po strate'), 'obnova rodiny')
      await zosynchronizovane(a, b)
      expect(await naServeri(r)).toBe(2)
      await pockaj(b.jadro.rodina.opusti({ kopia: true }))
      expect(await poznamky(sukromny(b))).toEqual(['po strate', 'prvá'])
      await zosynchronizovane(a)
      await pockaj(a.jadro.rodina.zmazRodinu())
      expect(await obalky(r).catch(() => [])).toEqual([])
      bezPodozrenia(a, b)
    }, 120_000)
  })

  // Pripomienky, alergény a prílohy na serveri prídu neskôr.
  test('K8 (časť) kanárik: nič čitateľné neopustí zariadenie', async () => {
    const { a, ini, r } = await rodinaNaServeri({ b: 'dospely', d: 'dieta' })
    const { b, d } = ini as { b: Zariadenie; d: Zariadenie }
    const K = (x: string): string => `KANARIK-${x}`
    await pockaj(a.jadro.ucet.upravProfil({ meno: K('meno') }))
    await pockaj(a.jadro.rodina.premenuj(K('rodina')))
    await pockaj(a.jadro.rodina.upravClena(idClena(d), { meno: K('clen') }))
    for (const p of [sukromny(a), rodinny(a)]) {
      const z = await pockaj(p.poznamky.zosity.pridaj({ nazov: K('zosit'), poradie: 'a' }))
      await pockaj(p.poznamky.stitky.pridaj({ nazov: K('stitok') }))
      const n = await pockaj(p.poznamky.vytvor({ nazov: K('poznamka'), text: K('telo'), zosit: z.id }))
      const l = await pockaj(p.zoznamy.hlavicky.pridaj({ nazov: K('zoznam'), triedenie: 'rucne' }))
      await pockaj(p.zoznamy.pridajPolozky(l.id, [{ nazov: K('polozka') }]))
      await pockaj(p.zoznamy.zapamataj(K('pamat'), { kategoria: 'x' }))
      const pr = await pockaj(p.pripomienky.pridaj({ nazov: K('pripomienka'), termin: { datum: '2031-05-05', cas: '07:00', pasmo: K('pasmo') }, predstihy: [0], stupnovanie: 'vypnute', stav: 'aktivna' }))
      await pockaj(p.pripomienky.pridel(pr.id, idClena(b)))
      await pockaj(p.terminy.pridaj({ kategoria: 'stk', nazov: K('termin'), do: '2031-05-05', miesto: K('miesto'), vziat: K('vziat'), preco: K('preco') }))
      const f = new Blob([K('priloha')], { type: 'image/webp' })
      await pockaj(a.jadro.prilohy.uloz(f, f, { priestor: p.kontext.id, druh: 'poznamka', id: n.id }))
    }
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: K('dospeli') }, { okruh: 'dospeli' }))
    const c = zariadenie(K('zariadenie'))
    await sparuj(a, c)
    await zosynchronizovane(a, b, c, d)
    await kym(async () => (await stav(b, { priestor: r })).text.includes(K('dospeli')), 'dospelí')
    // Skúška skúšky: v zariadeniach kanárik je.
    for (const co of ['telo', 'polozka', 'rodina', 'clen', 'pamat', 'zosit', 'stitok', 'pripomienka', 'termin', 'miesto', 'pasmo']) expect((await stav(b, { priestor: r })).text).toContain(K(co))

    const hexTextu = (h: string): string => naHex(textNaBajty(h))
    const kopa: { odkial: string; hex: string }[] = []
    const pridaj = (odkial: string, h: unknown): void => {
      if (typeof h === 'string') kopa.push({ odkial, hex: hexTextu(h) })
      else if (h !== null && typeof h === 'object' && 'hex' in h) kopa.push({ odkial, hex: String(h.hex) })
    }
    for (const x of siet.ramce) {
      // Adresa spojenia je tiež údaj, ktorý server vidí.
      pridaj('adresa', x.url)
      kopa.push({ odkial: 'rámec', hex: typeof x.data === 'string' ? hexTextu(x.data) : naHex(Uint8Array.from(x.data)) })
    }
    const vypis = async (dotaz: typeof server.sql, meno: string): Promise<void> => {
      for (const { name } of await dotaz<{ name: string }>(meno, "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_cf%' ESCAPE '\\' AND name NOT LIKE 'sqlite%'")) {
        for (const riadok of await dotaz(meno, `SELECT * FROM ${name}`)) for (const h of Object.values(riadok)) pridaj(`tabuľka ${name}`, h)
      }
    }
    for (const id of [r, ...[a, b, d].map((z) => sukromny(z).kontext.id)]) await vypis(server.sql, id)
    const zalohy = new Set(siet.ramce.flatMap((x) => x.url.match(/\/k\/(z:[0-9a-f]+)/u)?.[1] ?? []))
    expect(zalohy.size).toBeGreaterThan(0)
    for (const id of [...zalohy, 'brana']) await vypis(server.sqlSchranky, id)
    expect(kopa.filter((x) => x.odkial.startsWith('tabuľka')).length).toBeGreaterThan(30)

    const hladane = ['KANARIK', 'kanarik', hexTextu('KANARIK'), hexTextu('KANARIK').toUpperCase()]
    // V base64 môže slovo začínať na troch posunoch; hľadajú sa len znaky, ktoré od okolia nezávisia.
    for (const i of [0, 1, 2]) {
      const vzor = btoa(`${'x'.repeat(i)}KANARIKxx`).slice(Math.ceil((8 * i) / 6), Math.floor((8 * i + 56) / 6))
      expect(btoa(`${'?'.repeat(i + 3)}KANARIK-telo`)).toContain(vzor)
      hladane.push(vzor)
    }
    const vzory = hladane.map(hexTextu)
    for (const x of kopa) for (const [i, v] of vzory.entries()) if (x.hex.includes(v)) throw new Error(`${x.odkial} obsahuje „${hladane[i]}“`)
    // Server vidí len hlavičky obálok, ktoré dokument 0003 povoľuje.
    const [prva] = await server.sql<{ data: { hex: string } }>(r, 'SELECT data FROM zmeny_1 ORDER BY por LIMIT 1')
    expect(dekodujObalku(zHex(prva!.data.hex)).okruh).toBe(1)
  })

  test('S14 súkromný priestor, ktorý si skôr obsadil niekto iný podvrhnutou rodinou, dostane jeho vlastník', async () => {
    novaSiet()
    const a = zariadenie('A')
    // Účet vznikne bez siete (lietadlo, plný strop účtov, limit adresy), priestor na serveri teda ešte nie je.
    a.vypniSiet()
    await a.novyUcet('Mama')
    const { id } = sukromny(a).kontext
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'prvá poznámka' }))
    // Člen rodiny pozná identitu obete z jej karty, teda aj Id jej súkromného priestoru.
    const u = zariadenie('U')
    const { ucet, kluce, karta, osvedcenie } = (await u.novyUcet('Útočník')).toto
    const retaz = new Retaz(id, ucet.identita.verejny)
    retaz.pridaj(retaz.vyrob({ ukon: 'pridaj', karta: overKartu(karta), rola: 'hlavny' }, ucet.identita))
    const obsadene = await new Promise<string>((hotovo) => {
      const s = siet.soket('U', `${server.url.replace('http', 'ws')}/s/${id}`)
      s.binaryType = 'arraybuffer'
      s.onmessage = (e) => {
        const m = dekodujSpravuServera(new Uint8Array(e.data as ArrayBuffer))
        if (m.typ !== 'vyzva') return hotovo(m.typ)
        const podpisane = podpis(kluce.podpis.tajny, textZaloz(id, m.nonce, 'rodina', karta, retaz.hlava))
        s.send(kodujSpravuKlienta({ typ: 'zaloz', protokol: VERZIA_PROTOKOLU, aplikacia: '1.0.0', osvedcenie, druh: 'rodina', karta, podpis: podpisane, zaznamy: retaz.zaznamy }))
      }
    })
    expect(obsadene).toBe('vitaj')
    a.zapniSiet()
    await zosynchronizovane(a)
    expect(await server.sql(id, "SELECT v FROM meta WHERE k = 'druh'")).toEqual([{ v: 'sukromny' }])
    expect((await server.sql<{ n: number }>(id, 'SELECT count(*) n FROM zmeny_0'))[0]!.n).toBeGreaterThan(0)
    expect(a.udalost('podozrivy_server')).toEqual([])
  })
})

describe('upozornenia do zavretej aplikácie a skutočný Worker', () => {
  test('K14 (server) R39 (server) balík od počítača otvorí len telefón a server ani služba nevidia, čo v ňom je', async () => {
    const sluzba = await spustiSkusobnuSluzbu()
    const zapnuty = await spustiSkusobnyServer({ nastavenia: { UCTY_MAX: '1000', UPOZORNENIA: 'zapnute', SKUSOBNA_SLUZBA: sluzba.url } })
    try {
      siet = new SkutocnaSiet(zapnuty.url)
      const [pocitac, telefon] = [zariadenie('počítač'), zariadenie('telefón')]
      await pocitac.novyUcet('Mama')
      await zosynchronizovane(pocitac)
      await sparuj(pocitac, telefon)
      await zosynchronizovane(pocitac, telefon)
      const p = sukromny(pocitac).kontext.id
      await pockaj(pocitac.jadro.nastavenia.upravUcet({ tiche_hodiny: [] }))
      const push = new SkusobnyPush('mozno').pripoj(telefon)
      new SkusobnyPush('mozno').pripoj(pocitac)
      await kym(() => telefon.jadro.upozornenia.dorucovanie.stav.nacitane(), 'stav')
      expect(await pockaj(telefon.jadro.upozornenia.dorucovanie.zapni())).toEqual({ stav: 'zapnute' })
      await zosynchronizovane(pocitac, telefon)
      await pockaj(telefon.jadro.zatvor())

      const kedy = Math.floor(Date.now() / 60_000) * 60_000 + 2 * 3_600_000
      const [datum, cas] = new Date(kedy).toISOString().slice(0, 16).split('T') as [string, string]
      const vec = await pockaj(sukromny(pocitac).pripomienky.pridaj({ nazov: 'KANARIK zobrať lieky', termin: { datum, cas, pasmo: 'UTC' }, predstihy: [0], stupnovanie: 'vypnute', stav: 'aktivna' }))
      const budiky = async () => JSON.parse((await zapnuty.sql<{ v: string }>(p, "SELECT v FROM meta WHERE k = 'budiky'"))[0]?.v ?? 'null') as { zariadenia: Record<string, { budiky: unknown[] }> } | null
      await kym(async () => ((await budiky())?.zariadenia[telefon.jadro.toto.kluce.id]?.budiky.length ?? 0) === 1, 'zoznam na serveri')

      // Odtlačok všetkého, čo server má: každá tabuľka, každý stĺpec.
      const tabulky = await zapnuty.sql<{ name: string }>(p, "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_%' ESCAPE '\\'")
      const vsetko = (await Promise.all(tabulky.map(async ({ name }) => JSON.stringify(await zapnuty.sql(p, `SELECT * FROM "${name}"`))))).join('\n')
      const odber = pocitac.jadro.udaje.zariadenia().find((z) => z.odber !== undefined)!.odber!
      expect(vsetko).toContain(odber.adresa)
      const tajne = [odber.p256dh, odber.auth, odber.tajny, naB64(textNaBajty('KANARIK')).slice(0, 9)].flatMap((x) => [x, naHex(zB64(x.length % 4 === 1 ? x.slice(0, -1) : x))])
      for (const t of ['KANARIK', 'lieky', vec.id, ...tajne]) expect(vsetko.includes(t), t.slice(0, 16)).toBe(false)

      await zapnuty.posunHodiny(2 * 3_600_000)
      await zapnuty.budik(p)
      expect(sluzba.prijate).toHaveLength(1)
      const [doslo] = sluzba.prijate
      expect(await push.otvor(doslo!)).toMatchObject({ title: 'KANARIK zobrať lieky', data: { kedy } })
      const [, listok, kluc] = /^vapid t=([^,]+), k=(.+)$/u.exec(doslo!.hlavicky['authorization']!)!
      expect(await overListok(listok!, zB64(kluc!))).toEqual({ aud: 'https://fcm.googleapis.com', exp: kedy / 1000 + 12 * 3600, sub: 'https://app.example' })
      expect(push.aktualny!.kluc).toEqual(zB64(kluc!))
    } finally {
      for (const z of otvorene) await z.jadro?.zatvor().catch(() => {})
      otvorene = []
      await zapnuty.zastav()
      await sluzba.zavri()
    }
  })

  test('zvonček nákupu (0019): vec od otca zazvoní na zavretom telefóne mamy raz a nikto cestou nevie, čo to je', async () => {
    const sluzba = await spustiSkusobnuSluzbu()
    const zapnuty = await spustiSkusobnyServer({ nastavenia: { UCTY_MAX: '1000', UPOZORNENIA: 'zapnute', SKUSOBNA_SLUZBA: sluzba.url } })
    try {
      siet = new SkutocnaSiet(zapnuty.url)
      const [mama, otec] = [zariadenie('mama'), zariadenie('otec')]
      await mama.novyUcet('Mama')
      await pockaj(mama.jadro.rodina.zaloz('Naša rodina'))
      await zosynchronizovane(mama)
      await pridajClena(mama, otec, 'Otec', 'dospely')
      await zosynchronizovane(mama, otec)
      const r = rodinny(mama).kontext.id
      await pockaj(mama.jadro.nastavenia.upravUcet({ tiche_hodiny: [] }))
      const push = new SkusobnyPush('mozno').pripoj(mama)
      await kym(() => mama.jadro.upozornenia.dorucovanie.stav.nacitane(), 'stav')
      expect(await pockaj(mama.jadro.upozornenia.dorucovanie.zapni())).toEqual({ stav: 'zapnute' })
      const ulozene = async () => (await zapnuty.sql<{ v: string }>(r, "SELECT v FROM meta WHERE k LIKE 'zvon%'")).map((x) => x.v).join('\n')
      await kym(async () => (await ulozene()).includes(push.aktualny!.adresa), 'zvonček na serveri')
      await pockaj(mama.jadro.zatvor())

      for (const nazov of ['KANARIK mlieko', 'KANARIK chlieb']) await pockaj(rodinny(otec).zoznamy.pridajPolozky(rodinny(otec).zoznamy.predvoleny.hodnota(), [{ nazov }]))
      await zosynchronizovane(otec)
      await kym(async () => (await ulozene()).includes('"kedy"'), 'zvonenie naplánované')
      await zapnuty.posunHodiny(2 * 60_000)
      await zapnuty.budik(r)
      await zapnuty.posunHodiny(3_600_000)
      await zapnuty.budik(r)
      expect(sluzba.prijate).toHaveLength(1)
      const [doslo] = sluzba.prijate
      expect(await push.otvor(doslo!)).toMatchObject({ title: 'Nákup sk', data: { kluc: 'nakup' } })
      expect(`${await ulozene()}${JSON.stringify(doslo!.hlavicky)}`).not.toContain('KANARIK')
      const [, listok, kluc] = /^vapid t=([^,]+), k=(.+)$/u.exec(doslo!.hlavicky['authorization']!)!
      expect(await overListok(listok!, zB64(kluc!))).toMatchObject({ aud: 'https://fcm.googleapis.com', sub: 'https://app.example' })
    } finally {
      for (const z of otvorene) await z.jadro?.zatvor().catch(() => {})
      otvorene = []
      await zapnuty.zastav()
      await sluzba.zavri()
    }
  })

  test('R125 zvonček pridelenej pripomienky (0022): čo otec pridelí mame, zazvoní na jej zavretom telefóne raz a nikto cestou nevie, čo to je ani od koho', async () => {
    const sluzba = await spustiSkusobnuSluzbu()
    const zapnuty = await spustiSkusobnyServer({ nastavenia: { UCTY_MAX: '1000', UPOZORNENIA: 'zapnute', SKUSOBNA_SLUZBA: sluzba.url } })
    try {
      siet = new SkutocnaSiet(zapnuty.url)
      const [mama, otec] = [zariadenie('mama'), zariadenie('otec')]
      await mama.novyUcet('Mama')
      await pockaj(mama.jadro.rodina.zaloz('Naša rodina'))
      await zosynchronizovane(mama)
      await pridajClena(mama, otec, 'Otec', 'dospely')
      await zosynchronizovane(mama, otec)
      const r = rodinny(mama).kontext.id
      const otecZariadenie = otec.jadro.toto.kluce.id
      await pockaj(mama.jadro.nastavenia.upravUcet({ tiche_hodiny: [] }))
      const push = new SkusobnyPush('mozno').pripoj(mama)
      await kym(() => mama.jadro.upozornenia.dorucovanie.stav.nacitane(), 'stav')
      expect(await pockaj(mama.jadro.upozornenia.dorucovanie.zapni())).toEqual({ stav: 'zapnute' })
      const ulozene = async () => (await zapnuty.sql<{ v: string }>(r, "SELECT v FROM meta WHERE k LIKE 'zvon%'")).map((x) => x.v).join('\n')
      await kym(async () => (await ulozene()).includes(push.aktualny!.adresa), 'zvonček na serveri')
      await pockaj(mama.jadro.zatvor())

      const { pripomienky } = rodinny(otec)
      for (const nazov of ['KANARIK kostým', 'KANARIK chlieb']) {
        const { id } = await pockaj(pripomienky.pridaj({ nazov, termin: { datum: '2030-01-01', cas: '07:00', pasmo: 'Europe/Bratislava' }, predstihy: [0], stupnovanie: 'vypnute', stav: 'aktivna' }))
        await pockaj(pripomienky.pridel(id, idClena(mama)))
      }
      await zosynchronizovane(otec)
      const zvonenia = async () => (await zapnuty.sql<{ v: string }>(r, "SELECT CAST(v AS TEXT) AS v FROM meta WHERE k = 'zvonenia'"))[0]?.v ?? ''
      await kym(async () => (await zvonenia()).includes('"kedy"'), 'zvonenie naplánované')
      expect(await zvonenia()).not.toContain(otecZariadenie)
      await zapnuty.posunHodiny(2 * 60_000)
      await zapnuty.budik(r)
      await zapnuty.posunHodiny(3_600_000)
      await zapnuty.budik(r)
      expect(sluzba.prijate).toHaveLength(1)
      const [doslo] = sluzba.prijate
      expect(await push.otvor(doslo!)).toMatchObject({ title: 'Pripomienky sk', body: 'Niekto ti pridelil pripomienku', data: { kluc: 'pridelene' } })
      expect(`${await ulozene()}${JSON.stringify(doslo!.hlavicky)}`).not.toContain('KANARIK')
      const [, listok, kluc] = /^vapid t=([^,]+), k=(.+)$/u.exec(doslo!.hlavicky['authorization']!)!
      expect(await overListok(listok!, zB64(kluc!))).toMatchObject({ aud: 'https://fcm.googleapis.com', sub: 'https://app.example' })
    } finally {
      for (const z of otvorene) await z.jadro?.zatvor().catch(() => {})
      otvorene = []
      await zapnuty.zastav()
      await sluzba.zavri()
    }
  })
})
