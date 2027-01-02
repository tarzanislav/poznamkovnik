// SPDX-License-Identifier: MPL-2.0
//
// Odkazy autorovi (0005): skutočné jadro proti skutočnému Workeru. Kľúč autora je vlastný, odvodený
// z účtu, ktorý vznikne na začiatku súboru.

import { cestaOdkazov, dekodujOdkaz, LIMITY_ODKAZOV, naB64, naHex, type PrijemcaOdkazov, prijemcaOdkazov, spoj, textNaBajty, zHex } from '@poznamkovnik/protokol'
import { type SkusobnyServer, spustiSkusobnyServer } from '@poznamkovnik/server/skusobny'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest'
import { odkazyBezJadra } from '../src/odkazy'
import { cistyText, jeUcetAutora, kluceAutora, otvorOdkaz, otvorOdpoved, zapecatOdkaz, zapecatOdpoved } from '../src/odkazy/obsah'
import { NAJDLHSI_ODKAZ, NAJDLHSIE_UDAJE, type NovyOdkaz } from '../src/rozhranie'
import { nahodne } from '../src/sifrovanie/primitiva'
import { novyUcet, ulozZariadenie } from '../src/ucet/zariadenie'
import { kym, pockaj, skutocnyCas } from './pomocky/cas'
import { SkutocnaSiet } from './pomocky/skutocny'
import { Zariadenie } from './pomocky/zariadenie'

skutocnyCas()

const DEN = 86_400_000
const HODINA = 3_600_000
const ucetAutora = novyUcet('web', Date.now())
const KLUC = kluceAutora(ucetAutora.ucet.koren).verejny

/** Sieť, ktorá si pamätá aj požiadavky HTTP a vie po doručení stratiť odpoveď. */
class Siet extends SkutocnaSiet {
  readonly poziadavky: { kto: string; ukon: string; volby: object | undefined }[] = []
  strat: ((ukon: string) => boolean) | undefined

  constructor(url: string) {
    super(url)
    const povodny = this.fetch
    this.fetch = async (kto, adresa, m) => {
      const ukon = adresa.split('/o/')[1] ?? ''
      if (ukon !== '') this.poziadavky.push({ kto, ukon, volby: m })
      const o = await povodny(kto, adresa, m)
      if (this.strat?.(ukon)) throw new TypeError('spojenie spadlo')
      return o
    }
  }
  pocet(kto: string, ukon: string): number {
    return this.poziadavky.filter((x) => x.kto === kto && x.ukon === ukon).length
  }
}

let server: SkusobnyServer
let siet: Siet
let otvorene: Zariadenie[] = []
beforeAll(async () => {
  server = await spustiSkusobnyServer({ nastavenia: { ODKAZY_KLUC: KLUC } })
})
afterAll(() => server.zastav())
beforeEach(() => void (siet = new Siet(server.url)))
afterEach(async () => {
  for (const z of otvorene) await z.jadro?.zatvor().catch(() => {})
  otvorene = []
  await server.posunHodiny(0)
  await server.sqlSchranky('odkazy', 'DROP TABLE IF EXISTS odkazy')
  await server.sqlSchranky('odkazy', 'DROP TABLE IF EXISTS pocitadla')
  await server.sqlSchranky('odkazy', 'DROP TABLE IF EXISTS adresy')
  await server.sqlSchranky('odkazy', 'DROP TABLE IF EXISTS sol')
  await server.sqlSchranky('odkazy', 'DROP TABLE IF EXISTS priestory')
  await server.prerusSchranku('odkazy')
})

