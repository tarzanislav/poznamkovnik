// SPDX-License-Identifier: MPL-2.0
//
// Nástenka a odkazy pri poznámke (0024, 0025): čo sa smie uložiť, čo vidí rodina a že sa pri presune, odchode a zálohe nič
// nestratí. Údaje sú vymyslené.

import { describe, expect, test } from 'vitest'
import { adresaOdkazu, kamVedieOdkaz } from '../src/nastenka'
import { type Karticka, type Novy, type Odkaz, PRIPNUTY_JEDALNICEK } from '../src/rozhranie'
import { rozbalZip } from '../src/zip'
import { pockaj, simulovanyCas } from './pomocky/cas'
import { bajty, obrazok, vidi } from './pomocky/fotky'
import { dveZariadenia, polozky, rodina, rodinny, sukromny } from './pomocky/scenare'
import { ServerVPamati } from './pomocky/server'
import { Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const odkaz = (nazov: string, adresa = 'https://www.skola.example/', navyse: Partial<Odkaz> = {}): Omit<Odkaz, 'id'> => ({ nazov, adresa, poradie: 'V', ...navyse })
const karticka = (nazov: string, navyse: Partial<Karticka> = {}): Novy<Karticka> => ({ nastenka: 'hlavna', druh: 'oznam', nazov, poradie: 'V', ...navyse })

describe('adresa odkazu', () => {
  test('N1 bez https sa doplní, stránky, e-mail a telefón prejdú', () => {
    expect(adresaOdkazu(' skola.sk/rozvrh ')).toBe('https://skola.sk/rozvrh')
    expect(adresaOdkazu('www.skola.sk')).toBe('https://www.skola.sk/')
    expect(adresaOdkazu('skola.sk:8080/a')).toBe('https://skola.sk:8080/a')
    expect(adresaOdkazu('http://192.168.1.1/')).toBe('http://192.168.1.1/')
    expect(adresaOdkazu('mailto:ucitel@skola.example')).toBe('mailto:ucitel@skola.example')
    expect(adresaOdkazu('tel:+421900000000')).toBe('tel:+421900000000')
    expect(kamVedieOdkaz('https://www.skola.sk/rozvrh?x=1')).toBe('skola.sk')
    expect(kamVedieOdkaz('mailto:ucitel@skola.example')).toBe('ucitel@skola.example')
    expect(adresaOdkazu('tel:(02)123-456')).toBe('tel:02123456')
    // Komu stránka patrí, je na konci mena; začiatok si každý zvolí, aký chce.
    expect(kamVedieOdkaz('https://www.banka.sk.prihlasenie-overenie-uctu.podvod.example/')).toMatch(/^….{20,}\.podvod\.example$/)
  })
  test('v čísle a e-maile nie je nič, čo na dlaždici nevidno', () => {
    expect(adresaOdkazu('mailto:a@b.sk?bcc=c@d.sk&body=x')).toBe('mailto:a@b.sk')
    for (const zla of ['tel:**21*0900123456%23', 'tel:1"--x', 'tel://host/1234', 'tel:12?x=1', 'mailto:a@b.sk%0Ax', 'mailto:a@b.sk,c@d.sk', 'mailto:"x"@b.sk']) expect(adresaOdkazu(zla), zla).toBeUndefined()
  })
  test('N1 nič, čo spúšťa program, číta súbor alebo klame o stránke', () => {
    for (const zla of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', 'file:///C:/x', 'ms-settings:x', 'vbscript:x', 'blob:https://a.sk/x', 'https://banka.sk@podvod.example/', 'https://a.sk/ x', 'https://a.sk/\u202egnp.exe', '\\\\server\\x', 'C:\\x', 'len text', 'mlieko', '', 'https://', `https://a.sk/${'x'.repeat(2000)}`, 5, undefined])
      expect(adresaOdkazu(zla), String(zla)).toBeUndefined()
  })
  test('N1 už uložená adresa sa druhým overením nezmení', () => {
    for (const a of ['skola.sk/č a'.replace(' ', '%20'), 'http://ŠKOLA.sk/A?b=č#d', 'mailto:a@b.sk']) {
      const raz = adresaOdkazu(a)!
      expect(adresaOdkazu(raz)).toBe(raz)
    }
  })
})

describe('odkazy pri poznámke', () => {
  test('N2 dve zariadenia pridajú naraz a ostanú obidva; odobratý sa dá vrátiť; poradie platí', async () => {
    const { a, b } = await dveZariadenia()
    const [pa, pb] = [sukromny(a).poznamky, sukromny(b).poznamky]
    const n = await pockaj(pa.vytvor({ nazov: 'Hodina' }))
    await zosynchronizovane(a, b)
    expect(pa.jedna(n.id).hodnota()?.odkazy).toBeUndefined()
    a.vypniSiet()
    b.vypniSiet()
    await pockaj(pa.zmenOdkazy(n.id, { x: odkaz('Druhý', undefined, { poradie: 'b', symbol: 'sova', farba: 3 }) }))
    await pockaj(pb.zmenOdkazy(n.id, { y: odkaz('Prvý', undefined, { poradie: 'a' }) }))
    a.zapniSiet()
    b.zapniSiet()
    await zosynchronizovane(a, b)
    const mena = (z: Zariadenie): Promise<string[]> => pockaj(sukromny(z).poznamky.hlavicky.pripravene()).then((h) => (h.find((x) => x.id === n.id)?.odkazy ?? []).map((o) => o.nazov))
    expect(await mena(a)).toEqual(['Prvý', 'Druhý'])
    expect(await mena(b)).toEqual(['Prvý', 'Druhý'])
    expect(pa.jedna(n.id).hodnota()?.odkazy?.[1]).toEqual({ id: 'x', ...odkaz('Druhý', undefined, { poradie: 'b', symbol: 'sova', farba: 3 }) })
    const spat = await pockaj(pa.zmenOdkazy(n.id, { x: null, niet: null }))
    expect(await mena(a)).toEqual(['Prvý'])
    await pockaj(spat.vrat())
    await zosynchronizovane(a, b)
    expect(await mena(b)).toEqual(['Prvý', 'Druhý'])
  })
  test('N2 zlá adresa, farba, symbol a štyridsiaty prvý odkaz sa neuložia; podstrčený zlý sa neukáže', async () => {
    const a = new Zariadenie('A', new ServerVPamati())
    await a.novyUcet()
    const p = sukromny(a).poznamky
    const n = await pockaj(p.vytvor({ nazov: 'x' }))
    for (const zly of [odkaz('a', 'javascript:x'), odkaz('a', 'skola.sk'), odkaz('a', undefined, { farba: 8 }), odkaz('a', undefined, { symbol: '../x' }), odkaz('x'.repeat(121))]) await expect(pockaj(p.zmenOdkazy(n.id, { a: zly }))).rejects.toMatchObject({ kod: 'neplatne' })
    await pockaj(p.zmenOdkazy(n.id, Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`o${i}`, odkaz(`${i}`)]))))
    await expect(pockaj(p.zmenOdkazy(n.id, { este: odkaz('41') }))).rejects.toMatchObject({ kod: 'plne' })
    await pockaj(p.zmenOdkazy(n.id, { o0: null, namiesto: odkaz('ide') }))
    const kam = { priestor: sukromny(a).kontext.id, dok: n.id, okruh: 0 as const, druh: 'poznamka' }
    await pockaj(a.jadro.spravca.pouzi(kam, (d) => a.jadro.spravca.zmen(d, 'uprav', (doc) => doc.getMap('hlavicka').ensureMergeableMap('odkazy').ensureMergeableMap('o1').set('adresa', 'javascript:alert(1)'))))
    const su = (await pockaj(p.hlavicky.pripravene())).find((x) => x.id === n.id)!.odkazy!
    expect(su.map((o) => o.id)).not.toContain('o1')
    expect(su).toHaveLength(39)
  })
  test('N3 pri presune do rodiny idú odkazy s poznámkou', async () => {
    const { a, b, r } = await rodina({ b: 'dospely' })
    const n = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'Výlet' }))
    await pockaj(sukromny(a).poznamky.zmenOdkazy(n.id, { m: odkaz('Mapa', 'https://mapy.example/x', { symbol: 'mapa' }), zmazany: odkaz('preč') }))
    await pockaj(sukromny(a).poznamky.zmenOdkazy(n.id, { zmazany: null }))
    const nove = await pockaj(sukromny(a).poznamky.presun(n.id, { priestor: r }))
    await zosynchronizovane(a, b)
    const u = (await pockaj(rodinny(b).poznamky.hlavicky.pripravene())).find((x) => x.id === nove)
    expect(u?.odkazy).toEqual([{ id: 'm', ...odkaz('Mapa', 'https://mapy.example/x', { symbol: 'mapa' }) }])
  })
})

