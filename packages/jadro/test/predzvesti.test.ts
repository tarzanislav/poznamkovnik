// SPDX-License-Identifier: MPL-2.0
//
// Skupina E z docs/testy-jadra.md: predzvesť „niekde sú zmeny, ktoré ešte neprišli“ (0008) a veľmi pomalá sieť.

import { describe, expect, test } from 'vitest'
import { Chyba } from '../src/chyby'
import type { Predzvest } from '../src/index'
import { kym, pockaj, posun, simulovanyCas } from './pomocky/cas'
import { dveZariadenia, nazvy, pis, rodina, rodinny, sukromny } from './pomocky/scenare'
import { ServerVPamati } from './pomocky/server'
import { sparuj, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const S = 1000
const MIN = 60 * S
/** Text, ktorý sa nedá stlačiť: na sieti má približne toľko bajtov. */
const nahodnyText = (znakov: number): string => {
  let x = 12345
  let von = ''
  for (let i = 0; i < znakov; i++) {
    x = (x * 1103515245 + 12345) % 2147483648
    von += String.fromCharCode(97 + (x % 26))
  }
  return von
}
const vidi = (z: Zariadenie): readonly Predzvest[] => z.jadro.synchronizacia.predzvesti.hodnota()
const kody = (z: Zariadenie): number[] => vidi(z).map((x) => x.kod)
const nazvyPoznamok = async (z: Zariadenie, p = sukromny(z)): Promise<string[]> => (await pockaj(p.poznamky.hlavicky.pripravene())).map((x) => x.nazov)
/** Všetko, čo obrazovka zariadenia o predzvestiach počas behu ukázala. */
function zaznam(z: Zariadenie): Set<number> {
  const von = new Set<number>()
  z.jadro.synchronizacia.predzvesti.subscribe((x) => x.forEach((y) => von.add(y.kod)))
  return von
}
/** Od zavolania každý zápis do úložiska zlyhá ako pri plnom zariadení; vráti funkciu, ktorá miesto uvoľní. */
function plneUlozisko(z: Zariadenie): () => void {
  const { db } = z.jadro.spravca
  const povodne = db.zapis.bind(db)
  db.zapis = ((obchody: never, f: never) => ((obchody as string[]).includes('zmeny') ? Promise.reject(new Chyba('plne', 'úložisko')) : povodne(obchody, f))) as typeof db.zapis
  return () => void (db.zapis = povodne)
}
const sprav = (s: ServerVPamati, typ: string): number => s.spravy.filter((x) => x.m.typ === typ).length

describe('predzvesť (0008)', () => {
  test('E7 pomalá sieť (1 kB/s): server o zmenách vie do 1 s, ukážu sa až keď meškajú, a keď obsah príde, výstraha zmizne', async () => {
    const { s, a, b } = await dveZariadenia()
    s.rychlost = 1
    s.pomali.add('A')
    const od = Date.now()
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'dlhá', text: nahodnyText(60_000) }))
    a.jadro.synchronizacia.odosli()
    await posun(S)
    // Oznam predbehol obsah; keby zariadenie teraz zmizlo, server to vie povedať.
    expect([...s.priestor(sukromny(a).kontext.id).spojenia].find((x) => x.kto === 'A')?.caka).toMatchObject([{ pocet: 1, kod: 0 }])
    await posun(8 * S)
    expect(kody(b)).toEqual([])
    await kym(() => kody(b).length > 0, 'predzvesť', 5 * S)
    expect(vidi(b)).toMatchObject([{ kod: 0, moje: true, pocet: 1, nazov: 'A', ticha: false }])
    expect(Math.abs(vidi(b)[0]!.od - od)).toBeLessThan(2 * S)
    expect(await nazvyPoznamok(b)).toEqual([])
    await kym(async () => (await nazvyPoznamok(b)).length === 1, 'obsah', 10 * MIN)
    await posun(S)
    expect(kody(b)).toEqual([])
    await zosynchronizovane(a, b)
    // Že je sieť pomalá, už zariadenie zmeralo: ďalší raz povie aj príčinu.
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'druhá', text: nahodnyText(40_000) }))
    a.jadro.synchronizacia.odosli()
    await kym(() => kody(b).join() === '1', 'príčina', 20 * S)
    expect(a.stavSync.kod).toBe(1)
    await kym(async () => (await nazvyPoznamok(b)).length === 2, 'obsah', 10 * MIN)
    await posun(S)
    expect(kody(b)).toEqual([])
  })

  test('E7 veľký účet sa na pomalú sieť (3 kB/s) stiahne celý, nie dookola od začiatku', async () => {
    const { s, a } = await dveZariadenia()
    const c = new Zariadenie('C', s)
    await sparuj(a, c)
    await zosynchronizovane(a, c)
    c.vypniSiet()
    await posun(S)
    for (let i = 0; i < 4; i++) await pockaj(sukromny(a).poznamky.vytvor({ nazov: `n${i}`, text: nahodnyText(100_000) }))
    await zosynchronizovane(a)
    s.rychlost = 3
    s.pomali.add('C')
    c.zapniSiet()
    await kym(async () => (await nazvyPoznamok(c)).length === 4, 'stiahnuté', 15 * MIN)
  })

  /** Spojenie zariadenia A ticho umrie: rámce sa strácajú oboma smermi a nikto to nepovie, kým A neotvorí nové. */
  const umrtvi = (s: ServerVPamati): void => {
    const pocet = s.pocetSpojeni.get('A')
    s.filter = (r) => (r.kto === 'A' && s.pocetSpojeni.get('A') === pocet ? { data: [] } : undefined)
  }

  test('E15 obchod: spojenie ticho umrie trikrát za sebou, po pokoji aj po pomalej sieti; odškrtnutie je u druhého vždy do 13 s', async () => {
    const { s, a, b } = await dveZariadenia()
    const { zoznamy } = sukromny(a)
    const zoznam = zoznamy.predvoleny.hodnota()
    const kody = new Set<number | undefined>()
    a.jadro.synchronizacia.stav.subscribe((x) => void kody.add(x.kod))
    const naB = async (): Promise<string[]> => nazvy(sukromny(b), zoznam)
    let i = 0
    const dorucenie = async (): Promise<number> => {
      umrtvi(s)
      const [od, nazov] = [Date.now(), `vec ${i++}`]
      await pockaj(zoznamy.pridajPolozky(zoznam, [{ nazov }]))
      await kym(async () => (await naB()).includes(nazov), nazov, 5 * MIN)
      s.filter = undefined
      return Date.now() - od
    }
    const casy = [await dorucenie(), await dorucenie(), await dorucenie()]
    await posun(5 * MIN, S)
    casy.push(await dorucenie())
    // Mŕtve spojenie nie je pomalé pripojenie, tak to nesmie tvrdiť.
    expect([...kody]).toEqual([undefined])

    // Pomalá epizóda s veľkou dávkou; hneď po nej je sieť zase dobrá a spojenie umrie.
    s.rychlost = 1
    s.pomali.add('A')
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'dlhá', text: nahodnyText(60_000) }))
    a.jadro.synchronizacia.odosli()
    await kym(async () => (await nazvyPoznamok(b)).includes('dlhá'), 'obsah', 10 * MIN)
    // Kým je sieť pomalá, trvá pár sekúnd navyše už samo prihlásenie.
    expect(await dorucenie()).toBeLessThan(18 * S)
    s.pomali.delete('A')
    s.rychlost = 0
    casy.push(await dorucenie(), await dorucenie())
    if (process.env['MERANIE']) console.log('E15', JSON.stringify(casy))
    for (const x of casy) expect(x).toBeLessThan(13 * S)

    // Návrat do aplikácie na mŕtvom spojení, keď niet čo poslať: novinky sú tiež do 13 s.
    await zosynchronizovane(a, b)
    await posun(MIN)
    for (let j = 0; j < 3; j++) {
      umrtvi(s)
      await pockaj(sukromny(b).zoznamy.pridajPolozky(zoznam, [{ nazov: `od B ${j}` }]))
      await posun(3 * S)
      const od = Date.now()
      a.jadro.synchronizacia.teraz()
      await kym(async () => (await nazvy(sukromny(a), zoznam)).includes(`od B ${j}`), 'novinky', 5 * MIN)
      s.filter = undefined
      expect(Date.now() - od).toBeLessThan(13 * S)
      await posun(15 * S)
    }
  })

  test('E8 počítač zmizol uprostred dávky: telefón o hodinu vidí kód 2, meno a čas; po návrate počítača predzvesť zmizne', async () => {
    const { s, a, b } = await dveZariadenia()
    b.vypniSiet()
    await posun(MIN)
    s.rychlost = 1
    s.pomali.add('A')
    const od = Date.now()
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'nedokončená', text: nahodnyText(60_000) }))
    a.jadro.synchronizacia.odosli()
    await posun(5 * S)
    a.zabi()
    a.vypniSiet()
    await posun(60 * MIN, S)
    b.zapniSiet()
    await kym(() => kody(b).length > 0, 'predzvesť', 15 * S)
    const [p] = vidi(b)
    expect(p).toMatchObject({ kod: 2, moje: true, nazov: 'A', pocet: 1 })
    expect(Math.abs(p!.od - od)).toBeLessThan(5 * S)
    // Počítač sa zapne; výstraha platí, kým zmeny naozaj neprídu.
    s.rychlost = 0
    a.zapniSiet()
    await a.restart()
    await zosynchronizovane(a, b)
    await posun(2 * S)
    expect(await nazvyPoznamok(b)).toEqual(['nedokončená'])
    expect(kody(b)).toEqual([])
    expect(s.priestor(sukromny(a).kontext.id).zanechane.size).toBe(0)
    // Nič sa neoživí ani po ďalšom prihlásení.
    await b.restart()
    await zosynchronizovane(a, b)
    expect(kody(b)).toEqual([])
  })

  test('E8 zmena čakala na spoločnú dávku a zariadenie zmizlo: aj o tej ostatní vedia', async () => {
    const { s, a, b } = await dveZariadenia()
    b.vypniSiet()
    await posun(MIN)
    const seen = zaznam(b)
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'denník' }))
    await zosynchronizovane(a)
    const o = await pockaj(sukromny(a).poznamky.otvor(p.id))
    pis(o, 'rozpísaná veta')
    await posun(20 * S)
    a.zabi()
    a.vypniSiet()
    b.zapniSiet()
    await kym(() => kody(b).length > 0, 'predzvesť', 15 * S)
    expect(vidi(b)).toMatchObject([{ kod: 2, dokumenty: [p.id] }])
    a.zapniSiet()
    await a.restart()
    await zosynchronizovane(a, b)
    await posun(2 * S)
    expect(kody(b)).toEqual([])
    expect(seen.has(2)).toBe(true)
    expect(s.priestor(sukromny(a).kontext.id).zanechane.size).toBe(0)
  })

  test('E8 predzvesť, ku ktorej už zariadenie nič nemá, sa po jeho návrate zruší', async () => {
    const { s, a, b } = await dveZariadenia()
    const pr = s.priestor(sukromny(a).kontext.id)
    a.vypniSiet()
    await posun(S)
    pr.zanechane.set(`${a.jadro.toto.kluce.id}|0`, { zariadenie: a.jadro.toto.kluce.id, clen: a.jadro.toto.ucet.idClena, okruh: 0, doky: [], pocet: 1, od: Date.now(), do: 0, kod: 2 })
    await b.restart()
    await kym(() => kody(b).join() === '2', 'predzvesť', 15 * S)
    a.zapniSiet()
    await kym(() => kody(b).length === 0, 'zrušenie', 30 * S)
    expect(pr.zanechane.size).toBe(0)
  })

  test('E9 bežné písanie, zoznam ani väčšia dávka na dobrej sieti žiadnu výstrahu neukážu a obálok nie je viac', async () => {
    const beh = async (bez: boolean) => {
      const { s, a, b } = await dveZariadenia()
      s.bezPredzvesti = bez
      await a.restart()
      await b.restart()
      await zosynchronizovane(a, b)
      const ukazane = zaznam(b)
      const [obalok, davok, ohlasov] = [s.priestor(sukromny(a).kontext.id).rady[0].length, sprav(s, 'posli'), sprav(s, 'caka')]
      const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'denník' }))
      const o = await pockaj(sukromny(a).poznamky.otvor(p.id))
      for (let i = 0; i < 300; i++) {
        pis(o, `slovo${i} `)
        await posun(2 * S, 500)
      }
      await pockaj(o.zatvor())
      const zoznam = sukromny(a).zoznamy.predvoleny.hodnota()
      for (let i = 0; i < 10; i++) {
        await pockaj(sukromny(a).zoznamy.pridajPolozky(zoznam, [{ nazov: `vec ${i}` }]))
        await posun(8 * S)
      }
      await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'veľká', text: nahodnyText(300_000) }))
      await posun(2 * MIN)
      await zosynchronizovane(a, b)
      return { ukazane: [...ukazane], obalok: s.priestor(sukromny(a).kontext.id).rady[0].length - obalok, davok: sprav(s, 'posli') - davok, ohlasov: sprav(s, 'caka') - ohlasov }
    }
    const s = await beh(false)
    const bez = await beh(true)
    if (process.env['MERANIE']) console.log('E9', JSON.stringify({ s, bez }))
    expect(s.ukazane).toEqual([])
    expect(s.obalok).toBeLessThanOrEqual(Math.ceil(bez.obalok * 1.02))
    // Starší server nedostane správu, ktorú nepozná.
    expect(bez.ohlasov).toBe(0)
    // Ohlásenie je najviac jedno na dávku poznámky, ktorá sa zbiera dlhšie; zoznamy ho nemajú.
    expect(s.ohlasov).toBeLessThanOrEqual(s.davok - 10)
  })

  test('E9 striedavé upravovanie viacerých poznámok bez prestávky: druhé zariadenie výstrahu neukáže', async () => {
    const { s, a, b } = await dveZariadenia()
    const poznamky = []
    for (let i = 0; i < 2; i++) poznamky.push(await pockaj(sukromny(a).poznamky.vytvor({ nazov: `n${i}` })))
    await zosynchronizovane(a, b)
    const ukazane = zaznam(b)
    const [davok, ohlasov] = [sprav(s, 'posli'), sprav(s, 'caka')]
    for (let i = 0; i < 240; i++) {
      await pockaj(sukromny(a).poznamky.uprav(poznamky[i % 2]!.id, { nazov: `zmena ${i}` }))
      await posun(2 * S, 500)
    }
    expect([...ukazane]).toEqual([])
    expect(sprav(s, 'caka') - ohlasov).toBeLessThanOrEqual(sprav(s, 'posli') - davok + 1)
    // Keď zariadenie teraz naozaj zmizne, výstraha hovorí o tom, čo ešte neprišlo, nie o začiatku celej práce.
    const ohlasene = (): boolean => ([...s.priestor(sukromny(a).kontext.id).spojenia].find((x) => x.kto === 'A')?.caka?.length ?? 0) > 0
    for (let i = 0; !ohlasene() && i < 40; i++) {
      await pockaj(sukromny(a).poznamky.uprav(poznamky[i % 2]!.id, { nazov: `ešte ${i}` }))
      await posun(2 * S, 500)
    }
    a.zabi()
    a.vypniSiet()
    await kym(() => kody(b).length > 0, 'predzvesť', 2 * MIN)
    expect(vidi(b)[0]!.kod).toBe(2)
    expect(Date.now() - vidi(b)[0]!.od).toBeLessThan(90 * S)
  })

  test('E9 telefón strčený do vrecka: odškrtnutie buď odišlo, alebo o ňom nikto nevie; nad zoznamom sa nič neobjaví', async () => {
    const { s, a, b } = await rodina({ b: 'dospely' })
    s.oneskorenie = 200
    const zoznam = rodinny(b).zoznamy.predvoleny.hodnota()
    await pockaj(rodinny(b).zoznamy.pridajPolozky(zoznam, Array.from({ length: 40 }, (_, i) => ({ nazov: `vec ${i}` }))))
    await zosynchronizovane(a, b)
    const veci = await pockaj(rodinny(b).zoznamy.polozky(zoznam).pripravene())
    const ukazane = zaznam(a)
    // Systém aplikáciu zmrazí v rôznych chvíľach po poslednom odškrtnutí.
    for (const [i, zmrazi] of [50, 300, 1000, 1600, 1900, 2500, 5000].entries()) {
      for (const v of veci.slice(i * 3, i * 3 + 3)) await pockaj(rodinny(b).zoznamy.odskrtni(zoznam, v.id, true))
      void b.jadro.synchronizacia.predPozadim({ zavriPo: 0 }).catch(() => {})
      await posun(zmrazi, 50)
      b.zabi()
      await posun(10 * MIN, S)
      expect(kody(a)).toEqual([])
      await b.restart()
      await zosynchronizovane(a, b)
    }
    expect([...ukazane]).toEqual([])
  })

  test('E10 dieťa ani spoločné zariadenie predzvesť okruhu dospelých nedostanú; dospelý áno, s číslom člena', async () => {
    const { s, a, b, c, d } = await rodina({ b: 'dospely', c: 'dieta', d: 'zariadenie' })
    const { id } = await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'darčeky' }, { okruh: 'dospeli' }))
    await zosynchronizovane(a, b, c, d)
    s.rychlost = 1
    s.pomali.add('A')
    const poslane = (kto: string): number =>
      s.ramce.filter((r) => r.smer === 'od_servera' && r.kto === kto && typeof r.data !== 'string' && r.data[0] === 76 && r.data.length > 25).length
    const pred = ['b', 'c', 'd'].map(poslane)
    await pockaj(rodinny(a).poznamky.dopln(id, nahodnyText(40_000), 'koniec'))
    a.jadro.synchronizacia.odosli()
    await kym(() => kody(b).length > 0, 'predzvesť u dospelého', 20 * S)
    expect(vidi(b)).toMatchObject([{ kod: 0, moje: false, clen: a.jadro.toto.ucet.idClena, dokumenty: [id] }])
    expect(vidi(b)[0]!.nazov).toBeUndefined()
    // Nejde len o obrazovku: k dieťaťu ani k spoločnému zariadeniu sa to vôbec nedostalo.
    expect(poslane('b')).toBeGreaterThan(pred[0]!)
    expect([poslane('c'), poslane('d')]).toEqual([pred[1], pred[2]])
    await kym(async () => (await pockaj(rodinny(b).poznamky.text(id))).length > 1000, 'obsah', 10 * MIN)
    await posun(S)
    expect(kody(b)).toEqual([])
  })

  test('E10 kód hovorí, prečo zmeny neodišli: plný server, odmietnuté, plné zariadenie', async () => {
    const { s, a, b } = await dveZariadenia()
    s.stopDo = Date.now() + 60 * MIN
    await pockaj(sukromny(a).zoznamy.pridajPolozky(sukromny(a).zoznamy.predvoleny.hodnota(), [{ nazov: 'mlieko' }]))
    await kym(() => kody(b).join() === '3', 'plný server', MIN)
    // Výstraha patrí len k tomuto zoznamu.
    expect(vidi(b)).toMatchObject([{ dokumenty: [sukromny(a).zoznamy.predvoleny.hodnota()] }])
    expect(a.stavSync).toMatchObject({ stav: 'pozastavene', kod: 3 })
    // Zariadenie odišlo: samo v noci nič nepošle, treba ho zapnúť.
    a.vypniSiet()
    await posun(S)
    expect(kody(b)).toEqual([2])
    a.zapniSiet()
    await posun(120 * MIN, S)
    await zosynchronizovane(a, b)
    expect(kody(b)).toEqual([])
    expect(a.stavSync.kod).toBeUndefined()

    s.plno = true
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'nevojde sa' }))
    await kym(() => kody(b).join() === '7', 'odmietnuté', 2 * MIN)
    s.plno = false
    await a.restart()
    await zosynchronizovane(a, b)
    await posun(2 * S)
    expect(kody(b)).toEqual([])

    // Text je len v pamäti editora, lebo v zariadení došlo miesto.
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'rozpísaná' }))
    await zosynchronizovane(a, b)
    const o = await pockaj(sukromny(a).poznamky.otvor(p.id))
    const obnov = plneUlozisko(a)
    pis(o, 'nevojde sa')
    await kym(() => kody(b).join() === '5', 'plné zariadenie', MIN)
    expect(a.stavSync.kod).toBe(5)
    obnov()
    await pockaj(o.zatvor())
    await zosynchronizovane(a, b)
    await posun(2 * S)
    expect(kody(b)).toEqual([])
    expect(a.stavSync.kod).toBeUndefined()
  })

  test('E10 po dvoch týždňoch bez ozvania je predzvesť tichá', async () => {
    const { s, a, b } = await dveZariadenia()
    const pr = s.priestor(sukromny(a).kontext.id)
    a.vypniSiet()
    await posun(S)
    pr.zanechane.set(`${a.jadro.toto.kluce.id}|0`, { zariadenie: a.jadro.toto.kluce.id, clen: a.jadro.toto.ucet.idClena, okruh: 0, doky: [], pocet: 1, od: Date.now() - 15 * 86_400_000, do: 0, kod: 2 })
    await b.restart()
    await kym(() => kody(b).length === 1, 'predzvesť', 15 * S)
    expect(vidi(b)[0]!.ticha).toBe(true)
    // O mesiac ju zabudne aj server.
    b.vypniSiet()
    await posun(16 * 86_400_000, 3_600_000)
    b.zapniSiet()
    await kym(() => kody(b).length === 0, 'zabudnutie', MIN)
    expect(pr.zanechane.size).toBe(0)
  })
})