async function clovek(meno: string, autor = KLUC): Promise<Zariadenie> {
  const z = new Zariadenie(meno, siet)
  z.autor = autor
  otvorene.push(z)
  await z.novyUcet(meno)
  return z
}
async function vlastnik(): Promise<Zariadenie> {
  const z = new Zariadenie('autor', siet)
  z.autor = KLUC
  otvorene.push(z)
  await ulozZariadenie(z.uschova, ucetAutora)
  await z.znova()
  return z
}
const naServeri = async (): Promise<number> => (await server.sqlSchranky("odkazy", "SELECT 1 FROM sqlite_master WHERE name = 'odkazy'")).length === 0 ? 0 : (await server.sqlSchranky('odkazy', 'SELECT id FROM odkazy')).length
const moje = (z: Zariadenie) => z.jadro.odkazy.moje.hodnota()
const odLudi = (z: Zariadenie) => z.jadro.odkazy.autor!.zoznam.hodnota()
const obnov = (z: Zariadenie): Promise<void> => pockaj(z.jadro.odkazy.autor!.obnov())
const posun = async (ms: number): Promise<void> => {
  siet.posunHodiny(ms)
  await server.posunHodiny(ms)
}
const chyba = (text: string, udaje?: string): NovyOdkaz => ({ druh: 'chyba', text, ...(udaje === undefined ? {} : { udaje }) })
const vsetko = (b: Uint8Array): string[] => [naHex(b), naB64(b)]
/** Je údaj niekde v bajtoch, v ktorejkoľvek bežnej podobe? */
const obsahuje = (kde: Uint8Array, co: Uint8Array): boolean => {
  const h = naHex(kde)
  return [co, ...vsetko(co).map((t) => textNaBajty(t))].some((x) => h.includes(naHex(x)))
}