describe('Nástenka', () => {
  test('N4 spoločnú vidí celá rodina aj dieťa, moju nikto; hlavná je vždy', async () => {
    const { a, b, c } = await rodina({ b: 'dospely', c: 'dieta' })
    expect((await pockaj(rodinny(b).nastenky.nastenky.vsetky.pripravene())).map((n) => [n.id, n.nazov])).toEqual([['hlavna', '']])
    await pockaj(rodinny(a).nastenky.karticky.pridaj(karticka('Plavky v piatok', { do: '2027-01-08', farba: 1 })))
    await pockaj(rodinny(c).nastenky.karticky.pridaj(karticka('Kvíz', { druh: 'odkaz', adresa: 'https://kviz.example/', symbol: 'hry' })))
    await pockaj(sukromny(a).nastenky.karticky.pridaj(karticka('moje')))
    const trieda = await pockaj(sukromny(a).nastenky.nastenky.pridaj({ nazov: '7. B', poradie: 'W' }))
    await zosynchronizovane(a, b, c)
    for (const z of [a, b, c]) expect((await pockaj(rodinny(z).nastenky.karticky.vsetky.pripravene())).map((k) => k.nazov).sort()).toEqual(['Kvíz', 'Plavky v piatok'])
    expect(await pockaj(sukromny(b).nastenky.karticky.vsetky.pripravene())).toEqual([])
    expect((await pockaj(sukromny(a).nastenky.nastenky.vsetky.pripravene())).map((n) => n.id).sort()).toEqual([trieda.id, 'hlavna'].sort())
    expect((await pockaj(rodinny(b).nastenky.karticky.vsetky.pripravene())).find((k) => k.druh === 'odkaz')).toMatchObject({ adresa: 'https://kviz.example/', symbol: 'hry', nastenka: 'hlavna' })
  })
  test('N4 neúplné a nebezpečné sa neuloží; čo je z novšej verzie, ukáže sa ako oznam a v dátach ostane', async () => {
    const a = new Zariadenie('A', new ServerVPamati())
    await a.novyUcet()
    const n = sukromny(a).nastenky
    const zle: Partial<Karticka>[] = [{ druh: 'odkaz' }, { druh: 'odkaz', adresa: 'javascript:x' }, { druh: 'kod', text: '123' }, { druh: 'kod', typ_kodu: 'qr' }, { druh: 'vec', vec_druh: 'zoznam' }, { druh: 'vec', vec_id: 'x', vec_druh: 'ine' as never }, { druh: 'video' as never }, { do: 'zajtra' }, { nastenka: '' }, { text: 'x'.repeat(2001) }]
    for (const z of zle) await expect(pockaj(n.karticky.pridaj(karticka('x', z)))).rejects.toMatchObject({ kod: 'neplatne' })
    const k = await pockaj(n.karticky.pridaj(karticka('Wi-Fi', { druh: 'kod', typ_kodu: 'qr', text: 'WIFI:S:doma;;' })))
    await expect(pockaj(n.karticky.uprav(k.id, { druh: 'odkaz' }))).rejects.toMatchObject({ kod: 'neplatne' })
    await pockaj(n.karticky.zmenZaznam(k.id, 'uprav', (m) => m.set('typ_kodu', 'hologram')))
    expect((await pockaj(n.karticky.vsetky.pripravene()))[0]).toMatchObject({ druh: 'oznam', nazov: 'Wi-Fi' })
    // V kóde môže byť heslo, ako oznam sa vypísať nesmie.
    expect((await pockaj(n.karticky.vsetky.pripravene()))[0]?.text).toBeUndefined()
    await pockaj(n.karticky.uprav(k.id, { nazov: 'Wi-Fi doma' }))
    expect((await pockaj(n.karticky.vsetky.pripravene()))[0]?.nazov).toBe('Wi-Fi doma')
    expect(await pockaj(n.karticky.zmenZaznam(k.id, 'uprav', (m) => [m.get('druh'), m.get('typ_kodu'), m.get('text')]))).toEqual(['kod', 'hologram', 'WIFI:S:doma;;'])
    // Pridlhý text mohla zapísať len upravená aplikácia iného člena.
    await pockaj(n.karticky.zmenZaznam(k.id, 'uprav', (m) => (m.set('typ_kodu', 'qr'), m.set('text', 'x'.repeat(300_000)))))
    expect((await pockaj(n.karticky.vsetky.pripravene()))[0]?.text).toHaveLength(2000)
  })
  test('N5 odchod z rodiny s kópiou: pripnuté ukazuje na skopírované veci', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const f = rodinny(a)
    const poznamka = await pockaj(f.poznamky.vytvor({ nazov: 'Chata' }))
    const zoznam = await pockaj(f.zoznamy.hlavicky.pridaj({ nazov: 'Záhrada', triedenie: 'rucne' }))
    await pockaj(f.zoznamy.pridajPolozky(f.zoznamy.predvoleny.hodnota(), [{ nazov: 'mlieko' }]))
    for (const [nazov, vec_druh, vec_id] of [['p', 'poznamka', poznamka.id], ['z', 'zoznam', zoznam.id], ['n', 'zoznam', f.zoznamy.predvoleny.hodnota()]] as const) await pockaj(f.nastenky.karticky.pridaj(karticka(nazov, { druh: 'vec', vec_druh, vec_id })))
    await pockaj(sukromny(b).nastenky.karticky.pridaj(karticka('moja', { druh: 'vec', vec_druh: 'poznamka', vec_id: poznamka.id, vec_kde: 'rodina' })))
    await pockaj(f.recepty.nastavJedlo('2027-01-05', 'obed', { datum: '2027-01-05', jedlo: 'obed', pre: [], poznamka: 'Pizza' }))
    await pockaj(sukromny(b).nastenky.karticky.pridaj(karticka('plan', { druh: 'vec', vec_druh: 'jedalnicek', vec_id: PRIPNUTY_JEDALNICEK, vec_kde: 'rodina' })))
    await zosynchronizovane(a, b)
    await pockaj(rodinny(b).nastenky.karticky.vsetky.pripravene())
    await pockaj(b.jadro.rodina.opusti({ kopia: true }))
    const m = sukromny(b)
    const kam = Object.fromEntries((await pockaj(m.nastenky.karticky.vsetky.pripravene())).map((k) => [k.nazov, k.vec_id!]))
    expect(m.poznamky.jedna(kam['p']!).hodnota() ?? (await pockaj(m.poznamky.hlavicky.pripravene())).find((x) => x.id === kam['p'])).toMatchObject({ nazov: 'Chata' })
    expect((await pockaj(m.zoznamy.hlavicky.vsetky.pripravene())).find((x) => x.id === kam['z'])).toMatchObject({ nazov: 'Záhrada' })
    expect(kam['n']).toBe(m.zoznamy.predvoleny.hodnota())
    expect(kam['moja'], 'aj kartička, ktorú mal na svojej nástenke').toBe(kam['p'])
    expect((await polozky(m)).map((x) => x.nazov)).toEqual(['mlieko'])
    const plan = (await pockaj(m.nastenky.karticky.vsetky.pripravene())).find((k) => k.nazov === 'plan')!
    expect([plan.vec_druh, plan.vec_kde], 'pripnutý rodinný jedálniček je potom môj').toEqual(['jedalnicek', undefined])
    expect((await pockaj(m.recepty.tyzden('2027-01-04').pripravene())).map((j) => j.poznamka)).toEqual(['Pizza'])
  })
  test('N6 záloha a dovoz do nového účtu', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const doma = sukromny(a)
    const n = await pockaj(doma.poznamky.vytvor({ nazov: 'Hodina', text: 'úvod' }))
    await pockaj(doma.poznamky.zmenOdkazy(n.id, { k: odkaz('Kvíz', 'https://kviz.example/', { symbol: 'hry' }) }))
    const trieda = await pockaj(doma.nastenky.nastenky.pridaj({ nazov: '7. B', poradie: 'W', symbol: 'skola' }))
    await pockaj(doma.nastenky.karticky.pridaj(karticka('Kvíz', { nastenka: trieda.id, druh: 'odkaz', adresa: 'https://kviz.example/' })))
    await pockaj(doma.nastenky.karticky.pridaj(karticka('', { druh: 'vec', vec_druh: 'zoznam', vec_id: rodinny(a).zoznamy.predvoleny.hodnota(), vec_kde: 'rodina' })))
    await pockaj(rodinny(a).nastenky.karticky.pridaj(karticka('Nákup', { druh: 'vec', vec_druh: 'zoznam', vec_id: rodinny(a).zoznamy.predvoleny.hodnota() })))
    await zosynchronizovane(a, b)
    const zip = await pockaj(a.jadro.zaloha.exportuj())
    const md = (await rozbalZip(zip)).find((x) => x.nazov === 'poznamky/Moje/Hodina.md')!
    expect(new TextDecoder().decode(md.obsah)).toContain('[Kvíz](https://kviz.example/)')
    const c = new Zariadenie('C', new ServerVPamati())
    await c.novyUcet()
    const v = await pockaj(c.jadro.zaloha.importuj(zip))
    expect(v.chyby).toEqual([])
    const m = sukromny(c)
    expect((await pockaj(m.poznamky.hlavicky.pripravene())).find((x) => x.nazov === 'Hodina')?.odkazy).toMatchObject([{ id: 'k', nazov: 'Kvíz', symbol: 'hry' }])
    expect((await pockaj(m.nastenky.nastenky.vsetky.pripravene())).map((x) => x.nazov).sort()).toEqual(['', '7. B'])
    const k = await pockaj(m.nastenky.karticky.vsetky.pripravene())
    expect(k).toHaveLength(3)
    expect(k.find((x) => x.nazov === 'Nákup')).toMatchObject({ druh: 'vec', vec_id: m.zoznamy.predvoleny.hodnota() })
    expect(k.every((x) => x.vec_kde === undefined)).toBe(true)
  })
  test('N7 fotka na kartičke: ukáže ju len pole, ktoré ju pomenúva; prežije úpravu, odchod z rodiny aj zálohu; neznáme pole prežije úpravu a odchod', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const f = rodinny(a)
    const s_fotkou = async (nazov: string): Promise<{ readonly id: string; readonly fotka: string; readonly velka: Blob; readonly nahlad: Blob }> => {
      const { id, priestor } = await pockaj(f.poznamky.vytvor({ nazov }))
      const [velka, nahlad] = [obrazok(50_000), obrazok(20_000)]
      const fotka = await pockaj(a.jadro.prilohy.uloz(velka, nahlad, { priestor, druh: 'poznamka', id }, { sirka: 1200, vyska: 1600 }))
      return { id, fotka: fotka.id, velka, nahlad }
    }
    const [plagat, stara] = [await s_fotkou('Plagát'), await s_fotkou('Doklad')]
    const vec = (z: { readonly id: string }, navyse: Partial<Karticka> = {}): Partial<Karticka> => ({ druh: 'vec', vec_druh: 'poznamka', vec_id: z.id, ...navyse })
    const k = await pockaj(f.nastenky.karticky.pridaj(karticka('foto', vec(plagat, { fotka: plagat.fotka }))))
    await pockaj(f.nastenky.karticky.pridaj(karticka('bežná', vec(stara))))
    for (const zle of [{ fotka: '' }, { fotka: 'x'.repeat(101) }, { fotka: 'x', vec_druh: 'zoznam' as const }, { fotka: 'x', druh: 'oznam' as const, vec_druh: undefined as never }]) await expect(pockaj(f.nastenky.karticky.pridaj(karticka('x', vec(plagat, zle))))).rejects.toMatchObject({ kod: 'neplatne' })
    // Pole, ktoré táto verzia nepozná, má pre ňu ten istý osud ako `fotka` pre staršiu.
    await pockaj(f.nastenky.karticky.zmenZaznam(k.id, 'uprav', (m) => m.set('z_buducnosti', 'ostane')))
    await zosynchronizovane(a, b)
    // Úprava a „Dať navrch“ na druhom zariadení.
    await pockaj(rodinny(b).nastenky.karticky.uprav(k.id, { farba: 2, poradie: 'x', nazov: '' }))
    await zosynchronizovane(a, b)
    const surove = async (p: ReturnType<typeof rodinny>): Promise<unknown[]> => {
      const { id } = (await pockaj(p.nastenky.karticky.vsetky.pripravene())).find((x) => x.fotka !== undefined)!
      return pockaj(p.nastenky.karticky.zmenZaznam(id, 'videne', (m) => [m.get('fotka'), m.get('z_buducnosti'), m.get('farba'), m.get('poradie')]))
    }
    const vsetko = [plagat.fotka, 'ostane', 2, 'x']
    expect(await surove(f)).toEqual(vsetko)
    const nesmie = async (p: ReturnType<typeof rodinny>): Promise<void> => expect((await pockaj(p.nastenky.karticky.vsetky.pripravene())).find((x) => x.nazov === 'bežná'), 'bežne pripnutá poznámka fotku neukáže').not.toHaveProperty('fotka')
    await nesmie(f)

    const zip = await pockaj(a.jadro.zaloha.exportuj())
    await pockaj(b.jadro.rodina.opusti({ kopia: true }))
    const c = new Zariadenie('C', new ServerVPamati())
    await c.novyUcet()
    await pockaj(c.jadro.zaloha.importuj(zip))
    for (const [kde, z] of [['po odchode z rodiny', b], ['zo zálohy', c]] as const) {
      const p = sukromny(z)
      const u = (await pockaj(p.nastenky.karticky.vsetky.pripravene())).find((x) => x.fotka !== undefined)!
      // V súbore zálohy sú len polia, ktoré jej verzia pozná; dovezená fotka má nové Id a kartička ide za ňou.
      expect(await surove(p), kde).toEqual(z === c ? [u.fotka, undefined, 2, 'x'] : vsetko)
      await nesmie(p)
      expect((await pockaj(p.poznamky.hlavicky.pripravene())).find((x) => x.id === u.vec_id), kde).toMatchObject({ nazov: 'Plagát', prilohy: [u.fotka] })
      expect(await vidi(z, u.fotka!, u.vec_id), `${kde}: obrázok je pri kópii`).toEqual(await bajty(z === c ? plagat.velka : plagat.nahlad))
    }
  })

  test('N8 pochvala: koho a akým obrázkom, vidí ju celá rodina; verzia, ktorá ju nepozná, má názov; prežije úpravu, odchod aj zálohu', async () => {
    const { a, b, c } = await rodina({ b: 'dospely', c: 'dieta' })
    const komu = b.jadro.rodina.ja.hodnota()!.id
    const f = rodinny(a).nastenky.karticky
    const pochvala = (navyse: Partial<Karticka> = {}): Novy<Karticka> => karticka('Pochvala · Osoba b', { druh: 'pochvala', komu, pochvala: 'dakujem', text: 'Ďakujem za pomoc', symbol: 'kvet', do: '2027-01-07', ...navyse })
    for (const zle of [{ komu: '' }, { komu: undefined as never }, { pochvala: undefined as never }, { pochvala: 'Nie je Id' }, { komu: 'x'.repeat(101) }]) await expect(pockaj(f.pridaj(pochvala(zle)))).rejects.toMatchObject({ kod: 'neplatne' })
    const k = await pockaj(f.pridaj(pochvala()))
    // Obrázok z novšej verzie sa uloží aj prečíta; čo s ním, rozhodne obrazovka.
    await pockaj(f.pridaj(pochvala({ nazov: 'nová', pochvala: 'z-buducnosti' })))
    await zosynchronizovane(a, b, c)
    for (const z of [b, c]) expect((await pockaj(rodinny(z).nastenky.karticky.vsetky.pripravene())).map((x) => [x.druh, x.komu, x.pochvala]).sort()).toEqual([['pochvala', komu, 'dakujem'], ['pochvala', komu, 'z-buducnosti']])
    await pockaj(rodinny(c).nastenky.karticky.uprav(k.id, { text: 'Skvelá práca' }))
    await zosynchronizovane(a, b, c)
    const zip = await pockaj(b.jadro.zaloha.exportuj())
    await pockaj(b.jadro.rodina.opusti({ kopia: true }))
    const d = new Zariadenie('D', new ServerVPamati())
    await d.novyUcet()
    await pockaj(d.jadro.zaloha.importuj(zip))
    for (const z of [b, d]) expect((await pockaj(sukromny(z).nastenky.karticky.vsetky.pripravene())).find((x) => x.pochvala === 'dakujem')).toMatchObject({ druh: 'pochvala', komu, nazov: 'Pochvala · Osoba b', text: 'Skvelá práca', do: '2027-01-07' })
    // Bez toho, komu patrí, je to len oznam s názvom.
    await pockaj(f.zmenZaznam(k.id, 'uprav', (m) => m.delete('komu')))
    const bez = (await pockaj(f.vsetky.pripravene())).find((x) => x.id === k.id)
    expect(bez).toMatchObject({ druh: 'oznam', nazov: 'Pochvala · Osoba b' })
    expect(bez).not.toHaveProperty('pochvala')
  })

  test('N9 výzva: každý má vlastné nálepky, súbežné sa spoja; verzia, ktorá ju nepozná, nič nepokazí; prežije odchod aj zálohu a je malá', async () => {
    const { a, b, c } = await rodina({ b: 'dospely', c: 'dieta' })
    const n = (z: Zariadenie) => rodinny(z).nastenky
    const vyzva = (navyse: Partial<Karticka> = {}): Novy<Karticka> => karticka('Výzva · Foto', { druh: 'vyzva', vyzva: 'foto', text: 'Úlohy ukáže novšia verzia.', symbol: 'fotoaparat', ...navyse })
    for (const zle of [{ vyzva: undefined as never }, { vyzva: 'Nie je Id' }, { vyzva: 'vlastna', text: '' }]) await expect(pockaj(n(a).karticky.pridaj(vyzva(zle)))).rejects.toMatchObject({ kod: 'neplatne' })
    const k = await pockaj(n(a).karticky.pridaj(vyzva()))
    const velkost = async (): Promise<number> => {
      const { k: kde, kam } = n(a).karticky
      return (await pockaj(kde.spravca.otvor(kam))).doc.export({ mode: 'snapshot' }).length
    }
    const prazdna = await velkost()
    await zosynchronizovane(a, b, c)
    // Traja naraz a bez siete; jeden človek na dvoch miestach cestičky.
    for (const z of [a, b, c]) z.vypniSiet()
    for (const z of [a, b, c]) await pockaj(n(z).nalep(k.id, n(z).ja, '1', 'hviezda'))
    await pockaj(n(b).nalep(k.id, n(b).ja, '2', 'motyl'))
    await pockaj(n(c).vymenUlohu(k.id, n(c).ja, '2', '15'))
    // Tablet v kuchyni zapíše dieťaťu, ktoré telefón nemá.
    await pockaj(n(a).nalep(k.id, n(c).ja, '3', 'raketa'))
    for (const z of [a, b, c]) z.zapniSiet()
    await zosynchronizovane(a, b, c)
    const priebeh = { nalepky: { [n(a).ja]: { 1: 'hviezda' }, [n(b).ja]: { 1: 'hviezda', 2: 'motyl' }, [n(c).ja]: { 1: 'hviezda', 3: 'raketa' } }, vymenene: { [n(c).ja]: { 2: '15' } } }
    const karta = async (z: Zariadenie): Promise<Karticka | undefined> => (await pockaj(n(z).karticky.vsetky.pripravene())).find((x) => x.id === k.id)
    for (const z of [a, b, c]) expect(await karta(z)).toMatchObject({ druh: 'vyzva', vyzva: 'foto', ...priebeh })
    // Odlepiť, vrátiť pôvodnú úlohu a zmeniť nálepku.
    await pockaj(n(b).nalep(k.id, n(b).ja, '2', null))
    await pockaj(n(b).nalep(k.id, n(b).ja, '1', 'z-buducnosti'))
    await pockaj(n(c).vymenUlohu(k.id, n(c).ja, '2', null))
    for (const [clen, miesto, co] of [['__proto__', '1', 'hviezda'], [n(a).ja, '', 'hviezda'], [n(a).ja, '1', 'Zlá'], ['', '1', null]] as const) await expect(pockaj(n(a).nalep(k.id, clen, miesto, co))).rejects.toMatchObject({ kod: 'neplatne' })
    const oznam = await pockaj(n(a).karticky.pridaj(karticka('Oznam')))
    await expect(pockaj(n(a).nalep(oznam.id, n(a).ja, '1', 'hviezda'))).rejects.toMatchObject({ kod: 'neplatne' })
    // Verzia 0.5.0 pri úprave zapíše len polia, ktoré pozná.
    await pockaj(n(c).karticky.uprav(k.id, { nazov: 'Naša výzva', symbol: 'slnko' }))
    await zosynchronizovane(a, b, c)
    const po = await karta(a)
    expect(po).toMatchObject({ nazov: 'Naša výzva', nalepky: { [n(b).ja]: { 1: 'z-buducnosti' } } })
    expect(po!.nalepky![n(b).ja]).toEqual({ 1: 'z-buducnosti' })
    expect(po).not.toHaveProperty('vymenene')
    // Celá výzva štyroch ľudí po štrnásť úloh s históriou má do dvoch kB.
    for (let i = 1; i <= 14; i++) for (const clen of [n(a).ja, n(b).ja, n(c).ja, 'd'.repeat(32)]) await pockaj(n(a).nalep(k.id, clen, String(i), ['hviezda', 'motyl', 'duha'][i % 3]!))
    expect((await velkost()) - prazdna).toBeLessThan(2500)
    await zosynchronizovane(a, b, c)
    // Po odchode s kópiou aj po obnove zo zálohy v novom účte sú moje nálepky stále moje.
    const zip = await pockaj(b.jadro.zaloha.exportuj())
    await pockaj(b.jadro.rodina.opusti({ kopia: true }))
    const d = new Zariadenie('D', new ServerVPamati())
    await d.novyUcet()
    await pockaj(d.jadro.zaloha.importuj(zip))
    for (const z of [b, d]) {
      const moja = (await pockaj(sukromny(z).nastenky.karticky.vsetky.pripravene())).find((x) => x.druh === 'vyzva')
      expect(Object.keys(moja?.nalepky?.[sukromny(z).nastenky.ja] ?? {}).length, z === b ? 'odchod' : 'záloha').toBe(14)
    }
    // Vlastná výzva má úlohy v texte; pokazená je len oznam.
    const vlastna = await pockaj(n(a).karticky.pridaj(vyzva({ vyzva: 'vlastna', nazov: 'Leto', text: 'Jedna\nDva' })))
    expect(vlastna).toMatchObject({ vyzva: 'vlastna', text: 'Jedna\nDva' })
    await pockaj(n(a).karticky.zmenZaznam(k.id, 'uprav', (m) => m.delete('vyzva')))
    expect(await karta(a)).toMatchObject({ druh: 'oznam', nazov: 'Naša výzva' })
    expect(await karta(a)).not.toHaveProperty('nalepky')
  })
  test('N10 časť aplikácie nesie len adresu obrazovky; zlá sa nezapíše a podvrhnutá sa ukáže ako oznam', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const n = (z: Zariadenie) => rodinny(z).nastenky
    const cast = (kam: unknown): Novy<Karticka> => karticka('Šach', { druh: 'cast', cast: kam as string, symbol: 'hry', farba: 6 })
    for (const zla of ['', undefined, '#/hry/sach', 'https://x.sk', 'hry//sach', 'hry/../nastavenia', 'javascript:alert(1)', 'hry/a/b/c/d', `hry/${'a'.repeat(130)}`])
      await expect(pockaj(n(a).karticky.pridaj(cast(zla))), String(zla)).rejects.toMatchObject({ kod: 'neplatne' })
    const k = await pockaj(n(a).karticky.pridaj(cast('hry/sach')))
    expect(k).toMatchObject({ druh: 'cast', cast: 'hry/sach', nazov: 'Šach' })
    await expect(pockaj(n(a).karticky.uprav(k.id, { cast: 'hry/../x' }))).rejects.toMatchObject({ kod: 'neplatne' })
    await zosynchronizovane(a, b)
    const karta = async (z: Zariadenie): Promise<Karticka | undefined> => (await pockaj(n(z).karticky.vsetky.pripravene())).find((x) => x.id === k.id)
    expect(await karta(b)).toMatchObject({ druh: 'cast', cast: 'hry/sach' })
    await pockaj(n(a).karticky.zmenZaznam(k.id, 'uprav', (m) => m.set('cast', 'https://zle.example')))
    expect(await karta(a)).toMatchObject({ druh: 'oznam', nazov: 'Šach' })
    expect(await karta(a)).not.toHaveProperty('cast')
  })
})
