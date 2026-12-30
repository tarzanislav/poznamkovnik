// SPDX-License-Identifier: MPL-2.0
//
// Skupina U z docs/testy-jadra.md: miestne úložisko.

import { dekodujSpravuServera } from '@poznamkovnik/protokol'
import { LoroDoc } from 'loro-crdt'
import { IDBFactory } from 'fake-indexeddb'
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, test, vi } from 'vitest'
import type { Dok } from '../src/dokumenty/spravca'
import { chybaUloziska, Databaza, type Obchod, type Transakcia } from '../src/ulozisko/databaza'
import { uschovaWeb } from '../src/ulozisko/uschova'
import { crc32, rozbalZip } from '../src/zip'
import { dobehni, kym, pockaj, posun, riadene, simulovanyCas } from './pomocky/cas'
import { Nahoda } from './pomocky/nahoda'
import { RYCHLOSTI } from './pomocky/plan'
import { dveZariadenia, nazvy, pis, rodina, rodinny } from './pomocky/scenare'
import { ServerVPamati } from './pomocky/server'
import { sparuj, stav, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const riadkyZmien = (z: Zariadenie, d: Pick<Dok, 'kam'>): Promise<number> =>
  z.jadro.spravca.db.citaj(['zmeny'], async (t) => (await t.zmenyDokumentu(d.kam.priestor, d.kam.dok)).length)

describe('miestne úložisko', () => {
  test('U1 násilné ukončenie: čo má splnený Promise, je po štarte uložené a označené na odoslanie', async () => {
    const n = new Nahoda(101)
    let poradie = 0
    let nedokoncene = 0
    // Desať účtov po sto pádov; jeden rastúci dokument by test len spomaľoval.
    for (let ucet = 0; ucet < 10; ucet++) {
      const s = new ServerVPamati()
      s.offline.add('A')
      const a = new Zariadenie('A', s)
      await a.novyUcet()
      /** Názvy položiek, ktorých zápis sa potvrdil. */
      const potvrdene = new Set<string>()
      const zoznam = a.jadro.sukromny!.zoznamy.predvoleny.hodnota()
      for (let kolo = 0; kolo < 100; kolo++) {
        const z = a.jadro.sukromny!.zoznamy
        const slubov = 1 + n.cele(4)
        let posledny = ''
        for (let i = 0; i < slubov; i++) {
          const nazov = (posledny = `polozka-${poradie++}`)
          z.pridajPolozky(zoznam, [{ nazov }]).then(
            () => potvrdene.add(nazov),
            () => {},
          )
          if (n.ano(0.3)) await dobehni(n.cele(4))
        }
        await dobehni(n.cele(7))
        a.zabi()
        // Potvrdenie po páde už aplikácia nedostane; berie sa stav v okamihu pádu.
        const mali = [...potvrdene]
        if (!potvrdene.has(posledny)) nedokoncene++
        await a.znova()
        const polozky = await pockaj(a.jadro.sukromny!.zoznamy.polozky(zoznam).pripravene())
        const mena = new Set(polozky.map((p) => p.nazov))
        for (const m of mali) if (!mena.has(m)) throw new Error(`účet ${ucet}, kolo ${kolo}: chýba ${m} (semienko 101)`)
        if (mali.length > 0) expect(a.jadro.spravca.riadok(a.jadro.sukromny!.kontext.id, zoznam)?.spinavy).toBe(true)
        expect(mena.size).toBe(polozky.length)
      }
    }
    expect(poradie).toBeGreaterThan(2000)
    // Pád naozaj zastihol rozrobené zápisy.
    expect(nedokoncene).toBeGreaterThan(100)
  }, 240_000)

  test('U2 300 zmien, zatvorenie a otvorenie: rovnaký stav, málo riadkov', async () => {
    const s = new ServerVPamati()
    s.offline.add('A')
    const a = new Zariadenie('A', s)
    const j = await a.novyUcet()
    const p = await pockaj(j.sukromny!.poznamky.vytvor({ nazov: 'dlhá' }))
    for (let i = 0; i < 300; i++) await pockaj(j.sukromny!.poznamky.uprav(p.id, { nazov: `názov ${i}` }))
    const pred = await stav(a)
    await a.restart()
    expect(await stav(a)).toEqual(pred)
    const kam = { kam: { priestor: p.priestor, dok: p.id, okruh: 0 as const, druh: 'poznamka' } }
    expect(await riadkyZmien(a, kam)).toBeLessThan(100)
    // Snapshot nezahodil zmenu, ktorá naň čaká: všetko je stále označené na odoslanie.
    expect(a.jadro.spravca.riadok(p.priestor, p.id)?.spinavy).toBe(true)
  })

  test('U3 prerušená transakcia príjmu: po štarte je buď všetko, alebo nič', async () => {
    const n = new Nahoda(103)
    const s = new ServerVPamati()
    s.limitZaMinutu = Infinity
    const a = new Zariadenie('A', s)
    const b = new Zariadenie('B', s)
    await a.novyUcet()
    await zosynchronizovane(a)
    await sparuj(a, b)
    await zosynchronizovane(a, b)
    const { id } = a.jadro.sukromny!.kontext
    let prerusene = 0
    for (let kolo = 0; kolo < 40; kolo++) {
      for (let i = 0; i < 3; i++) await pockaj(a.jadro.sukromny!.poznamky.vytvor({ nazov: `k${kolo}-${i}`, text: 'x' }))
      let idu = false
      s.filter = (r) => {
        if (r.kto === 'B' && r.smer === 'od_servera' && typeof r.data !== 'string' && r.data[0] === 68) idu = true
        return undefined
      }
      a.jadro.synchronizacia.teraz()
      for (let i = 0; i < 5000 && !idu; i++) {
        await vi.advanceTimersByTimeAsync(1)
        await dobehni(1)
      }
      expect(idu).toBe(true)
      s.filter = undefined
      // B zabijeme v náhodnom okamihu po tom, čo k nemu dorazili obálky.
      await vi.advanceTimersByTimeAsync(5)
      await dobehni(n.cele(10))
      b.zabi()
      await b.znova()
      const r = await b.jadro.spravca.db.citaj(['priestory', 'dokumenty', 'zmeny', 'snimky'], async (t) => ({
        priestor: (await t.daj('priestory', id))!,
        dokumenty: await t.vsetky('dokumenty'),
        zmeny: await t.vsetky('zmeny'),
        snimky: await t.vsetky('snimky'),
      }))
      const kurzor = r.priestor.okruhy[0]!.kurzor
      if (kurzor < s.priestor(id).rady[0].length) prerusene++
      // Každý dokument, ktorého obálky sú po kurzor, má v úložisku obsah.
      for (const x of s.priestor(id).rady[0].slice(0, kurzor)) {
        const maObsah = r.zmeny.some((y) => y.dok === x.dok) || r.snimky.some((y) => y.dok === x.dok)
        expect(maObsah, `kolo ${kolo}, semienko 103`).toBe(true)
        expect(r.dokumenty.some((y) => y.dok === x.dok)).toBe(true)
      }
      await zosynchronizovane(a, b)
      expect(await stav(b)).toEqual(await stav(a))
      // Strop spojení za hodinu (0002 §9) by inak test zastavil.
      if (kolo % 10 === 9) await posun(3_600_000, 60_000)
    }
    expect(prerusene).toBeGreaterThan(5)
  }, 120_000)

  test('U4 dvadsať špinavých dokumentov prežije reštart offline a odíde', async () => {
    const s = new ServerVPamati()
    const a = new Zariadenie('A', s)
    const b = new Zariadenie('B', s)
    await a.novyUcet()
    await zosynchronizovane(a)
    await sparuj(a, b)
    await zosynchronizovane(a, b)
    a.vypniSiet()
    for (let i = 0; i < 20; i++) await pockaj(a.jadro.sukromny!.poznamky.vytvor({ nazov: `p${i}` }))
    await a.restart()
    expect(a.stavSync.caka).toBe(20)
    a.zapniSiet()
    await zosynchronizovane(a, b)
    expect((await pockaj(b.jadro.sukromny!.poznamky.hlavicky.pripravene())).length).toBe(20)
    expect(await stav(b)).toEqual(await stav(a))
  })

  test('U5 projekcia a index sa postavia znova; hľadanie nájde iný tvar slova', async () => {
    const s = new ServerVPamati()
    s.offline.add('A')
    const a = new Zariadenie('A', s)
    let j = await a.novyUcet()
    const p = await pockaj(j.sukromny!.poznamky.vytvor({ nazov: 'Do obchodu', text: 'kúpiť žiarovky do kuchyne' }))
    await pockaj(j.sukromny!.zoznamy.pridajPolozky(j.sukromny!.zoznamy.predvoleny.hodnota(), [{ nazov: 'Žiarovky E27' }]))
    const pred = await pockaj(j.sukromny!.poznamky.hlavicky.pripravene())
    await pockaj(
      j.spravca.db.zapis(['dokumenty'], async (t) => {
        for (const r of await t.vsetky('dokumenty')) {
          const { hlavicka: _, verziaProjekcie: __, ...bez } = r
          t.uloz('dokumenty', bez)
        }
      }),
    )
    a.zabi()
    j = await a.znova()
    await kym(() => j.sukromny!.poznamky.hlavicky.hodnota().length === 1, 'projekcia')
    expect(j.sukromny!.poznamky.hlavicky.hodnota()).toEqual(pred)
    const v = await pockaj(j.hladanie.hladaj('ziarovka'))
    expect(v.map((x) => x.druh).sort()).toEqual(['polozka', 'poznamka'])
    const n = v.find((x) => x.id === p.id)!
    const [od, dlzka] = n.zhody[0]!
    expect(n.uryvok.slice(od, od + dlzka)).toBe('žiarovk')
    expect(await pockaj(j.hladanie.hladaj('traktor'))).toEqual([])
    expect((await pockaj(j.hladanie.podobnePoznamky('nová žiarovka', 3))).map((x) => x.id)).toEqual([p.id])
    // Zmena dokumentu index obnoví.
    await pockaj(j.sukromny!.poznamky.dopln(p.id, 'a traktor', 'koniec'))
    expect((await pockaj(j.hladanie.hladaj('traktor'))).length).toBe(1)
  })

  test('U7 plné úložisko: chyba „plne“, dáta neporušené', async () => {
    const s = new ServerVPamati()
    s.offline.add('A')
    const a = new Zariadenie('A', s)
    const j = await a.novyUcet()
    const p = await pockaj(j.sukromny!.poznamky.vytvor({ nazov: 'pred' }))
    const pred = await stav(a)
    const { db } = j.spravca
    const povodny = db.zapis.bind(db)
    let plno = true
    db.zapis = ((obchody: never, f: never) =>
      plno ? povodny(obchody, (async (t: never) => { await (f as (t: never) => unknown)(t); throw new DOMException('plno', 'QuotaExceededError') }) as never) : povodny(obchody, f)) as typeof db.zapis
    await expect(pockaj(j.sukromny!.poznamky.uprav(p.id, { nazov: 'po' }))).rejects.toMatchObject({ kod: 'plne' })
    await expect(pockaj(j.sukromny!.poznamky.vytvor({ nazov: 'nová' }))).rejects.toMatchObject({ kod: 'plne' })
    await dobehni(30)
    // V pamäti aj v úložisku je to, čo pred neúspešným zápisom.
    expect(await stav(a)).toEqual(pred)
    expect(j.sukromny!.poznamky.jedna(p.id).hodnota()?.nazov ?? (await j.sukromny!.poznamky.jedna(p.id).pripravene())!.nazov).toBe('pred')
    // Rozpísaná poznámka sa v editore nezahodí a po uvoľnení miesta sa uloží.
    const o = await pockaj(j.sukromny!.poznamky.otvor(p.id))
    pis(o, 'rozpísané')
    await dobehni(30)
    plno = false
    await pockaj(o.zatvor())
    a.zabi()
    await a.znova()
    expect(await pockaj(a.jadro.sukromny!.poznamky.text(p.id))).toBe('rozpísané')
    await pockaj(a.jadro.sukromny!.poznamky.uprav(p.id, { nazov: 'po' }))
    expect((await pockaj(a.jadro.sukromny!.poznamky.jedna(p.id).pripravene()))!.nazov).toBe('po')
  })

  /**
   * Zápisy do úložiska v poradí `od` až `po` (počítané od tohto volania) sa začnú, ale transakcia zlyhá,
   * ako keď sa minie miesto alebo prehliadač stratí spojenie s databázou. Zlyhanie príde až pri konci
   * transakcie, preto sa pred ním ešte čaká na jednu jej požiadavku.
   */
  const pokazZapisy = (z: Zariadenie, od: number, po: number): void => {
    const { db } = z.jadro.spravca
    const povodny = db.zapis.bind(db)
    let n = 0
    db.zapis = ((obchody: readonly Obchod[], f: (t: never) => unknown) => {
      const zly = n >= od && n < po
      n++
      return povodny(obchody, (zly ? async (t: Transakcia) => { await f(t as never); await t.kluce(obchody[0]!); throw new DOMException('plno', 'QuotaExceededError') } : f) as never)
    }) as typeof db.zapis
  }

  test('U12 zatvorenie editora uspeje, len ak je text naozaj uložený', async () => {
    const stratene: string[] = []
    let uspech = 0
    let chyba = 0
    // Zlyhá prvý, druhý, prvé dva alebo všetky zápisy; poznámka sa zatvorí 0 až 5 ms po napísaní.
    for (const [od, po] of [[0, 1], [1, 2], [0, 2], [0, Infinity]] as const) {
      for (let kedy = 0; kedy < 6; kedy++) {
        for (const pad of [false, true]) {
          await riadene(1000 + kedy, async () => {
            const s = new ServerVPamati()
            s.offline.add('A')
            const a = new Zariadenie('A', s)
            const j = await a.novyUcet()
            const p = await pockaj(j.sukromny!.poznamky.vytvor({ nazov: 'nákup' }))
            const o = await pockaj(j.sukromny!.poznamky.otvor(p.id))
            // Každý zápis trvá aspoň 3 ms, aby sa zatvorenie naozaj stretlo s bežiacim.
            if (!pad) pokazZapisy(a, od, po)
            pis(o, 'rozpísané')
            await dobehni(kedy)
            const zatvorenie = o.zatvor().then(() => 'uspech' as const, () => 'chyba' as const)
            // Aplikácia, ktorá medzitým spadla, nesmie ohlásiť úspech, ak text nestihla uložiť.
            if (pad) {
              await dobehni(od === 0 ? 1 : 2)
              a.zabi()
            }
            const v = await pockaj(zatvorenie)
            if (!pad) a.zabi()
            await a.znova()
            const text = await pockaj(a.jadro.sukromny!.poznamky.text(p.id))
            if (v === 'uspech') {
              uspech++
              if (text !== 'rozpísané') stratene.push(pad ? `pád, zatvorené po ${kedy} ms` : `zlyhal zápis ${od} až ${po}, zatvorené po ${kedy} ms`)
            } else chyba++
          }, [{ cast: 1, najviac: 3 }])
        }
      }
    }
    expect(stratene).toEqual([])
    expect(uspech).toBeGreaterThan(10)
    expect(chyba).toBeGreaterThan(5)
  })

  test('U13 poznámka otvorená tesne po zlyhanom zápise: čo sa do nej napíše, sa uloží', async () => {
    const stratene: number[] = []
    let otvorene = 0
    for (let kedy = 0; kedy < 25; kedy++) {
      await riadene(1300 + kedy, async () => {
        const s = new ServerVPamati()
        s.offline.add('A')
        const a = new Zariadenie('A', s)
        const j = await a.novyUcet()
        const { poznamky } = j.sukromny!
        const p = await pockaj(poznamky.vytvor({ nazov: 'nákup' }))
        await dobehni(50)
        pokazZapisy(a, 0, 1)
        const uprava = poznamky.uprav(p.id, { farba: 3 }).then(() => 'uspech', () => 'chyba')
        await dobehni(kedy)
        const o = await pockaj(poznamky.otvor(p.id))
        otvorene++
        pis(o, 'rozpísané')
        const zatvorenie = await pockaj(o.zatvor().then(() => 'uspech', () => 'chyba'))
        await pockaj(uprava)
        a.zabi()
        await a.znova()
        if (zatvorenie === 'uspech' && (await pockaj(a.jadro.sukromny!.poznamky.text(p.id))) !== 'rozpísané') stratene.push(kedy)
      }, [{ cast: 1, najviac: 3 }])
    }
    expect(stratene).toEqual([])
    expect(otvorene).toBe(25)
  })

  test('U32 dve rovnaké zmeny naraz a zápis zlyhá: potvrdená nie je ani tá, ktorá už nemala čo zmeniť', async () => {
    const s = new ServerVPamati()
    s.offline.add('A')
    const a = new Zariadenie('A', s)
    const { poznamky } = (await a.novyUcet()).sukromny!
    const p = await pockaj(poznamky.vytvor({ nazov: 'nákup' }))
    await dobehni(50)
    pokazZapisy(a, 0, 1)
    const obe = await pockaj(Promise.allSettled([poznamky.uprav(p.id, { farba: 3 }), poznamky.uprav(p.id, { farba: 3 })]))
    expect(obe.map((x) => x.status)).toEqual(['rejected', 'rejected'])
    expect((await pockaj(poznamky.jedna(p.id).pripravene()))!.farba).toBeUndefined()
    // Keď je miesto, platí oboje a druhá zmena nič nezapisuje.
    expect((await pockaj(Promise.allSettled([poznamky.uprav(p.id, { farba: 3 }), poznamky.uprav(p.id, { farba: 3 })]))).map((x) => x.status)).toEqual(['fulfilled', 'fulfilled'])
    a.zabi()
    await a.znova()
    expect((await pockaj(a.jadro.sukromny!.poznamky.jedna(p.id).pripravene()))!.farba).toBe(3)
  })

  test('U35 to isté pri otvorenej poznámke: zmena, ktorá sa neuložila, čaká v pamäti; druhá rovnaká je potvrdená, až keď je uložená', async () => {
    const s = new ServerVPamati()
    s.offline.add('A')
    const a = new Zariadenie('A', s)
    const j = await a.novyUcet()
    const { poznamky, kontext } = j.sukromny!
    const p = await pockaj(poznamky.vytvor({ nazov: 'nákup' }))
    await pockaj(poznamky.otvor(p.id))
    await dobehni(50)
    // Priamo cez správcu: `uprav` zapisuje aj čas, takže dve jeho zmeny nikdy nie sú rovnaké.
    const farba = () => pockaj(j.spravca.pouzi({ priestor: kontext.id, dok: p.id, okruh: 0, druh: 'poznamka' }, (d) => j.spravca.zmen(d, 'priloha', (doc) => void doc.getMap('hlavicka').set('farba', 3))))
    pokazZapisy(a, 0, 1)
    await expect(farba()).rejects.toMatchObject({ kod: 'plne' })
    await farba()
    a.zabi()
    await a.znova()
    expect((await pockaj(a.jadro.sukromny!.poznamky.jedna(p.id).pripravene()))!.farba).toBe(3)
  })

  test('U33 veľa otvorených dokumentov a pomalé úložisko: každý sa pri upratovaní pamäte zhustí raz, nie stokrát', async () => {
    await riadene(33, async (plan) => {
      const s = new ServerVPamati()
      s.offline.add('A')
      const a = new Zariadenie('A', s)
      const { poznamky } = (await a.novyUcet()).sukromny!
      const id: string[] = []
      for (let i = 0; i < 60; i++) {
        const p = await pockaj(poznamky.vytvor({ nazov: `p${i}` }))
        id.push(p.id)
        for (let j = 0; j < 12; j++) await pockaj(poznamky.uprav(p.id, { farba: j % 8 }))
      }
      // Po páde ostanú riadky nezhustené; poslušné zatvorenie by ich upratalo.
      a.zabi()
      await a.znova()
      let zhusteni = 0
      const { db } = a.jadro.spravca
      const povodny = db.zapis.bind(db)
      db.zapis = ((obchody: readonly Obchod[], f: never) => {
        if (obchody[0] === 'snimky') zhusteni++
        return povodny(obchody, f)
      }) as typeof db.zapis
      plan.ulozisko = RYCHLOSTI.pomale
      const { poznamky: znova } = a.jadro.sukromny!
      const citania = Array.from({ length: 600 }, async (_, i) => {
        await new Promise((h) => setTimeout(h, i * 5))
        return znova.text(id[i % id.length]!)
      })
      await pockaj(Promise.all(citania))
      expect(zhusteni).toBeGreaterThan(5)
      expect(zhusteni).toBeLessThanOrEqual(id.length)
    })
  })

  test('U34 zápis zlyhá a riadok zoznamu v tej istej chvíli uloží príjem: zoznam neukáže, čo v poznámke nie je', async () => {
    const s = new ServerVPamati()
    s.offline.add('A')
    const a = new Zariadenie('A', s)
    const j = await a.novyUcet()
    const { poznamky } = j.sukromny!
    const p = await pockaj(poznamky.vytvor({ nazov: 'pred' }))
    await dobehni(50)
    const { db } = j.spravca
    const povodny = db.zapis.bind(db)
    const riadok = j.spravca.riadok(j.sukromny!.kontext.id, p.id)!
    let popri: Promise<unknown> | undefined
    db.zapis = ((obchody: readonly Obchod[], f: (t: Transakcia) => unknown) => {
      if (popri !== undefined) return povodny(obchody, f)
      const zly = povodny(obchody, async (t) => { await f(t); await t.kluce(obchody[0]!); throw new DOMException('plno', 'QuotaExceededError') })
      popri = povodny(['dokumenty'], (t) => t.uloz('dokumenty', riadok))
      return zly
    }) as typeof db.zapis
    await expect(pockaj(poznamky.uprav(p.id, { nazov: 'neuložené' }))).rejects.toMatchObject({ kod: 'plne' })
    await pockaj(popri!)
    await dobehni(50)
    const vidno = async (): Promise<string[]> => (await pockaj(a.jadro.sukromny!.poznamky.hlavicky.pripravene())).map((x) => x.nazov)
    expect(await vidno()).toEqual(['pred'])
    a.zabi()
    await a.znova()
    expect(await vidno()).toEqual(['pred'])
  })

  test('U14 zmena odišla na server, ale jej miestny zápis zlyhal: zariadenie si ju prečíta späť', async () => {
    const rozdielne: string[] = []
    let odisli = 0
    // Okamih, v ktorom zmena stihne odísť a jej zápis potom zlyhá, má pri jednom semienku len pár milisekúnd
    // a s každou zmenou poradia úloh sa posunie; preto viac semienok.
    for (let i = 0; i < 75; i++) {
      const [semienko, kedy] = [[1400, 1402, 1403][i % 3]!, 8 + Math.floor(i / 3)]
      await riadene(semienko, async () => {
        const s = new ServerVPamati()
        const a = new Zariadenie('A', s)
        const b = new Zariadenie('B', s)
        await a.novyUcet()
        await zosynchronizovane(a)
        await sparuj(a, b)
        const { id } = await pockaj(a.jadro.sukromny!.zoznamy.hlavicky.pridaj({ nazov: 'zoznam', triedenie: 'rucne' }))
        await zosynchronizovane(a, b)
        a.vypniSiet()
        // Tri dokumenty čakajú na odoslanie a po štarte sa musia najprv načítať z úložiska.
        for (let i = 0; i < 3; i++) await pockaj(a.jadro.sukromny!.poznamky.vytvor({ nazov: `p${i}` }))
        await pockaj(a.jadro.sukromny!.zoznamy.pridajPolozky(id, [{ nazov: 'mlieko' }]))
        await a.restart()
        const { zoznamy } = a.jadro.sukromny!
        await pockaj(zoznamy.polozky(id).pripravene())
        await posun(11_000)
        let odchadza = false
        s.filter = (r) => {
          if (r.kto === 'A' && r.smer === 'od_servera' && typeof r.data !== 'string' && dekodujSpravuServera(r.data).typ === 'vitaj') odchadza = true
          return undefined
        }
        a.zapniSiet()
        for (let i = 0; i < 20_000 && !odchadza; i++) await dobehni(1)
        await dobehni(kedy)
        pokazZapisy(a, 0, 1)
        const zapis = zoznamy.pridajPolozky(id, [{ nazov: 'chlieb' }]).then(() => 'uspech', () => 'chyba')
        await pockaj(zapis)
        await posun(20_000)
        await zosynchronizovane(a, b)
        const [uA, uB] = [await pockaj(stav(a)), await pockaj(stav(b))]
        if (uB.text.includes('chlieb')) odisli++
        if (uA.odtlacok !== uB.odtlacok) rozdielne.push(`semienko ${semienko}, ${kedy} ms`)
      }, [{ cast: 1, najviac: 3 }])
    }
    expect(rozdielne).toEqual([])
    expect(odisli).toBeGreaterThan(0)
  }, 180_000)

  test('U15 systém bežiacej aplikácii odpojil úložisko: vlastný kód, nič sa netvrdí a po novom načítaní je všetko v poriadku', async () => {
    const { s, a, b } = await dveZariadenia()
    const p = await pockaj(a.jadro.sukromny!.poznamky.vytvor({ nazov: 'pred', text: 'obsah' }))
    await zosynchronizovane(a, b)
    const { db } = a.jadro.spravca
    // Presne to hlási WebKit na iPhone; platí to pre každé ďalšie čítanie aj zápis.
    const stratene = (): Promise<never> => Promise.reject(chybaUloziska(new DOMException('Connection to Indexed Database server lost. Refresh the page to try again', 'UnknownError')))
    db.zapis = db.citaj = stratene
    await expect(pockaj(a.jadro.sukromny!.poznamky.uprav(p.id, { nazov: 'po' }))).rejects.toMatchObject({ kod: 'ulozisko_odpojene' })
    const spojeni = s.pocetSpojeni.get('A')!
    for (let i = 0; i < 6; i++) {
      await pockaj(b.jadro.sukromny!.poznamky.vytvor({ nazov: `od B ${i}` }))
      await posun(10 * 60_000, 1000)
      // Čo sa nedalo uložiť, nie je prijaté; a miesto v zariadení nedošlo.
      expect(a.stavSync.stav).not.toBe('synchronizovane')
      expect(a.stavSync.kod).not.toBe(5)
    }
    expect(b.jadro.synchronizacia.predzvesti.hodnota().filter((x) => x.kod === 5)).toEqual([])
    expect(s.pocetSpojeni.get('A')! - spojeni).toBeLessThan(25)
    a.zabi()
    await a.znova()
    await zosynchronizovane(a, b)
    expect((await pockaj(a.jadro.sukromny!.poznamky.hlavicky.pripravene())).map((x) => x.nazov).sort()).toEqual(['od B 0', 'od B 1', 'od B 2', 'od B 3', 'od B 4', 'od B 5', 'pred'])
  })

  test('U16 poznámka sa neuložila, niekto ju hneď upraví a práve sa odosiela: na server neodíde prázdna bez názvu', async () => {
    const { s, a, b } = await dveZariadenia()
    await zosynchronizovane(a, b)
    const { poznamky } = a.jadro.sukromny!
    const { db } = a.jadro.spravca
    pokazZapisy(a, 0, 1)
    // Po neúspešnom zápise sa dokument číta znova; čítanie sa pozdrží, aby sa počas neho stretla úprava aj odosielanie.
    const povodne = db.citaj.bind(db)
    let uvolni = (): void => {}
    const brana = new Promise<void>((x) => (uvolni = x))
    let pozdrzane = 0
    db.citaj = (async (obchody: readonly Obchod[], f: never) => {
      if (obchody.length === 3) {
        pozdrzane++
        await brana
      }
      return povodne(obchody, f)
    }) as typeof db.citaj
    let id: string | undefined
    const zrus = poznamky.hlavicky.subscribe((x) => void (id ??= x.find((y) => y.nazov === 'nevznikla')?.id))
    const vznik = poznamky.vytvor({ nazov: 'nevznikla' }).then(() => 'uspech', () => 'chyba')
    expect(await pockaj(vznik)).toBe('chyba')
    zrus()
    expect(id).toBeDefined()
    expect(pozdrzane).toBe(1)
    const uprava = poznamky.uprav(id!, { pripnuta: true }).then(() => 'uspech', (e: { readonly kod: string }) => e.kod)
    await dobehni(5)
    a.jadro.synchronizacia.odosli()
    await dobehni(20)
    uvolni()
    // Úprava niečoho, čo nevzniklo, skončí chybou; nesmie z nej vzniknúť prázdna poznámka.
    expect(await pockaj(uprava)).toBe('nenajdene')
    await posun(20_000)
    await zosynchronizovane(a, b)
    expect(s.priestor(a.jadro.sukromny!.kontext.id).rady[0].filter((x) => x.dok === id)).toEqual([])
    for (const z of [a, b]) expect(await pockaj(z.jadro.sukromny!.poznamky.hlavicky.pripravene())).toEqual([])
  })

  test.each(['uprav', 'zmaz', 'hotovo'] as const)('U16 to isté pri zázname v kolekcii: pripomienka ani štítok, ktoré sa neuložili, nevzniknú prázdne (%s)', async (uprava) => {
    const { a, b } = await dveZariadenia()
    const { pripomienky, poznamky } = a.jadro.sukromny!
    const { db } = a.jadro.spravca
    const povodne = db.citaj.bind(db)
    for (const [k, nova] of [
      [pripomienky, { nazov: 'nevznikla', termin: { datum: '2027-01-04', cas: '18:00', pasmo: 'Europe/Bratislava' }, predstihy: [0], stupnovanie: 'vypnute', stav: 'aktivna' }],
      [poznamky.stitky, { nazov: 'nevznikol' }],
    ] as const) {
      await pockaj(k.vsetky.pripravene() as Promise<unknown>)
      let uvolni = (): void => {}
      const brana = new Promise<void>((x) => (uvolni = x))
      db.citaj = (async (obchody: readonly Obchod[], f: never) => {
        if (obchody.length === 3) await brana
        return povodne(obchody, f)
      }) as typeof db.citaj
      pokazZapisy(a, 0, 1)
      const id = 'zaznam-1'
      expect(await pockaj((k.pridaj as (n: object) => Promise<unknown>)({ ...nova, id }).then(() => 'uspech', () => 'chyba'))).toBe('chyba')
      // Dokument sa číta znova a na obrazovke záznam ešte je; človek naň práve ťukne.
      const zmena = (uprava === 'uprav' ? k.uprav(id, { nazov: 'iný' }) : uprava === 'hotovo' && 'hotovo' in k ? k.hotovo(id) : k.zmaz(id)).then(() => 'uspech', (e: { readonly kod: string }) => e.kod)
      await dobehni(20)
      uvolni()
      expect(await pockaj(zmena)).toBe('nenajdene')
    }
    await posun(20_000)
    await zosynchronizovane(a, b)
    for (const z of [a, b]) {
      const p = z.jadro.sukromny!
      for (const k of [p.pripomienky.vsetky, p.pripomienky.kos, p.poznamky.stitky.vsetky, p.poznamky.stitky.kos]) expect(await pockaj(k.pripravene() as Promise<readonly unknown[]>)).toEqual([])
    }
  })

  test('U17 po každej zmene je zoznam rovnaký ako po úplnom prepočte a nezmenené záznamy ostávajú tým istým objektom', async () => {
    const { a, b } = await dveZariadenia()
    const n = new Nahoda(17)
    const priestor = a.jadro.sukromny!
    const { poznamky } = priestor
    for (let i = 0; i < 12; i++) await pockaj(poznamky.vytvor({ nazov: `n${i}` }))
    const hodnoty = (): unknown[] => [poznamky.hlavicky.hodnota(), poznamky.kos.hodnota(), priestor.zoznamy.hlavicky.vsetky.hodnota()]
    let vymien = 0
    let prepoctov = 0
    await pockaj(Promise.all([poznamky.hlavicky.pripravene(), poznamky.kos.pripravene(), priestor.zoznamy.hlavicky.vsetky.pripravene()]))
    let pred = poznamky.hlavicky.hodnota()
    for (let i = 0; i < 150; i++) {
      const zive = poznamky.hlavicky.hodnota()
      const x = n.vyber(zive)
      const co = n.cele(100)
      const kde = n.ano(0.2) ? b.jadro.sukromny!.poznamky : poznamky
      if (co < 60) await pockaj(kde.uprav(x.id, { nazov: `zmena ${i}`, pripnuta: n.ano() }).catch(() => {}))
      else if (co < 70) await pockaj(poznamky.vytvor({ nazov: `nová ${i}` }))
      else if (co < 80 && zive.length > 5) await pockaj(poznamky.zmaz(x.id))
      else if (co < 90 && poznamky.kos.hodnota().length > 0) await pockaj(poznamky.obnov(n.vyber(poznamky.kos.hodnota()).id))
      else await pockaj(priestor.zoznamy.pridajPolozky(priestor.zoznamy.predvoleny.hodnota(), [{ nazov: `vec ${i}` }]))
      if (n.ano(0.1)) await posun(20_000)
      const potom = poznamky.hlavicky.hodnota()
      if (potom !== pred && potom.length === pred.length) {
        vymien++
        expect(potom.filter((y, j) => y !== pred[j]).length, `krok ${i}`).toBeLessThanOrEqual(12)
      } else if (potom !== pred) prepoctov++
      pred = potom
      const jeden = poznamky.jedna(x.id).hodnota()
      const teraz = hodnoty()
      priestor.obnovZoznamy()
      expect(hodnoty(), `krok ${i}`).toEqual(teraz)
      expect(poznamky.jedna(x.id).hodnota()).toBe(jeden)
      pred = poznamky.hlavicky.hodnota()
    }
    expect(vymien).toBeGreaterThan(40)
    expect(prepoctov).toBeGreaterThan(10)
  })

  test('U18 text, ktorý sa pri zatvorení nezmestil, sa uloží sám, len čo je miesto, a prestane sa hlásiť plné zariadenie', async () => {
    const { a, b } = await dveZariadenia()
    const { poznamky } = a.jadro.sukromny!
    const p = await pockaj(poznamky.vytvor({ nazov: 'rozpísaná' }))
    await zosynchronizovane(a, b)
    const o = await pockaj(poznamky.otvor(p.id))
    pokazZapisy(a, 0, 6)
    pis(o, 'dôležité')
    await expect(pockaj(o.zatvor())).rejects.toMatchObject({ kod: 'plne' })
    await posun(5000)
    expect(b.jadro.synchronizacia.predzvesti.hodnota().map((x) => x.kod)).toEqual([5])
    // Človek už nič nerobí, len sa medzitým uvoľnilo miesto.
    await posun(5 * 60_000, 500)
    await zosynchronizovane(a, b)
    expect(await pockaj(b.jadro.sukromny!.poznamky.text(p.id))).toBe('dôležité')
    expect(b.jadro.synchronizacia.predzvesti.hodnota()).toEqual([])
    a.zabi()
    await a.znova()
    expect(await pockaj(a.jadro.sukromny!.poznamky.text(p.id))).toBe('dôležité')
  })

  test('U19 prijatá poznámka sa neuložila, ale úprava na nej postavená áno: poznámka je do nového stiahnutia nedostupná, nie prázdna, a nič sa nestratí', async () => {
    const { s, a, b } = await dveZariadenia()
    const { db } = b.jadro.spravca
    const povodny = db.zapis.bind(db)
    // Uloženie prvých prijatých zmien sa zdrží a potom zlyhá; miestne zápisy medzitým prejdú.
    let zlyhaj = (): void => {}
    const brana = new Promise<void>((x) => (zlyhaj = x))
    let prvy = true
    db.zapis = (async (obchody: readonly Obchod[], f: never) => {
      if (prvy && obchody.includes('odlozene') && obchody.includes('zmeny')) {
        prvy = false
        await brana
        throw chybaUloziska(new DOMException('plno', 'QuotaExceededError'))
      }
      return povodny(obchody, f)
    }) as typeof db.zapis
    const p = await pockaj(a.jadro.sukromny!.poznamky.vytvor({ nazov: 'recept', text: 'pôvodné' }))
    a.jadro.synchronizacia.odosli()
    const { poznamky } = b.jadro.sukromny!
    await kym(() => poznamky.hlavicky.hodnota().some((x) => x.id === p.id), 'poznámka na obrazovke')
    await pockaj(poznamky.dopln(p.id, 'doplnené', 'koniec'))
    // Zariadenie potom nemá sieť, takže chýbajúci základ si hneď stiahnuť nemôže.
    b.vypniSiet()
    zlyhaj()
    await posun(2000)
    await expect(pockaj(poznamky.otvor(p.id))).rejects.toMatchObject({ kod: 'offline' })
    await expect(pockaj(poznamky.uprav(p.id, { nazov: 'iné' }))).rejects.toMatchObject({ kod: 'offline' })
    await b.restart()
    await expect(pockaj(b.jadro.sukromny!.poznamky.otvor(p.id))).rejects.toMatchObject({ kod: 'offline' })
    b.zapniSiet()
    await zosynchronizovane(a, b)
    for (const z of [a, b]) expect(await pockaj(z.jadro.sukromny!.poznamky.text(p.id)), z.meno).toBe('pôvodné\ndoplnené')
    const o = await pockaj(b.jadro.sukromny!.poznamky.otvor(p.id))
    pis(o, '!')
    await pockaj(o.zatvor())
    await zosynchronizovane(a, b)
    expect(await pockaj(a.jadro.sukromny!.poznamky.text(p.id))).toBe('pôvodné\ndoplnené!')
    expect(s.priestor(b.jadro.sukromny!.kontext.id).rady[0].length).toBeGreaterThan(0)
  })

  describe('U30 obsah poznámky sa z úložiska stratil, jej riadok ostal', () => {
    /** Vymaže obsah dokumentu a otvorí aplikáciu znova bez siete. */
    async function strat(z: Zariadenie, priestor: string, dok: string): Promise<void> {
      await pockaj(z.jadro.spravca.db.zapis(['snimky', 'zmeny', 'odlozene', 'prilohy', 'miestne'], (t) => t.zmazObsah(priestor, dok)))
      z.vypniSiet()
      z.zabi()
      await z.znova()
    }
    const mena = async (z: Zariadenie): Promise<string[]> => (await pockaj(z.jadro.sukromny!.poznamky.hlavicky.pripravene())).map((x) => x.nazov)

    test('U30 čo je na serveri, stiahne sa znova; dovtedy sa poznámka nedá otvoriť, prepísať ani skopírovať prázdna', async () => {
      const { s, a, b } = await dveZariadenia()
      const p = await pockaj(a.jadro.sukromny!.poznamky.vytvor({ nazov: 'recept', text: 'múka\nvoda' }))
      await pockaj(a.jadro.sukromny!.poznamky.vytvor({ nazov: 'iná', text: 'ostala' }))
      await zosynchronizovane(a, b)
      await strat(a, p.priestor, p.id)
      const poslane = s.priestor(p.priestor).rady[0].length
      const { poznamky } = a.jadro.sukromny!
      expect(await mena(a)).toEqual(expect.arrayContaining(['recept', 'iná']))
      for (const skusi of [() => poznamky.otvor(p.id), () => poznamky.uprav(p.id, { nazov: 'prepísaná' }), () => poznamky.dopln(p.id, 'dopísané', 'koniec'), () => poznamky.zmaz(p.id), () => poznamky.kopiruj(p.id, a.jadro.sukromny!.kontext, 0)]) {
        await expect(pockaj(skusi() as Promise<unknown>)).rejects.toMatchObject({ kod: 'offline' })
      }
      expect((await mena(a)).sort()).toEqual(['iná', 'recept'])
      // Ani po reštarte bez siete nie je prázdna.
      await a.restart()
      await expect(pockaj(a.jadro.sukromny!.poznamky.otvor(p.id))).rejects.toMatchObject({ kod: 'offline' })
      a.zapniSiet()
      await zosynchronizovane(a, b)
      const o = await pockaj(a.jadro.sukromny!.poznamky.otvor(p.id))
      pis(o, ' a soľ')
      await pockaj(o.zatvor())
      await zosynchronizovane(a, b)
      for (const z of [a, b]) expect(await pockaj(z.jadro.sukromny!.poznamky.text(p.id)), z.meno).toBe('múka\nvoda a soľ')
      expect(await stav(a)).toEqual(await stav(b))
      // Na server odišla len nová úprava, nič prázdne.
      expect(s.priestor(p.priestor).rady[0].slice(poslane).filter((x) => x.dok === p.id).length).toBeLessThanOrEqual(2)
    })

    test('U30 čo na serveri nikdy nebolo, vrátiť sa nedá: názov ostane, prázdna poznámka neodíde a rad sa nečíta dookola', async () => {
      const { s, a, b } = await dveZariadenia()
      a.vypniSiet()
      const p = await pockaj(a.jadro.sukromny!.poznamky.vytvor({ nazov: 'len tu', text: 'nikdy neodoslané' }))
      await strat(a, p.priestor, p.id)
      let precitane = 0
      s.upravSpravu = (m) => {
        if (m.typ === 'zmeny') precitane += m.obalky.length
        return m
      }
      a.zapniSiet()
      await posun(60_000)
      await expect(pockaj(a.jadro.sukromny!.poznamky.otvor(p.id))).rejects.toMatchObject({ kod: 'offline' })
      await posun(60_000)
      expect(precitane).toBeGreaterThan(0)
      precitane = 0
      await posun(20 * 60_000)
      await expect(pockaj(a.jadro.sukromny!.poznamky.otvor(p.id))).rejects.toMatchObject({ kod: 'offline' })
      expect(await mena(a)).toEqual(['len tu'])
      expect(s.priestor(p.priestor).rady[0].filter((x) => x.dok === p.id)).toEqual([])
      expect(await mena(b)).toEqual([])
      expect(precitane).toBe(0)
      // Ostatné funguje ďalej oboma smermi.
      await pockaj(a.jadro.sukromny!.poznamky.vytvor({ nazov: 'po strate' }))
      await posun(60_000)
      expect(await mena(b)).toEqual(['po strate'])
    })

    test('U30 spoločná poznámka z času pred výmenou kľúča rodiny sa vráti tiež', async () => {
      const { a, b, c } = await rodina({ b: 'dospely', c: 'dospely' })
      const p = await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'spoločná', text: 'zo starého kľúča' }))
      await zosynchronizovane(a, b, c)
      await pockaj(a.jadro.rodina.odober(c.jadro.ja(p.priestor)!))
      await zosynchronizovane(a, b)
      await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'nová', text: 'z nového kľúča' }))
      await zosynchronizovane(a, b)
      await strat(b, p.priestor, p.id)
      await expect(pockaj(rodinny(b).poznamky.otvor(p.id))).rejects.toMatchObject({ kod: 'offline' })
      b.zapniSiet()
      await zosynchronizovane(a, b)
      expect(await pockaj(rodinny(b).poznamky.text(p.id))).toBe('zo starého kľúča')
      b.vypniSiet()
      await b.restart()
      expect(await pockaj(rodinny(b).poznamky.text(p.id)), 'je znova uložená v zariadení').toBe('zo starého kľúča')
    })

    const kos = async (z: Zariadenie): Promise<string[]> => (await pockaj(z.jadro.sukromny!.poznamky.kos.pripravene())).map((x) => x.nazov)
    /** Pripojí sa, zistí, že text nie je ani na serveri, a dočíta rad. */
    async function precitaj(z: Zariadenie, dok: string): Promise<void> {
      z.zapniSiet()
      await expect(pockaj(z.jadro.sukromny!.poznamky.otvor(dok))).rejects.toMatchObject({ kod: 'offline' })
      await posun(60_000)
    }
    /** Prejde mesiac, zariadenie je pripojené a zoznam sa prepočíta. */
    async function mesiac(s: ServerVPamati, ...z: readonly Zariadenie[]): Promise<void> {
      vi.setSystemTime(Date.now() + 32 * 86_400_000)
      s.posunDni(0)
      for (const x of z) await x.restart()
      await posun(60_000)
    }

    test('U31 poznámka, ktorej text nie je nikde, ide do koša a po 30 dňoch zmizne; nič sa neodosiela', async () => {
      const { s, a, b } = await dveZariadenia()
      a.vypniSiet()
      const p = await pockaj(a.jadro.sukromny!.poznamky.vytvor({ nazov: 'len tu', text: 'nikdy neodoslané' }))
      await strat(a, p.priestor, p.id)
      // Bez siete sa nevie, či text nemá server.
      await expect(pockaj(a.jadro.sukromny!.poznamky.zmaz(p.id))).rejects.toMatchObject({ kod: 'offline' })
      await precitaj(a, p.id)
      const v = await pockaj(a.jadro.sukromny!.poznamky.zmaz(p.id))
      expect([await mena(a), await kos(a)]).toEqual([[], ['len tu']])
      await pockaj(v.vrat())
      expect([await mena(a), await kos(a)]).toEqual([['len tu'], []])
      await expect(pockaj(a.jadro.sukromny!.poznamky.otvor(p.id))).rejects.toMatchObject({ kod: 'offline' })
      await pockaj(a.jadro.sukromny!.poznamky.zmaz(p.id))
      await posun(60_000)
      expect(a.stavSync, 'už nehovorí, že niečo čaká').toMatchObject({ stav: 'synchronizovane', caka: 0 })
      await a.restart()
      await posun(60_000)
      expect([await mena(a), await kos(a)], 'aj po reštarte').toEqual([[], ['len tu']])
      await pockaj(a.jadro.sukromny!.poznamky.obnov(p.id))
      await posun(60_000)
      expect([await mena(a), await kos(a)]).toEqual([['len tu'], []])
      await pockaj(a.jadro.sukromny!.poznamky.zmaz(p.id))
      expect([await mena(a), await kos(a)], 'z koša sa dá vrátiť a zmazať znova').toEqual([[], ['len tu']])
      await mesiac(s, a, b)
      expect([await mena(a), await kos(a)]).toEqual([[], []])
      expect(a.jadro.spravca.riadok(p.priestor, p.id)).toBeUndefined()
      expect(await pockaj(a.jadro.spravca.db.citaj(['dokumenty'], (t) => t.daj('dokumenty', [p.priestor, p.id])))).toBeUndefined()
      expect(s.priestor(p.priestor).rady[0].filter((x) => x.dok === p.id)).toEqual([])
      expect([await mena(b), await kos(b)]).toEqual([[], []])
      expect([...a.udalost('podozrivy_server'), ...a.udalost('obnovene_po_zmazani')]).toEqual([])
      expect(await stav(a)).toEqual(await stav(b))
    })

    test.each(['v koši', 'po 30 dňoch'])('U31 text má druhé zariadenie a ešte ho neposlalo, prvé ho zatiaľ zmazalo (%s): nič sa nestratí nikde', async (kedy) => {
      const { s, a, b } = await dveZariadenia()
      const p = await pockaj(a.jadro.sukromny!.poznamky.vytvor({ nazov: 'recept', text: 'múka' }))
      await zosynchronizovane(a, b)
      // Server prišiel o dáta, druhé zariadenie je v zásuvke a má celý text aj so svojou úpravou.
      b.vypniSiet()
      await pockaj(b.jadro.sukromny!.poznamky.dopln(p.id, 'voda', 'koniec'))
      s.priestory = new Map()
      await strat(a, p.priestor, p.id)
      await precitaj(a, p.id)
      await pockaj(a.jadro.sukromny!.poznamky.zmaz(p.id))
      expect([await mena(a), await kos(a)]).toEqual([[], ['recept']])
      if (kedy === 'po 30 dňoch') {
        await mesiac(s, a)
        expect([await mena(a), await kos(a)]).toEqual([[], []])
      }
      b.zapniSiet()
      await posun(60_000)
      await zosynchronizovane(a, b)
      for (const z of [a, b]) {
        expect([await mena(z), await kos(z)], z.meno).toEqual([['recept'], []])
        expect(await pockaj(z.jadro.sukromny!.poznamky.text(p.id)), z.meno).toBe('múka\nvoda')
      }
      expect(await stav(a)).toEqual(await stav(b))
      // Od tej chvíle je to obyčajná poznámka a maže sa ako každá iná.
      await pockaj(a.jadro.sukromny!.poznamky.zmaz(p.id))
      await zosynchronizovane(a, b)
      expect([await mena(b), await kos(b)]).toEqual([[], ['recept']])
    })

    test('U31 ostala neodoslaná úprava bez základu: poznámka zmizne zo zoznamu aj z koša, úprava ostane a s textom sa vráti', async () => {
      const { s, a, b } = await dveZariadenia()
      const p = await pockaj(a.jadro.sukromny!.poznamky.vytvor({ nazov: 'recept', text: 'múka' }))
      await zosynchronizovane(a, b)
      a.vypniSiet()
      b.vypniSiet()
      const kam = { priestor: p.priestor, dok: p.id, okruh: 0, druh: 'poznamka' } as const
      const { spravca } = a.jadro
      await pockaj(spravca.pouzi(kam, (d) => spravca.zhusti(d)))
      await pockaj(a.jadro.sukromny!.poznamky.dopln(p.id, 'soľ', 'koniec'))
      // Zmizne základ, úprava nie.
      await pockaj(spravca.db.zapis(['snimky'], (t) => t.zmaz('snimky', [p.priestor, p.id])))
      s.priestory = new Map()
      a.zabi()
      await a.znova()
      await precitaj(a, p.id)
      await pockaj(a.jadro.sukromny!.poznamky.zmaz(p.id))
      await mesiac(s, a)
      expect([await mena(a), await kos(a)]).toEqual([[], []])
      b.zapniSiet()
      await posun(60_000)
      await zosynchronizovane(a, b)
      for (const z of [a, b]) {
        expect(await mena(z), z.meno).toEqual(['recept'])
        expect(await pockaj(z.jadro.sukromny!.poznamky.text(p.id)), z.meno).toBe('múka\nsoľ')
      }
    })

    test('U31 poznámku bez textu zmazali natrvalo inde: zmizne aj tu a príjem sa pri nej nezastaví', async () => {
      const { s, a, b } = await dveZariadenia()
      const p = await pockaj(a.jadro.sukromny!.poznamky.vytvor({ nazov: 'recept', text: 'múka' }))
      await zosynchronizovane(a, b)
      a.vypniSiet()
      await pockaj(a.jadro.sukromny!.poznamky.dopln(p.id, 'soľ', 'koniec'))
      await strat(a, p.priestor, p.id)
      await pockaj(b.jadro.sukromny!.poznamky.zmaz(p.id))
      await zosynchronizovane(b)
      await mesiac(s, b)
      a.zapniSiet()
      await posun(60_000)
      await pockaj(b.jadro.sukromny!.poznamky.vytvor({ nazov: 'nová' }))
      await zosynchronizovane(a, b)
      await posun(60_000)
      expect([await mena(a), await kos(a)]).toEqual([['nová'], []])
      expect(a.udalost('obnovene_po_zmazani')).toEqual([])
      expect(a.stavSync.caka).toBe(0)
    })

    test('U31 predvolený zoznam sa zmazať nedá, preto sa po strate začne prázdny; čo má druhé zariadenie, sa doň spojí', async () => {
      const { s, a, b } = await dveZariadenia()
      const z = a.jadro.sukromny!.zoznamy
      const l = z.predvoleny.hodnota()
      await pockaj(z.pridajPolozky(l, [{ nazov: 'mlieko' }]))
      await zosynchronizovane(a, b)
      b.vypniSiet()
      s.priestory = new Map()
      await strat(a, a.jadro.sukromny!.kontext.id, l)
      const pridaj = (nazov: string) => pockaj(a.jadro.sukromny!.zoznamy.pridajPolozky(l, [{ nazov }]))
      await expect(pridaj('chlieb')).rejects.toMatchObject({ kod: 'offline' })
      a.zapniSiet()
      await posun(60_000)
      await pridaj('chlieb')
      await zosynchronizovane(a)
      expect(await nazvy(a.jadro.sukromny!)).toEqual(['chlieb'])
      b.zapniSiet()
      await posun(60_000)
      await zosynchronizovane(a, b)
      for (const x of [a, b]) expect((await nazvy(x.jadro.sukromny!)).sort(), x.meno).toEqual(['chlieb', 'mlieko'])
      expect(await stav(a)).toEqual(await stav(b))
    })

    test('U31 rozpočet sa po strate začne prázdny; nové kategórie sa spoja s tými, čo má druhé zariadenie', async () => {
      const { s, a, b } = await dveZariadenia()
      const id = (await pockaj(a.jadro.sukromny!.rozpocty.vsetky.pripravene()))[0]!.id
      const kategorie = (z: Zariadenie) => z.jadro.sukromny!.rozpocty.otvor(id).kategorie
      const nazvyKategorii = async (z: Zariadenie) => (await pockaj(kategorie(z).vsetky.pripravene())).map((x) => x.nazov).filter(Boolean).sort()
      const pridaj = (nazov: string) => pockaj(kategorie(a).pridaj({ nazov, druh: 'vydavok' }))
      await pridaj('Včely')
      await zosynchronizovane(a, b)
      s.priestory = new Map()
      b.vypniSiet()
      await strat(a, a.jadro.sukromny!.kontext.id, id)
      await expect(pridaj('Záhrada')).rejects.toMatchObject({ kod: 'offline' })
      a.zapniSiet()
      await posun(60_000)
      await pridaj('Záhrada')
      await zosynchronizovane(a)
      expect(await nazvyKategorii(a)).toEqual(['Záhrada'])
      b.zapniSiet()
      await posun(60_000)
      await zosynchronizovane(a, b)
      for (const z of [a, b]) expect(await nazvyKategorii(z), z.meno).toEqual(['Včely', 'Záhrada'])
    })
  })

  test('U20 úprava počas príjmu a pád: v úložisku nikdy neostane úprava bez toho, na čom stojí', async () => {
    const { s, a, b } = await dveZariadenia()
    const n1 = await pockaj(a.jadro.sukromny!.poznamky.vytvor({ nazov: 'prvá', text: 'začiatok' }))
    const n2 = await pockaj(a.jadro.sukromny!.poznamky.vytvor({ nazov: 'druhá', text: 'iné' }))
    await zosynchronizovane(a, b)
    b.vypniSiet()
    await b.restart()
    await pockaj(a.jadro.sukromny!.poznamky.dopln(n1.id, 'od A', 'koniec'))
    await pockaj(a.jadro.sukromny!.poznamky.dopln(n2.id, 'tiež od A', 'koniec'))
    await zosynchronizovane(a)
    // Pri príjme sa z úložiska číta aj druhá poznámka a trvá to; prvá je už načítaná.
    const { db } = b.jadro.spravca
    const povodne = db.citaj.bind(db)
    let citani = 0
    let zdrzane = false
    db.citaj = (async (obchody: readonly Obchod[], f: never) => {
      if (obchody.includes('snimky') && obchody.length === 2 && ++citani === 2) {
        zdrzane = true
        await new Promise(() => {})
      }
      return povodne(obchody, f)
    }) as typeof db.citaj
    b.zapniSiet()
    await kym(() => zdrzane, 'príjem uprostred')
    await pockaj(b.jadro.sukromny!.poznamky.dopln(n1.id, 'od B', 'koniec'))
    b.vypniSiet()
    b.zabi()
    await b.znova()
    // V obchode bez signálu: poznámka sa dá otvoriť aj meniť a úprava v nej je.
    const { poznamky } = b.jadro.sukromny!
    expect(await pockaj(poznamky.text(n1.id))).toBe('začiatok\nod B')
    await pockaj(poznamky.uprav(n1.id, { pripnuta: true }))
    const o = await pockaj(poznamky.otvor(n1.id))
    await pockaj(o.zatvor())
    b.zapniSiet()
    await zosynchronizovane(a, b)
    const [tA, tB] = [await pockaj(a.jadro.sukromny!.poznamky.text(n1.id)), await pockaj(b.jadro.sukromny!.poznamky.text(n1.id))]
    expect(tA).toBe(tB)
    expect(tA.split('\n').sort()).toEqual(['od A', 'od B', 'začiatok'])
    expect(s.priestor(n1.priestor).rady[0].length).toBeGreaterThan(0)
  })

  test('U8 druhé okno nad tou istou databázou', async () => {
    const s = new ServerVPamati()
    s.offline.add('A')
    const a = new Zariadenie('A', s)
    await a.novyUcet()
    await pockaj(a.jadro.sukromny!.poznamky.vytvor({ nazov: 'x' }))
    const pred = await stav(a)
    expect(await pockaj(a.druheOkno())).toEqual({ stav: 'uz_otvorene' })
    expect(await stav(a)).toEqual(pred)
    // Prvé okno skončí (aj násilne) a jadro sa otvorí.
    a.zabi()
    await a.znova()
    expect(await stav(a)).toEqual(pred)
    await pockaj(a.jadro.zatvor())
    expect((await pockaj(a.druheOkno())).stav).toBe('pripravene')
  })

  test('U9 sto otvorení a zápisov: žiadna zhoda PeerID, kód ho nenastavuje', async () => {
    const s = new ServerVPamati()
    s.offline.add('A')
    const a = new Zariadenie('A', s)
    await a.novyUcet()
    const p = await pockaj(a.jadro.sukromny!.poznamky.vytvor({ nazov: 'x', text: 'začiatok' }))
    const kam = { priestor: p.priestor, dok: p.id, okruh: 0 as const, druh: 'poznamka' }
    const peery = new Set<string>()
    for (let i = 0; i < 100; i++) {
      if (i % 3 === 0) await a.restart()
      else {
        a.zabi()
        await a.znova()
      }
      peery.add(await a.jadro.spravca.pouzi(kam, (d) => d.doc.peerIdStr))
      await pockaj(a.jadro.sukromny!.poznamky.dopln(p.id, `riadok ${i}`, 'koniec'))
    }
    expect(peery.size).toBe(100)
    const text = await pockaj(a.jadro.sukromny!.poznamky.text(p.id))
    expect(text.split('\n')).toEqual(['začiatok', ...Array.from({ length: 100 }, (_, i) => `riadok ${i}`)])
    // Dokument zložený z týchto zmien sa dá celý preniesť do čistého dokumentu.
    const cely = await a.jadro.spravca.pouzi(kam, (d) => d.doc.export({ mode: 'update' }))
    const iny = new LoroDoc()
    expect(iny.import(cely).pending).toBeNull()
    const koren = new URL('../src/', import.meta.url)
    for (const subor of readdirSync(koren, { recursive: true, encoding: 'utf8' })) {
      if (!subor.endsWith('.ts')) continue
      const kod = readFileSync(new URL(subor, koren), 'utf8')
      expect(kod, subor).not.toMatch(/\bsetPeerId\b/)
      // S21: vnorený kontajner pod kľúčom mapy len cez ensureMergeable* (0001 §3 zásada 7.1).
      expect(kod, subor).not.toMatch(/\.(?:setContainer|getOrCreateContainer)\(/)
    }
  }, 60_000)

  test('U11 prázdna kolekcia: najprv predbežná, potom načítaná hodnota', async () => {
    const s = new ServerVPamati()
    s.offline.add('A')
    const a = new Zariadenie('A', s)
    const j = await a.novyUcet()
    for (const h of [j.sukromny!.poznamky.stitky.vsetky, j.sukromny!.poznamky.hlavicky, j.sukromny!.zoznamy.kategorie.vsetky, j.sukromny!.zoznamy.polozky(j.sukromny!.zoznamy.predvoleny.hodnota())]) {
      const videne: [number, boolean][] = []
      h.subscribe((x) => videne.push([(x as readonly unknown[]).length, h.nacitane()]))
      await expect(pockaj(h.pripravene() as Promise<readonly unknown[]>)).resolves.toEqual([])
      expect(videne).toEqual([[0, false], [0, true]])
    }
  })

  test('úschova pre web: kľúč sa nedá vyexportovať, hodnoty sú zabalené a mená sa nedajú zameniť', async () => {
    const idb = new IDBFactory()
    const u = uschovaWeb(idb)
    expect(await u.nacitaj('zariadenie')).toBeUndefined()
    await u.uloz('zariadenie', new TextEncoder().encode('TAJNE-1'))
    await u.uloz('zachranny-kod', new TextEncoder().encode('TAJNE-2'))
    expect(new TextDecoder().decode(await uschovaWeb(idb).nacitaj('zariadenie'))).toBe('TAJNE-1')
    const db = await Databaza.otvor(idb)
    const [obal, prve, druhe] = await db.citaj(['kluce'], (t) => Promise.all([t.daj('kluce', 'obal-v1'), t.daj('kluce', 't:zariadenie'), t.daj('kluce', 't:zachranny-kod')]))
    expect((obal as CryptoKey).extractable).toBe(false)
    expect(new TextDecoder().decode((prve as { data: Uint8Array }).data)).not.toContain('TAJNE')
    await db.zapis(['kluce'], (t) => t.uloz('kluce', druhe, 't:zariadenie'))
    db.zatvor()
    await expect(u.nacitaj('zariadenie')).rejects.toThrow()
    await u.zmaz('zariadenie')
    expect(await u.nacitaj('zariadenie')).toBeUndefined()
  })

  test('U37 druhá kópia otvorenej poznámky: čo sa do nej napíše, je uložené, odíde a s prvou sa zlúči', async () => {
    const { a, b } = await dveZariadenia()
    const { poznamky } = a.jadro.sukromny!
    const p = await pockaj(poznamky.vytvor({ nazov: 'lístok' }))
    await zosynchronizovane(a, b)
    const o = await pockaj(poznamky.otvor(p.id))
    const hlavny = o.dokument as LoroDoc
    const doc = new LoroDoc()
    doc.import(hlavny.export({ mode: 'snapshot' }))
    const kopia = { ...o, dokument: doc, kontajner: doc.getMap('telo') }

    // Obaja píšu naraz a o druhom ešte nevedia.
    const novinky = () => doc.export({ mode: 'update', from: hlavny.oplogVersion() })
    pis(kopia, 'z kópie')
    pis(o, 'z okna')
    await posun(120_000)
    const zapis = o.prijmi(novinky())
    await pockaj(zapis)
    const spolu = await pockaj(poznamky.text(p.id))
    expect([...spolu].sort().join('')).toBe([...'z kópiez okna'].sort().join(''))
    expect((await pockaj(poznamky.jedna(p.id).pripravene()))!.upravene).toBeGreaterThan(p.upravene + 100_000)

    // Splnený `Promise` znamená uložené: pád hneď po ňom nič nezoberie a zmena odíde aj na druhé zariadenie.
    a.zabi()
    await a.znova()
    expect(await pockaj(a.jadro.sukromny!.poznamky.text(p.id))).toBe(spolu)
    await zosynchronizovane(a, b)
    expect(await pockaj(b.jadro.sukromny!.poznamky.text(p.id))).toBe(spolu)
  })

  test('U37 druhá kópia: zmena bez základu, plné úložisko a zatvorená poznámka', async () => {
    const s = new ServerVPamati()
    s.offline.add('A')
    const a = new Zariadenie('A', s)
    const { poznamky } = (await a.novyUcet()).sukromny!
    const p = await pockaj(poznamky.vytvor({ nazov: 'lístok' }))
    const o = await pockaj(poznamky.otvor(p.id))
    const doc = new LoroDoc()
    doc.import((o.dokument as LoroDoc).export({ mode: 'snapshot' }))
    const kopia = { ...o, dokument: doc, kontajner: doc.getMap('telo') }
    const odZaciatku = doc.version()
    pis(kopia, 'jeden')
    const poPrvej = doc.version()
    pis(kopia, ' dva')
    await expect(o.prijmi(doc.export({ mode: 'update', from: poPrvej }))).rejects.toMatchObject({ kod: 'neplatne' })
    await expect(o.prijmi(new Uint8Array([1, 2, 3]))).rejects.toMatchObject({ kod: 'neplatne' })

    // Neuložené ostáva v pamäti a zatvorenie to povie; po uvoľnení miesta sa uloží.
    pokazZapisy(a, 0, 1)
    await expect(pockaj(o.prijmi(doc.export({ mode: 'update', from: odZaciatku })))).rejects.toMatchObject({ kod: 'plne' })
    await pockaj(o.zatvor())
    await expect(o.prijmi(doc.export({ mode: 'update', from: odZaciatku }))).rejects.toMatchObject({ kod: 'zrusene' })
    a.zabi()
    await a.znova()
    expect(await pockaj(a.jadro.sukromny!.poznamky.text(p.id))).toBe('jeden dva')
  })

  test('ZIP: kontrolný súčet a poškodený súbor', async () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
    await expect(rozbalZip(new Blob(['toto nie je zip, len dosť dlhý text']))).rejects.toMatchObject({ kod: 'neplatne' })
  })
})