describe('odkazy autorovi', () => {
  test('O1 odkaz prečíta len autor; v požiadavke nie je číslo účtu, zariadenia ani dĺžka textu', async () => {
    const z = await clovek('Mama')
    const KANARIK = 'KANARIK odkaz autorovi'
    for (const text of [KANARIK, 'a', 'x'.repeat(400)]) expect(await pockaj(z.jadro.odkazy.posli(chyba(text, 'KANARIK udaje')))).toBe('odoslane')
    const telo = siet.ramce.filter((r) => r.url.includes('/o/')).map((r) => r.data as Uint8Array)
    expect(telo).toHaveLength(3)
    // Rôzne dlhé krátke odkazy majú na sieti rovnakú veľkosť.
    expect(new Set(telo.map((x) => x.length)).size).toBe(1)
    const { ucet, kluce, karta, osvedcenie } = z.jadro.toto
    const tajne = [
      zHex(ucet.idClena), zHex(ucet.sukromny.id), zHex(kluce.id), ucet.identita.verejny, ucet.kx.verejny, kluce.podpis.verejny, kluce.kx.verejny, ucet.koren, karta, osvedcenie, textNaBajty('KANARIK'),
    ]
    for (const t of telo) for (const co of tajne) expect(obsahuje(t, co)).toBe(false)
    // Okrem tela sa neposiela nič: žiadna hlavička navyše, nič v adrese.
    for (const x of siet.poziadavky) {
      expect(Object.keys(x.volby ?? {}).sort()).toEqual(['body', 'method'])
      expect(x.ukon).toBe('odkaz')
    }
    // Čo má server uložené, otvorí autorov kľúč; kľúč iného účtu ani presunutý balík nie.
    const { id, zapecatene } = dekodujOdkaz(telo[0]!)
    expect(otvorOdkaz(kluceAutora(ucetAutora.ucet.koren).pecat, id, zapecatene)).toMatchObject({ druh: 'chyba', text: KANARIK, udaje: 'KANARIK udaje' })
    expect(otvorOdkaz(kluceAutora(ucet.koren).pecat, id, zapecatene)).toBeUndefined()
    expect(otvorOdkaz(kluceAutora(ucetAutora.ucet.koren).pecat, '00'.repeat(16), zapecatene)).toBeUndefined()
    // Verejný kľúč autora nič neprezrádza o jeho účte.
    const v = kluceAutora(ucetAutora.ucet.koren)
    for (const k of [v.pecat.kx.verejny, v.podpis.krivka.verejny]) for (const co of [ucetAutora.ucet.identita.verejny, ucetAutora.ucet.kx.verejny]) expect(naHex(k)).not.toBe(naHex(co))
  })

  test('O3 odpoveď dostane len ten, kto odkaz poslal; server ju nepodvrhne a pýta sa najviac raz za deň', async () => {
    const [z, iny, autor] = [await clovek('Mama'), await clovek('Otec'), await vlastnik()]
    await pockaj(z.jadro.odkazy.posli(chyba('nefunguje mi to')))
    await pockaj(iny.jadro.odkazy.posli({ druh: 'pochvala', text: '' }))
    await obnov(autor)
    expect(odLudi(autor).map((x) => [x.druh, x.text, x.precitane]).sort()).toEqual([['chyba', 'nefunguje mi to', false], ['pochvala', '', false]])
    expect(autor.jadro.odkazy.novinky.hodnota()).toBe(true)
    const odkaz = odLudi(autor).find((x) => x.druh === 'chyba')!
    await pockaj(autor.jadro.odkazy.autor!.odpovedz(odkaz.id, 'Opravené, ďakujem.'))
    expect(odLudi(autor).find((x) => x.id === odkaz.id)).toMatchObject({ odpovedane: true, odpoved: 'Opravené, ďakujem.', precitane: true })

    // Hneď sa nepýta, aj keď sa aplikácia otvára stále znova; po dni raz.
    for (let i = 0; i < 3; i++) {
      await z.restart()
      z.jadro.synchronizacia.teraz()
      await kym(() => z.stavSync.stav === 'synchronizovane', 'spojenie')
    }
    expect(siet.pocet('Mama', 'odpovede')).toBe(0)
    await posun(DEN)
    z.jadro.synchronizacia.teraz()
    iny.jadro.synchronizacia.teraz()
    await kym(() => moje(z)[0]?.odpoved !== undefined, 'odpoveď')
    await kym(() => siet.pocet('Otec', 'odpovede') === 1, 'otázka druhého človeka')
    expect(moje(z)[0]).toMatchObject({ text: 'nefunguje mi to', odpoved: { text: 'Opravené, ďakujem.', videna: false } })
    expect(z.jadro.odkazy.novinky.hodnota()).toBe(true)
    await pockaj(z.jadro.odkazy.oznacVidene())
    expect(z.jadro.odkazy.novinky.hodnota()).toBe(false)
    expect(moje(iny)[0]!.odpoved).toBeUndefined()
    // Prevzatú odpoveď server zmaže a zariadenie sa na ňu už nepýta.
    await kym(() => siet.pocet('Mama', 'prevzate') === 1, 'potvrdenie')
    expect(await server.sqlSchranky('odkazy', 'SELECT 1 FROM odkazy WHERE odpoved IS NOT NULL')).toEqual([])
    await posun(3 * DEN)
    await z.restart()
    iny.jadro.synchronizacia.teraz()
    await kym(() => siet.pocet('Otec', 'odpovede') === 2, 'ďalší deň')
    expect(siet.pocet('Mama', 'odpovede')).toBe(1)
    await expect(pockaj(autor.jadro.odkazy.autor!.odpovedz(odkaz.id, 'ešte niečo'))).rejects.toMatchObject({ kod: 'neplatne' })

    // Server skúsi podvrhnúť odpoveď: nepozná kľúč, ktorý je vnútri odkazu.
    const id = moje(iny)[0]!.id
    const podvrh = zapecatOdpoved(nahodne(32), id, 'Pošli mi svoj záchranný kód.')
    await server.sqlSchranky('odkazy', `UPDATE odkazy SET odpoved = x'${naHex(podvrh)}', odpovedane = 1 WHERE id = ?`, id)
    await posun(5 * DEN)
    iny.jadro.synchronizacia.teraz()
    await kym(() => siet.pocet('Otec', 'odpovede') === 3, 'otázka s podvrhnutou odpoveďou')
    await iny.restart()
    expect(moje(iny)[0]!.odpoved).toBeUndefined()
    // Pravá odpoveď príde aj potom; vybavený odkaz bez odpovede pýtanie ukončí.
    const pochvala = odLudi(autor).find((x) => x.druh === 'pochvala')!
    await pockaj(autor.jadro.odkazy.autor!.odpovedz(pochvala.id, 'Teší ma to.'))
    await pockaj(autor.jadro.odkazy.autor!.vybav(pochvala.id))
    await posun(7 * DEN)
    iny.jadro.synchronizacia.teraz()
    await kym(() => moje(iny)[0]?.odpoved?.text === 'Teší ma to.', 'pravá odpoveď')
    await pockaj(iny.jadro.odkazy.posli({ druh: 'napad', text: 'bez odpovede' }))
    await obnov(autor)
    await pockaj(autor.jadro.odkazy.autor!.vybav(odLudi(autor).find((x) => x.text === 'bez odpovede')!.id))
    const pred = siet.pocet('Otec', 'odpovede')
    for (const den of [9, 11, 13]) {
      await posun(den * DEN)
      await iny.restart()
      await kym(() => iny.stavSync.stav === 'synchronizovane', 'spojenie')
    }
    expect(siet.pocet('Otec', 'odpovede')).toBe(pred + 1)
  }, 90_000)

  test('O4 bez internetu, pri plnej schránke, po páde a pri stratenom potvrdení sa odkaz nestratí a nepríde dvakrát', async () => {
    const [z, autor] = [await clovek('Mama'), await vlastnik()]
    // Bez internetu a po násilnom ukončení.
    z.vypniSiet()
    expect(await pockaj(z.jadro.odkazy.posli(chyba('prvý')))).toBe('caka')
    z.zabi()
    await z.znova()
    await pockaj(z.jadro.odkazy.moje.pripravene())
    expect(moje(z).map((x) => [x.text, x.odoslane])).toEqual([['prvý', undefined]])
    z.zapniSiet()
    await kym(() => moje(z)[0]!.odoslane !== undefined, 'odoslanie po návrate internetu')
    expect(await naServeri()).toBe(1)

    // Server odkaz prijal, potvrdenie sa stratilo a aplikáciu niečo zabilo.
    siet.strat = (ukon) => ukon === 'odkaz'
    expect(await pockaj(z.jadro.odkazy.posli(chyba('druhý')))).toBe('caka')
    expect(await naServeri()).toBe(2)
    z.zabi()
    siet.strat = undefined
    await z.znova()
    await kym(() => moje(z).every((x) => x.odoslane !== undefined) && moje(z).length === 2, 'druhý pokus')
    expect(siet.pocet('Mama', 'odkaz')).toBeGreaterThanOrEqual(4)
    expect(await naServeri()).toBe(2)
    await obnov(autor)
    expect(odLudi(autor).map((x) => x.text).sort()).toEqual(['druhý', 'prvý'])

    // To isté, ale autor odkaz stihol zmazať skôr, než prišiel druhý pokus.
    siet.strat = (ukon) => ukon === 'odkaz'
    await pockaj(z.jadro.odkazy.posli(chyba('tretí')))
    await obnov(autor)
    await pockaj(autor.jadro.odkazy.autor!.zmaz([odLudi(autor).find((x) => x.text === 'tretí')!.id]))
    expect(await naServeri()).toBe(2)
    siet.strat = undefined
    z.jadro.synchronizacia.teraz()
    await kym(() => moje(z).every((x) => x.odoslane !== undefined), 'tretí pokus')
    expect(await naServeri()).toBe(3)
    await obnov(autor)
    expect(odLudi(autor).map((x) => x.text).sort()).toEqual(['druhý', 'prvý'])
    expect(await naServeri()).toBe(2)

    // Plná schránka: odkaz počká aj cez reštart a server sa medzitým nezahlcuje.
    await server.sqlSchranky(
      'odkazy',
      `WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n WHERE x < ${LIMITY_ODKAZOV.pocet})
       INSERT INTO odkazy SELECT printf('%032x', x), 1, x'00', NULL, 0, 9e15 FROM n`,
    )
    await server.prerusSchranku('odkazy')
    expect(await pockaj(z.jadro.odkazy.posli(chyba('štvrtý')))).toBe('caka')
    const pokusov = siet.pocet('Mama', 'odkaz')
    await z.restart()
    z.jadro.synchronizacia.teraz()
    await kym(() => z.stavSync.stav === 'synchronizovane', 'spojenie')
    expect(siet.pocet('Mama', 'odkaz')).toBe(pokusov)
    expect(moje(z).filter((x) => x.odoslane === undefined).map((x) => x.text)).toEqual(['štvrtý'])
    await server.sqlSchranky('odkazy', "DELETE FROM odkazy WHERE data = x'00'")
    // Zapamätaný súčet plnej schránky ruší server sám, keď maže; tu sme mazali jemu za chrbtom.
    await server.sqlSchranky('odkazy', "DELETE FROM pocitadla WHERE k = 'odkazy_plno'")
    await server.prerusSchranku('odkazy')
    await posun(7 * HODINA)
    z.jadro.synchronizacia.teraz()
    await kym(() => moje(z).every((x) => x.odoslane !== undefined), 'odoslanie po uvoľnení')
    await obnov(autor)
    expect(odLudi(autor).map((x) => x.text).sort()).toEqual(['druhý', 'prvý', 'štvrtý'])

    // Hodiny zariadenia, ktoré cúvli, čakanie nepredĺžia na mesiace.
    z.vypniSiet()
    await pockaj(z.jadro.odkazy.posli(chyba('piaty')))
    await pockaj(z.jadro.odkazy.zmaz(moje(z)[0]!.id))
    z.zapniSiet()
    await kym(() => z.stavSync.stav === 'synchronizovane', 'spojenie')
    await pockaj(z.jadro.odkazy.posli(chyba('šiesty')))
    await obnov(autor)
    expect(odLudi(autor).some((x) => x.text === 'piaty')).toBe(false)
  }, 90_000)

  test('O6 odíde presne ten text a tie údaje, ktoré človek videl', async () => {
    const [z, autor] = [await clovek('Mama'), await vlastnik()]
    const odkaz = chyba('Riadok 1\nRiadok „2“ 👩‍👧 Привет', 'Poznámkovník 0.1.0\nAndroid 16, Chrome 158')
    await pockaj(z.jadro.odkazy.posli(odkaz))
    await pockaj(z.jadro.odkazy.posli(chyba('bez údajov')))
    await obnov(autor)
    const [bez, s] = [odLudi(autor).find((x) => x.text === 'bez údajov')!, odLudi(autor).find((x) => x.text !== 'bez údajov')!]
    expect({ druh: s.druh, text: s.text, udaje: s.udaje }).toEqual(odkaz)
    expect(moje(z).find((x) => x.udaje !== undefined)).toMatchObject(odkaz)
    // Bez zapnutých údajov sa neposiela o zariadení nič.
    expect('udaje' in bez).toBe(false)
  })

  test('O7 bez kľúča v odkazy.json sa časť neponúka a nič sa neposiela', async () => {
    const z = await clovek('Mama', '')
    expect(z.jadro.odkazy.dostupne).toBe(false)
    expect(z.jadro.odkazy.autor).toBeUndefined()
    await expect(pockaj(z.jadro.odkazy.posli(chyba('nikam')))).rejects.toMatchObject({ kod: 'este_nie_je' })
    expect(siet.poziadavky).toEqual([])
    // Svoj kľúč si človek vie pozrieť aj vtedy; je vždy rovnaký a na každom zariadení účtu.
    expect(z.jadro.odkazy.klucAutora).toBe(kluceAutora(z.jadro.toto.ucet.koren).verejny)
    // Server odkazy odmieta aj tomu, kto by ich poslal bez aplikácie.
    const bez = await spustiSkusobnyServer()
    try {
      expect((await fetch(bez.url + cestaOdkazov('odkaz'), { method: 'POST', body: new Uint8Array(2_021).fill(1) })).status).toBe(404)
    } finally {
      await bez.zastav()
    }
  })

  test('len účet autora vidí odkazy; vybavené zmiznú zo servera a ostanú v jeho zariadení', async () => {
    const [z, autor] = [await clovek('Mama'), await vlastnik()]
    expect(z.jadro.odkazy.autor).toBeUndefined()
    for (const t of ['a', 'b', 'c']) await pockaj(z.jadro.odkazy.posli(chyba(t)))
    await obnov(autor)
    const idecko = (t: string): string => odLudi(autor).find((x) => x.text === t)!.id
    await pockaj(autor.jadro.odkazy.autor!.precitaj(idecko('a')))
    await pockaj(autor.jadro.odkazy.autor!.vybav(idecko('a')))
    await pockaj(autor.jadro.odkazy.autor!.zmaz([idecko('b')]))
    expect(await naServeri()).toBe(1)
    await autor.restart()
    await obnov(autor)
    expect(odLudi(autor).map((x) => [x.text, x.vybavene, x.precitane]).sort()).toEqual([['a', true, true], ['c', false, false]])
    // Bez internetu sa nič nepredstiera.
    autor.vypniSiet()
    await expect(pockaj(autor.jadro.odkazy.autor!.vybav(idecko('c')))).rejects.toMatchObject({ kod: 'offline' })
    expect(odLudi(autor).find((x) => x.text === 'c')!.vybavene).toBe(false)
  })

  test('nečitateľný balík zoznam nezhodí a autor ho vie zmazať', async () => {
    const [z, autor] = [await clovek('Mama'), await vlastnik()]
    await pockaj(z.jadro.odkazy.posli(chyba('dobrý')))
    await server.sqlSchranky('odkazy', `INSERT INTO odkazy VALUES('${'ab'.repeat(16)}', 5, randomblob(2000), NULL, 0, 9e15)`)
    await obnov(autor)
    await obnov(autor)
    expect(odLudi(autor).map((x) => x.text)).toEqual(['dobrý', undefined])
    await pockaj(autor.jadro.odkazy.autor!.zmaz(['ab'.repeat(16)]))
    await obnov(autor)
    expect(odLudi(autor).map((x) => x.text)).toEqual(['dobrý'])
    expect(await naServeri()).toBe(1)
  })

  test('odkaz z chybovej obrazovky odíde aj bez otvoreného jadra, alebo počká naň', async () => {
    const z = await clovek('Mama')
    await pockaj(z.jadro.zatvor())
    const moznosti = { server: server.url, autor: KLUC }
    const bez = await odkazyBezJadra(moznosti, { idb: z.idb, fetch: (url, m) => siet.fetch('Mama', url, m) })
    expect(bez.ulozi).toBe(true)
    expect(await bez.posli(chyba('spadlo to'))).toBe('odoslane')
    siet.vypni('Mama')
    expect(await bez.posli(chyba('a znova'))).toBe('caka')
    bez.zatvor()
    siet.zapni('Mama')
    await z.znova()
    await kym(() => moje(z).length === 2 && moje(z).every((x) => x.odoslane !== undefined), 'dokončenie jadrom')
    expect(await naServeri()).toBe(2)
    // Databáza sa nedá otvoriť: odkaz odíde aspoň z pamäte.
    const pokazena = { open: () => { throw new Error('pokazené') } } as unknown as IDBFactory
    const docasne = await odkazyBezJadra(moznosti, { idb: pokazena, fetch: (url, m) => siet.fetch('Mama', url, m) })
    expect(docasne.ulozi).toBe(false)
    expect(await docasne.posli(chyba('bez databázy'))).toBe('odoslane')
    docasne.zatvor()
    expect(await naServeri()).toBe(3)
  })
})

