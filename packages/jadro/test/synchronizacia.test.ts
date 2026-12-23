// SPDX-License-Identifier: MPL-2.0
//
// Skupina S z docs/testy-jadra.md: synchronizácia a zbiehanie, proti serveru v pamäti.

import { dekodujObalku, dekodujSpravuKlienta, dekodujSpravuServera, DLZKA_HLAVICKY, kodujSpravuKlienta, kodujSpravuServera, naHex, type PlnaObalka } from '@poznamkovnik/protokol'
import { LoroDoc } from 'loro-crdt'
import { describe, expect, test, vi } from 'vitest'
import { Chyba } from '../src/chyby'
import type { PriestorJadra } from '../src/moduly/priestor'
import { dobehni, kym, pockaj, posun, simulovanyCas } from './pomocky/cas'
import { Nahoda } from './pomocky/nahoda'
import { dveZariadenia, nazvy, pis, podvrhnuta, polozky, rodina, rodinny, sukromny, zmenaHlavicky } from './pomocky/scenare'
import { ServerVPamati } from './pomocky/server'
import { type Siet, sparuj, stav, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

/**
 * Uplynú dni na všetkých hodinách; server každý deň vyprázdni, čomu uplynula lehota. Zariadenia `zavrete` majú
 * aplikáciu celý čas v pozadí (inak by sa simulovali tisíce overení) a na konci ju človek otvorí.
 */
const uplynie = async (s: ServerVPamati, dni: number, zavrete: readonly Zariadenie[] = []): Promise<void> => {
  const synchronizacie = zavrete.flatMap((z) => [z.jadro.zlozkaSukromneho, z.jadro.zlozkaRodiny]).map((x) => x?.sync)
  for (const x of synchronizacie) x?.uspi()
  for (let i = 0; i < dni; i++) {
    await posun(86_400_000, 3_600_000)
    s.posunDni(0)
  }
  for (const z of zavrete) z.jadro.synchronizacia.teraz()
}

const pocetObalok = (s: ServerVPamati): number => s.spravy.reduce((n, x) => n + (x.m.typ === 'posli' ? x.m.obalky.length : 0), 0)
const riadkovNaServeri = (s: ServerVPamati): number => [...s.priestory.values()].reduce((n, p) => n + p.rady[0].length + p.rady[1].length, 0)
const poznamky = async (p: PriestorJadra): Promise<string[]> => (await pockaj(p.poznamky.hlavicky.pripravene())).map((x) => x.nazov).sort()
const kam = (p: PriestorJadra, dok: string, druh: string, okruh: 0 | 1 = 0) => ({ priestor: p.kontext.id, dok, okruh, druh })

describe('synchronizácia', () => {
  test('S1 dve zariadenia online: poznámka a zoznam sú do 20 s na druhom', async () => {
    const { s, a, b } = await dveZariadenia()
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'Schôdzka', text: 'prvý\ndruhý' }))
    const z = await pockaj(sukromny(a).zoznamy.hlavicky.pridaj({ nazov: 'Drogéria', triedenie: 'rucne' }))
    await pockaj(sukromny(a).zoznamy.pridajPolozky(z.id, [{ nazov: 'mydlo' }, { nazov: 'pasta', mnozstvo: '2', jednotka: 'ks' }, { nazov: 'papier' }]))
    await posun(20_000)
    expect(await stav(b)).toEqual(await stav(a))
    expect(await nazvy(sukromny(b), z.id)).toEqual(['mydlo', 'pasta', 'papier'])
    expect(await poznamky(sukromny(b))).toEqual(['Schôdzka'])
    expect(riadkovNaServeri(s)).toBe(pocetObalok(s))
  })

  test('S3 súbežné úpravy rôznych polí tej istej položky sa spoja', async () => {
    const { s, a, b } = await dveZariadenia()
    const l = sukromny(a).zoznamy.predvoleny.hodnota()
    await pockaj(sukromny(a).zoznamy.pridajPolozky(l, [{ nazov: 'mlieko' }, { nazov: 'chlieb' }, { nazov: 'maslo' }]))
    await zosynchronizovane(a, b)
    const [mlieko, , maslo] = await polozky(sukromny(a))
    a.vypniSiet()
    b.vypniSiet()
    await pockaj(sukromny(a).zoznamy.upravPolozku(l, mlieko!.id, { nazov: 'polotučné mlieko' }))
    await pockaj(sukromny(b).zoznamy.upravPolozku(l, mlieko!.id, { mnozstvo: '2', jednotka: 'l' }))
    await pockaj(sukromny(a).zoznamy.odskrtni(l, mlieko!.id, true))
    await pockaj(sukromny(b).zoznamy.presunPolozku(l, mlieko!.id))
    a.zapniSiet()
    b.zapniSiet()
    await zosynchronizovane(a, b)
    expect(await stav(b)).toEqual(await stav(a))
    expect(await nazvy(sukromny(a))).toEqual(['chlieb', 'maslo', 'polotučné mlieko'])
    expect((await polozky(sukromny(b)))[2]).toMatchObject({ id: mlieko!.id, nazov: 'polotučné mlieko', mnozstvo: '2', jednotka: 'l', odskrtnute: true })
    expect(maslo).toBeDefined()
    expect(s.offline.size).toBe(0)
  })

  test('S4 zmazanie vyhrá nad odškrtnutím, vrátenie prinesie aj odškrtnutie', async () => {
    const { a, b } = await dveZariadenia()
    const l = sukromny(a).zoznamy.predvoleny.hodnota()
    await pockaj(sukromny(a).zoznamy.pridajPolozky(l, [{ nazov: 'a' }, { nazov: 'b' }, { nazov: 'c' }]))
    await zosynchronizovane(a, b)
    const id = (await polozky(sukromny(a)))[1]!.id
    a.vypniSiet()
    b.vypniSiet()
    const v = await pockaj(sukromny(a).zoznamy.zmazPolozku(l, id))
    await pockaj(sukromny(b).zoznamy.odskrtni(l, id, true))
    a.zapniSiet()
    b.zapniSiet()
    await zosynchronizovane(a, b)
    expect(await nazvy(sukromny(a))).toEqual(['a', 'c'])
    expect(await nazvy(sukromny(b))).toEqual(['a', 'c'])
    await pockaj(v.vrat())
    await zosynchronizovane(a, b)
    expect(await nazvy(sukromny(b))).toEqual(['a', 'b', 'c'])
    expect((await polozky(sukromny(b)))[1]).toMatchObject({ id, odskrtnute: true })
    expect(await stav(b)).toEqual(await stav(a))
  })

  test('S5 súbežné presuny: rovnaké poradie, nič dvakrát, nič nechýba', async () => {
    const { a, b } = await dveZariadenia()
    const l = sukromny(a).zoznamy.predvoleny.hodnota()
    await pockaj(sukromny(a).zoznamy.pridajPolozky(l, ['a', 'b', 'c', 'd', 'e'].map((nazov) => ({ nazov }))))
    await zosynchronizovane(a, b)
    const n = new Nahoda(5)
    for (let kolo = 0; kolo < 10; kolo++) {
      a.vypniSiet()
      b.vypniSiet()
      const p = await polozky(sukromny(a))
      const spolocna = n.vyber(p).id
      for (const z of [a, b]) {
        await pockaj(sukromny(z).zoznamy.presunPolozku(l, spolocna, n.ano(0.2) ? undefined : n.vyber(p).id))
        await pockaj(sukromny(z).zoznamy.presunPolozku(l, n.vyber(p).id, n.vyber(p).id))
      }
      a.zapniSiet()
      b.zapniSiet()
      await zosynchronizovane(a, b)
      expect(await nazvy(sukromny(a))).toEqual(await nazvy(sukromny(b)))
      expect((await nazvy(sukromny(a))).sort()).toEqual(['a', 'b', 'c', 'd', 'e'])
    }
  })

  test('S6 dlho offline: 3 000 zmien na jednom, 200 na druhom', async () => {
    const { s, a, b } = await dveZariadenia()
    s.limitZaMinutu = Infinity
    a.vypniSiet()
    const doky: string[] = []
    for (let i = 0; i < 40; i++) doky.push((await pockaj(sukromny(b).poznamky.vytvor({ nazov: `b${i}` }))).id)
    for (let i = 0; i < 2960; i++) {
      const p = sukromny(b).poznamky.dopln(doky[i % 40]!, `riadok ${i}`, 'koniec')
      if (i % 40 === 39) await pockaj(p)
    }
    for (let i = 0; i < 200; i++) await pockaj(sukromny(a).poznamky.vytvor({ nazov: `a${i}`, text: 'offline' }))
    a.zapniSiet()
    await zosynchronizovane(a, b)
    expect(await stav(a)).toEqual(await stav(b))
    expect((await poznamky(sukromny(b))).filter((x) => x.startsWith('a'))).toHaveLength(200)
    expect((await pockaj(sukromny(a).poznamky.text(doky[0]!))).split('\n')).toHaveLength(74)
  }, 60_000)

  test('trvalé zmazanie po 30 dňoch: obsah zmizne aj zo zariadení, ktoré ho už mali', async () => {
    const { s, a, b } = await dveZariadenia()
    const { id } = sukromny(a).kontext
    const [p, vrateny] = [await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'x', text: 'STARY-TEXT' })), await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'vrátený' }))]
    await zosynchronizovane(a, b)
    await pockaj(sukromny(b).poznamky.zmaz(p.id))
    await pockaj(sukromny(b).poznamky.zmaz(vrateny.id))
    await zosynchronizovane(a, b)
    const den = 86_400_000
    const cas = Date.now()
    const poDnoch = async (dni: number, budik: boolean): Promise<number> => {
      vi.setSystemTime(cas + dni * den)
      if (budik) s.posunDni(0)
      const od = s.spravy.length
      for (const z of [a, b]) await z.restart()
      await zosynchronizovane(a, b)
      return s.spravy.slice(od).filter((x) => x.m.typ === 'posli').length
    }
    const obsah = (z: Zariadenie): Promise<string> => z.jadro.spravca.db.citaj(['zmeny', 'snimky'], async (t) => [...(await t.vsetky('zmeny')), ...(await t.vsetky('snimky'))].map((x) => new TextDecoder().decode(x.data)).join('|'))
    // V lehote sa nič nezisťuje.
    expect(await poDnoch(10, true)).toBe(0)
    await pockaj(sukromny(a).poznamky.obnov(vrateny.id))
    await zosynchronizovane(a, b)
    // Lehota uplynula, ale budík servera mešká: nič sa nezmaže a lehota sa nepredĺži.
    expect(await poDnoch(30.5, false)).toBe(2)
    for (const z of [a, b]) expect(await obsah(z)).toContain('STARY-TEXT')
    expect(await poDnoch(32, true)).toBeGreaterThan(0)
    for (const z of [a, b]) {
      expect(await obsah(z)).not.toContain('STARY-TEXT')
      expect(z.jadro.spravca.riadok(id, p.id)).toMatchObject({ zmazaneTrvalo: true })
      expect(z.jadro.spravca.riadok(id, p.id)!.hlavicka).toBeUndefined()
      expect(await poznamky(sukromny(z))).toEqual(['vrátený'])
      expect(z.udalost('podozrivy_server')).toEqual([])
      expect(z.udalost('obnovene_po_zmazani')).toEqual([])
    }
    // Potom už je ticho.
    expect(await poDnoch(40, true)).toBe(0)
  })

  test('S31 (časť) tri zariadenia: náhrobok po páde a oneskorený náhrobok obnoveného dokumentu', async () => {
    const s = new ServerVPamati()
    const [a, b, c] = ['A', 'B', 'C'].map((x) => new Zariadenie(x, s)) as [Zariadenie, Zariadenie, Zariadenie]
    await a.novyUcet('Mama')
    await zosynchronizovane(a)
    await sparuj(a, b)
    await sparuj(a, c)
    await zosynchronizovane(a, b, c)
    const { id } = sukromny(a).kontext
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'na zmazanie' }))
    const l = await pockaj(sukromny(a).zoznamy.hlavicky.pridaj({ nazov: 'Záhrada', triedenie: 'rucne' }))
    await pockaj(sukromny(a).zoznamy.pridajPolozky(l.id, [{ nazov: 'hlina' }]))
    await zosynchronizovane(a, b, c)
    // (b) zmazanie a pád skôr, než náhrobok odišiel
    const od = s.priestor(id).rady[0].length
    await pockaj(sukromny(a).poznamky.zmaz(p.id))
    a.zabi()
    expect(s.priestor(id).rady[0].slice(od).filter((x) => x.dok === p.id)).toEqual([])
    await a.znova()
    await zosynchronizovane(a, b, c)
    expect(s.priestor(id).rady[0].slice(od).filter((x) => x.dok === p.id).map((x) => x.druh)).toEqual([1, 3])
    // (c) C zmaže zoznam offline, A ho zmaže tiež, B ho obnoví a náhrobok od C príde posledný
    c.vypniSiet()
    await pockaj(sukromny(c).zoznamy.hlavicky.zmaz(l.id))
    await posun(5000)
    await pockaj(sukromny(a).zoznamy.hlavicky.zmaz(l.id))
    await zosynchronizovane(a, b)
    await posun(5000)
    await pockaj(sukromny(b).zoznamy.hlavicky.obnov(l.id))
    await zosynchronizovane(a, b)
    // Obálku C vyrobí ešte podľa toho, čo videl offline.
    const kluc = c.jadro.toto.ucet.sukromny.kluc
    s.priestor(id).podvrhni(0, podvrhnuta(c, { priestor: id, dok: l.id, okruh: 0, epocha: 0, kluc, druh: 3, text: '{"zmazane":1,"prilohy":[]}' }))
    c.zapniSiet()
    await zosynchronizovane(a, b, c)
    const nazvyZoznamov = async (z: Zariadenie): Promise<string[]> => (await pockaj(sukromny(z).zoznamy.hlavicky.vsetky.pripravene())).map((x) => x.nazov)
    const zije = (await nazvyZoznamov(a)).includes('Záhrada')
    for (const z of [b, c]) expect((await nazvyZoznamov(z)).includes('Záhrada')).toBe(zije)
    // Čo hovorí dokument, to hovorí aj posledný náhrobok v rade.
    expect(s.priestor(id).rady[0].filter((x) => x.dok === l.id && x.druh !== 1).at(-1)!.druh).toBe(zije ? 4 : 3)
    if (!zije) await pockaj(sukromny(b).zoznamy.hlavicky.obnov(l.id))
    await zosynchronizovane(a, b, c)
    // Ešte raz oneskorený náhrobok na živý dokument: klient ho sám zruší.
    s.priestor(id).podvrhni(0, podvrhnuta(c, { priestor: id, dok: l.id, okruh: 0, epocha: 0, kluc, druh: 3, text: '{"zmazane":1,"prilohy":[]}' }))
    for (const z of [a, b, c]) await z.restart()
    await zosynchronizovane(a, b, c)
    expect(s.priestor(id).rady[0].filter((x) => x.dok === l.id && x.druh !== 1).at(-1)!.druh).toBe(4)
    await uplynie(s, 31, [a, b, c])
    for (const z of [a, b, c]) await z.restart()
    await zosynchronizovane(a, b, c)
    for (const z of [a, b, c]) expect(await nazvy(sukromny(z), l.id)).toEqual(['hlina'])
    expect(s.priestor(id).rady[0].filter((x) => x.dok === l.id && x.druh === 1).every((x) => !dekodujObalku(x.bajty).prazdna)).toBe(true)
  })

  test('V2 obálka iného zariadenia a iného priestoru', async () => {
    const { s, a, b, r } = await rodina({ b: 'dospely' })
    const stavR = b.jadro.zlozkaRodiny!.stav!
    const posli = (obalka: Uint8Array): unknown[] => {
      const vysledky: unknown[] = []
      s.upravSpravu = (m) => {
        if (m.typ === 'prijate') vysledky.push(...m.vysledky)
        return m
      }
      s.priestor(r).prijmi([...s.priestor(r).spojenia].find((x) => x.kto === 'b')!, kodujSpravuKlienta({ typ: 'posli', cislo: 77, okruh: 0, obalky: [obalka] }))
      s.upravSpravu = undefined
      return vysledky
    }
    const dok = 'cd'.repeat(16)
    const spolocne = { dok, okruh: 0, epocha: 0, kluc: stavR.kluc(0, 0)!, text: zmenaHlavicky('poznamka', { nazov: 'podvrh' }) } as const
    // B pošle obálku podpísanú zariadením A.
    expect(posli(podvrhnuta(a, { ...spolocne, priestor: r }))).toEqual([{ dok, kod: 'nespravne' }])
    // Obálka vyrobená pre iný priestor: podpis pravého servera neprejde a ani podvrhnutú ju nikto neotvorí.
    const zInehoPriestoru = podvrhnuta(b, { ...spolocne, priestor: 'ab'.repeat(16) })
    expect(posli(zInehoPriestoru)).toEqual([{ dok, kod: 'nespravne' }])
    s.priestor(r).podvrhni(0, zInehoPriestoru)
    await posun(1000)
    await zosynchronizovane(a, b)
    for (const z of [a, b]) {
      expect(z.jadro.zlozkaRodiny!.prijimac.odlozenych('poskodena')).toBe(1)
      expect(await poznamky(rodinny(z))).toEqual([])
    }
    // Rad sa nezastavil.
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'ďalšia' }))
    await zosynchronizovane(a, b)
    expect(await poznamky(rodinny(b))).toEqual(['ďalšia'])
  })

  test('V9 tiché spojenie: len ping, bez odpovede do 10 s nové spojenie', async () => {
    const { s, a, b } = await dveZariadenia()
    await posun(5000)
    const od = s.ramce.length
    const spojeni = s.pocetSpojeni.get('A')!
    await posun(600_000, 1000)
    const tiche = s.ramce.slice(od).filter((x) => x.kto === 'A' && x.smer === 'na_server')
    expect(tiche.every((x) => x.data === 'ping')).toBe(true)
    expect(tiche.length).toBeGreaterThanOrEqual(9)
    expect(tiche.length).toBeLessThanOrEqual(10)
    expect(s.pocetSpojeni.get('A')).toBe(spojeni)
    // Sieť zmizla bez zatvorenia spojenia: odpoveď na ping nepríde.
    let bezOdpovedeOd = 0
    s.filter = (x) => {
      if (x.kto !== 'A' || bezOdpovedeOd < 0 || typeof x.data !== 'string' || x.smer !== 'na_server') return undefined
      if (bezOdpovedeOd === 0) bezOdpovedeOd = Date.now()
      return { data: [] }
    }
    await kym(() => s.pocetSpojeni.get('A') === spojeni + 1, 'nové spojenie', 90_000)
    expect(Date.now() - bezOdpovedeOd).toBeLessThanOrEqual(10_000)
    s.filter = undefined
    await pockaj(sukromny(b).poznamky.vytvor({ nazov: 'po výpadku' }))
    await zosynchronizovane(a, b)
    expect(await poznamky(sukromny(a))).toEqual(['po výpadku'])
  })

  test('zmena počas prípravy dávky synchronizáciu nezacyklí', async () => {
    const { s, a, b } = await dveZariadenia()
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'x' }))
    await zosynchronizovane(a, b)
    // Zmena, ktorú stihla vziať práve pripravovaná dávka: zberný čas ostal, ale poslať už netreba nič.
    a.jadro.zlozkaSukromneho!.sync.spinavy(p.id, 'hned')
    expect(a.jadro.zlozkaSukromneho!.sync.stav).toBe('synchronizuje')
    let kroky = 0
    const povodna = a.jadro.spravca.vyprazdni.bind(a.jadro.spravca)
    a.jadro.spravca.vyprazdni = () => (kroky++, povodna())
    const od = s.ramce.length
    await posun(10_000)
    expect(a.stavSync.stav).toBe('synchronizovane')
    expect(kroky).toBeLessThan(5)
    expect(s.ramce.length).toBe(od)
  })

  test('návrat siete krátko po neúspešnom pokuse sa nestratí', async () => {
    const { s, a, b } = await dveZariadenia()
    a.vypniSiet()
    await pockaj(sukromny(b).poznamky.vytvor({ nazov: 'x' }))
    await zosynchronizovane(b)
    // Toľko neúspechov, že ďalší pokus je naplánovaný až o niekoľko minút.
    await kym(() => {
      const posledny = s.pocetSpojeni.get('A')!
      return posledny >= 10
    }, 'veľa pokusov', 1_200_000)
    await posun(1000)
    s.zapni('A')
    a.jadro.synchronizacia.teraz()
    expect(await poznamky(sukromny(a))).toEqual([])
    await posun(9500)
    await zosynchronizovane(a, b)
    expect(await poznamky(sukromny(a))).toEqual(['x'])
  })

  test('návrat do popredia overí aj otvorené spojenie: stratené oznámenie a mŕtve spojenie', async () => {
    const { s, a, b } = await dveZariadenia()
    await posun(20_000)
    let strat = true
    s.filter = (x) => (x.kto === 'B' && x.smer === 'od_servera' && typeof x.data !== 'string' && x.data[0] === 68 && strat ? ((strat = false), { data: [] }) : undefined)
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'x' }))
    a.jadro.synchronizacia.odosli()
    await posun(10_000)
    expect(strat).toBe(false)
    expect(await poznamky(sukromny(b))).toEqual([])
    const spojeni = s.pocetSpojeni.get('B')!
    b.jadro.synchronizacia.teraz()
    await posun(1000)
    expect(await poznamky(sukromny(b))).toEqual(['x'])
    expect(s.pocetSpojeni.get('B')).toBe(spojeni)
    // Opakované volanie server nezaťažuje.
    const od = s.ramce.length
    for (let i = 0; i < 20; i++) b.jadro.synchronizacia.teraz()
    await posun(1000)
    expect(s.ramce.length).toBe(od)
    // Mŕtve spojenie: nič neprejde ani tam, ani späť, a nikto ho nezatvoril.
    await posun(20_000)
    const mrtve = s.pocetSpojeni.get('B')!
    s.filter = (x) => (x.kto === 'B' && s.pocetSpojeni.get('B') === mrtve ? { data: [] } : undefined)
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'y' }))
    a.jadro.synchronizacia.odosli()
    await posun(3000)
    b.jadro.synchronizacia.teraz()
    await posun(12_000)
    expect(await poznamky(sukromny(b))).toEqual(['x', 'y'])
  })

  test('trvalá chyba spracovania nepripája každú sekundu', async () => {
    const { s, a, b } = await dveZariadenia()
    a.vypniSiet()
    await pockaj(sukromny(b).poznamky.vytvor({ nazov: 'x' }))
    await zosynchronizovane(b)
    const povodna = a.jadro.spravca.importuj.bind(a.jadro.spravca)
    a.jadro.spravca.importuj = () => {
      throw new Chyba('plne')
    }
    const od = s.pocetSpojeni.get('A') ?? 0
    a.zapniSiet()
    await posun(60_000)
    expect((s.pocetSpojeni.get('A') ?? 0) - od).toBeLessThan(8)
    a.jadro.spravca.importuj = povodna
    await zosynchronizovane(a, b)
    expect(await poznamky(sukromny(a))).toEqual(['x'])
  })

  test('S8 dokument s vyšším citatel_min sa dá čítať, nie meniť', async () => {
    const { a, b } = await dveZariadenia()
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'z budúcnosti', text: 'text' }))
    await pockaj(a.jadro.spravca.pouzi(kam(sukromny(a), p.id, 'poznamka'), (d) => a.jadro.spravca.zmen(d, 'test', (doc) => doc.getMap('meta').set('citatel_min', 2))))
    await zosynchronizovane(a, b)
    const { poznamky: pb } = sukromny(b)
    expect(await pockaj(pb.text(p.id))).toBe('text')
    await expect(pockaj(pb.uprav(p.id, { nazov: 'x' }))).rejects.toMatchObject({ kod: 'len_na_citanie' })
    await expect(pockaj(pb.dopln(p.id, 'x', 'koniec'))).rejects.toMatchObject({ kod: 'len_na_citanie' })
    const o = await pockaj(pb.otvor(p.id))
    expect(o.lenNaCitanie).toBe(true)
    await pockaj(o.zatvor())
    expect(await pockaj(pb.text(p.id))).toBe('text')
  })

  test('S9 obálka z novšej verzie sa odloží a po aktualizácii použije', async () => {
    const { s, a, b } = await dveZariadenia()
    const p = s.priestor(sukromny(a).kontext.id)
    const kluc = a.jadro.toto.ucet.sukromny.kluc
    const dobra = podvrhnuta(a, { priestor: p.id, dok: '12'.repeat(16), okruh: 0, epocha: 0, kluc, text: zmenaHlavicky('poznamka', { nazov: 'budúca' }) })
    const [novaVerzia, novyDruh] = [Uint8Array.from(dobra), Uint8Array.from(dobra)]
    novaVerzia[0] = 9
    novyDruh[1] = 7
    p.podvrhni(0, novaVerzia)
    p.podvrhni(0, novyDruh)
    await posun(1000)
    const prijimac = b.jadro.zlozkaSukromneho!.prijimac
    expect(prijimac.odlozenych('verzia')).toBe(2)
    expect(b.stavSync.nezobrazitelneZmeny).toBe(true)
    expect(prijimac.stavOkruhu(0).kurzor).toBe(p.rady[0].length)
    // Ďalšie zmeny prichádzajú normálne.
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'bežná' }))
    await zosynchronizovane(a, b)
    expect(await poznamky(sukromny(b))).toEqual(['bežná'])
    // „Aktualizácia“: verzia jadra, ktorá túto obálku pozná (v úložisku je tá istá obálka v známom tvare).
    await pockaj(b.jadro.zatvor())
    const { Databaza } = await import('../src/ulozisko/databaza')
    const db = await pockaj(Databaza.otvor(b.idb))
    await pockaj(db.zapis(['odlozene'], async (t) => { for (const r of await t.vsetky('odlozene')) t.uloz('odlozene', { ...r, obalka: dobra }) }))
    db.zatvor()
    await b.znova()
    expect(b.jadro.zlozkaSukromneho!.prijimac.odlozenych('verzia')).toBe(0)
    expect(await poznamky(sukromny(b))).toEqual(['bežná', 'budúca'])
    await kym(() => !b.stavSync.nezobrazitelneZmeny, 'príznak zmizne')
  })

  test('S10 výpadok pred potvrdením v 30 náhodných bodoch', async () => {
    const { s, a, b } = await dveZariadenia()
    s.limitZaMinutu = Infinity
    const n = new Nahoda(10)
    let vypadky = 0
    for (let i = 0; i < 30; i++) {
      for (let k = 0; k <= n.cele(3); k++) await pockaj(sukromny(a).poznamky.vytvor({ nazov: `${i}-${k}` }))
      // Prvé potvrdenie sa stratí spolu so spojením.
      let este = 1
      s.filter = (r) => {
        if (este > 0 && r.kto === 'A' && r.smer === 'od_servera' && typeof r.data !== 'string' && dekodujSpravuServera(r.data).typ === 'prijate') {
          este--
          vypadky++
          setTimeout(() => s.pretrhni('A'), n.cele(3))
          return { data: [] }
        }
        return undefined
      }
      a.jadro.synchronizacia.teraz()
      await zosynchronizovane(a, b)
      s.filter = undefined
      if (i % 10 === 9) await posun(3_600_000, 60_000)
    }
    expect(vypadky).toBe(30)
    await zosynchronizovane(a, b)
    expect(await stav(b)).toEqual(await stav(a))
    // Každá poznámka je raz, hoci na serveri sú riadky navyše.
    const mena = await poznamky(sukromny(b))
    expect(new Set(mena).size).toBe(mena.length)
  }, 60_000)

  test('S11 medzera v rade: kurzor počká na doplnenie', async () => {
    const { s, a, b } = await dveZariadenia()
    const p = s.priestor(sukromny(a).kontext.id)
    const prijimac = b.jadro.zlozkaSukromneho!.prijimac
    const pred = p.rady[0].length
    expect(prijimac.stavOkruhu(0).kurzor).toBe(pred)
    const kluc = a.jadro.toto.ucet.sukromny.kluc
    const obalka = (i: number) => podvrhnuta(a, { priestor: p.id, dok: `${i}${i}`.repeat(16), okruh: 0, epocha: 0, kluc, text: zmenaHlavicky('poznamka', { nazov: `n${i}` }) })
    let zahod = false
    const kurzory: number[] = []
    s.filter = (r) => {
      if (r.kto !== 'B') return undefined
      if (r.smer === 'na_server' && typeof r.data !== 'string' && dekodujSpravuKlienta(r.data).typ === 'daj') kurzory.push(prijimac.stavOkruhu(0).kurzor)
      return zahod && r.smer === 'od_servera' ? { data: [] } : undefined
    }
    p.podvrhni(0, obalka(1))
    zahod = true
    p.podvrhni(0, obalka(2))
    zahod = false
    p.podvrhni(0, obalka(3))
    p.podvrhni(0, obalka(4))
    await posun(500, 10)
    // Žiadosť o doplnenie vyšla s kurzorom pred medzerou.
    expect(kurzory).toEqual([pred + 1])
    expect(prijimac.stavOkruhu(0).kurzor).toBe(pred + 4)
    expect(await poznamky(sukromny(b))).toEqual(['n1', 'n2', 'n3', 'n4'])
  })

  /** Prvý zápis prijatých zmien v zariadení potrvá `ms` navyše (preťažený alebo prebúdzajúci sa telefón). */
  const zdrzPrijem = (z: Zariadenie, ms: number): { zdrzane: boolean } => {
    const { db } = z.jadro.spravca
    const povodny = db.zapis.bind(db)
    const stavZdrzania = { zdrzane: false }
    db.zapis = (async (obchody: readonly string[], f: never) => {
      if (!stavZdrzania.zdrzane && obchody.includes('odlozene')) {
        stavZdrzania.zdrzane = true
        await new Promise((s) => setTimeout(s, ms))
      }
      return povodny(obchody as never, f)
    }) as typeof db.zapis
    return stavZdrzania
  }

  test('S36 spojenie skončí počas ukladania dávky: nové spojenie dočíta aj to, čo prišlo medzitým', async () => {
    let medzitym = 0
    // Čas na odpoveď je 10 s, nový pokus príde do 1,2 s; zápis dobehne pred, počas aj po prihlásení nového spojenia.
    for (let ms = 10_000; ms <= 13_000; ms += 100) {
      const { a, b } = await dveZariadenia()
      b.vypniSiet()
      await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'prvá' }))
      await zosynchronizovane(a)
      const z = zdrzPrijem(b, ms)
      b.zapniSiet()
      await kym(() => z.zdrzane, 'príjem prvej dávky')
      // Spojenie B práve vypršalo; server ho už nemá a novú zmenu mu nemá komu poslať.
      await kym(() => b.stavSync.stav === 'offline', 'koniec spojenia', 15_000)
      await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'druhá' }))
      a.jadro.synchronizacia.teraz()
      await posun(5000, 50)
      const naServeri = a.jadro.zlozkaSukromneho!.prijimac.stavOkruhu(0).kurzor
      const mam = b.jadro.zlozkaSukromneho!.prijimac.stavOkruhu(0).kurzor
      if (b.stavSync.stav === 'synchronizovane') expect([ms, mam, await poznamky(sukromny(b))]).toEqual([ms, naServeri, ['druhá', 'prvá']])
      await zosynchronizovane(a, b)
      medzitym++
    }
    expect(medzitym).toBe(31)
  })

  test('S37 správa stratená na otvorenom spojení: rozdiel zistí zariadenie samo a dovtedy po návrate netvrdí, že má všetko', async () => {
    const kurzor = (z: Zariadenie): number => z.jadro.zlozkaSukromneho!.prijimac.stavOkruhu(0).kurzor
    // (a) Stratí sa posledné oznámenie a nič ďalšie nepríde: žiadna medzera v rade, ktorú by bolo vidieť.
    {
      const { s, a, b } = await dveZariadenia()
      let stratene = 0
      s.filter = (r) => {
        if (stratene > 0 || r.kto !== 'B' || r.smer !== 'od_servera' || typeof r.data === 'string' || dekodujSpravuServera(r.data).typ !== 'nove') return undefined
        stratene++
        return { data: [] }
      }
      await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'stratená' }))
      await posun(20_000)
      expect([stratene, kurzor(a) - kurzor(b)]).toEqual([1, 1])
      const spojeni = s.pocetSpojeni.get('B')
      await posun(15 * 60_000, 1000)
      expect(await poznamky(sukromny(b))).toEqual(['stratená'])
      expect(s.pocetSpojeni.get('B')).toBe(spojeni)
    }
    // (b) Polozavreté spojenie: odpoveď na staršiu otázku ešte čaká na úložisko, potom už od servera nepríde nič.
    // Človek vráti aplikáciu do popredia; stará odpoveď nesmie platiť za overenie.
    for (const ms of [1000, 3000, 6000]) {
      const { s, a, b } = await dveZariadenia()
      b.vypniSiet()
      await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'prvá' }))
      await zosynchronizovane(a)
      await posun(11_000)
      const z = zdrzPrijem(b, ms)
      b.zapniSiet()
      await kym(() => z.zdrzane, 'príjem prvej dávky')
      s.filter = (r) => (r.kto === 'B' ? { data: [] } : undefined)
      await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'druhá' }))
      a.jadro.synchronizacia.teraz()
      await posun(500)
      b.jadro.synchronizacia.teraz()
      const tvrdenia: number[] = []
      for (let t = 0; t < 12_000; t += 100) {
        await posun(100)
        if (b.stavSync.stav === 'synchronizovane') tvrdenia.push(t)
      }
      expect([ms, tvrdenia, kurzor(a) - kurzor(b)]).toEqual([ms, [], 1])
      s.filter = undefined
      await zosynchronizovane(a, b)
    }
  })

  test('S12 veľká zmena: 600 kB text príde aj neskoršiemu zariadeniu; nad 4 MB skončí „plne“', async () => {
    const { s, a, b } = await dveZariadenia()
    const n = new Nahoda(12)
    const velky = Array.from({ length: 6000 }, () => Array.from({ length: 100 }, () => String.fromCharCode(97 + n.cele(26))).join('')).join('\n')
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'veľká' }))
    await pockaj(sukromny(a).poznamky.dopln(p.id, velky, 'koniec'))
    await pockaj(sukromny(a).poznamky.dopln(p.id, 'slovo', 'koniec'))
    await zosynchronizovane(a, b)
    const c = new Zariadenie('C', s)
    await sparuj(a, c)
    await zosynchronizovane(a, b, c)
    for (const z of [b, c]) {
      expect(await pockaj(sukromny(z).poznamky.text(p.id))).toBe(`${velky}\nslovo`)
      await z.restart()
      expect(await pockaj(sukromny(z).poznamky.text(p.id))).toBe(`${velky}\nslovo`)
    }
    const pred = await stav(a)
    const obri = 'á'.repeat(2_100_000)
    await expect(pockaj(sukromny(a).poznamky.dopln(p.id, obri, 'koniec'))).rejects.toMatchObject({ kod: 'plne' })
    await expect(pockaj(sukromny(a).poznamky.vytvor({ nazov: 'obrí', text: obri }))).rejects.toMatchObject({ kod: 'plne' })
    expect(await stav(a)).toEqual(pred)
  }, 60_000)

  test('S13 nové zariadenie dočíta 5 000 obálok v 60 dokumentoch bez snapshotov', async () => {
    const { s, a } = await dveZariadenia()
    const p = s.priestor(sukromny(a).kontext.id)
    const kluc = a.jadro.toto.ucet.sukromny.kluc
    // Rad vyrobíme priamo, ako keby ho iné zariadenia plnili mesiace.
    for (let i = 0; i < 60; i++) {
      const d = new LoroDoc()
      const dok = naHex(new Nahoda(1300 + i).bajty(16))
      for (let k = 0; k < 84; k++) {
        const od = d.version()
        d.getMap('meta').set('druh', 'poznamka')
        d.getMap('hlavicka').set('nazov', `poznámka ${i}, úprava ${k}`)
        d.commit()
        p.vloz(0, podvrhnuta(a, { priestor: p.id, dok, okruh: 0, epocha: 0, kluc, text: d.export({ mode: 'update', from: od }) }))
      }
    }
    expect(p.rady[0].length).toBeGreaterThan(5000)
    s.pretrhni('A')
    await zosynchronizovane(a)
    const od = performance.now()
    const n = new Zariadenie('N', s)
    await sparuj(a, n)
    await zosynchronizovane(a, n)
    console.log(`S13: načítanie ${p.rady[0].length} obálok trvalo ${Math.round(performance.now() - od)} ms skutočného času`)
    expect(await stav(n)).toEqual(await stav(a))
    expect(await poznamky(sukromny(n))).toHaveLength(60)
    for (const r of s.ramce) {
      if (r.kto !== 'N' || r.smer !== 'od_servera' || typeof r.data === 'string' || !r.url.includes('/s/')) continue
      const m = dekodujSpravuServera(r.data)
      if (m.typ === 'zmeny' || m.typ === 'nove') for (const o of m.obalky) expect(dekodujObalku(o).druh).not.toBe(2)
    }
  }, 60_000)

  test('S14 strata servera: priestory, reťaz, kľúče aj dokumenty sa nahrajú znova', async () => {
    const { s, a, b, r } = await rodina({ b: 'dospely' })
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'spoločná' }))
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'od B', text: 'x' }, { okruh: 'dospeli' }))
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'súkromná A' }))
    await pockaj(sukromny(b).poznamky.vytvor({ nazov: 'súkromná B' }))
    await zosynchronizovane(a, b)
    const [stavA, stavB] = [await stav(a), await stav(b)]
    a.vypniSiet()
    b.vypniSiet()
    s.priestory = new Map()
    a.zapniSiet()
    await zosynchronizovane(a)
    b.zapniSiet()
    await zosynchronizovane(a, b)
    expect(await stav(a)).toEqual(stavA)
    expect(await stav(b)).toEqual(stavB)
    expect(s.priestor(r).retaz!.n).toBe(1)
    const tretie = new Zariadenie('C', s)
    await sparuj(b, tretie)
    await zosynchronizovane(a, b, tretie)
    expect(await poznamky(rodinny(tretie))).toEqual(['od B', 'spoločná'])
    expect(await poznamky(sukromny(tretie))).toEqual(['súkromná B'])
    expect(await stav(tretie, { priestor: r })).toEqual(await stav(b, { priestor: r }))
  })

  test('S15 server vrátený v čase', async () => {
    const { s, a, b } = await dveZariadenia()
    s.limitZaMinutu = Infinity
    const p = s.priestor(sukromny(a).kontext.id)
    for (let i = 0; i < 20; i++) await pockaj(sukromny(a).poznamky.vytvor({ nazov: `a${i}` }))
    await zosynchronizovane(a, b)
    // (a) por_max klesne pod kurzor A.
    a.vypniSiet()
    b.vypniSiet()
    p.rady[0].splice(5)
    a.zapniSiet()
    await zosynchronizovane(a)
    b.zapniSiet()
    await zosynchronizovane(a, b)
    expect(await stav(b)).toEqual(await stav(a))
    // (b) por_max klesne, ale iní medzitým zapíšu viac, než kde je kurzor A.
    const kurzorA = a.jadro.zlozkaSukromneho!.prijimac.stavOkruhu(0).kurzor
    a.vypniSiet()
    p.rady[0].splice(10)
    s.pretrhni('B')
    await zosynchronizovane(b)
    for (let i = 0; i < 40; i++) await pockaj(sukromny(b).poznamky.vytvor({ nazov: `b${i}` }))
    await zosynchronizovane(b)
    expect(p.rady[0].length).toBeGreaterThan(kurzorA)
    const odmietnute = { n: 0 }
    s.upravSpravu = (m) => {
      if (m.typ === 'chyba' && m.kod === 'generacia') odmietnute.n++
      return m
    }
    a.zapniSiet()
    await zosynchronizovane(a, b)
    expect(odmietnute.n).toBe(1)
    expect(await stav(b)).toEqual(await stav(a))
    expect(await poznamky(sukromny(b))).toHaveLength(60)
    const c = new Zariadenie('C', s)
    await sparuj(b, c)
    await zosynchronizovane(a, b, c)
    expect(await poznamky(sukromny(c))).toHaveLength(60)
  })

  test('S16 denný limit: nič sa nestratí, pred skus_po sa nepripája ani po reštarte', async () => {
    const { s, a, b } = await dveZariadenia()
    const polnoc = Date.now() + 5 * 3_600_000
    s.stopDo = polnoc
    s.odmietaDo = polnoc
    s.pretrhni()
    for (let i = 0; i < 50; i++) await pockaj(sukromny(a).poznamky.vytvor({ nazov: `p${i}` }))
    await posun(60_000)
    expect(a.stavSync.stav).toBe('pozastavene')
    expect(a.stavSync.caka).toBe(50)
    const spojeni = s.pocetSpojeni.get('A')
    await a.restart()
    a.jadro.synchronizacia.teraz()
    await posun(polnoc - Date.now() - 1000, 60_000)
    expect(s.pocetSpojeni.get('A')).toBe(spojeni)
    // Po limite príde s náhodným odkladom do 30 minút.
    await posun(31 * 60_000, 10_000)
    await zosynchronizovane(a, b)
    expect(await poznamky(sukromny(b))).toHaveLength(50)
    expect(await stav(b)).toEqual(await stav(a))
  })

  test('S16 denný limit počas spojenia: posielanie sa zastaví a potom pokračuje', async () => {
    const { s, a, b } = await dveZariadenia()
    s.stopDo = Date.now() + 3_600_000
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'počas limitu' }))
    await posun(30_000)
    expect(a.stavSync).toMatchObject({ stav: 'pozastavene', caka: 1 })
    const poslane = pocetObalok(s)
    expect(poslane).toBeLessThan(20)
    await posun(100 * 60_000, 10_000)
    await zosynchronizovane(a, b)
    expect(await poznamky(sukromny(b))).toEqual(['počas limitu'])
  })

  test('S17 náhrobok a trvalé zmazanie po 30 dňoch', async () => {
    const { s, a, b } = await dveZariadenia()
    const [c, d] = [new Zariadenie('C', s), new Zariadenie('D', s)]
    await sparuj(a, c)
    await sparuj(a, d)
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'na zmazanie', text: 'pôvodné' }))
    await zosynchronizovane(a, b, c, d)
    c.vypniSiet()
    d.vypniSiet()
    await pockaj(sukromny(c).poznamky.dopln(p.id, 'moje úpravy', 'koniec'))
    await pockaj(sukromny(a).poznamky.zmaz(p.id))
    await zosynchronizovane(a, b)
    expect((await pockaj(sukromny(b).poznamky.kos.pripravene())).map((x) => x.id)).toEqual([p.id])
    await uplynie(s, 31, [a])
    const rad = s.priestor(p.priestor).rady[0].filter((x) => x.dok === p.id)
    expect(rad.filter((x) => x.druh === 1).every((x) => x.bajty.length === 40)).toBe(true)
    expect(rad.filter((x) => x.druh === 3)).toHaveLength(1)
    c.zapniSiet()
    d.zapniSiet()
    await zosynchronizovane(a, b, c, d)
    await posun(5000)
    await zosynchronizovane(a, b, c, d)
    for (const z of [a, b, c, d]) {
      const vsetky = await pockaj(sukromny(z).poznamky.hlavicky.pripravene())
      expect(vsetky.some((x) => x.id === p.id)).toBe(false)
    }
    // D o zmazaní nevedelo: poznámka mu nezmizne bez slova, ale je 30 dní v koši.
    expect((await pockaj(sukromny(d).poznamky.kos.pripravene())).map((x) => x.id)).toEqual([p.id])
    expect(s.priestor(p.priestor).rady[0].filter((x) => x.dok === p.id && x.druh === 4)).toEqual([])
    await uplynie(s, 31, [a, b, c, d])
    await zosynchronizovane(a, b, c, d)
    d.jadro.synchronizacia.teraz()
    await zosynchronizovane(a, b, c, d)
    // C mal vlastné úpravy: ostali v novej kópii a dostali ju všetci.
    const [u] = c.udalost('obnovene_po_zmazani')
    expect(u).toBeDefined()
    for (const z of [a, b, c, d]) expect(await pockaj(sukromny(z).poznamky.text(u!.novaKopia))).toBe('pôvodné\nmoje úpravy')
    for (const z of [a, b, d]) expect(z.udalost('obnovene_po_zmazani')).toEqual([])
    // C a D pôvodný obsah zo zariadenia naozaj zmazali.
    for (const z of [c, d]) {
      expect(z.jadro.spravca.riadok(p.priestor, p.id)).toMatchObject({ zmazaneTrvalo: true, spinavy: false })
      const zvysok = await z.jadro.spravca.db.citaj(['zmeny', 'snimky'], async (t) => [...(await t.vsetky('zmeny')), ...(await t.vsetky('snimky'))].filter((x) => x.dok === p.id))
      expect(zvysok).toEqual([])
    }
  })

  /** Poznámka, ktorá bola v koši, vrátila sa a obaja o tom vedia; server si pôvodný náhrobok ponechal. */
  const obnovenaPoznamka = async () => {
    const x = await dveZariadenia()
    const { s, a, b } = x
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'vrátená z koša', text: 'dôležitý obsah' }))
    await zosynchronizovane(a, b)
    await pockaj(sukromny(a).poznamky.zmaz(p.id))
    await zosynchronizovane(a, b)
    await pockaj(sukromny(a).poznamky.obnov(p.id))
    await zosynchronizovane(a, b)
    const pr = s.priestor(p.priestor)
    expect(pr.nahrobky.size).toBe(0)
    const rad = pr.rady[0].filter((r) => r.dok === p.id)
    return { ...x, p, pr, nahrobok: rad.find((r) => r.druh === 3)!.bajty, zmena: rad.find((r) => r.druh === 1)!.bajty }
  }
  const obsah = (z: Zariadenie, id: string): Promise<string> => pockaj(sukromny(z).poznamky.text(id))

  test('S17 zopakovaný starý náhrobok a vyprázdnený riadok obnovenú poznámku nezmažú', async () => {
    const { s, a, b, p, pr, nahrobok, zmena } = await obnovenaPoznamka()
    a.vypniSiet()
    b.vypniSiet()
    // B má navyše úpravu, ktorá ešte neodišla; ani tá nesmie byť zámienkou na zmazanie pôvodnej poznámky.
    await pockaj(sukromny(b).poznamky.dopln(p.id, 'dopísané', 'koniec'))
    await posun(1000)
    pr.vloz(0, nahrobok)
    pr.vloz(0, zmena.slice(0, DLZKA_HLAVICKY))
    const od = pr.rady[0].length
    a.zapniSiet()
    b.zapniSiet()
    await zosynchronizovane(a, b)
    for (const z of [a, b]) {
      expect(await poznamky(sukromny(z))).toEqual(['vrátená z koša'])
      expect(await obsah(z, p.id)).toBe('dôležitý obsah\ndopísané')
      expect(z.jadro.spravca.riadok(p.priestor, p.id)?.zmazaneTrvalo).toBeUndefined()
      expect(z.udalost('podozrivy_server').length).toBeGreaterThan(0)
      expect(z.udalost('obnovene_po_zmazani')).toEqual([])
    }
    // Náhrobok je znova zrušený a obsah, ktorý server zahodil, je na ňom späť: dostane ho aj nové zariadenie.
    expect(pr.rady[0].slice(od).filter((r) => r.dok === p.id && r.druh !== 1).at(-1)?.druh).toBe(4)
    const c = new Zariadenie('C', s)
    await sparuj(a, c)
    await zosynchronizovane(a, b, c)
    expect(await obsah(c, p.id)).toBe('dôležitý obsah\ndopísané')
    // Podozrenie sa neopakuje pri každom ďalšom overení.
    const podozreni = a.udalost('podozrivy_server').length
    await posun(3_600_000, 60_000)
    expect(a.udalost('podozrivy_server').length).toBe(podozreni)
  })

  test('S17 server natrvalo odmieta obnovenú poznámku: pokračuje pod novým Id a nič iné nezastaví', async () => {
    const { s, a, b, p, pr, nahrobok } = await obnovenaPoznamka()
    a.vypniSiet()
    b.vypniSiet()
    // Obe zariadenia do nej ešte niečo dopíšu; pri presťahovaní sa to musí spojiť, nie zdvojiť.
    await pockaj(sukromny(a).poznamky.dopln(p.id, 'z A', 'koniec'))
    await zosynchronizovane()
    await posun(1000)
    // To isté spraví poctivý server, keď zrušenie náhrobku nedostal včas (napr. pri plnej kvóte).
    pr.vloz(0, nahrobok)
    pr.nahrobky.set(`0|${p.id}`, { zmazatPo: 0, hotovo: true })
    pr.vyprazdni(0, p.id)
    a.zapniSiet()
    b.zapniSiet()
    await posun(60_000)
    await zosynchronizovane(a, b)
    const vsetky = async (z: Zariadenie) => pockaj(sukromny(z).poznamky.hlavicky.pripravene())
    for (const z of [a, b]) {
      expect((await vsetky(z)).map((x) => x.nazov)).toEqual(['vrátená z koša'])
      expect(await obsah(z, (await vsetky(z))[0]!.id)).toBe('dôležitý obsah\nz A')
      expect(z.jadro.spravca.riadok(p.priestor, p.id)?.zmazaneTrvalo).toBe(true)
    }
    expect((await vsetky(a))[0]!.id).toBe((await vsetky(b))[0]!.id)
    const podozreni = (): number => a.udalost('podozrivy_server').length + b.udalost('podozrivy_server').length
    const pred = podozreni()
    expect(pred).toBeGreaterThan(0)
    // Ostatné chodí ďalej a varovanie sa neopakuje.
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'celkom iná' }))
    await posun(20_000)
    expect(await poznamky(sukromny(b))).toEqual(['celkom iná', 'vrátená z koša'])
    await posun(3 * 3_600_000, 10_000)
    expect(podozreni()).toBe(pred)
    expect([a.stavSync.stav, a.stavSync.caka, b.stavSync.stav, b.stavSync.caka]).toEqual(['synchronizovane', 0, 'synchronizovane', 0])
  })

  test('S17 vec v koši server neskráti z 30 dní na nulu', async () => {
    const { s, a, b } = await dveZariadenia()
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'v koši', text: 'obsah' }))
    await zosynchronizovane(a, b)
    await pockaj(sukromny(a).poznamky.zmaz(p.id))
    await zosynchronizovane(a, b)
    const pr = s.priestor(p.priestor)
    const zmena = pr.rady[0].find((x) => x.dok === p.id && x.druh === 1)!.bajty
    const kos = async (z: Zariadenie): Promise<string[]> => (await pockaj(sukromny(z).poznamky.kos.pripravene())).map((x) => x.nazov)
    a.vypniSiet()
    b.vypniSiet()
    await posun(60_000)
    pr.vloz(0, zmena.slice(0, DLZKA_HLAVICKY))
    a.zapniSiet()
    b.zapniSiet()
    await zosynchronizovane(a, b)
    for (const z of [a, b]) {
      expect(await kos(z)).toEqual(['v koši'])
      expect(z.udalost('podozrivy_server')).toHaveLength(1)
    }
    // Dá sa vrátiť a obsah, ktorý server zahodil, dostane aj nové zariadenie.
    await pockaj(sukromny(b).poznamky.obnov(p.id))
    await zosynchronizovane(a, b)
    a.jadro.synchronizacia.teraz()
    await posun(11_000)
    b.jadro.synchronizacia.teraz()
    await zosynchronizovane(a, b)
    const c = new Zariadenie('C', s)
    await sparuj(a, c)
    await zosynchronizovane(a, b, c)
    for (const z of [a, b, c]) expect(await obsah(z, p.id)).toBe('obsah')
    // Po poctivých 30 dňoch zmizne.
    await pockaj(sukromny(a).poznamky.zmaz(p.id))
    await zosynchronizovane(a, b, c)
    await uplynie(s, 31, [a, b, c])
    for (const z of [a, b, c]) z.jadro.synchronizacia.teraz()
    await zosynchronizovane(a, b, c)
    for (const z of [a, b, c]) expect(z.jadro.spravca.riadok(p.priestor, p.id)?.zmazaneTrvalo).toBe(true)
  })

  test('S17 zariadenie, ktoré zmazanie ani obnovenie nevidelo, o poznámku nepríde bez slova', async () => {
    const { s, a, b } = await dveZariadenia()
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'vrátená z koša', text: 'dôležitý obsah' }))
    await zosynchronizovane(a, b)
    const pr = s.priestor(p.priestor)
    const pred = pr.rady[0].length
    b.vypniSiet()
    await posun(1000)
    await pockaj(sukromny(a).poznamky.zmaz(p.id))
    await zosynchronizovane(a)
    await pockaj(sukromny(a).poznamky.obnov(p.id))
    await zosynchronizovane(a)
    // Server zo zmien po odchode B nechá len hlavičky a zrušenie náhrobku zatají.
    const nove = pr.rady[0].slice(pred)
    const hlavicka = nove.find((x) => x.dok === p.id && x.druh === 1)!.bajty.slice(0, DLZKA_HLAVICKY)
    for (const x of nove) if (x.dok === p.id && x.druh !== 3) x.bajty = hlavicka
    a.vypniSiet()
    b.zapniSiet()
    await zosynchronizovane(b)
    // Náhrobok má minútu: nič sa nedeje. Po 30 dňoch sa už od poctivého zmazania nedá rozoznať, ide do koša.
    expect(await poznamky(sukromny(b))).toEqual(['vrátená z koša'])
    expect(b.udalost('podozrivy_server')).toHaveLength(1)
    await uplynie(s, 31, [b])
    await zosynchronizovane(b)
    expect(await poznamky(sukromny(b))).toEqual([])
    expect((await pockaj(sukromny(b).poznamky.kos.pripravene())).map((x) => x.nazov)).toEqual(['vrátená z koša'])
    // Len čo ju A ďalej upraví, je jasné, že žije, a z koša sa vráti sama.
    a.zapniSiet()
    await pockaj(sukromny(a).poznamky.dopln(p.id, 'a žije', 'koniec'))
    await zosynchronizovane(a, b)
    expect(await poznamky(sukromny(b))).toEqual(['vrátená z koša'])
  })

  test('S17 obnovenie, ktoré prišlo až po trvalom zmazaní: obsah ostane v novej poznámke', async () => {
    const { s, a, b } = await dveZariadenia()
    const d = new Zariadenie('D', s)
    await sparuj(a, d)
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'vrátená neskoro', text: 'obsah' }))
    await zosynchronizovane(a, b, d)
    d.vypniSiet()
    await pockaj(sukromny(a).poznamky.zmaz(p.id))
    await zosynchronizovane(a, b)
    b.vypniSiet()
    await pockaj(sukromny(b).poznamky.obnov(p.id))
    await uplynie(s, 31, [a])
    b.zapniSiet()
    // D o zmazaní nevie nič a zmenu, ktorá ho opisuje, už nemá odkiaľ dostať; má len náhrobok.
    d.zapniSiet()
    await zosynchronizovane(a, b, d)
    await posun(5000)
    await zosynchronizovane(a, b, d)
    const [u] = b.udalost('obnovene_po_zmazani')
    expect(u).toBeDefined()
    for (const z of [a, b, d]) {
      expect(await poznamky(sukromny(z))).toEqual(['vrátená neskoro'])
      expect(await obsah(z, u!.novaKopia)).toBe('obsah')
      expect(z.udalost('podozrivy_server')).toEqual([])
    }
    expect(b.jadro.spravca.riadok(p.priestor, p.id)).toMatchObject({ zmazaneTrvalo: true, spinavy: false })
    // D má pôvodnú v koši a môže ju vrátiť; pokračuje pod novým Id a ostatní ju dostanú tiež.
    expect((await pockaj(sukromny(d).poznamky.kos.pripravene())).map((x) => x.id)).toEqual([p.id])
    await pockaj(sukromny(d).poznamky.obnov(p.id))
    await zosynchronizovane(a, b, d)
    for (const z of [a, b, d]) {
      const vsetky = await pockaj(sukromny(z).poznamky.hlavicky.pripravene())
      expect(vsetky.map((x) => x.nazov)).toEqual(['vrátená neskoro', 'vrátená neskoro'])
      for (const x of vsetky) expect(await obsah(z, x.id)).toBe('obsah')
    }
    expect(d.jadro.spravca.riadok(p.priestor, p.id)?.zmazaneTrvalo).toBe(true)
  })

  test('S17 poznámku zmazali dvaja naraz: po 30 dňoch zmizne všade a bez podozrenia', async () => {
    const { s, a, b } = await dveZariadenia()
    const d = new Zariadenie('D', s)
    await sparuj(a, d)
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'na zmazanie', text: 'obsah' }))
    await zosynchronizovane(a, b, d)
    d.vypniSiet()
    b.vypniSiet()
    await pockaj(sukromny(a).poznamky.zmaz(p.id))
    await posun(5000)
    await pockaj(sukromny(b).poznamky.zmaz(p.id))
    b.zapniSiet()
    await zosynchronizovane(a, b)
    // Posledný náhrobok nemusí niesť ten čas, ktorý v dokumente vyhral.
    await uplynie(s, 31, [a, b])
    d.zapniSiet()
    await zosynchronizovane(a, b, d)
    // Zariadenia, ktoré obálky čítali pred vyprázdnením, sa na lehotu opýtajú samy.
    await uplynie(s, 31, [a, b, d])
    await zosynchronizovane(a, b, d)
    for (const z of [a, b, d]) {
      expect(z.jadro.spravca.riadok(p.priestor, p.id)).toMatchObject({ zmazaneTrvalo: true, spinavy: false })
      expect(z.udalost('podozrivy_server')).toEqual([])
    }
  })

  const vKosi = async (z: Zariadenie): Promise<string[]> => (await pockaj(sukromny(z).poznamky.kos.pripravene())).map((x) => x.nazov)
  const zmazanaTrvalo = (z: Zariadenie, p: { readonly priestor: string; readonly id: string }): boolean => z.jadro.spravca.riadok(p.priestor, p.id)?.zmazaneTrvalo === true

  test.each([
    ['obnovenie videli obe', false],
    ['B sa o obnovení aj druhom zmazaní dozvie naraz', true],
  ] as const)('S17 druhé zmazanie po mesiaci má vlastných 30 dní, aj keď server zopakuje prvý náhrobok: %s', async (_, naraz) => {
    const { s, a, b } = await dveZariadenia()
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'druhýkrát v koši', text: 'obsah' }))
    await zosynchronizovane(a, b)
    await pockaj(sukromny(a).poznamky.zmaz(p.id))
    await zosynchronizovane(a, b)
    if (naraz) b.vypniSiet()
    const pr = s.priestor(p.priestor)
    const prvy = pr.rady[0].find((x) => x.dok === p.id && x.druh === 3)!.bajty
    const zmena = pr.rady[0].find((x) => x.dok === p.id && x.druh === 1)!.bajty
    await pockaj(sukromny(a).poznamky.obnov(p.id))
    await zosynchronizovane(...(naraz ? [a] : [a, b]))
    await uplynie(s, 35, [a, b])
    await zosynchronizovane(...(naraz ? [a] : [a, b]))
    await pockaj(sukromny(a).poznamky.zmaz(p.id))
    await zosynchronizovane(...(naraz ? [a] : [a, b]))
    a.vypniSiet()
    b.vypniSiet()
    await posun(60_000)
    pr.vloz(0, prvy)
    pr.vloz(0, zmena.slice(0, DLZKA_HLAVICKY))
    a.zapniSiet()
    b.zapniSiet()
    await posun(120_000)
    for (const z of [a, b]) {
      expect(await vKosi(z)).toEqual(['druhýkrát v koši'])
      expect(await obsah(z, p.id)).toBe('obsah')
      expect(z.udalost('podozrivy_server')).toHaveLength(1)
    }
    await uplynie(s, 31, [a, b])
    await zosynchronizovane(a, b)
    for (const z of [a, b]) expect(zmazanaTrvalo(z, p)).toBe(true)
  })

  test('S17 vec z koša obnovená a hneď znova zmazaná: 30 dní sa ráta od druhého zmazania aj na serveri', async () => {
    const { s, a, b } = await dveZariadenia()
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'rozmyslel som si to', text: 'obsah' }))
    await zosynchronizovane(a, b)
    await pockaj(sukromny(a).poznamky.zmaz(p.id))
    await zosynchronizovane(a, b)
    await uplynie(s, 20, [a, b])
    await zosynchronizovane(a, b)
    // Obnovenie nestihlo odísť, na server príde až výsledok.
    a.vypniSiet()
    await pockaj(sukromny(a).poznamky.obnov(p.id))
    await posun(1000)
    await pockaj(sukromny(a).poznamky.zmaz(p.id))
    a.zapniSiet()
    await zosynchronizovane(a, b)
    await uplynie(s, 15, [a, b])
    await zosynchronizovane(a, b)
    for (const z of [a, b]) {
      expect(await vKosi(z)).toEqual(['rozmyslel som si to'])
      expect(z.udalost('podozrivy_server')).toEqual([])
    }
    const c = new Zariadenie('C', s)
    await sparuj(a, c)
    await zosynchronizovane(a, b, c)
    expect(await obsah(c, p.id)).toBe('obsah')
    await uplynie(s, 16, [a, b, c])
    await zosynchronizovane(a, b, c)
    expect([a, b].map((z) => zmazanaTrvalo(z, p))).toEqual([true, true])
    // C o zmazaní vie len 16 dní, na lehotu sa servera opýta neskôr.
    await uplynie(s, 15, [a, b, c])
    await zosynchronizovane(a, b, c)
    for (const z of [a, b, c]) {
      expect(zmazanaTrvalo(z, p)).toBe(true)
      expect(z.udalost('podozrivy_server')).toEqual([])
    }
  })

  test.each([
    ['mažúce zariadenie má hodiny o 5 dní popredu', 5, 0],
    ['čítajúce zariadenie má hodiny o 5 dní pozadu', 0, -5],
  ] as const)('S17 rozdielne hodiny, poctivý server: po 30 dňoch zmizne všade a bez podozrenia: %s', async (_, dniA, dniB) => {
    const s = new ServerVPamati()
    const sHodinami = (dni: number): Siet => ({
      soket: (k, u) => s.soket(k, u),
      fetch: (k, u, m) => s.fetch(k, u, m),
      hodiny: () => Date.now() + dni * 86_400_000,
      pretrhni: (k) => s.pretrhni(k),
      vypni: (k) => s.vypni(k),
      zapni: (k) => s.zapni(k),
    })
    const a = new Zariadenie('A', sHodinami(dniA))
    const b = new Zariadenie('B', sHodinami(dniB))
    await a.novyUcet('Mama')
    await zosynchronizovane(a)
    await sparuj(a, b)
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'do koša', text: 'obsah' }))
    await zosynchronizovane(a, b)
    await pockaj(sukromny(a).poznamky.zmaz(p.id))
    await zosynchronizovane(a, b)
    await uplynie(s, 31, [a, b])
    await zosynchronizovane(a, b)
    await posun(120_000, 1000)
    for (const z of [a, b]) {
      expect(z.udalost('podozrivy_server')).toEqual([])
      expect(zmazanaTrvalo(z, p)).toBe(true)
    }
  })

  test('V18 vyčerpaný podiel čítania rodiny nezastaví súkromný priestor ani odosielanie', async () => {
    const { s, a, b, r } = await rodina({ b: 'dospely' })
    const b2 = new Zariadenie('B2', s)
    await sparuj(b, b2)
    await zosynchronizovane(a, b, b2)
    const polnoc = (Math.floor(Date.now() / 86_400_000) + 1) * 86_400_000
    b.vypniSiet()
    await posun(1000)
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'rodinná 1' }))
    await zosynchronizovane(a)
    s.upravSpravu = (m, p, komu) => (komu.kto === 'b' && p.id === r && m.typ === 'zmeny' && Date.now() < polnoc ? { typ: 'chyba', na: 'daj', kod: 'preplnene', okruh: m.okruh, skus_po: polnoc } : m)
    b.zapniSiet()
    await posun(30_000)
    expect(b.stavSync.stav).toBe('pozastavene')
    await b.restart()
    await posun(30_000)
    // Súkromné chodí, vlastná zmena do rodiny odíde a nové veci z rodiny prichádzajú; chýba len to staršie.
    await pockaj(sukromny(b2).poznamky.vytvor({ nazov: 'súkromná z B2' }))
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'rodinná od B' }))
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'rodinná 2' }))
    await posun(60_000)
    expect(await poznamky(sukromny(b))).toEqual(['súkromná z B2'])
    expect(await poznamky(rodinny(a))).toEqual(['rodinná 1', 'rodinná 2', 'rodinná od B'])
    expect(await poznamky(rodinny(b))).toEqual(['rodinná 2', 'rodinná od B'])
    expect(b.stavSync.stav).toBe('pozastavene')
    // Žiadna slučka: do polnoci sa na rad znova nepýta (iba po novom spojení alebo návrate do popredia).
    const otazok = (): number => s.spravy.filter((x) => x.kto === 'b' && x.priestor === r && x.m.typ === 'daj').length
    const pred = otazok()
    await posun(600_000, 1000)
    expect(otazok() - pred).toBeLessThanOrEqual(2)
    await posun(polnoc - Date.now() + 2_400_000, 60_000)
    await zosynchronizovane(a, b, b2)
    expect(await poznamky(rodinny(b))).toEqual(['rodinná 1', 'rodinná 2', 'rodinná od B'])
  })

  test('S18 obnovenie z koša na inom zariadení', async () => {
    const { s, a, b } = await dveZariadenia()
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'vrátená', text: 'x' }))
    await zosynchronizovane(a, b)
    await pockaj(sukromny(a).poznamky.zmaz(p.id))
    await zosynchronizovane(a, b)
    expect(s.priestor(p.priestor).nahrobky.size).toBe(1)
    await uplynie(s, 29, [a, b])
    await pockaj(sukromny(b).poznamky.obnov(p.id))
    await zosynchronizovane(a, b)
    expect(s.priestor(p.priestor).nahrobky.size).toBe(0)
    await uplynie(s, 5, [a, b])
    await a.restart()
    await zosynchronizovane(a, b)
    for (const z of [a, b]) expect(await pockaj(sukromny(z).poznamky.text(p.id))).toBe('x')
    expect(await poznamky(sukromny(a))).toEqual(['vrátená'])
  })

  test('S19 odmietnutá obálka neblokuje ostatné', async () => {
    const { s, a, b } = await dveZariadenia()
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'mŕtva' }))
    await zosynchronizovane(a, b)
    a.vypniSiet()
    await pockaj(sukromny(b).poznamky.zmaz(p.id))
    await zosynchronizovane(b)
    await uplynie(s, 31, [a, b])
    await pockaj(sukromny(a).poznamky.uprav(p.id, { nazov: 'mŕtva, upravená' }))
    for (let i = 0; i < 9; i++) await pockaj(sukromny(a).poznamky.vytvor({ nazov: `živá ${i}` }))
    // Klient najprv číta; aby naozaj poslal aj obálku zmazaného dokumentu, náhrobok uvidí až potom.
    const rad = s.priestor(p.priestor).rady[0]
    const koniec = rad.splice(rad.findIndex((x) => x.dok === p.id && x.bajty.length === 40 && x.druh === 1))
    const vysledky: number[] = []
    s.upravSpravu = (m, _p, komu) => {
      if (komu.kto === 'A' && m.typ === 'prijate' && m.vysledky.some((v) => 'kod' in v)) vysledky.push(m.vysledky.filter((v) => 'por' in v).length, m.vysledky.filter((v) => 'kod' in v && v.kod === 'zmazany').length)
      return m
    }
    // Reťaz stôp ostáva platná: chýbajúce riadky sa vrátia hneď po prvom prečítaní.
    let vratene = false
    s.filter = (r) => {
      if (!vratene && r.kto === 'A' && r.smer === 'na_server' && typeof r.data !== 'string' && r.url.includes('/s/') && dekodujSpravuKlienta(r.data).typ === 'posli') {
        vratene = true
        rad.push(...koniec)
      }
      return undefined
    }
    a.zapniSiet()
    await kym(() => vysledky.length > 0, 'odmietnutie')
    expect(vysledky).toEqual([9, 1])
    await zosynchronizovane(a, b)
    await posun(5000)
    await zosynchronizovane(a, b)
    expect((await poznamky(sukromny(b))).filter((x) => x.startsWith('živá'))).toHaveLength(9)
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'ďalšia' }))
    await zosynchronizovane(a, b)
    expect(await poznamky(sukromny(b))).toContain('ďalšia')
    expect(a.udalost('obnovene_po_zmazani')).toHaveLength(1)
  })

  test('S24 zápis tesne pred ukončením dorazí po novom štarte', async () => {
    const { a, b } = await dveZariadenia()
    await pockaj(sukromny(a).zoznamy.pridajPolozky(sukromny(a).zoznamy.predvoleny.hodnota(), [{ nazov: 'na poslednú chvíľu' }]))
    a.zabi()
    await posun(5000)
    expect(await nazvy(sukromny(b))).toEqual([])
    await a.znova()
    await zosynchronizovane(a, b)
    expect(await nazvy(sukromny(b))).toEqual(['na poslednú chvíľu'])
  })

  test('S25 cudzie zmeny sa neposielajú späť', async () => {
    const { s, a, b } = await dveZariadenia()
    s.limitZaMinutu = Infinity
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'x', text: 'začiatok' }))
    for (let i = 0; i < 500; i++) {
      const z = sukromny(a).poznamky.dopln(p.id, `riadok ${i}`, 'koniec')
      if (i % 25 === 24) {
        await pockaj(z)
        a.jadro.synchronizacia.teraz()
        await zosynchronizovane(a, b)
      }
    }
    const od = s.ramce.length
    await pockaj(sukromny(b).poznamky.uprav(p.id, { farba: 3 }))
    await zosynchronizovane(a, b)
    const obalky = s.ramce.slice(od).flatMap((r) => {
      if (r.kto !== 'B' || r.smer !== 'na_server' || typeof r.data === 'string') return []
      const m = dekodujSpravuKlienta(r.data)
      return m.typ === 'posli' ? m.obalky : []
    })
    expect(obalky).toHaveLength(1)
    expect(obalky[0]!.length).toBeLessThan(1000)
    expect(await stav(b)).toEqual(await stav(a))
  })

  test('S26 otvorená poznámka: cudzie zmeny počkajú na prestávku a prežijú pád', async () => {
    const { s, a, b } = await dveZariadenia()
    s.limitZaMinutu = Infinity
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'x', text: 'a' }))
    await zosynchronizovane(a, b)
    const o = await pockaj(sukromny(a).poznamky.otvor(p.id))
    for (let i = 0; i < 150; i++) {
      pis(o, `${i} `)
      o.oznamPisanie()
      if (i % 30 === 10) {
        await pockaj(sukromny(b).poznamky.dopln(p.id, `od B ${i}`, 'zaciatok'))
        b.jadro.synchronizacia.teraz()
      }
      await posun(200)
    }
    await dobehni()
    expect(o.cakajuceZmeny.hodnota()).toBe(5)
    expect(await a.jadro.spravca.pouzi(kam(sukromny(a), p.id, 'poznamka'), (d) => d.riadkov)).toBeLessThan(100)
    a.zabi()
    await a.znova()
    const text = await pockaj(sukromny(a).poznamky.text(p.id))
    for (let i = 0; i < 150; i++) expect(text).toContain(`${i} `)
    expect(text.match(/od B/gu)).toHaveLength(5)
    await zosynchronizovane(a, b)
    expect(await stav(b)).toEqual(await stav(a))
    // Po prestávke v písaní sa cudzia zmena pustí sama.
    const o2 = await pockaj(sukromny(a).poznamky.otvor(p.id))
    pis(o2, 'x')
    o2.oznamPisanie()
    await pockaj(sukromny(b).poznamky.dopln(p.id, 'posledná', 'zaciatok'))
    b.jadro.synchronizacia.teraz()
    await posun(500)
    expect(o2.cakajuceZmeny.hodnota()).toBe(1)
    await posun(3500)
    expect(o2.cakajuceZmeny.hodnota()).toBe(0)
    expect((o2.dokument as LoroDoc).toJSON().telo.children[0].children[0]).toBe('posledná')
    await pockaj(o2.zatvor())
  }, 60_000)

  test('S27 okruh dokumentu je pevný', async () => {
    const { s, a, d, r } = await rodina({ d: 'dieta' })
    const p = await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'pre dospelých', text: 'tajné' }, { okruh: 'dospeli' }))
    await zosynchronizovane(a, d)
    const pred = await stav(a, { priestor: r })
    const kluc = d.jadro.zlozkaRodiny!.stav!.kluc(0, 0)!
    s.priestor(r).podvrhni(0, podvrhnuta(d, { priestor: r, dok: p.id, okruh: 0, epocha: 0, kluc, text: zmenaHlavicky('poznamka', { nazov: 'prepísaná' }) }))
    s.priestor(r).podvrhni(0, podvrhnuta(d, { priestor: r, dok: p.id, okruh: 0, epocha: 0, kluc, druh: 3, text: '{"zmazane":1,"prilohy":[]}' }))
    await posun(5000)
    expect(await stav(a, { priestor: r })).toEqual(pred)
    expect(a.jadro.spravca.riadok(r, p.id)).toMatchObject({ okruh: 1 })
    expect(a.jadro.spravca.riadok(r, p.id)!.nahrobok).toBeUndefined()
    expect(await poznamky(rodinny(a))).toEqual(['pre dospelých'])
  })

  test('S29 server hlási starú epochu: nič sa neodošle', async () => {
    const { s, a, b, c, r } = await rodina({ b: 'dospely', c: 'dospely' })
    await pockaj(a.jadro.rodina.odober(c.jadro.toto.ucet.idClena))
    await zosynchronizovane(a, b)
    expect(b.jadro.zlozkaRodiny!.stav!.najvyssiaEpocha(0)).toBe(1)
    s.priestor(r).epochy = [0, 0]
    s.upravSpravu = (m) => (m.typ === 'vitaj' && m.clenstvo_n !== null ? { ...m, okruhy: m.okruhy.map((o) => ({ ...o, epocha: 0 })) } : m)
    const od = s.spravy.length
    // Hlavný účet je bez siete, aby kľúče nemal kto vrátiť; skúša sa obyčajný dospelý.
    a.vypniSiet()
    s.pretrhni('b')
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'po odobratí' }))
    await posun(30_000)
    expect(b.stavSync.stav).toBe('chyba')
    expect(b.udalost('podozrivy_server').length).toBeGreaterThan(0)
    const poslane = s.spravy.slice(od).filter((x) => x.priestor === r && x.kto === 'b' && x.m.typ === 'posli')
    expect(poslane).toEqual([])
    // Hlavný účet balíky nahrá znova a všetko sa rozbehne; ani on nič nezašifruje starým kľúčom.
    s.upravSpravu = undefined
    a.zapniSiet()
    await zosynchronizovane(a)
    s.pretrhni('b')
    await zosynchronizovane(a, b)
    expect(await poznamky(rodinny(a))).toContain('po odobratí')
    for (const x of s.spravy.slice(od)) {
      if (x.priestor === r && x.m.typ === 'posli') for (const o of x.m.obalky) expect(dekodujObalku(o).epocha).toBe(1)
    }
  })

  test('S29 po strate servera člen do rodiny neposiela, kým hlavný účet nenahrá kľúče', async () => {
    const { s, a, b, r } = await rodina({ b: 'dospely' })
    a.vypniSiet()
    b.vypniSiet()
    s.priestory = new Map()
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'čaká' }))
    b.zapniSiet()
    await posun(60_000)
    expect(s.priestor(r).generacia).not.toBeNull()
    expect(s.priestor(r).rady[0]).toHaveLength(0)
    expect(b.stavSync.cakaNaKluc).toBe(true)
    a.zapniSiet()
    await zosynchronizovane(a, b)
    expect(await poznamky(rodinny(a))).toEqual(['čaká'])
    expect(await stav(a, { priestor: r })).toEqual(await stav(b, { priestor: r }))
  })

  test('S30 stará epocha v rade za novou sa nepoužije', async () => {
    const { s, a, b, c, r } = await rodina({ b: 'dospely', c: 'dospely' })
    const p = await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'pôvodná', text: 'x' }, { okruh: 'dospeli' }))
    await zosynchronizovane(a, b, c)
    const stare = [c.jadro.zlozkaRodiny!.stav!.kluc(0, 0)!, c.jadro.zlozkaRodiny!.stav!.kluc(1, 0)!]
    await pockaj(a.jadro.rodina.odober(c.jadro.toto.ucet.idClena))
    await zosynchronizovane(a, b)
    await pockaj(rodinny(a).poznamky.uprav(p.id, { nazov: 'po výmene' }))
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'vo vsetci' }))
    await zosynchronizovane(a, b)
    const pred = await stav(b, { priestor: r })
    const priestor = s.priestor(r)
    priestor.podvrhni(1, podvrhnuta(c, { priestor: r, dok: p.id, okruh: 1, epocha: 0, kluc: stare[1]!, text: zmenaHlavicky('poznamka', { nazov: 'podvrh' }) }))
    priestor.podvrhni(1, podvrhnuta(c, { priestor: r, dok: p.id, okruh: 1, epocha: 0, kluc: stare[1]!, druh: 3, hned: true, text: '{"zmazane":1,"prilohy":[]}' }))
    priestor.podvrhni(0, podvrhnuta(c, { priestor: r, dok: 'cd'.repeat(16), okruh: 0, epocha: 0, kluc: stare[0]!, text: zmenaHlavicky('poznamka', { nazov: 'podvrh 2' }) }))
    await posun(3000)
    for (const z of [a, b]) {
      expect(z.jadro.zlozkaRodiny!.prijimac.odlozenych('poskodena')).toBe(3)
      expect(await stav(z, { priestor: r })).toEqual(pred)
    }
    // Ani vynútené čítanie od začiatku podvrh nepustí.
    priestor.generacia = 'ef'.repeat(16)
    s.pretrhni()
    await zosynchronizovane(a, b)
    expect(await stav(b, { priestor: r })).toEqual(pred)
    expect(await poznamky(rodinny(b))).toEqual(['po výmene', 'vo vsetci'])
  })

  test('S31 (časť) náhrobok po páde a oneskorený náhrobok', async () => {
    // (b) zmazanie a pád do 1 s
    const { s, a, b } = await dveZariadenia()
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'zmazaná', text: 'x' }))
    await zosynchronizovane(a, b)
    await pockaj(sukromny(a).poznamky.zmaz(p.id))
    a.zabi()
    await posun(3000)
    expect(s.priestor(p.priestor).nahrobky.size).toBe(0)
    await a.znova()
    await zosynchronizovane(a, b)
    expect(s.priestor(p.priestor).nahrobky.size).toBe(1)
    expect(await poznamky(sukromny(b))).toEqual([])
    // (c) C zmaže offline, A zmaže, B obnoví, potom príde náhrobok C ako posledný
    const c = new Zariadenie('C', s)
    await sparuj(a, c)
    const l = await pockaj(sukromny(a).zoznamy.hlavicky.pridaj({ nazov: 'zoznam', triedenie: 'rucne' }))
    await pockaj(sukromny(a).zoznamy.pridajPolozky(l.id, [{ nazov: 'vec' }]))
    await zosynchronizovane(a, b, c)
    c.vypniSiet()
    await pockaj(sukromny(c).zoznamy.hlavicky.zmaz(l.id))
    await pockaj(sukromny(a).zoznamy.hlavicky.zmaz(l.id))
    await zosynchronizovane(a, b)
    await pockaj(sukromny(b).zoznamy.hlavicky.obnov(l.id))
    // B obnovil neskôr než C zmazal; aby to platilo aj pre Loro, urobí po obnove ešte zmeny.
    await pockaj(sukromny(b).zoznamy.hlavicky.uprav(l.id, { nazov: 'obnovený' }))
    await zosynchronizovane(a, b)
    c.zapniSiet()
    await zosynchronizovane(a, b, c)
    await a.restart()
    await b.restart()
    await zosynchronizovane(a, b, c)
    await uplynie(s, 31, [a, b, c])
    await c.restart()
    await zosynchronizovane(a, b, c)
    const zmazaneU = await Promise.all([a, b, c].map(async (z) => (await pockaj(sukromny(z).zoznamy.hlavicky.vsetky.pripravene())).some((x) => x.id === l.id)))
    // Všetci sa zhodnú a server drží obsah práve vtedy, keď je zoznam živý.
    expect(new Set(zmazaneU).size).toBe(1)
    const obsahNaServeri = s.priestor(l.priestor).rady[0].some((x) => x.dok === l.id && x.druh === 1 && x.bajty.length > 40)
    expect(obsahNaServeri).toBe(zmazaneU[0])
    expect(zmazaneU[0]).toBe(true)
    expect(await nazvy(sukromny(c), l.id)).toEqual(['vec'])
  })

  test('S35 poškodené obálky rad nezastavia', async () => {
    const { s, a, b, d, r } = await rodina({ b: 'dospely', d: 'dieta' })
    const kluc = d.jadro.zlozkaRodiny!.stav!.kluc(0, 0)!
    const priestor = s.priestor(r)
    const spolocne = { priestor: r, okruh: 0 as const, epocha: 0 }
    priestor.podvrhni(0, podvrhnuta(d, { ...spolocne, dok: '01'.repeat(16), kluc: new Nahoda(35).bajty(32), text: 'nahodné' }))
    priestor.podvrhni(0, podvrhnuta(d, { ...spolocne, dok: '02'.repeat(16), kluc, text: 'toto Loro odmietne' }))
    const poskodenaKopia = zmenaHlavicky('poznamka', { nazov: 'x' })
    poskodenaKopia[poskodenaKopia.length - 3]! ^= 255
    priestor.podvrhni(0, podvrhnuta(d, { ...spolocne, dok: '03'.repeat(16), kluc, text: poskodenaKopia }))
    await pockaj(rodinny(d).poznamky.vytvor({ nazov: 'platná' }))
    await zosynchronizovane(a, b, d)
    for (const z of [a, b]) {
      expect(z.jadro.zlozkaRodiny!.prijimac.odlozenych('poskodena')).toBe(3)
      expect(z.jadro.zlozkaRodiny!.prijimac.stavOkruhu(0).kurzor).toBe(priestor.rady[0].length)
      expect(await poznamky(rodinny(z))).toEqual(['platná'])
    }
    // Nové spojenie nič neopakuje.
    const od = s.spravy.length
    s.pretrhni('b')
    await zosynchronizovane(b)
    const daj = s.spravy.slice(od).filter((x) => x.kto === 'b' && x.priestor === r && x.m.typ === 'daj' && x.m.okruh === 0)
    expect(daj).toHaveLength(1)
    expect((daj[0]!.m as { od: number }).od).toBe(priestor.rady[0].length)
  })

  test('V11 limit za minútu: 300 dokumentov odíde bez zásahu', async () => {
    const { s, a, b } = await dveZariadenia()
    a.vypniSiet()
    for (let i = 0; i < 300; i++) await pockaj(sukromny(a).poznamky.vytvor({ nazov: `${i}` }))
    a.zapniSiet()
    await zosynchronizovane(a, b)
    expect(await poznamky(sukromny(b))).toHaveLength(300)
    expect(s.pocetSpojeni.get('A')).toBeLessThan(6)
  }, 60_000)

  test('podvrhnutá správa servera, ktorú klient nevie prečítať, sa ignoruje', async () => {
    const { s, a, b } = await dveZariadenia()
    s.filter = (r) => (r.kto === 'B' && r.smer === 'od_servera' && typeof r.data !== 'string' ? { data: [Uint8Array.of(200, 0, 0, 0, 0), new Nahoda(1).bajty(50), r.data] } : undefined)
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'x' }))
    await zosynchronizovane(a, b)
    expect(await stav(b)).toEqual(await stav(a))
    expect(kodujSpravuServera({ typ: 'nove_zariadenie', zariadenie: '00'.repeat(16) })).toBeDefined()
    expect(dekodujObalku(s.priestor(sukromny(a).kontext.id).rady[0][0]!.bajty) as PlnaObalka).toBeDefined()
  })
})
