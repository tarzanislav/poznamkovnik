// SPDX-License-Identifier: MPL-2.0
//
// Skupina R z docs/testy-jadra.md: rodina, roly a kľúče. K tomu S20 a časť S21, ktoré rodinu potrebujú.

import { type Bajty, dekodujBalik, dekodujObalku, kodujBalik, kodujSpravuKlienta, naB64, naHex, type PlnaObalka } from '@poznamkovnik/protokol'
import type { LoroList, LoroMap, LoroText } from 'loro-crdt'
import { describe, expect, test } from 'vitest'
import { Chyba } from '../src/chyby'
import { posudBalik, vyrobBalik } from '../src/sifrovanie/balik'
import { overKartu, vyrobKartu } from '../src/sifrovanie/karta'
import { kluceUctu } from '../src/sifrovanie/kluce'
import { otvor } from '../src/sifrovanie/obalky'
import { nahodne } from '../src/sifrovanie/primitiva'
import { dobehni, kym, pockaj, posun, simulovanyCas } from './pomocky/cas'
import { nazvy, podvrhnuta, polozky, rodina, rodinny, sukromny, zmenaHlavicky } from './pomocky/scenare'
import { ServerVPamati } from './pomocky/server'
import { dokonciParovanie, pridajClena, sparuj, spojQr, stav, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const idClena = (z: Zariadenie): string => z.jadro.toto.ucet.idClena
const stavR = (z: Zariadenie) => z.jadro.zlozkaRodiny!.stav!
const mena = async (z: Zariadenie): Promise<string[]> => (await pockaj(rodinny(z).poznamky.hlavicky.pripravene())).map((x) => x.nazov).sort()
const rola = (z: Zariadenie) => z.jadro.rodina.ja.hodnota()?.rola
const spojenie = (s: ServerVPamati, r: string, kto: string) => [...s.priestor(r).spojenia].find((x) => x.kto === kto)!

/** Obálky, ktoré zariadeniu doručila sieť (správy `zmeny` a `nove`). */
function dorucene(s: ServerVPamati, kto: string, od = 0): { okruh: number; dok: string }[] {
  const von: { okruh: number; dok: string }[] = []
  for (const r of s.ramce.slice(od)) {
    if (r.kto !== kto || r.smer !== 'od_servera' || typeof r.data === 'string' || !r.url.includes('/s/')) continue
    if (r.data[0] !== 68 && r.data[0] !== 69) continue
    const pohlad = new DataView(r.data.buffer, r.data.byteOffset)
    let i = 5 + pohlad.getUint32(1)
    while (i < r.data.length) {
      const n = pohlad.getUint32(i)
      const o = dekodujObalku(r.data.subarray(i + 4, i + 4 + n))
      von.push({ okruh: o.okruh, dok: o.dok })
      i += 4 + n
    }
  }
  return von
}

/** Server stratí správu s novou epochou (od A, alebo od každého): výmena kľúča sa nedokončí. */
const stratVymenu = (s: ServerVPamati, od: 'A' | 'vsetci' = 'A'): void => {
  s.filter = (x) => ((od === 'vsetci' || x.kto === od) && x.smer === 'na_server' && x.url.includes('/s/') && typeof x.data !== 'string' && x.data[0] === 7 ? { data: [] } : undefined)
}

/**
 * Hlavný účet odoberie viacerých, kým server správy s novým kľúčom stráca; potom na všetkých stačí jedna výmena.
 * Reťaz odvtedy dovoľuje aj vyššie epochy, než naozaj vznikli, takže podstrčený kľúč ďalšej epochy ňou prejde.
 */
async function odoberNaraz(s: ServerVPamati, a: Zariadenie, koho: readonly Zariadenie[], ostatni: readonly Zariadenie[]): Promise<void> {
  stratVymenu(s, 'vsetci')
  for (const z of koho) await pockaj(a.jadro.rodina.odober(idClena(z)))
  s.filter = undefined
  s.pretrhni()
  await zosynchronizovane(a, ...ostatni)
}

describe('rodina, roly a kľúče', () => {
  describe('úkon, ktorý potrebuje server, si spojenie vyžiada a počká naň', () => {
    /** Rodina sa práve založila a server odpovedá pomaly: prihlásenie trvá asi 2 s. */
    const hnedPoZalozeni = async () => {
      const s = new ServerVPamati()
      const a = new Zariadenie('A', s)
      await a.novyUcet('Mama')
      await zosynchronizovane(a)
      s.oneskorenie = 500
      await pockaj(a.jadro.rodina.zaloz('Doma'))
      expect(a.jadro.zlozkaRodiny!.sync.pripojena).toBe(false)
      return { s, a }
    }
    const pokus = async (f: Promise<unknown>): Promise<{ readonly kod: string; readonly ms: number }> => {
      const od = Date.now()
      const kod = await pockaj(f.then(() => 'ok', (e: unknown) => (e instanceof Chyba ? e.kod : String(e))))
      return { kod, ms: Date.now() - od }
    }

    test('R26 pridanie člena hneď po založení rodiny', async () => {
      const { s, a } = await hnedPoZalozeni()
      const v = await pokus(a.jadro.ucet.ukazQr('clen'))
      expect(v.kod).toBe('ok')
      expect(v.ms).toBeLessThan(4000)
      const b = new Zariadenie('B', s)
      await pridajClena(a, b, 'Otec', 'dospely')
      await zosynchronizovane(a, b)
    })

    test('R26 po návrate z pozadia, keď spojenie spí, a pri odstupe po neúspešnom pokuse', async () => {
      const { a, b } = await rodina({ b: 'dospely' })
      await pockaj(a.jadro.synchronizacia.predPozadim({ zavriPo: 0 }))
      await posun(60_000)
      expect(a.jadro.zlozkaRodiny!.sync.pripojena).toBe(false)
      expect((await pokus(a.jadro.ucet.ukazQr('clen'))).kod).toBe('ok')
      // Sieť vypadla na dlho, ďalší pokus by prišiel až o minúty.
      a.vypniSiet()
      await posun(600_000, 1000)
      a.server.zapni('A')
      const v = await pokus(a.jadro.rodina.zmenRolu(b.jadro.toto.ucet.idClena, 'dieta'))
      expect(v).toMatchObject({ kod: 'ok' })
      expect(v.ms).toBeLessThan(2000)
    })

    test('R26 bez siete chyba hneď; server, ktorý mlčí, chyba do 8 s a nič nevisí', async () => {
      const { s, a } = await hnedPoZalozeni()
      await zosynchronizovane(a)
      a.vypniSiet()
      const bez = await pokus(a.jadro.ucet.ukazQr('clen'))
      expect(bez.kod).toBe('offline')
      expect(bez.ms).toBeLessThan(200)
      a.server.zapni('A')
      s.filter = (r) => (r.kto === 'A' ? { data: [] } : undefined)
      const ukony = [a.jadro.ucet.ukazQr('clen'), a.jadro.rodina.zmazRodinu()].map(pokus)
      for (const v of await Promise.all(ukony)) {
        expect(v.kod).toBe('offline')
        expect(v.ms).toBeGreaterThan(7000)
        expect(v.ms).toBeLessThan(9000)
      }
      s.filter = undefined
      await posun(30_000)
      expect((await pokus(a.jadro.ucet.ukazQr('clen'))).kod).toBe('ok')
    })

    test('R26 kým sa čakalo, prestal som byť hlavným účtom: pridanie člena sa odmietne', async () => {
      const { s, a, b } = await rodina({ b: 'dospely' })
      await pockaj(a.jadro.rodina.zmenRolu(b.jadro.toto.ucet.idClena, 'hlavny'))
      await zosynchronizovane(a, b)
      await pockaj(b.jadro.synchronizacia.predPozadim({ zavriPo: 0 }))
      await posun(1000)
      await pockaj(a.jadro.rodina.zmenRolu(b.jadro.toto.ucet.idClena, 'dospely'))
      s.oneskorenie = 300
      expect((await pokus(b.jadro.ucet.ukazQr('clen'))).kod).toBe('bez_prava')
    })
  })

  test('R1 rodina s dospelým, dieťaťom a spoločným zariadením', async () => {
    const { a, b, d, t, r } = await rodina({ b: 'dospely', d: 'dieta', t: 'zariadenie' })
    for (const [z, nazov] of [[a, 'od mamy'], [d, 'od dieťaťa'], [t, 'z tabletu']] as const) {
      await pockaj(rodinny(z).zoznamy.pridajPolozky(rodinny(z).zoznamy.predvoleny.hodnota(), [{ nazov }]))
    }
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'dospelým' }, { okruh: 'dospeli' }))
    await zosynchronizovane(a, b, d, t)
    const vsetci = await stav(a, { priestor: r, okruh: 0 })
    for (const z of [b, d, t]) expect(await stav(z, { priestor: r, okruh: 0 })).toEqual(vsetci)
    expect(await stav(b, { priestor: r })).toEqual(await stav(a, { priestor: r }))
    expect(await mena(a)).toEqual(['dospelým'])
    expect((await nazvy(rodinny(b))).sort()).toEqual(['od dieťaťa', 'od mamy', 'z tabletu'])
    expect([a, b, d, t].map(rola)).toEqual(['hlavny', 'dospely', 'dieta', 'zariadenie'])
    expect(t.jadro.sukromny).toBeUndefined()
    expect(t.jadro.rodina.clenovia.hodnota().map((c) => c.meno).sort()).toEqual(['Mama', 'Osoba b', 'Osoba d', 'Osoba t'])
    expect(rodinny(t).info.hodnota()).toMatchObject({ nazov: 'Naša rodina', okruhy: ['vsetci'] })
    // Spoločné zariadenie prežije reštart, hoci súkromný priestor nemá.
    await t.restart()
    await zosynchronizovane(t)
    expect((await nazvy(rodinny(t))).sort()).toEqual(['od dieťaťa', 'od mamy', 'z tabletu'])
    await posun(12_000)
    expect(b.udalost('novy_clen').map((u) => u.clen.meno).sort()).toEqual(['Osoba d', 'Osoba t'])
    expect(a.udalost('novy_clen')).toEqual([])
  })

  // Rozpočet a zdravie prídu neskôr; vlastnosť okruhu sa dá overiť už na poznámkach.
  test('R2 (časť) dieťa a spoločné zariadenie nemajú z okruhu dospelých nič', async () => {
    const { s, a, b, d, t, r } = await rodina({ b: 'dospely', d: 'dieta', t: 'zariadenie' })
    const p = await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'prekvapenie', text: 'bicykel' }, { okruh: 'dospeli' }))
    await zosynchronizovane(a, b, d, t)
    expect(await mena(a)).toEqual(['prekvapenie'])
    const tajne = stavR(a).okruh(1)!
    const hladane = [naB64(tajne.semienko), naB64(tajne.kluce[0]!.kluc), naHex(tajne.semienko), naHex(tajne.kluce[0]!.kluc), 'bicykel', 'prekvapenie']
    for (const z of [d, t]) {
      expect(stavR(z).okruh(1)).toBeUndefined()
      expect(rodinny(z).info.hodnota().okruhy).toEqual(['vsetci'])
      expect(z.jadro.spravca.riadok(r, p.id)).toBeUndefined()
      expect(await mena(z)).toEqual([])
      expect(dorucene(s, z.meno).filter((x) => x.okruh === 1)).toEqual([])
      await expect(pockaj(rodinny(z).poznamky.vytvor({ nazov: 'x' }, { okruh: 'dospeli' }))).rejects.toMatchObject({ kod: 'bez_prava' })
      const uschova = [...z.uschova.obsah.values()].map((x) => new TextDecoder().decode(x)).join('|')
      const obchody = ['zmeny', 'snimky', 'miestne', 'kluce', 'priestory', 'dokumenty', 'odlozene'] as const
      const ulozisko = await z.jadro.spravca.db.citaj(obchody, async (x) => {
        const vsetko = await Promise.all(obchody.map((o) => x.vsetky(o)))
        return JSON.stringify(vsetko, (_, h: unknown) => (h instanceof Uint8Array ? `${naHex(h)} ${naB64(h)} ${new TextDecoder().decode(h)}` : h))
      })
      for (const h of hladane) {
        expect(uschova).not.toContain(h)
        expect(ulozisko).not.toContain(h)
      }
    }
  })

  test('R4 vrátenie starej roly sa nepodarí', async () => {
    const { s, a, b, c, r } = await rodina({ b: 'dospely', c: 'dospely' })
    const priestor = s.priestor(r)
    const stary = priestor.retaz!.zaznamy[2]!
    await pockaj(a.jadro.rodina.zmenRolu(idClena(c), 'dieta'))
    await zosynchronizovane(a, b, c)
    expect(rola(c)).toBe('dieta')
    expect([a, b].map((z) => stavR(z).najvyssiaEpocha(1))).toEqual([1, 1])
    // (a) starý platný záznam poslaný ako nový: odmietne ho server aj klienti
    const { n } = priestor.retaz!
    priestor.prijmi(spojenie(s, r, 'c'), kodujSpravuKlienta({ typ: 'clenstvo', n: n + 1, zaznam: stary }))
    await posun(1000)
    expect(priestor.retaz!.n).toBe(n)
    for (const kto of ['A', 'b']) priestor.posli(spojenie(s, r, kto), { typ: 'zaznamy', od: n + 1, zaznamy: [stary] })
    await posun(1000)
    for (const z of [a, b]) {
      expect(stavR(z).retaz.n).toBe(n)
      expect(stavR(z).retaz.clen(idClena(c))!.rola).toBe('dieta')
      expect(z.udalost('podozrivy_server').length).toBeGreaterThan(0)
    }
    // (b) server ponúka reťaz spred zníženia a pýta pre C kľúč dospelých
    s.upravSpravu = (m, p) => {
      if (p.id !== r) return m
      if (m.typ === 'vitaj') return { ...m, clenstvo_n: 2, chybaju_kluce: [{ clen: idClena(c), okruh: 1 }] }
      if (m.typ === 'zaznamy') return { ...m, zaznamy: m.zaznamy.slice(0, Math.max(0, 3 - m.od)) }
      return m
    }
    s.pretrhni()
    await posun(20_000)
    for (const z of [a, b]) expect(stavR(z).retaz.n).toBe(n)
    s.upravSpravu = undefined
    s.pretrhni()
    await posun(3_600_000, 60_000)
    await zosynchronizovane(a, b, c)
    // (c) rola zapísaná do dokumentu nemá účinok
    const kam = c.jadro.zlozkaRodiny!.clenovia!.d
    await pockaj(c.jadro.spravca.zmen(kam, 'podvrh', (doc) => doc.getMap('clenovia').ensureMergeableMap(idClena(c)).set('rola', 'hlavny')))
    await zosynchronizovane(a, b, c)
    expect(a.jadro.rodina.clenovia.hodnota().find((x) => x.id === idClena(c))!.rola).toBe('dieta')
    await pockaj(a.jadro.rodina.odober(idClena(b)))
    await zosynchronizovane(a, c)
    expect(stavR(a).najvyssiaEpocha(1)).toBe(2)
    // Kľúče epoch po znížení C nemá ani na serveri, ani u seba.
    expect([...priestor.kluce.keys()].filter((k) => k.endsWith(idClena(c)) && (k.startsWith('1|1|') || k.startsWith('1|2|')))).toEqual([])
    for (const e of [1, 2]) expect(stavR(c).kluc(1, e)).toBeUndefined()
  })

  test('R5 podvrhnutý člen nedostane kľúč', async () => {
    const { s, a, b, c, r } = await rodina({ b: 'dospely', c: 'dospely' })
    const cudzi = kluceUctu(nahodne(32))
    // Záznam nadväzuje na reťaz správne, ale podpísala ho cudzia identita.
    const zaznam = stavR(a).retaz.vyrob({ ukon: 'pridaj', karta: overKartu(vyrobKartu(cudzi, 1)), rola: 'hlavny' }, cudzi.identita)
    const ziada = [{ clen: cudzi.idClena, okruh: 0 as const }, { clen: cudzi.idClena, okruh: 1 as const }]
    s.upravSpravu = (m, p) => {
      if (p.id !== r) return m
      if (m.typ === 'vitaj') return { ...m, clenstvo_n: 3, chybaju_kluce: ziada }
      if (m.typ === 'zaznamy' && m.od === 3) return { ...m, zaznamy: [zaznam] }
      return m
    }
    s.pretrhni()
    await posun(10_000)
    for (const z of [a, b]) {
      expect(stavR(z).retaz.n).toBe(2)
      expect(z.udalost('podozrivy_server').length).toBeGreaterThan(0)
      expect(z.jadro.rodina.clenovia.hodnota()).toHaveLength(3)
    }
    // Reťaz už server neupravuje, ale o kľúč pre cudzieho stále žiada.
    s.upravSpravu = (m, p) => (p.id === r && m.typ === 'vitaj' ? { ...m, chybaju_kluce: ziada } : m)
    s.pretrhni()
    await posun(3_600_000, 60_000)
    await zosynchronizovane(a, b, c)
    await pockaj(a.jadro.rodina.odober(idClena(c)))
    await zosynchronizovane(a, b)
    expect(stavR(a).najvyssiaEpocha(0)).toBe(1)
    const prijemcovia = [...s.priestor(r).kluce.keys()].map((k) => k.split('|')[2])
    expect(prijemcovia).not.toContain(cudzi.idClena)
    expect(s.spravy.some((x) => JSON.stringify(x.m).includes(cudzi.idClena))).toBe(false)
  })

  test('R6 odobratie člena vymení kľúče oboch okruhov', async () => {
    const { s, a, b, c, r } = await rodina({ b: 'dospely', c: 'dospely' })
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'predtým' }))
    await zosynchronizovane(a, b, c)
    await pockaj(a.jadro.rodina.odober(idClena(c)))
    await zosynchronizovane(a, b)
    expect(s.priestor(r).epochy).toEqual([1, 1])
    const od = s.ramce.length
    const p = await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'potom', text: 'už nie' }))
    await zosynchronizovane(a, b)
    expect(await mena(b)).toEqual(['potom', 'predtým'])
    expect(dekodujObalku(s.priestor(r).rady[0].find((x) => x.dok === p.id)!.bajty).epocha).toBe(1)
    expect(stavR(c).kluc(0, 1)).toBeUndefined()
    await kym(() => c.udalost('odobrali_ma').length === 1, 'odobrali_ma')
    expect(dorucene(s, 'c', od)).toEqual([])
    await posun(12_000)
    expect(b.udalost('clen_odobrany').map((u) => u.clen.meno)).toEqual(['Osoba c'])
    // Stav odosielania sa týka len jeho vlastných poznámok.
    await pockaj(sukromny(c).poznamky.vytvor({ nazov: 'moja' }))
    await zosynchronizovane(c)
    expect(c.stavSync).toMatchObject({ stav: 'synchronizovane', caka: 0, cakaNaKluc: false })
    // Čo C videl, mu ostane na čítanie; zapisovať nemôže a môže si to skopírovať k sebe.
    expect(await mena(c)).toEqual(['predtým'])
    await expect(pockaj(rodinny(c).poznamky.vytvor({ nazov: 'x' }))).rejects.toMatchObject({ kod: 'bez_prava' })
    await pockaj(c.jadro.rodina.opusti({ kopia: true }))
    expect(c.jadro.rodina.priestor.hodnota()).toBeUndefined()
    expect((await pockaj(sukromny(c).poznamky.hlavicky.pripravene())).map((x) => x.nazov).sort()).toEqual(['moja', 'predtým'])
    await c.restart()
    expect(c.jadro.rodina.priestor.hodnota()).toBeUndefined()
  })

  test('odobratý s neodoslanou zmenou a odobratý rodinný tablet: stav odosielania', async () => {
    const { a, b, t } = await rodina({ b: 'dospely', t: 'zariadenie' })
    b.vypniSiet()
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'neodoslaná' }))
    await pockaj(a.jadro.rodina.odober(idClena(b)))
    await pockaj(a.jadro.rodina.odober(idClena(t)))
    b.zapniSiet()
    await kym(() => b.udalost('odobrali_ma').length === 1 && t.udalost('odobrali_ma').length === 1, 'odobrali_ma')
    await zosynchronizovane(a)
    await kym(() => b.stavSync.stav === 'synchronizovane', 'stav')
    expect(b.stavSync.caka).toBe(0)
    expect(t.stavSync).toMatchObject({ stav: 'chyba', caka: 0, cakaNaKluc: false })
    // To isté po reštarte, ešte pred rozhodnutím o kópii.
    await b.restart()
    await kym(() => b.stavSync.stav === 'synchronizovane', 'stav po reštarte')
    await pockaj(b.jadro.rodina.opusti({ kopia: true }))
    expect((await pockaj(sukromny(b).poznamky.hlavicky.pripravene())).map((x) => x.nazov)).toEqual(['neodoslaná'])
  })

  test('R6 odobratý, ktorý bol offline, dostane dôkaz pri spojení', async () => {
    const { a, b, c } = await rodina({ b: 'dospely', c: 'dospely' })
    c.vypniSiet()
    await pockaj(a.jadro.rodina.odober(idClena(c)))
    await zosynchronizovane(a, b)
    c.zapniSiet()
    await kym(() => c.udalost('odobrali_ma').length === 1, 'odobrali_ma')
    expect(c.udalost('podozrivy_server')).toEqual([])
  })

  test('R7 člen offline pri výmene kľúča pošle svoje zmeny novým kľúčom', async () => {
    const { s, a, b, c, r } = await rodina({ b: 'dospely', c: 'dospely' })
    const pred = s.priestor(r).rady.flat().length
    b.vypniSiet()
    for (let i = 0; i < 10; i++) await pockaj(rodinny(b).poznamky.vytvor({ nazov: `b${i}` }, i % 2 === 0 ? {} : { okruh: 'dospeli' }))
    await pockaj(a.jadro.rodina.odober(idClena(c)))
    await zosynchronizovane(a)
    b.zapniSiet()
    await zosynchronizovane(a, b)
    expect(await mena(a)).toHaveLength(10)
    const nove = s.priestor(r).rady.flat().filter((x) => dekodujObalku(x.bajty).zariadenie === b.jadro.toto.kluce.id && dekodujObalku(x.bajty).epocha === 1)
    expect(nove).toHaveLength(10)
    expect(s.priestor(r).rady.flat().length).toBe(pred + 10)
    // Obálku starej epochy server odmietne.
    const o = podvrhnuta(b, { priestor: r, dok: 'aa'.repeat(16), okruh: 0, epocha: 0, kluc: stavR(b).kluc(0, 0)!, text: zmenaHlavicky('poznamka', { nazov: 'x' }) })
    const vysledky: unknown[] = []
    s.upravSpravu = (m) => {
      if (m.typ === 'prijate') vysledky.push(...m.vysledky)
      return m
    }
    s.priestor(r).prijmi(spojenie(s, r, 'b'), kodujSpravuKlienta({ typ: 'posli', cislo: 99, okruh: 0, obalky: [o] }))
    expect(vysledky).toEqual([{ dok: 'aa'.repeat(16), kod: 'epocha' }])
  })

  test('R23 člen offline počas dvoch výmen kľúča vidí aj to, čo vzniklo medzi nimi', async () => {
    const { s, a, b, c, d, r } = await rodina({ b: 'dospely', c: 'dospely', d: 'dospely' })
    b.vypniSiet()
    await pockaj(a.jadro.rodina.odober(idClena(c)))
    await zosynchronizovane(a)
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'medzi výmenami' }))
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'medzi výmenami, dospelí' }, { okruh: 'dospeli' }))
    await zosynchronizovane(a, d)
    // Druhá výmena sa v okruhu dospelých stane znížením roly, vo všetkých až odobratím.
    await pockaj(a.jadro.rodina.zmenRolu(idClena(d), 'dieta'))
    await zosynchronizovane(a, d)
    await pockaj(a.jadro.rodina.odober(idClena(d)))
    await zosynchronizovane(a)
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'po výmenách' }))
    await zosynchronizovane(a)
    expect(s.priestor(r).epochy).toEqual([2, 3])
    b.zapniSiet()
    await zosynchronizovane(a, b)
    expect(stavR(b).okruh(0)!.kluce.map((k) => k.epocha)).toEqual([0, 1, 2])
    expect(stavR(b).okruh(1)!.kluce.map((k) => k.epocha)).toEqual([0, 1, 2, 3])
    expect(await mena(b)).toEqual(['medzi výmenami', 'medzi výmenami, dospelí', 'po výmenách'])
    expect(b.stavSync.cakaNaKluc).toBe(false)
    expect(b.udalost('podozrivy_server')).toEqual([])
  })

  test('R23 kľúč staršej epochy, ktorý na serveri chýbal, si člen pýta znova', async () => {
    const { s, a, b, c, d } = await rodina({ b: 'dospely', c: 'dospely', d: 'dospely' })
    b.vypniSiet()
    await pockaj(a.jadro.rodina.odober(idClena(c)))
    await zosynchronizovane(a)
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'medzi výmenami' }))
    await zosynchronizovane(a)
    await pockaj(a.jadro.rodina.odober(idClena(d)))
    await zosynchronizovane(a)
    a.vypniSiet()
    s.upravSpravu = (m, _p, komu) => (komu.kto === 'b' && m.typ === 'kluce' ? { ...m, baliky: m.baliky.filter((x) => dekodujBalik(x).epocha !== 1) } : m)
    b.zapniSiet()
    await kym(() => b.stavSync.cakaNaKluc && stavR(b).najvyssiaEpocha(0) === 2, 'B má najvyšší kľúč, prostredný nie')
    expect(stavR(b).kluc(0, 1)).toBeUndefined()
    // Pýta sa znova, ale nie v slučke; odstup rastie.
    const ziadosti = (): number => s.spravy.filter((x) => x.kto === 'b' && x.m.typ === 'daj_kluce' && x.m.okruh === 0).length
    const pred = ziadosti()
    await posun(3_600_000, 5000)
    expect(ziadosti() - pred).toBeGreaterThanOrEqual(3)
    expect(ziadosti() - pred).toBeLessThanOrEqual(6)
    s.upravSpravu = undefined
    await posun(3_700_000, 5000)
    expect(await mena(b)).toEqual(['medzi výmenami'])
    expect(b.stavSync.cakaNaKluc).toBe(false)
  })

  test('R23 pád hneď po príchode kľúča: čo naň čakalo, sa po štarte otvorí', async () => {
    let poPrichode = 0
    let predPrichodom = 0
    for (let bod = 0; bod < 16; bod++) {
      const { s, a, c, x } = await rodina({ c: 'dieta', x: 'dieta' })
      // Nový kľúč server pre C zatiaľ nevydá; poznámka, ktorú zašifruje, na kľúč čaká.
      s.upravSpravu = (m, _p, komu) => (komu.kto === 'c' && m.typ === 'kluce' ? { ...m, baliky: m.baliky.slice(0, 1) } : m)
      await pockaj(a.jadro.rodina.odober(idClena(x)))
      await zosynchronizovane(a)
      await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'po výmene' }))
      await zosynchronizovane(a)
      await kym(() => c.jadro.zlozkaRodiny!.prijimac.odlozenych('kluc') > 0, 'obálka čaká na kľúč')
      // Pád `bod` krokov úložiska po tom, čo kľúč príde.
      let caka = false
      let zabite = false
      s.upravSpravu = (m, _p, komu) => {
        if (komu.kto === 'c' && m.typ === 'kluce' && !caka) {
          caka = true
          setTimeout(() => {
            void (async () => {
              for (let k = 0; k < bod; k++) await new Promise<void>((v) => setImmediate(v))
              c.zabi()
              zabite = true
            })()
          }, s.oneskorenie)
        }
        return m
      }
      s.pretrhni('c')
      await kym(() => zabite, 'pád')
      s.vypni('c')
      await c.znova()
      if (stavR(c).kluc(0, 1) === undefined) predPrichodom++
      else poPrichode++
      c.zapniSiet()
      await zosynchronizovane(a, c)
      expect(await mena(c), `pád ${bod}`).toEqual(['po výmene'])
      expect(c.stavSync.cakaNaKluc, `pád ${bod}`).toBe(false)
      for (const z of [a, c]) await pockaj(z.jadro.zatvor())
    }
    // Skúška skúšky: pády padli pred uložením kľúča aj po ňom.
    expect(predPrichodom).toBeGreaterThan(0)
    expect(poPrichode).toBeGreaterThan(0)
  }, 180_000)

  test('R23 zápis zlyhá pri spracovaní nového kľúča: dokončí sa pri ďalšom spojení, aj bez reštartu', async () => {
    let zlyhalo = 0
    for (let ktory = 0; ktory < 6; ktory++) {
      const { s, a, c, x } = await rodina({ c: 'dieta', x: 'dieta' })
      s.upravSpravu = (m, _p, komu) => (komu.kto === 'c' && m.typ === 'kluce' ? { ...m, baliky: m.baliky.slice(0, 1) } : m)
      await pockaj(a.jadro.rodina.odober(idClena(x)))
      await zosynchronizovane(a)
      await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'po výmene' }))
      await zosynchronizovane(a)
      await kym(() => c.jadro.zlozkaRodiny!.prijimac.odlozenych('kluc') > 0, 'obálka čaká na kľúč')
      // Kľúč príde a zápis číslo `ktory` od tej chvíle zlyhá; aplikácia beží ďalej.
      const { db } = c.jadro.spravca
      const zapis = db.zapis.bind(db)
      let n = -1
      db.zapis = (obchody, f) => {
        if (n >= 0 && n++ === ktory) {
          zlyhalo++
          return Promise.reject(new Error('zápis zlyhal'))
        }
        return zapis(obchody, f)
      }
      s.upravSpravu = (m, _p, komu) => {
        if (komu.kto === 'c' && m.typ === 'kluce' && n < 0) setTimeout(() => (n = 0), s.oneskorenie - 1)
        return m
      }
      s.pretrhni('c')
      await posun(20_000)
      await zosynchronizovane(a, c)
      expect(await mena(c), `zápis ${ktory}`).toEqual(['po výmene'])
      expect(c.stavSync.cakaNaKluc, `zápis ${ktory}`).toBe(false)
      // Kľúč je naozaj uložený, nielen v pamäti.
      s.vypni('c')
      await c.restart()
      expect(stavR(c).kluc(0, 1), `zápis ${ktory}`).toBeDefined()
      for (const z of [a, c]) await pockaj(z.jadro.zatvor())
    }
    expect(zlyhalo).toBeGreaterThan(2)
  }, 120_000)

  test('R23 balíky od bývalého hlavného účtu nahradí ten, ktorý ostal', async () => {
    const { s, a, b, c, d, r } = await rodina({ b: 'dospely', c: 'dospely', d: 'dospely' })
    await pockaj(a.jadro.rodina.zmenRolu(idClena(b), 'hlavny'))
    await zosynchronizovane(a, b, c, d)
    c.vypniSiet()
    // Kľúč epochy 1 rozdá B (A je vtedy bez siete) a potom sám príde o členstvo: jeho balíku už C veriť nemôže.
    a.vypniSiet()
    await pockaj(b.jadro.rodina.odober(idClena(d)))
    await zosynchronizovane(b)
    a.zapniSiet()
    await zosynchronizovane(a, b)
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'z epochy 1' }))
    await zosynchronizovane(a, b)
    // (a) A ich doplní hneď po odobratí; (b) ak sa to stratí, server mu to pripomenie pri ďalšom spojení.
    let zahodit = true
    s.filter = (x) => (zahodit && x.kto === 'A' && x.smer === 'na_server' && x.url.includes('/s/') && typeof x.data !== 'string' && x.data[0] === 8 ? { data: [] } : undefined)
    await pockaj(a.jadro.rodina.odober(idClena(b)))
    await kym(() => s.priestor(r).epochy[0] === 2 && s.priestor(r).epochy[1] === 2, 'nové epochy')
    await posun(2000)
    a.vypniSiet()
    zahodit = false
    c.zapniSiet()
    await kym(() => c.stavSync.cakaNaKluc && stavR(c).najvyssiaEpocha(0) === 2, 'C má najvyšší kľúč, prostredný nie')
    expect(stavR(c).kluc(0, 1)).toBeUndefined()
    a.zapniSiet()
    await kym(() => stavR(c).kluc(0, 1) !== undefined, 'prostredný kľúč', 30_000)
    expect(naHex(stavR(c).kluc(0, 1)!)).toBe(naHex(stavR(a).kluc(0, 1)!))
    await zosynchronizovane(a, c)
    expect(await mena(c)).toEqual(['z epochy 1'])
    expect(c.stavSync.cakaNaKluc).toBe(false)
  })

  test('R8 dvaja hlavní naraz', async () => {
    const { s, a, b, c, d, r } = await rodina({ b: 'dospely', c: 'dospely', d: 'dospely' })
    await pockaj(a.jadro.rodina.zmenRolu(idClena(b), 'hlavny'))
    await zosynchronizovane(a, b, c, d)
    const zhoda = async (...z: Zariadenie[]): Promise<void> => {
      await zosynchronizovane(...z)
      expect(new Set(z.map((x) => stavR(x).retaz.zaznamy.map(naHex).join())).size).toBe(1)
      for (const o of [0, 1] as const) {
        expect(new Set(z.map((x) => stavR(x).najvyssiaEpocha(o))).size).toBe(1)
        expect(new Set(z.map((x) => naHex(stavR(x).kluc(o, stavR(x).najvyssiaEpocha(o)!)!))).size).toBe(1)
      }
      const prvy = await stav(z[0]!, { priestor: r })
      for (const x of z.slice(1)) expect(await stav(x, { priestor: r })).toEqual(prvy)
    }
    // (c) jeden mení rolu C, druhý ho odoberá
    await Promise.allSettled([pockaj(a.jadro.rodina.zmenRolu(idClena(c), 'dieta')), pockaj(b.jadro.rodina.odober(idClena(c)))])
    await zhoda(a, b, d)
    expect(stavR(a).retaz.clen(idClena(c))).toBeUndefined()
    // (a) obaja naraz odoberú D a teda aj naraz menia kľúč: zvíťazí jedna epocha
    const epochaPred = s.priestor(r).epochy[0]!
    await Promise.allSettled([pockaj(a.jadro.rodina.odober(idClena(d))), pockaj(b.jadro.rodina.odober(idClena(d)))])
    await zhoda(a, b)
    expect(s.priestor(r).epochy[0]).toBe(epochaPred + 1)
    // (b) A odoberie B a B súčasne A: prejde presne jeden záznam
    const v = await Promise.allSettled([pockaj(a.jadro.rodina.odober(idClena(b))), pockaj(b.jadro.rodina.odober(idClena(a)))])
    await posun(10_000)
    expect(s.priestor(r).retaz!.stav.clenovia.size).toBe(1)
    expect(v.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
    const [zostal, odisiel] = s.priestor(r).retaz!.clen(idClena(a)) !== undefined ? [a, b] : [b, a]
    await zosynchronizovane(zostal)
    expect(odisiel.udalost('odobrali_ma')).toHaveLength(1)
    expect(zostal.udalost('odobrali_ma')).toHaveLength(0)
    expect(stavR(zostal).najvyssiaEpocha(0)).toBe(s.priestor(r).epochy[0])
    expect(stavR(odisiel).najvyssiaEpocha(0)).toBeLessThan(s.priestor(r).epochy[0]!)
  })

  test('R9 podvrhnuté balíky kľúča', async () => {
    const { s, a, b, c, d } = await rodina({ b: 'dospely', c: 'dospely', d: 'dospely' })
    await pockaj(a.jadro.rodina.zmenRolu(idClena(c), 'hlavny'))
    await zosynchronizovane(a, b, c, d)
    // Po odobratí D má vzniknúť epocha 1, len jej kľúč ešte neprišiel: každý balík nižšie má padnúť na vlastnej chybe.
    stratVymenu(s, 'vsetci')
    await pockaj(a.jadro.rodina.odober(idClena(d)))
    await kym(() => stavR(b).retaz.n === stavR(a).retaz.n && stavR(b).moznaEpocha(0) === 1, 'odobratie D')
    expect(stavR(b).najvyssiaEpocha(0)).toBe(0)
    const moj = b.jadro.toto.ucet
    const prijemca = { id: moj.idClena, ucetKxPk: moj.kx.verejny }
    const { semienko } = stavR(b).okruh(0)!
    const { retaz } = stavR(b)
    const predOdobratim = retaz.kopia()
    const hlavny = a.jadro.toto.ucet.identita
    const kluc = (epocha: number, n: number) => ({ epocha, kluc: nahodne(32), n })
    const dobry = vyrobBalik(retaz, 0, kluc(1, retaz.n), semienko, prijemca, hlavny)
    const odClena = vyrobBalik(retaz, 0, kluc(1, retaz.n), semienko, prijemca, moj.identita)
    const zmeneny = Uint8Array.from(dobry)
    zmeneny[zmeneny.length - 1]! ^= 1
    const zleBaliky: Record<string, Bajty> = {
      'podpísal obyčajný člen': odClena,
      'zmenený bajt': zmeneny,
      'iné semienko, než už mám': vyrobBalik(retaz, 0, kluc(1, retaz.n), nahodne(32), prijemca, hlavny),
      'z iného priestoru': vyrobBalik({ priestor: 'ab'.repeat(16), n: retaz.n, hlava: retaz.hlava }, 0, kluc(1, retaz.n), semienko, prijemca, hlavny),
      'podpis hlavného účtu pri cudzom kľúči': kodujBalik({ ...dekodujBalik(odClena), podpisal: dekodujBalik(dobry).podpisal }, dekodujBalik(dobry).podpis, dekodujBalik(odClena).zapecatene),
      'pre iný okruh': vyrobBalik(retaz, 1, kluc(1, retaz.n), semienko, prijemca, hlavny),
      'pre iného člena': vyrobBalik(retaz, 0, kluc(1, retaz.n), semienko, { id: idClena(c), ucetKxPk: c.jadro.toto.ucet.kx.verejny }, hlavny),
      'epocha, na ktorú v reťazi nie je dosť odobratí': vyrobBalik(retaz, 0, kluc(2, retaz.n), semienko, prijemca, hlavny),
      'epocha 1 staršia než odobratie, po ktorom vznikla': vyrobBalik(retaz, 0, kluc(1, retaz.n - 1), semienko, prijemca, hlavny),
    }
    for (const [meno, x] of Object.entries(zleBaliky)) {
      expect(stavR(b).prijmiBaliky(0, [x]).zmena, meno).toBe(false)
      expect(stavR(b).najvyssiaEpocha(0), meno).toBe(0)
    }
    // (c) C bol hlavný a medzitým ho odobrali; jeho balík nesie n spred odobratia
    await pockaj(a.jadro.rodina.odober(idClena(c)))
    s.filter = undefined
    s.pretrhni('A')
    await zosynchronizovane(a, b)
    expect(stavR(b).najvyssiaEpocha(0)).toBe(1)
    const odC = vyrobBalik(predOdobratim, 0, kluc(2, predOdobratim.n), semienko, prijemca, c.jadro.toto.ucet.identita)
    expect(stavR(b).prijmiBaliky(0, [odC])).toMatchObject({ zmena: false, zle: 1 })
    expect(posudBalik(stavR(b).retaz, dekodujBalik(odC))).toBe('zly')
    // (b) nižšia epocha nič neprepíše
    const pred = naHex(stavR(b).kluc(0, 0)!)
    expect(stavR(b).prijmiBaliky(0, [vyrobBalik(stavR(a).retaz, 0, kluc(0, 0), semienko, prijemca, hlavny)]).zmena).toBe(false)
    expect(naHex(stavR(b).kluc(0, 0)!)).toBe(pred)
    expect(stavR(b).najvyssiaEpocha(0)).toBe(1)
    // Skúška skúšky: dobrý balík ďalšej epochy prejde.
    expect(stavR(b).prijmiBaliky(0, [vyrobBalik(stavR(a).retaz, 0, kluc(2, stavR(a).retaz.n), semienko, prijemca, hlavny)]).zmena).toBe(true)
  })

  /** Obálky, ktoré zariadenie poslalo do rodiny od danej správy. */
  const poslane = (s: ServerVPamati, r: string, kto: string, od: number): Bajty[] =>
    s.spravy.slice(od).flatMap((x) => (x.kto === kto && x.priestor === r && x.m.typ === 'posli' ? x.m.obalky.map((o) => Uint8Array.from(o)) : []))
  const otvoritelne = (r: string, obalky: readonly Bajty[], kluc: Uint8Array): number =>
    obalky.filter((o) => {
      try {
        otvor(r, dekodujObalku(o) as PlnaObalka, kluc)
        return true
      } catch {
        return false
      }
    }).length

  test('R24 povýšený člen nešifruje kľúčom, ktorý pozná odobratý, ani keď mu server nový zatají', async () => {
    const { s, a, b, d, x, r } = await rodina({ b: 'dospely', d: 'dieta', x: 'dospely' })
    const staryKluc = Uint8Array.from(stavR(x).kluc(1, 0)!)
    await pockaj(a.jadro.rodina.odober(idClena(x)))
    await zosynchronizovane(a, b, d)
    expect(s.priestor(r).epochy).toEqual([1, 1])
    s.upravSpravu = (m, _p, komu) => {
      if (komu.kto !== 'd') return m
      if (m.typ === 'vitaj') return { ...m, okruhy: m.okruhy.map((o) => (o.okruh === 1 ? { ...o, epocha: 0 } : o)) }
      if (m.typ === 'nova_epocha' && m.okruh === 1) return { ...m, epocha: 0 }
      if (m.typ === 'kluce' && m.okruh === 1) return { ...m, epocha: 0, baliky: m.baliky.filter((y) => dekodujBalik(y).epocha === 0) }
      return m
    }
    await pockaj(a.jadro.rodina.zmenRolu(idClena(d), 'dospely'))
    await kym(() => stavR(d).kluc(1, 0) !== undefined, 'starý kľúč')
    const od = s.spravy.length
    await pockaj(rodinny(d).poznamky.vytvor({ nazov: 'len pre dospelých', text: 'rozpočet' }, { okruh: 'dospeli' }))
    await posun(120_000)
    expect(otvoritelne(r, poslane(s, r, 'd', od), staryKluc)).toBe(0)
    expect(poslane(s, r, 'd', od).filter((o) => dekodujObalku(o).okruh === 1)).toEqual([])
    expect(d.stavSync).toMatchObject({ cakaNaKluc: true, caka: 1 })
    // Keď server prestane klamať, poznámka odíde správnym kľúčom.
    s.upravSpravu = undefined
    s.pretrhni('d')
    await zosynchronizovane(a, b, d)
    expect(await mena(b)).toEqual(['len pre dospelých'])
    expect(otvoritelne(r, poslane(s, r, 'd', od), staryKluc)).toBe(0)
    expect(d.stavSync.cakaNaKluc).toBe(false)
  })

  test('R24 kľúč, ktorý člen dostal od neskôr odobratého hlavného účtu, nahradí platný a nič sa nestratí', async () => {
    const { s, a, b, c, d, e, r } = await rodina({ b: 'dospely', c: 'dospely', d: 'dospely', e: 'dospely' })
    await pockaj(a.jadro.rodina.zmenRolu(idClena(b), 'hlavny'))
    await odoberNaraz(s, a, [d, e], [b, c])
    expect(s.priestor(r).epochy[0]).toBe(1)
    const podstrceny = nahodne(32)
    const baliky = stavR(b).balikyPre(idClena(c), 0, [{ epocha: 2, kluc: podstrceny, n: stavR(b).retaz.n }])!
    expect(stavR(c).prijmiBaliky(0, baliky)).toMatchObject({ zmena: true, zle: 0 })
    // Server C zatají, že B už v rodine nie je, a jeho obálky novej epochy pokojne prijíma.
    const { n } = stavR(c).retaz
    s.upravSpravu = (m, p, komu) => {
      if (komu.kto !== 'c' || p.id !== r) return m
      if (m.typ === 'vitaj') return { ...m, clenstvo_n: n }
      return m.typ === 'zaznamy' ? undefined : m
    }
    await pockaj(a.jadro.rodina.odober(idClena(b)))
    await zosynchronizovane(a)
    s.pretrhni('c')
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'od A' }))
    const p = await pockaj(rodinny(c).poznamky.vytvor({ nazov: 'od C, starým kľúčom' }))
    await zosynchronizovane(a)
    await kym(() => s.priestor(r).rady[0].some((x) => x.dok === p.id), 'obálka C na serveri')
    expect(await mena(a)).toEqual(['od A'])
    expect(await mena(c)).toEqual(['od C, starým kľúčom'])
    // Server je znova poctivý: C sa dozvie o odobratí a podstrčený kľúč už nepoužije.
    s.upravSpravu = undefined
    const od = s.spravy.length
    s.pretrhni('c')
    await pockaj(rodinny(c).poznamky.vytvor({ nazov: 'od C, po odobratí' }))
    await zosynchronizovane(a, c)
    expect(naHex(stavR(c).kluc(0, 2)!)).toBe(naHex(stavR(a).kluc(0, 2)!))
    expect(otvoritelne(r, poslane(s, r, 'c', od), podstrceny)).toBe(0)
    const vsetky = ['od A', 'od C, po odobratí', 'od C, starým kľúčom']
    expect(await mena(a)).toEqual(vsetky)
    expect(await mena(c)).toEqual(vsetky)
    // Nový kľúč ostane aj po reštarte a B so svojím ním už nepohne.
    await c.restart()
    await zosynchronizovane(a, c)
    expect(naHex(stavR(c).kluc(0, 2)!)).toBe(naHex(stavR(a).kluc(0, 2)!))
    expect(stavR(c).prijmiBaliky(0, baliky).zmena).toBe(false)
  })

  test('R24 podstrčený kľúč vyššej epochy nezablokuje člena ani hlavný účet', async () => {
    const { s, a, b, c, d, e, f, r } = await rodina({ b: 'dospely', c: 'dospely', d: 'dospely', e: 'dospely', f: 'dospely' })
    await pockaj(a.jadro.rodina.zmenRolu(idClena(b), 'hlavny'))
    await odoberNaraz(s, a, [d, e, f], [b, c])
    expect(s.priestor(r).epochy[0]).toBe(1)
    for (const z of [a, c]) {
      const balik = (epocha: number): Bajty[] => stavR(b).balikyPre(idClena(z), 0, [{ epocha, kluc: nahodne(32), n: stavR(b).retaz.n }])!
      // Tri odobratia dovolia najviac epochu 3; o epoche 99 netreba nič ďalšie vedieť.
      expect(stavR(z).prijmiBaliky(0, balik(99))).toMatchObject({ zmena: false, zle: 1 })
      expect(stavR(z).prijmiBaliky(0, balik(3)).zmena).toBe(true)
    }
    await pockaj(a.jadro.rodina.odober(idClena(b)))
    await kym(() => s.priestor(r).epochy[0] === 2, 'výmena kľúča')
    s.pretrhni()
    await pockaj(rodinny(c).poznamky.vytvor({ nazov: 'ide to ďalej' }))
    await zosynchronizovane(a, c)
    expect(await mena(a)).toEqual(['ide to ďalej'])
    expect([a, c].map((z) => stavR(z).najvyssiaEpocha(0))).toEqual([2, 2])
    expect([a, c].map((z) => stavR(z).kluc(0, 3))).toEqual([undefined, undefined])
  })

  test('R24 písanie počas čakania na kľúč ostane v zariadení a po výmene odíde celé', async () => {
    const { s, a, b, c, r } = await rodina({ b: 'dospely', c: 'dospely' })
    const spolocna = await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'spoločná' }))
    await zosynchronizovane(a, b, c)
    const staryKluc = Uint8Array.from(stavR(c).kluc(0, 0)!)
    // Hlavný účet niekoho odoberie a skončí skôr, než stihne vymeniť kľúč.
    b.vypniSiet()
    stratVymenu(s)
    a.jadro.rodina.odober(idClena(c)).catch(() => {})
    await kym(() => s.priestor(r).retaz!.n === 3, 'odobratie')
    await posun(100)
    a.zabi()
    s.filter = undefined
    // B píše bez internetu, potom s ním, a ešte sa mu reštartuje aplikácia.
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'bez internetu' }))
    b.zapniSiet()
    await kym(() => b.stavSync.cakaNaKluc, 'čaká na kľúč')
    const od = s.spravy.length
    await pockaj(rodinny(b).poznamky.uprav(spolocna.id, { nazov: 'spoločná, upravená' }))
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'počas čakania' }))
    await posun(600_000, 5000)
    await b.restart()
    await posun(60_000)
    expect(poslane(s, r, 'b', od)).toEqual([])
    expect(b.stavSync).toMatchObject({ cakaNaKluc: true, caka: 3 })
    const vsetky = ['bez internetu', 'počas čakania', 'spoločná, upravená']
    expect(await mena(b)).toEqual(vsetky)
    expect(b.udalost('podozrivy_server')).toEqual([])
    // Hlavný účet sa vráti a sám výmenu dokončí.
    await a.znova()
    await zosynchronizovane(a, b)
    expect(await mena(a)).toEqual(vsetky)
    expect(s.priestor(r).epochy).toEqual([1, 1])
    expect(poslane(s, r, 'b', od).length).toBeGreaterThan(0)
    expect(otvoritelne(r, poslane(s, r, 'b', od), staryKluc)).toBe(0)
    expect(b.stavSync).toMatchObject({ cakaNaKluc: false, caka: 0 })
  })

  /** Obálka s novou poznámkou, akú by v spolupráci so serverom vložil do radu bývalý člen `kto`. */
  const vlozPoznamku = (s: ServerVPamati, r: string, kto: Zariadenie, dok: string, epocha: number, kluc: Uint8Array): void =>
    s.priestor(r).podvrhni(0, podvrhnuta(kto, { priestor: r, dok, okruh: 0, epocha, kluc, text: zmenaHlavicky('poznamka', { nazov: `od bývalého, epocha ${epocha}`, vytvorene: 1, upravene: 1 }) }))

  test('R25 kľúč epochy, ktorá podľa reťaze nevznikla, člena od rodiny neodreže', async () => {
    const { s, a, b, c, r } = await rodina({ b: 'dospely', c: 'dospely' })
    await pockaj(a.jadro.rodina.zmenRolu(idClena(b), 'hlavny'))
    await zosynchronizovane(a, b, c)
    const podstrceny = nahodne(32)
    const baliky = stavR(b).balikyPre(idClena(c), 0, [{ epocha: 99, kluc: podstrceny, n: stavR(b).retaz.n }])!
    expect(stavR(c).prijmiBaliky(0, baliky)).toMatchObject({ zmena: false, zle: 1 })
    await pockaj(a.jadro.rodina.odober(idClena(b)))
    await kym(() => s.priestor(r).epochy[0] === 1, 'výmena kľúča')
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'pred podvrhom' }))
    await zosynchronizovane(a, c)
    vlozPoznamku(s, r, b, 'ab'.repeat(16), 99, podstrceny)
    await posun(5000)
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'po podvrhu' }))
    await zosynchronizovane(a, c)
    const vsetky = ['po podvrhu', 'pred podvrhom']
    for (const z of [a, c]) {
      expect(await mena(z), z.meno).toEqual(vsetky)
      // Človek sa o tom dozvie, raz, a na kľúč, ktorý nikdy nepríde, nečaká.
      expect(z.udalost('podozrivy_server'), z.meno).toHaveLength(1)
      expect(z.stavSync, z.meno).toMatchObject({ stav: 'synchronizovane', cakaNaKluc: false, caka: 0 })
    }
    await c.restart()
    await posun(180_000)
    expect(await mena(c)).toEqual(vsetky)
    expect(c.udalost('podozrivy_server')).toHaveLength(1)
  })

  /**
   * C má od neskôr odobratého hlavného účtu B kľúč epochy 3, hoci vznikla len epocha 1. Server mu odobratie B tají
   * a do radu vloží obálku epochy 3; za ňou ide poctivý život rodiny. `koniec` server prestane klamať.
   */
  const podstrcenaEpocha = async () => {
    const x = await rodina({ b: 'dospely', c: 'dospely', d: 'dospely', e: 'dospely', f: 'dospely' })
    const { s, a, b, c, d, e, f, r } = x
    await pockaj(a.jadro.rodina.zmenRolu(idClena(b), 'hlavny'))
    await odoberNaraz(s, a, [d, e, f], [b, c])
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'začiatok' }))
    await zosynchronizovane(a, b, c)
    const podstrceny = nahodne(32)
    const kluc1 = Uint8Array.from(stavR(b).kluc(0, 1)!)
    const baliky = stavR(b).balikyPre(idClena(c), 0, [{ epocha: 3, kluc: podstrceny, n: stavR(b).retaz.n }])!
    const { n } = stavR(c).retaz
    s.upravSpravu = (m, p, komu) => {
      if (komu.kto !== 'c' || p.id !== r) return m
      if (m.typ === 'vitaj') return { ...m, clenstvo_n: n, okruhy: m.okruhy.map((o) => ({ ...o, epocha: 1 })) }
      if (m.typ === 'nova_epocha' || m.typ === 'zaznamy') return undefined
      return m.typ === 'kluce' && m.okruh === 0 ? { ...m, epocha: 1, baliky: [...m.baliky, ...baliky] } : m
    }
    expect(stavR(c).prijmiBaliky(0, baliky).zmena).toBe(true)
    await pockaj(c.jadro.zlozkaRodiny!.sync.o.ulozKluce(stavR(c)))
    vlozPoznamku(s, r, b, 'ab'.repeat(16), 3, podstrceny)
    await posun(3000)
    // Kým C o odobratí nevie, je pre neho B hlavný účet a jeho obálka platí.
    expect(await mena(c)).toEqual(['od bývalého, epocha 3', 'začiatok'])
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'od A, epocha 1' }))
    await zosynchronizovane(a)
    await pockaj(a.jadro.rodina.odober(idClena(b)))
    await kym(() => s.priestor(r).epochy[0] === 2, 'výmena kľúča')
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'od A, epocha 2' }))
    await zosynchronizovane(a)
    // Kľúčom, ktorý B naozaj mal, vloží obálku až za poctivé obálky novej epochy.
    vlozPoznamku(s, r, b, 'cd'.repeat(16), 1, kluc1)
    await posun(5000)
    expect(await mena(c)).not.toContain('od A, epocha 2')
    return { ...x, podstrceny, koniec: () => (s.upravSpravu = undefined) }
  }
  const PODSTRCENE = ['od A, epocha 1', 'od A, epocha 2', 'od bývalého, epocha 3', 'začiatok']

  test('R25 podstrčený kľúč sa po odobratí vyhodí a všetko, čo jeho pomocou zatienil, sa vráti', async () => {
    const { s, a, b, c, r, podstrceny, koniec } = await podstrcenaEpocha()
    expect(await mena(c)).not.toContain('od A, epocha 1')
    koniec()
    s.pretrhni('c')
    await kym(() => stavR(c).kluc(0, 2) !== undefined, 'nový kľúč')
    await zosynchronizovane(a, c)
    // Podvrh z času, keď C o odobratí nevedel, ostane; druhý, vložený za novú epochu, nie.
    expect(await mena(c)).toEqual(PODSTRCENE)
    expect(stavR(c).okruh(0)!.kluce.map((k) => k.epocha)).toEqual([0, 1, 2])
    // Tá istá obálka vložená znova už C nezastaví ani sa neotvorí.
    vlozPoznamku(s, r, b, 'ef'.repeat(16), 3, podstrceny)
    await posun(3000)
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'ďalej' }))
    await pockaj(rodinny(c).poznamky.vytvor({ nazov: 'od C' }))
    await zosynchronizovane(a, c)
    expect(await mena(c)).toEqual([...PODSTRCENE, 'od C', 'ďalej'].sort())
    expect(c.jadro.spravca.riadok(r, 'ef'.repeat(16))).toBeUndefined()
    expect(c.stavSync).toMatchObject({ stav: 'synchronizovane', cakaNaKluc: false, caka: 0 })
    // Kľúč sa nevráti po reštarte, z balíka ani z dokumentu účtu.
    await c.restart()
    await zosynchronizovane(a, c)
    expect(stavR(c).kluc(0, 3)).toBeUndefined()
    expect(JSON.stringify(c.jadro.udaje.klucenka()[0]!.okruhy[0]!.kluce.map((k) => k.epocha))).toBe('[0,1,2]')
    // Ani keď ho do dokumentu medzitým vráti iné zariadenie a toto sa o tom dozvie až pri štarte.
    const { okruhy } = stavR(c).kluce
    await pockaj(c.jadro.udaje.ulozKluce({ ...stavR(c).kluce, okruhy: { ...okruhy, 0: { ...okruhy[0]!, kluce: [...okruhy[0]!.kluce, { epocha: 3, kluc: podstrceny, n: 5 }] } } }))
    expect(c.jadro.udaje.klucenka()[0]!.okruhy[0]!.kluce).toHaveLength(4)
    expect(stavR(c).kluc(0, 3)).toBeUndefined()
    s.vypni('c')
    await c.restart()
    expect(stavR(c).kluc(0, 3)).toBeUndefined()
    expect(c.jadro.udaje.klucenka()[0]!.okruhy[0]!.kluce).toHaveLength(3)
    c.zapniSiet()
    await zosynchronizovane(a, c)
    // C svoje veci poslal znova, takže podvrh vidia aj ostatní a zariadenia sa nerozišli.
    expect(await stav(c, { priestor: r })).toEqual(await stav(a, { priestor: r }))
  })

  test('R25 začiatok každej epochy sa pamätá zvlášť, aj keď ho podstrčená prekryje a rad sa číta odznova', async () => {
    const { c } = await podstrcenaEpocha()
    const { prijimac } = c.jadro.zlozkaRodiny!
    const zaciatky = (): number[] => prijimac.stavOkruhu(0).epochy.map((x) => x.epocha)
    expect(zaciatky()).toEqual([0, 1, 3])
    await pockaj(prijimac.novaGeneracia())
    expect(zaciatky()).toEqual([0, 1, 3])
    expect(prijimac.stavOkruhu(0).epochy.every((x) => x.od === 0)).toBe(true)
    // Keď sa podstrčený kľúč vyhodí, ostane v platnosti to, čo sa zistilo pravými.
    await pockaj(prijimac.zosuladEpochy())
    expect(zaciatky()).toEqual([0, 1, 3])
    const kluc = prijimac.o.kluc
    ;(prijimac.o as { kluc: typeof kluc }).kluc = (okruh, epocha) => (epocha === 3 ? undefined : kluc(okruh, epocha))
    await pockaj(prijimac.zosuladEpochy())
    expect(zaciatky()).toEqual([0, 1])
  })

  test('R25 pád v ľubovoľnom okamihu výmeny podstrčeného kľúča: po štarte sa dokončí', async () => {
    let bezKluca = 0
    let sKlucom = 0
    for (let bod = 0; bod < 30; bod += 2) {
      const { s, a, c, koniec } = await podstrcenaEpocha()
      koniec()
      // Pád `bod` krokov úložiska po tom, čo balíky kľúčov prišli do zariadenia.
      let caka = false
      let zabite = false
      s.upravSpravu = (m, _p, komu) => {
        if (komu.kto === 'c' && m.typ === 'kluce' && m.okruh === 0 && !caka) {
          caka = true
          setTimeout(() => {
            void (async () => {
              for (let i = 0; i < bod; i++) await new Promise<void>((v) => setImmediate(v))
              c.zabi()
              zabite = true
            })()
          }, s.oneskorenie)
        }
        return m
      }
      s.pretrhni('c')
      await kym(() => zabite, 'pád')
      // Čo sa po páde stihlo uložiť, ukáže kľúčenka hneď po otvorení, ešte pred spojením.
      s.vypni('c')
      await c.znova()
      if (c.jadro.udaje.klucenka()[0]!.okruhy[0]!.kluce.some((k) => k.epocha === 2)) sKlucom++
      else bezKluca++
      c.zapniSiet()
      await zosynchronizovane(a, c)
      expect(await mena(c), `pád ${bod}`).toEqual(PODSTRCENE)
      expect(stavR(c).okruh(0)!.kluce.map((k) => k.epocha), `pád ${bod}`).toEqual([0, 1, 2])
      expect(c.stavSync.cakaNaKluc, `pád ${bod}`).toBe(false)
      for (const z of [a, c]) await pockaj(z.jadro.zatvor())
    }
    // Skúška skúšky: pády padli pred uložením nového kľúča aj po ňom.
    expect(bezKluca).toBeGreaterThan(0)
    expect(sKlucom).toBeGreaterThan(0)
  }, 180_000)

  test('R25 druhé zariadenie toho istého účtu podstrčený kľúč nevráti', async () => {
    const { s, a, c, koniec } = await podstrcenaEpocha()
    // C2 dostane pri párovaní kľúče od C aj s podstrčeným, server mu však neklame.
    const c2 = new Zariadenie('c2', s)
    await sparuj(c, c2)
    await kym(() => stavR(c2).kluc(0, 2) !== undefined, 'nový kľúč')
    await zosynchronizovane(c2)
    expect(stavR(c2).kluc(0, 3)).toBeUndefined()
    // Kto o odobratí vie od začiatku, podvrh neotvorí vôbec.
    expect(await mena(c2)).toEqual(PODSTRCENE.filter((x) => !x.startsWith('od bývalého')))
    // Do C prišiel nový kľúč cez dokument účtu; o odobratí stále nevie, preto podstrčený ešte má.
    await kym(() => stavR(c).kluc(0, 2) !== undefined, 'nový kľúč z druhého zariadenia')
    expect(stavR(c).kluc(0, 3)).toBeDefined()
    koniec()
    s.pretrhni('c')
    await kym(() => stavR(c).kluc(0, 3) === undefined, 'vyhodenie podstrčeného kľúča')
    await zosynchronizovane(a, c, c2)
    for (const z of [c, c2]) {
      expect(await mena(z), z.meno).toEqual(PODSTRCENE)
      expect(z.jadro.udaje.klucenka()[0]!.okruhy[0]!.kluce.map((k) => k.epocha), z.meno).toEqual([0, 1, 2])
      expect(z.stavSync, z.meno).toMatchObject({ stav: 'synchronizovane', cakaNaKluc: false, caka: 0 })
    }
  })

  test('R25 poctivý člen: dlho bez siete, dva hlavné účty naraz a server vrátený v čase', async () => {
    const { s, a, b, c, d, e, f, g, r } = await rodina({ b: 'dospely', c: 'dospely', d: 'dospely', e: 'dospely', f: 'dospely', g: 'dospely' })
    await pockaj(a.jadro.rodina.zmenRolu(idClena(b), 'hlavny'))
    await zosynchronizovane(a, b, c, d, e, f, g)
    c.vypniSiet()
    await pockaj(rodinny(c).poznamky.vytvor({ nazov: 'od C bez siete' }))
    await pockaj(a.jadro.rodina.odober(idClena(d)))
    await zosynchronizovane(a, b)
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'po D' }))
    // E a F odoberú naraz dva hlavné účty; koľko výmen z toho bude, závisí od poradia na serveri.
    await pockaj(Promise.all([a.jadro.rodina.odober(idClena(e)), b.jadro.rodina.odober(idClena(f))]))
    await zosynchronizovane(a, b)
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'po E a F' }, { okruh: 'dospeli' }))
    await zosynchronizovane(a, b)
    const p = s.priestor(r)
    const zaloha = { rady: [[...p.rady[0]], [...p.rady[1]]] as typeof p.rady, epochy: [...p.epochy] as typeof p.epochy, retaz: p.retaz!.kopia(), kluce: new Map(p.kluce) }
    await pockaj(a.jadro.rodina.odober(idClena(g)))
    await zosynchronizovane(a, b)
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'po G' }))
    await zosynchronizovane(a, b)
    const najvyssia = p.epochy[0]!
    // Server sa vráti pred odobratie G; prvý sa ozve B, potom A a nakoniec C.
    a.vypniSiet()
    b.vypniSiet()
    Object.assign(p, zaloha)
    b.zapniSiet()
    await zosynchronizovane(b)
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'po návrate servera' }))
    a.zapniSiet()
    await zosynchronizovane(a, b)
    c.zapniSiet()
    await zosynchronizovane(a, b, c)
    const vsetky = ['od C bez siete', 'po D', 'po E a F', 'po G', 'po návrate servera']
    for (const z of [a, b, c]) {
      expect(await mena(z), z.meno).toEqual(vsetky)
      expect(z.stavSync.cakaNaKluc, z.meno).toBe(false)
      expect(z.jadro.zlozkaRodiny!.prijimac.odlozenych('poskodena'), z.meno).toBe(0)
      expect(stavR(z).okruh(0)!.kluce.map((k) => k.epocha), z.meno).toEqual(Array.from({ length: najvyssia + 1 }, (_, i) => i))
    }
    expect(c.udalost('podozrivy_server')).toEqual([])
    expect(await stav(c, { priestor: r })).toEqual(await stav(a, { priestor: r }))
  })

  test('R10 povýšenie dieťaťa: vidí aj staré dáta zo všetkých epoch', async () => {
    const { s, a, b, c, d, e, r } = await rodina({ b: 'dospely', c: 'dospely', d: 'dieta', e: 'dospely' })
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'epocha 0' }, { okruh: 'dospeli' }))
    await zosynchronizovane(a, b, c, d, e)
    await pockaj(a.jadro.rodina.odober(idClena(c)))
    await zosynchronizovane(a, b, d, e)
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'epocha 1' }, { okruh: 'dospeli' }))
    await zosynchronizovane(a, b, d, e)
    await pockaj(a.jadro.rodina.odober(idClena(e)))
    await zosynchronizovane(a, b, d)
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'epocha 2' }, { okruh: 'dospeli' }))
    await zosynchronizovane(a, b, d)
    expect(new Set(s.priestor(r).rady[1].map((x) => dekodujObalku(x.bajty).epocha))).toEqual(new Set([0, 1, 2]))
    expect(await mena(d)).toEqual([])
    await pockaj(a.jadro.rodina.zmenRolu(idClena(d), 'dospely'))
    await zosynchronizovane(a, b, d)
    await kym(async () => (await mena(d)).length === 3, 'staré dáta')
    expect(await mena(d)).toEqual(['epocha 0', 'epocha 1', 'epocha 2'])
    expect(s.priestor(r).epochy).toEqual([2, 2])
    expect(await stav(d, { priestor: r })).toEqual(await stav(a, { priestor: r }))
    expect(rodinny(d).info.hodnota()).toMatchObject({ mojaRola: 'dospely', okruhy: ['vsetci', 'dospeli'] })
  })

  test('R11 zníženie dospelého na dieťa', async () => {
    const { s, a, b, c, r } = await rodina({ b: 'dospely', c: 'dospely' })
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'stará' }, { okruh: 'dospeli' }))
    await zosynchronizovane(a, b, c)
    await pockaj(a.jadro.rodina.zmenRolu(idClena(c), 'dieta'))
    await zosynchronizovane(a, b, c)
    expect(s.priestor(r).epochy).toEqual([0, 1])
    const od = s.ramce.length
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'nová' }, { okruh: 'dospeli' }))
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'všetkým' }))
    await zosynchronizovane(a, b, c)
    expect(stavR(c).kluc(1, 1)).toBeUndefined()
    expect(dorucene(s, 'c', od).filter((x) => x.okruh === 1)).toEqual([])
    expect(await mena(c)).toEqual(['všetkým'])
    expect(rodinny(c).info.hodnota().okruhy).toEqual(['vsetci'])
    expect(await mena(b)).toEqual(['nová', 'stará', 'všetkým'])
  })

  test('R12 pád medzi odobratím a výmenou kľúča', async () => {
    const { s, a, b, c, r } = await rodina({ b: 'dospely', c: 'dospely' })
    stratVymenu(s)
    a.jadro.rodina.odober(idClena(c)).catch(() => {})
    await kym(() => s.priestor(r).retaz!.n === 3, 'odobratie')
    await posun(100)
    a.zabi()
    s.filter = undefined
    expect(s.priestor(r).epochy).toEqual([0, 0])
    await a.znova()
    await zosynchronizovane(a, b)
    expect(s.priestor(r).epochy).toEqual([1, 1])
    expect(stavR(b).najvyssiaEpocha(1)).toBe(1)
    // To isté dokončí aj druhý hlavný účet, kým je prvý vypnutý.
    await pockaj(a.jadro.rodina.zmenRolu(idClena(b), 'hlavny'))
    await zosynchronizovane(a, b)
    const d = new Zariadenie('d', s)
    await pridajClena(a, d, 'D', 'dieta')
    await zosynchronizovane(a, b, d)
    b.vypniSiet()
    stratVymenu(s)
    a.jadro.rodina.odober(idClena(d)).catch(() => {})
    await kym(() => s.priestor(r).retaz!.n === 6, 'odobratie')
    await posun(100)
    a.zabi()
    s.filter = undefined
    b.zapniSiet()
    await kym(() => s.priestor(r).epochy[0] === 2, 'výmena')
    await a.znova()
    await zosynchronizovane(a, b)
    expect(stavR(a).najvyssiaEpocha(0)).toBe(2)
    expect(naHex(stavR(a).kluc(0, 2)!)).toBe(naHex(stavR(b).kluc(0, 2)!))
  })

  for (const kod of ['preplnene', 'plny', 'bez_prava'] as const) {
    test(`výmena kľúča, ktorú server odloží kódom ${kod}: nič sa nezacyklí, čítanie ide ďalej a výmena sa dokončí sama`, async () => {
      const { s, a, b, c, r } = await rodina({ b: 'dospely', c: 'dospely' })
      s.riadenie = { kod, do: s.teraz() + 1_800_000 }
      await pockaj(a.jadro.rodina.odober(idClena(c)))
      await posun(20_000)
      const od = s.spravy.length
      await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'od A' }))
      await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'od B' }))
      await posun(1_500_000, 5000)
      expect(s.priestor(r).epochy).toEqual([0, 0])
      // Starý kľúč pozná odobratý C, preto zatiaľ nikto nič neposlal a hlavný účet sa nepýta v slučke.
      expect(poslane(s, r, 'A', od)).toEqual([])
      expect(poslane(s, r, 'b', od)).toEqual([])
      expect(s.spravy.slice(od).filter((x) => x.m.typ === 'epocha' || x.m.typ === 'odovzdaj_okruh').length).toBeLessThanOrEqual(60)
      expect([...s.priestor(r).spojenia].map((x) => x.kto).sort()).toEqual(['A', 'b'])
      await posun(3_600_000, 5000)
      await zosynchronizovane(a, b)
      expect(s.priestor(r).epochy).toEqual([1, 1])
      expect(await mena(a)).toEqual(['od A', 'od B'])
      expect(await mena(b)).toEqual(['od A', 'od B'])
    })
  }

  test('R13 posledný hlavný účet nemôže odísť, znížiť sa ani zmazať rodinu s členmi', async () => {
    const { s, a, b, r } = await rodina({ b: 'dospely' })
    const pred = await stav(a, { priestor: r })
    const moze = [
      () => a.jadro.rodina.opusti({ kopia: true }),
      () => a.jadro.rodina.zmenRolu(idClena(a), 'dospely'),
      () => a.jadro.rodina.zmazRodinu(),
      () => a.jadro.ucet.zmazUcet(),
      () => b.jadro.rodina.odober(idClena(a)),
      () => b.jadro.rodina.zmenRolu(idClena(b), 'hlavny'),
      () => b.jadro.rodina.zmazRodinu(),
    ]
    for (const f of moze) await expect(pockaj(f()), f.toString()).rejects.toMatchObject({ kod: 'bez_prava' })
    expect(await stav(a, { priestor: r })).toEqual(pred)
    expect(await pockaj(sukromny(a).poznamky.hlavicky.pripravene())).toEqual([])
    // Tie isté záznamy od upraveného klienta server odmietne.
    const { retaz } = stavR(a)
    for (const ukon of [{ ukon: 'odober', clen: idClena(a) }, { ukon: 'zmen_rolu', clen: idClena(a), rola: 'dospely' }] as const) {
      await expect(pockaj(a.jadro.zlozkaRodiny!.sync.posliZaznam(retaz.vyrob(ukon, a.jadro.toto.ucet.identita)))).rejects.toMatchObject({ kod: 'bez_prava' })
    }
    await expect(pockaj(b.jadro.zlozkaRodiny!.sync.posliZaznam(stavR(b).retaz.vyrob({ ukon: 'odober', clen: idClena(a) }, b.jadro.toto.ucet.identita)))).rejects.toMatchObject({ kod: 'bez_prava' })
    expect(s.priestor(r).retaz!.n).toBe(1)
  })

  test('R14 odchod z rodiny s kópiou', async () => {
    const { s, a, b, r } = await rodina({ b: 'dospely' })
    const zosit = await pockaj(rodinny(a).poznamky.zosity.pridaj({ nazov: 'Výlety', poradie: 'k' }))
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'spoločná', text: 'x', zosit: zosit.id }))
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'dospelým' }, { okruh: 'dospeli' }))
    const l = await pockaj(rodinny(a).zoznamy.hlavicky.pridaj({ nazov: 'Záhrada', triedenie: 'rucne' }))
    await pockaj(rodinny(a).zoznamy.pridajPolozky(l.id, [{ nazov: 'hlina' }]))
    await pockaj(rodinny(a).zoznamy.pridajPolozky(rodinny(a).zoznamy.predvoleny.hodnota(), [{ nazov: 'chlieb' }]))
    await zosynchronizovane(a, b)
    await pockaj(b.jadro.rodina.opusti({ kopia: true }))
    await zosynchronizovane(a, b)
    const p = await pockaj(sukromny(b).poznamky.hlavicky.pripravene())
    expect(p.map((x) => x.nazov)).toEqual(['spoločná'])
    expect(await pockaj(sukromny(b).poznamky.text(p[0]!.id))).toBe('x')
    expect((await pockaj(sukromny(b).poznamky.zosity.jeden(p[0]!.zosit!).pripravene()))?.nazov).toBe('Výlety')
    const zoznamy = await pockaj(sukromny(b).zoznamy.hlavicky.vsetky.pripravene())
    expect(await nazvy(sukromny(b), zoznamy.find((x) => x.nazov === 'Záhrada')!.id)).toEqual(['hlina'])
    expect(await nazvy(sukromny(b))).toEqual(['chlieb'])
    // V rodine B nie je, kľúče sú vymenené a jeho zariadenie nemá ani staré.
    expect(s.priestor(r).epochy).toEqual([1, 1])
    expect(b.jadro.rodina.priestor.hodnota()).toBeUndefined()
    expect(b.jadro.udaje.klucenka()).toEqual([])
    expect(b.jadro.spravca.riadky.has(r)).toBe(false)
    expect(await mena(a)).toEqual(['dospelým', 'spoločná'])
  })

  // Pripomienky prídu neskôr; rovnaké pravidlo platí pre zoznam.
  test('R15 (časť) pridelenie zoznamu', async () => {
    const { a, b, c } = await rodina({ b: 'dospely', c: 'dospely' })
    const l = await pockaj(rodinny(a).zoznamy.hlavicky.pridaj({ nazov: 'Drogéria', triedenie: 'rucne' }))
    await pockaj(rodinny(a).zoznamy.hlavicky.pridel(l.id, idClena(b)))
    await zosynchronizovane(a, b, c)
    expect(b.udalost('pridelene_mne')).toMatchObject([{ co: 'zoznam', id: l.id }])
    expect(c.udalost('pridelene_mne')).toEqual([])
    await pockaj(rodinny(b).zoznamy.hlavicky.oznacVidene(l.id))
    await pockaj(rodinny(b).zoznamy.hlavicky.hotovo(l.id))
    await zosynchronizovane(a, b, c)
    for (const z of [a, b, c]) {
      const x = (await pockaj(rodinny(z).zoznamy.hlavicky.jeden(l.id).pripravene()))!
      expect(x).toMatchObject({ komu: idClena(b), pridelil: idClena(a), hotovo_kto: idClena(b) })
      expect(x.videne).toBeTypeOf('number')
    }
    await pockaj(rodinny(a).zoznamy.hlavicky.pridel(l.id, idClena(c)))
    await zosynchronizovane(a, b, c)
    for (const z of [a, b, c]) {
      const x = (await pockaj(rodinny(z).zoznamy.hlavicky.jeden(l.id).pripravene()))!
      expect(x.komu).toBe(idClena(c))
      expect(x.videne).toBeUndefined()
    }
    expect(c.udalost('pridelene_mne')).toHaveLength(1)
  })

  test('R17 presun do rodiny a do okruhu dospelých', async () => {
    const { a, b, d, r } = await rodina({ b: 'dospely', d: 'dieta' })
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'presúvaná', text: 'ZMAZANY-TEXT' }))
    const zdroj = { priestor: p.priestor, dok: p.id, okruh: 0, druh: 'poznamka' } as const
    // Text, ktorý človek pred presunom zmazal, ostáva v histórii pôvodnej poznámky; do rodiny nesmie prejsť.
    await pockaj(
      a.jadro.spravca.pouzi(zdroj, (x) =>
        a.jadro.spravca.zmen(x, 'test', (doc) => {
          const blok = (doc.getMap('telo').get('children') as LoroList).get(0) as LoroMap
          ;((blok.get('children') as LoroList).get(0) as LoroText).update('verejný text')
        }),
      ),
    )
    const historia = (z: Zariadenie, kam: Parameters<typeof z.jadro.spravca.pouzi>[0]): Promise<string> =>
      z.jadro.spravca.pouzi(kam, (x) => new TextDecoder().decode(x.doc.export({ mode: 'update' })) + JSON.stringify(x.doc.toJSON()))
    expect(await historia(a, zdroj)).toContain('ZMAZANY-TEXT')
    const nova = await pockaj(sukromny(a).poznamky.presun(p.id, { priestor: r }))
    const l = await pockaj(sukromny(a).zoznamy.hlavicky.pridaj({ nazov: 'zoznam', triedenie: 'rucne' }))
    await pockaj(sukromny(a).zoznamy.pridajPolozky(l.id, [{ nazov: 'vec' }]))
    const novyZoznam = await pockaj(sukromny(a).zoznamy.hlavicky.presun(l.id, { priestor: r }))
    await zosynchronizovane(a, b, d)
    expect(nova).not.toBe(p.id)
    expect(await pockaj(rodinny(d).poznamky.text(nova))).toBe('verejný text')
    expect(await nazvy(rodinny(d), novyZoznam)).toEqual(['vec'])
    expect(a.jadro.spravca.riadok(p.priestor, p.id)!.nahrobok).toMatchObject({ druh: 3 })
    expect(await pockaj(sukromny(a).poznamky.hlavicky.pripravene())).toEqual([])
    const uDietata = await historia(d, { priestor: r, dok: nova, okruh: 0, druh: 'poznamka' })
    expect(uDietata).toContain('verejný text')
    expect(uDietata).not.toContain('ZMAZANY-TEXT')
    // Od všetkých k dospelým: dieťa vidí zmazanie, ale nie odkaz na nový dokument.
    const uDospelych = await pockaj(rodinny(a).poznamky.presun(nova, { priestor: r, okruh: 'dospeli' }))
    await zosynchronizovane(a, b, d)
    expect(await mena(b)).toEqual(['presúvaná'])
    expect(await mena(d)).toEqual([])
    const poPresune = await historia(d, { priestor: r, dok: nova, okruh: 0, druh: 'poznamka' })
    expect(poPresune).not.toContain('presunute_do')
    expect(poPresune).not.toContain(uDospelych)
    // Od dospelých ku všetkým: odkaz ostáva v okruhu, ktorý vidí aj cieľ.
    const naspat = await pockaj(rodinny(a).poznamky.presun(uDospelych, { priestor: r, okruh: 'vsetci' }))
    await zosynchronizovane(a, b, d)
    expect(await historia(b, { priestor: r, dok: uDospelych, okruh: 1, druh: 'poznamka' })).toContain(naspat)
    expect(await mena(d)).toEqual(['presúvaná'])
    // Predvolený zoznam ostáva, prejdú len jeho položky.
    await pockaj(sukromny(a).zoznamy.pridajPolozky(sukromny(a).zoznamy.predvoleny.hodnota(), [{ nazov: 'mydlo' }]))
    expect(await pockaj(sukromny(a).zoznamy.hlavicky.presun(sukromny(a).zoznamy.predvoleny.hodnota(), { priestor: r }))).toBe(rodinny(a).zoznamy.predvoleny.hodnota())
    expect(await nazvy(rodinny(a))).toEqual(['mydlo'])
    expect(await nazvy(sukromny(a))).toEqual([])
  })

  test('R19 zmazaný účet a oneskorený tablet', async () => {
    const { s, a, b } = await rodina({ b: 'dospely' })
    const tablet = new Zariadenie('Tablet', s)
    await sparuj(b, tablet)
    await pockaj(sukromny(b).poznamky.vytvor({ nazov: 'moja' }))
    await zosynchronizovane(a, b, tablet)
    tablet.vypniSiet()
    await pockaj(sukromny(tablet).poznamky.vytvor({ nazov: 'z tabletu' }))
    const { id } = sukromny(b).kontext
    await pockaj(b.jadro.ucet.zmazUcet())
    expect((await pockaj(b.otvor())).stav).toBe('prazdne')
    expect(b.uschova.obsah.size).toBe(0)
    expect(s.priestor(id).vyrok).toBeDefined()
    await zosynchronizovane(a)
    expect(stavR(a).retaz.stav.clenovia.size).toBe(1)
    const pred = await stav(tablet, { priestor: id })
    const od = s.spravy.length
    tablet.zapniSiet()
    await kym(() => tablet.udalost('priestor_zmazany').length === 1, 'priestor_zmazany')
    await posun(60_000)
    expect(s.spravy.slice(od).filter((x) => x.priestor === id && (x.m.typ === 'posli' || x.m.typ === 'zaloz'))).toEqual([])
    expect(s.priestor(id).rady.flat()).toEqual([])
    expect(await stav(tablet, { priestor: id })).toEqual(pred)
    // Po reštarte sa rozhranie opýta znova; zmaže sa až na pokyn používateľa.
    tablet.udalosti.length = 0
    await tablet.restart()
    await posun(5000)
    expect(tablet.udalost('priestor_zmazany')).toHaveLength(1)
    // Človek si poznámky zatiaľ nechal; „všetko odoslané“ ani „bez internetu“ by nebola pravda.
    expect(tablet.stavSync).toMatchObject({ stav: 'chyba', caka: 0 })
    expect((await pockaj(sukromny(tablet).poznamky.hlavicky.pripravene())).map((x) => x.nazov).sort()).toEqual(['moja', 'z tabletu'])
    await expect(pockaj(a.jadro.zmazMiestne(sukromny(a).kontext.id))).rejects.toMatchObject({ kod: 'neplatne' })
    await pockaj(tablet.jadro.zmazMiestne(id))
    expect((await pockaj(tablet.otvor())).stav).toBe('prazdne')
    expect(tablet.uschova.obsah.size).toBe(0)
  })

  test('zmazanie účtu, ktorého potvrdenie sa stratilo, sa dá zopakovať', async () => {
    const { s, a, b } = await rodina({ b: 'dospely' })
    const { id } = sukromny(b).kontext
    // Server priestor zmaže, ale spojenie spadne skôr, než odpoveď príde.
    s.filter = (x) => (x.kto === 'b' && x.smer === 'od_servera' && x.url.endsWith(id) && s.priestor(id).vyrok !== undefined ? { data: [] } : undefined)
    await expect(pockaj(b.jadro.ucet.zmazUcet())).rejects.toMatchObject({ kod: 'offline' })
    expect(s.priestor(id).vyrok).toBeDefined()
    expect(b.uschova.obsah.size).toBeGreaterThan(0)
    s.filter = undefined
    await posun(60_000)
    await pockaj(b.jadro.ucet.zmazUcet())
    expect(b.uschova.obsah.size).toBe(0)
    expect((await pockaj(b.otvor())).stav).toBe('prazdne')
    // To isté pri rodine s jediným členom.
    await zosynchronizovane(a)
    const r = rodinny(a).kontext.id
    s.filter = (x) => (x.kto === 'A' && x.smer === 'od_servera' && x.url.endsWith(r) && s.priestor(r).vyrok !== undefined ? { data: [] } : undefined)
    await expect(pockaj(a.jadro.rodina.zmazRodinu())).rejects.toMatchObject({ kod: 'offline' })
    s.filter = undefined
    await posun(60_000)
    await pockaj(a.jadro.rodina.zmazRodinu())
    expect(a.jadro.rodina.priestor.hodnota()).toBeUndefined()
    expect(sukromny(a).kontext.id).toBeDefined()
  })

  test('R20 člen bez kľúča ho dostane pri najbližšom spojení hlavného účtu', async () => {
    const { s, a, b, r } = await rodina({ b: 'dospely' })
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'pre dospelých' }, { okruh: 'dospeli' }))
    await zosynchronizovane(a, b)
    // (a) hlavný účet pridá člena, ale balíky kľúčov už neodošle
    const d = new Zariadenie('d', s)
    const zd = await d.zaciatok()
    const x1 = await spojQr(a, zd, 'clen', { kto: 'clen', meno: 'D', rola: 'dospely' })
    s.filter = (x) => (x.kto === 'A' && x.smer === 'na_server' && x.url.includes('/s/') && typeof x.data !== 'string' && x.data[0] === 8 ? { data: [] } : undefined)
    await dokonciParovanie(x1.odovzdava, x1.prijima)
    d.prevezmi(await pockaj(x1.dokoncene))
    a.zabi()
    s.filter = undefined
    const idD = idClena(d)
    const kluceD = (): string[] => [...s.priestor(r).kluce.keys()].filter((k) => k.endsWith(idD)).sort()
    expect(kluceD()).toEqual([])
    // (c) server zároveň tvrdí, že kľúč chýba niekomu, kto členom nie je
    const cudzi = kluceUctu(nahodne(32)).idClena
    s.upravSpravu = (m, p) => (p.id === r && m.typ === 'vitaj' ? { ...m, chybaju_kluce: [{ clen: cudzi, okruh: 0 }, ...(m.chybaju_kluce ?? []), { clen: cudzi, okruh: 1 }] } : m)
    await a.znova()
    await zosynchronizovane(a, b, d)
    expect(kluceD()).toEqual([`0|0|${idD}`, `1|0|${idD}`])
    expect(await mena(d)).toEqual(['pre dospelých'])
    expect(s.spravy.some((x) => JSON.stringify(x.m).includes(cudzi))).toBe(false)
    s.upravSpravu = undefined
    // (b) B vymení kľúč tesne pred tým, ako A pridá ďalšieho člena
    await pockaj(a.jadro.rodina.zmenRolu(idClena(b), 'hlavny'))
    await zosynchronizovane(a, b, d)
    const e = new Zariadenie('e', s)
    const x2 = await spojQr(a, await e.zaciatok(), 'clen', { kto: 'clen', meno: 'E', rola: 'dospely' })
    const odobratie = b.jadro.rodina.odober(idD)
    await Promise.all([pockaj(odobratie), dokonciParovanie(x2.odovzdava, x2.prijima)])
    e.prevezmi(await pockaj(x2.dokoncene))
    await zosynchronizovane(a, b, e)
    for (const o of [0, 1] as const) {
      expect(s.priestor(r).epochy[o]).toBe(1)
      expect(stavR(e).okruh(o)!.kluce.map((k) => k.epocha).sort()).toEqual([0, 1])
    }
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'nová' }, { okruh: 'dospeli' }))
    await zosynchronizovane(a, b, e)
    expect(await mena(e)).toEqual(['nová', 'pre dospelých'])
    expect(await stav(e, { priestor: r })).toEqual(await stav(b, { priestor: r }))
  })

  for (const pripad of ['odobratí', 'znížení'] as const) {
    test(`R21 otvorené spojenie po ${pripad} nedostane nič`, async () => {
      const { s, a, b, c, r } = await rodina({ b: 'dospely', c: 'dospely' })
      // Výmena kľúča mešká, aby sa ešte zapisovalo starou epochou, ktorej kľúč C má.
      stratVymenu(s)
      const od = s.ramce.length
      ;(pripad === 'odobratí' ? a.jadro.rodina.odober(idClena(c)) : a.jadro.rodina.zmenRolu(idClena(c), 'dieta')).catch(() => {})
      await kym(() => s.priestor(r).retaz!.n === 3, 'záznam')
      const { kluc } = stavR(b).okruh(1)!.kluce[0]!
      const posli = (okruh: 0 | 1, dok: string): void =>
        s.priestor(r).prijmi(
          spojenie(s, r, 'b'),
          kodujSpravuKlienta({ typ: 'posli', cislo: 90 + okruh, okruh, obalky: [podvrhnuta(b, { priestor: r, dok, okruh, epocha: 0, kluc: okruh === 1 ? kluc : stavR(b).kluc(0, 0)!, text: zmenaHlavicky('poznamka', { nazov: 'x' }) })] }),
        )
      posli(0, 'a0'.repeat(16))
      posli(1, 'a1'.repeat(16))
      await posun(8000)
      const naServeri = s.priestor(r).rady.flat().map((x) => x.dok)
      expect(naServeri).toEqual(expect.arrayContaining(['a0'.repeat(16), 'a1'.repeat(16)]))
      const videl = dorucene(s, 'c', od).map((x) => x.dok)
      expect(videl).not.toContain('a1'.repeat(16))
      if (pripad === 'odobratí') expect(videl).not.toContain('a0'.repeat(16))
      s.filter = undefined
      await dobehni()
      // B o obálkach poslaných mimo jadra nevie; prečíta si ich po novom spojení.
      s.pretrhni()
      await zosynchronizovane(a, b)
      expect(s.priestor(r).epochy[1]).toBe(1)
    })
  }

  test('S20 dieťa náhrobkom nezmaže dokument dospelých', async () => {
    const { s, a, b, d, r } = await rodina({ b: 'dospely', d: 'dieta' })
    const p = await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'dospelým', text: 'x' }, { okruh: 'dospeli' }))
    await zosynchronizovane(a, b, d)
    const kluc = stavR(d).kluc(0, 0)!
    const nahrobok = podvrhnuta(d, { priestor: r, dok: p.id, okruh: 0, epocha: 0, kluc, druh: 3, text: '{"zmazane":1,"prilohy":[]}' })
    const priestor = s.priestor(r)
    priestor.prijmi(spojenie(s, r, 'd'), kodujSpravuKlienta({ typ: 'posli', cislo: 9, okruh: 0, obalky: [nahrobok] }))
    expect(priestor.rady[0].some((x) => x.dok === p.id && x.druh === 3)).toBe(true)
    s.posunDni(31)
    s.pretrhni()
    await zosynchronizovane(a, b, d)
    const dospelych = priestor.rady[1].filter((x) => x.dok === p.id && x.druh === 1)
    expect(dospelych.length).toBeGreaterThan(0)
    expect(dospelych.every((x) => !dekodujObalku(x.bajty).prazdna)).toBe(true)
    for (const z of [a, b]) {
      expect(await pockaj(rodinny(z).poznamky.text(p.id))).toBe('x')
      expect(await mena(z)).toEqual(['dospelým'])
    }
    // `hned` sa v okruhu `vsetci` nedá vyrobiť ani prečítať.
    expect(() => podvrhnuta(d, { priestor: r, dok: p.id, okruh: 0, epocha: 0, kluc, druh: 3, hned: true })).toThrow()
  })

  // Jedálniček, alergény a recepty prídu neskôr; tu sú časti (c), (e) a to isté pravidlo nad tým, čo je v prvej verzii.
  test('S21 (časť) súbežné vnorené údaje ostanú obe', async () => {
    const { a, b, r } = await rodina({ b: 'dospely' })
    const p = await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'fotky' }))
    const l = rodinny(a).zoznamy.predvoleny.hodnota()
    const stitky: string[] = []
    for (const nazov of ['x', 'y']) stitky.push((await pockaj(rodinny(a).poznamky.stitky.pridaj({ nazov }))).id)
    await pockaj(rodinny(a).zoznamy.pridajPolozky(l, [{ nazov: 'múka' }, { nazov: 'cukor' }]))
    await zosynchronizovane(a, b)
    const [prva, druha] = await polozky(rodinny(a))
    a.vypniSiet()
    b.vypniSiet()
    for (const [i, z] of [a, b].entries()) {
      const fotka = new Blob([Uint8Array.from({ length: 500 }, (_, k) => (k * 7 + i) & 255)], { type: 'image/webp' })
      await pockaj(z.jadro.prilohy.uloz(fotka, fotka, { priestor: r, druh: 'poznamka', id: p.id }, { sirka: 10, vyska: 10 }))
      await pockaj(rodinny(z).poznamky.uprav(p.id, { stitky: [stitky[i]!] }))
      await pockaj(rodinny(z).zoznamy.upravPolozku(l, (i === 0 ? prva : druha)!.id, { mnozstvo: String(i + 1) }))
      await pockaj(rodinny(z).zoznamy.zapamataj(`vec ${i}`, { kategoria: `k${i}` }))
      // Obaja prvý raz siahnu na ten istý predvolený zošit, každý na iné pole.
      await pockaj(rodinny(z).poznamky.zosity.uprav('zosit-domov', i === 0 ? { nazov: 'Doma' } : { farba: 4 }))
    }
    a.zapniSiet()
    b.zapniSiet()
    await zosynchronizovane(a, b)
    expect(await stav(a, { priestor: r })).toEqual(await stav(b, { priestor: r }))
    for (const z of [a, b]) {
      const n = (await pockaj(rodinny(z).poznamky.jedna(p.id).pripravene()))!
      expect(n.prilohy).toHaveLength(2)
      expect([...n.stitky].sort()).toEqual([...stitky].sort())
      expect((await polozky(rodinny(z))).map((x) => x.mnozstvo)).toEqual(['1', '2'])
      expect([...(await pockaj(rodinny(z).zoznamy.pamat.pripravene())).entries()].sort()).toMatchObject([['vec 0', { kategoria: 'k0' }], ['vec 1', { kategoria: 'k1' }]])
      expect(await pockaj(rodinny(z).poznamky.zosity.jeden('zosit-domov').pripravene())).toMatchObject({ nazov: 'Doma', farba: 4 })
    }
  })

  test('zvieratko člena: vyberie si ho každý sebe a hlavný účet inému, dá sa odobrať, zmena mena ho nechá; neznáme pole tiež', async () => {
    const { a, b } = await rodina({ b: 'dieta' })
    const id = (z: Zariadenie): string => z.jadro.rodina.ja.hodnota()!.id
    const vidno = (z: Zariadenie): unknown[] => z.jadro.rodina.clenovia.hodnota().map((c) => [c.meno, c.zviera])
    await pockaj(b.jadro.rodina.upravClena(id(b), { zviera: 'liska' }))
    // Obrázok z novšej verzie sa uloží aj prečíta, inak zapísaná hodnota nie.
    await pockaj(a.jadro.rodina.upravClena(id(a), { zviera: 'jednorozec' }))
    for (const zle of ['Líška', '', 'x'.repeat(41)]) await expect(pockaj(a.jadro.rodina.upravClena(id(a), { zviera: zle }))).rejects.toMatchObject({ kod: 'neplatne' })
    await zosynchronizovane(a, b)
    for (const z of [a, b]) expect(vidno(z)).toEqual([['Mama', 'jednorozec'], ['Osoba b', 'liska']])
    const surove = (): Record<string, Record<string, unknown>> => a.jadro.zlozkaRodiny!.clenovia!.d.doc.getMap('clenovia').toJSON() as never
    // Verzia 0.5.0 zapisuje len `meno` a `farba`; čo nepozná, ostane.
    await pockaj(a.jadro.rodina.upravClena(id(b), { meno: 'Janko', farba: 3 }))
    expect(surove()[id(b)]).toMatchObject({ meno: 'Janko', farba: 3, zviera: 'liska' })
    await pockaj(a.jadro.rodina.upravClena(id(b), { zviera: null }))
    await zosynchronizovane(a, b)
    for (const z of [a, b]) expect(vidno(z)).toEqual([['Mama', 'jednorozec'], ['Janko', undefined]])
    expect(b.jadro.ucet.profil.hodnota()).toMatchObject({ meno: 'Osoba b' })
  })
})