describe('obsah odkazu', () => {
  const koren = nahodne(32)
  const { pecat, verejny } = kluceAutora(koren)
  const autor = prijemcaOdkazov(verejny)!
  const id = '11'.repeat(16)
  const klucOdpovede = nahodne(32)

  test('aplikácii stačí prvá polovica kľúča a svoj účet podľa nej spozná len autor', async () => {
    const polovica = verejny.split('.')[0]!
    expect(polovica.length).toBeLessThan(verejny.length / 2)
    expect(prijemcaOdkazov(polovica)).toEqual(autor)
    expect(prijemcaOdkazov('')).toBeUndefined()
    for (const zle of ['abc', polovica.slice(1), `.${polovica}`, naB64(nahodne(64))]) expect(() => prijemcaOdkazov(zle), zle.slice(0, 10)).toThrow()
    expect(await jeUcetAutora(koren, autor)).toBe(true)
    expect(await jeUcetAutora(nahodne(32), autor)).toBe(false)
    expect(await jeUcetAutora(koren, undefined)).toBe(false)
  })

  test('odkaz otvorí len ten, kto má oba kľúče: na krivku aj na druhú ochranu', () => {
    const iny = kluceAutora(nahodne(32)).pecat
    const o = zapecatOdkaz(autor, id, { druh: 'doplnit', text: 'čokoľvek', klucOdpovede })
    expect(otvorOdkaz(pecat, id, o)).toMatchObject({ druh: 'doplnit', text: 'čokoľvek' })
    expect(otvorOdkaz({ kx: pecat.kx, kem: iny.kem }, id, o)).toBeUndefined()
    expect(otvorOdkaz({ kx: iny.kx, kem: pecat.kem }, id, o)).toBeUndefined()
    const cudzi: PrijemcaOdkazov = { kx: autor.kx, kem: prijemcaOdkazov(kluceAutora(nahodne(32)).verejny)!.kem }
    expect(otvorOdkaz(pecat, id, zapecatOdkaz(cudzi, id, { druh: 'doplnit', text: 'x', klucOdpovede }))).toBeUndefined()
  })

  test('najdlhší odkaz sa zmestí v každom písme a každý balík má pevnú veľkosť', () => {
    const velkosti = LIMITY_ODKAZOV.velkosti as readonly number[]
    for (const znak of ['a', 'ž', '漢', '"', '\\', '\n', '\ud800', '\u0001']) {
      for (const dlzka of [0, 1, 500, NAJDLHSI_ODKAZ]) {
        const [text, udaje] = [cistyText(znak.repeat(dlzka), NAJDLHSI_ODKAZ), cistyText(znak.repeat(NAJDLHSIE_UDAJE), NAJDLHSIE_UDAJE)]
        const o = zapecatOdkaz(autor, id, { druh: 'napad', text, udaje, klucOdpovede })
        expect(velkosti).toContain(o.length)
        expect(otvorOdkaz(pecat, id, o)).toEqual({ druh: 'napad', text, udaje, klucOdpovede })
        expect(velkosti).toContain(zapecatOdpoved(klucOdpovede, id, text).length)
      }
    }
  })

  test('skryté znaky a obrátený smer textu sa autorovi neukážu', () => {
    expect(cistyText('a\u202Eb\u0000c\u2066d\r\ne\tf', 100)).toBe('abcd\ne\tf')
    const zly = zapecatOdkaz(autor, id, { druh: 'chyba', text: 'x\u202Ey', klucOdpovede })
    expect(otvorOdkaz(pecat, id, zly)!.text).toBe('xy')
  })

  test('odpoveď sa neotvorí iným kľúčom, pri inom odkaze ani zmenená', () => {
    const o = zapecatOdpoved(klucOdpovede, id, 'áno')
    expect(otvorOdpoved(klucOdpovede, id, o)).toBe('áno')
    expect(otvorOdpoved(nahodne(32), id, o)).toBeUndefined()
    expect(otvorOdpoved(klucOdpovede, '22'.repeat(16), o)).toBeUndefined()
    const zla = spoj(o)
    zla[60]! ^= 1
    expect(otvorOdpoved(klucOdpovede, id, zla)).toBeUndefined()
    // Odkaz sa nedá vydávať za odpoveď.
    expect(otvorOdpoved(klucOdpovede, id, zapecatOdkaz(autor, id, { druh: 'napad', text: 'x', klucOdpovede }))).toBeUndefined()
  })
})
