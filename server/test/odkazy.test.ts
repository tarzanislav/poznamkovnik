// SPDX-License-Identifier: AGPL-3.0-only
// Odkazy autorovi (0005) proti skutočnému Workeru. Kľúč autora si testy nastavujú vlastný.
import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  type Bajty, cestaOdkazov, cestaZachrany, DEN, dekodujOdpovede, dekodujVyber, kodujOdkaz, kodujPoziadavku, kodujTajomstva, LIMITY_ODKAZOV,
  naHex, type PoziadavkaAutora, spoj, textPoziadavky, type UkonOdkazov, vstupIdOdkazu, zapisKlucaAutora,
} from '@poznamkovnik/protokol'
import { b, Kluc, nahodneId, prihlas, sha, Ucet, zaloz } from './klient'
import { Kluc2 } from './klient2'
import { spustiSkusobnyServer } from './skusobny'
import type { SkusobnyServer } from './skusobny-typy'

const novyKluc = (krivka = new Kluc()) => new Kluc2(krivka)
const krivka = new Kluc()
const kluc = novyKluc(krivka)
const kluceText = zapisKlucaAutora({ kx: b(randomBytes(32)), kem: b(randomBytes(1_184)) }, { krivka: krivka.pk, pq: kluc.pqPk })
const [MALY, STREDNY, VELKY] = LIMITY_ODKAZOV.velkosti

let server: SkusobnyServer
beforeAll(async () => {
  server = await spustiSkusobnyServer({ nastavenia: { ODKAZY_KLUC: kluceText } })
}, 30_000)
afterAll(() => server?.zastav())
beforeEach(async () => {
  await server.posunHodiny(0)
})

const posli = (ukon: UkonOdkazov, telo: Uint8Array = new Uint8Array(), hlavicky: Record<string, string> = {}, kam = server) =>
  fetch(kam.url + cestaOdkazov(ukon), { method: 'POST', body: telo as BodyInit, headers: hlavicky })
const bajty = async (o: Response): Promise<Bajty> => b(new Uint8Array(await o.arrayBuffer()))

function novyOdkaz(velkost: number = MALY) {
  const tajomstvo = b(randomBytes(32))
  return { tajomstvo, id: naHex(sha(vstupIdOdkazu(tajomstvo)).subarray(0, 16)), zapecatene: b(randomBytes(velkost)) }
}
type Odkaz = ReturnType<typeof novyOdkaz>
const odosli = async (o: Odkaz, hlavicky: Record<string, string> = {}) => (await posli('odkaz', kodujOdkaz(o), hlavicky)).status
const odpovede = async (...o: Odkaz[]) => dekodujOdpovede(await bajty(await posli('odpovede', kodujTajomstva(o.map((x) => x.tajomstvo)))), o.length)
const prevezmi = async (o: Odkaz) => (await posli('prevzate', kodujTajomstva([o.tajomstvo]))).status
const vyzva = async () => bajty(await posli('vyzva'))
const podpisana = async (p: PoziadavkaAutora, k = kluc, nonce?: Bajty) => {
  const n = nonce ?? (await vyzva())
  return kodujPoziadavku(n, p, k.podpis(textPoziadavky(n, p)))
}
const autor = async (p: PoziadavkaAutora, k = kluc) => posli('autor', await podpisana(p, k))
const vyber = async (...mam: string[]) => dekodujVyber(await bajty(await autor({ ukon: 'vyber', mam })))
const riadky = (stlpce = 'id') => server.sqlSchranky<Record<string, unknown>>('odkazy', `SELECT ${stlpce} FROM odkazy`)
const vycisti = async () => {
  await odpovede(novyOdkaz())
  await server.sqlSchranky('odkazy', 'DELETE FROM odkazy')
  await server.sqlSchranky('odkazy', "DELETE FROM pocitadla WHERE k = 'odkazy_plno'")
  // Súčet uložených drží objekt v pamäti; reštart ho prinúti spočítať znova.
  await server.prerusSchranku('odkazy')
}

describe('odkazy autorovi', () => {
  it('O1 (server) v úložisku je len zapečatený balík, Id a čas; tajomstvo ani adresa nie', async () => {
    const o = novyOdkaz(STREDNY)
    expect(await odosli(o, { 'x-skusobna-adresa': '192.0.2.77' })).toBe(204)
    await odpovede(o)
    expect(await riadky('*')).toEqual([
      { id: o.id, prislo: expect.any(Number), data: { hex: naHex(o.zapecatene) }, odpoved: null, odpovedane: 0, maze: expect.any(Number) },
    ])
    const vsetko = JSON.stringify([await riadky('*'), await server.sqlSchranky('odkazy', 'SELECT * FROM adresy'), await server.sqlSchranky('odkazy', 'SELECT * FROM pocitadla')])
    expect(vsetko).not.toContain(naHex(o.tajomstvo))
    expect(vsetko).not.toContain('192.0.2')
    expect((await vyber()).find((x) => x.id === o.id)?.zapecatene).toEqual(o.zapecatene)
    await vycisti()
  })

  it('O2 vybrať, odpovedať a zmazať vie len autor; cudzí podpis, zmena ani zopakovanie neprejdú', async () => {
    const o = novyOdkaz()
    await odosli(o)
    const odpoved = b(randomBytes(MALY))
    const poziadavky: PoziadavkaAutora[] = [{ ukon: 'vyber', mam: [] }, { ukon: 'odpovedz', id: o.id, zapecatene: odpoved }, { ukon: 'zmaz', ids: [o.id] }]
    const pred = await riadky('*')
    for (const p of poziadavky) {
      // Cudzí kľúč, aj keď jedna polovica podpisu je pravá: platiť musia obe.
      expect((await autor(p, novyKluc())).status, p.ukon).toBe(403)
      expect((await autor(p, novyKluc(krivka))).status, p.ukon).toBe(403)
      // Každý zmenený bajt vrátane výzvy a úkonu.
      const dobra = await podpisana(p)
      for (const i of [0, 1, 33, dobra.length - 3_374, dobra.length - 3_373, dobra.length - 3_310, dobra.length - 3_309, dobra.length - 1]) {
        const zla = b(dobra)
        zla[i]! ^= 1
        expect([400, 403], `${p.ukon} ${i}`).toContain((await posli('autor', zla)).status)
      }
      // Výzva, ktorú server nevydal, a výzva po uplynutí času.
      expect((await posli('autor', await podpisana(p, kluc, b(randomBytes(32))))).status, p.ukon).toBe(401)
      const stara = await podpisana(p)
      await server.posunHodiny(LIMITY_ODKAZOV.vyzvaPlati + 1_000)
      expect((await posli('autor', stara)).status, p.ukon).toBe(401)
      await server.posunHodiny(0)
    }
    expect(await riadky('*')).toEqual(pred)

    // Zachytená platná požiadavka druhý raz neprejde, hoci by mala čo urobiť.
    const zmaz = await podpisana({ ukon: 'zmaz', ids: [o.id] })
    expect((await posli('autor', zmaz)).status).toBe(204)
    expect(await odosli(o)).toBe(204)
    expect((await posli('autor', zmaz)).status).toBe(401)
    expect(await riadky()).toEqual([{ id: o.id }])
    expect((await autor({ ukon: 'zmaz', ids: [o.id] })).status).toBe(204)
    expect(await riadky()).toEqual([])
    expect((await autor({ ukon: 'odpovedz', id: o.id, zapecatene: odpoved })).status).toBe(404)
  })

  it('O3 (server) odpoveď vydá len za tajomstvo a zmaže ju až po potvrdení', async () => {
    const [o, iny] = [novyOdkaz(), novyOdkaz()]
    await odosli(o)
    await odosli(iny)
    expect(await odpovede(o, novyOdkaz())).toEqual(['caka', 'niet'])
    const [prva, druha] = [b(randomBytes(STREDNY)), b(randomBytes(MALY))]
    expect((await autor({ ukon: 'odpovedz', id: o.id, zapecatene: prva })).status).toBe(204)
    // Kým si ju človek neprevzal, autor ju môže opraviť.
    expect((await autor({ ukon: 'odpovedz', id: o.id, zapecatene: druha })).status).toBe(204)
    // Kto pozná len Id (napríklad zo servera), odpoveď nedostane.
    expect(await odpovede({ ...o, tajomstvo: b(new Uint8Array(32)) }, iny)).toEqual(['niet', 'caka'])
    // Výpadok pri prenose: bez potvrdenia príde znova.
    expect(await odpovede(o)).toEqual([druha])
    expect(await odpovede(o)).toEqual([druha])
    // Vybavený odkaz zmizne autorovi hneď, odpoveď na človeka počká.
    expect((await autor({ ukon: 'zmaz', ids: [o.id] })).status).toBe(204)
    expect((await vyber()).map((x) => x.id)).toEqual([iny.id])
    expect(await odpovede(o)).toEqual([druha])
    expect(await prevezmi({ ...o, tajomstvo: b(randomBytes(32)) })).toBe(204)
    expect(await odpovede(o)).toEqual([druha])
    expect(await prevezmi(o)).toBe(204)
    expect(await odpovede(o)).toEqual(['niet'])
    expect(await riadky()).toEqual([{ id: iny.id }])

    // Prevzatá odpoveď pri nevybavenom odkaze: odkaz ostane, druhá odpoveď sa odmietne.
    await autor({ ukon: 'odpovedz', id: iny.id, zapecatene: prva })
    await prevezmi(iny)
    expect((await vyber(iny.id))[0]).toEqual({ id: iny.id, prislo: expect.any(Number), odpovedane: true })
    expect((await autor({ ukon: 'odpovedz', id: iny.id, zapecatene: druha })).status).toBe(409)
    await vycisti()
  })

  it('odkaz sa zmaže 90 dní po prijatí a odpoveď 90 dní po napísaní', async () => {
    const [bez, so] = [novyOdkaz(), novyOdkaz()]
    await odosli(bez)
    await odosli(so)
    await server.posunHodiny(80 * DEN)
    await autor({ ukon: 'odpovedz', id: so.id, zapecatene: b(randomBytes(MALY)) })
    const nastaveny = await server.budikSchranky('odkazy')
    expect(Math.abs(nastaveny! - (Date.now() + 90 * DEN))).toBeLessThan(DEN)
    expect(await riadky()).toHaveLength(2)
    await server.posunHodiny(90 * DEN + 60_000)
    const dalsi = await server.budikSchranky('odkazy')
    expect(dalsi).not.toBeNull()
    expect(await riadky()).toEqual([{ id: so.id }])
    // Budík si sám nastavil ďalší termín.
    await server.posunHodiny(170 * DEN + 60_000)
    expect(Math.abs((await server.budikSchranky('odkazy'))! - (Date.now() + 170 * DEN))).toBeLessThan(DEN)
    expect(await riadky()).toEqual([])
  })

  it('zlý tvar, veľkosť, spôsob a pôvod odmietne skôr, než niečo zapíše', async () => {
    const o = novyOdkaz()
    const dobry = kodujOdkaz(o)
    expect((await posli('odkaz', dobry.subarray(0, 500))).status).toBe(400)
    expect((await posli('odkaz', spoj(dobry, new Uint8Array(1)))).status).toBe(400)
    // Balík inej než pevnej veľkosti by prezradil dĺžku textu.
    const kratsi = spoj(dobry.subarray(0, 17), Uint8Array.of(0, 0, 7, 207), dobry.subarray(21, 21 + MALY - 1))
    expect((await posli('odkaz', kratsi)).status).toBe(400)
    expect((await posli('odkaz', new Uint8Array(20_000))).status).toBe(413)
    expect((await posli('odpovede', new Uint8Array(1))).status).toBe(400)
    expect((await posli('odkaz', dobry, { origin: 'https://zly.example' })).status).toBe(403)
    for (const cesta of ['/o/', '/o/iny', '/o/odkaz/viac', '/o/toString']) expect((await fetch(server.url + cesta, { method: 'POST' })).status, cesta).toBe(404)
    expect((await fetch(server.url + cestaOdkazov('vyzva'))).status).toBe(405)
    const cors = await fetch(server.url + cestaOdkazov('odkaz'), { method: 'OPTIONS', headers: { origin: 'https://tauri.localhost' } })
    expect([cors.status, cors.headers.get('access-control-allow-origin'), cors.headers.get('access-control-allow-methods')]).toEqual([204, 'https://tauri.localhost', 'POST'])
    await odpovede(o)
    expect(await riadky()).toEqual([])
  })

  it('autor dostane veľa odkazov po dávkach a nič sa nestratí', async () => {
    await odpovede(novyOdkaz())
    // 200 odkazov po 13 kB je 2,6 MB, teda tri dávky.
    await server.sqlSchranky(
      'odkazy',
      `WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n WHERE x < 200)
       INSERT INTO odkazy SELECT printf('%032x', x), 1000 + x, randomblob(${VELKY}), NULL, 0, ${Date.now() + DEN} FROM n`,
    )
    const mam = new Set<string>()
    for (let kolo = 0; kolo < 3; kolo++) {
      const v = await vyber(...mam)
      expect(v).toHaveLength(200)
      for (const x of v) if (x.zapecatene) mam.add(x.id)
    }
    expect(mam.size).toBe(200)
    expect((await vyber(...mam)).some((x) => x.zapecatene)).toBe(false)
    await vycisti()
  }, 20_000)
})

describe('stropy odkazov', () => {
  it('O5 stropy platia a zahltenie odkazmi nezastaví synchronizáciu ani autora', async () => {
    // Účet, ktorý sa synchronizuje, je založený ešte pred zahltením.
    const u = new Ucet()
    const z = u.zariadenie()
    const { s } = await zaloz(server.url, z, u.sukromny)
    const { s: druhe } = await prihlas(server.url, u.zariadenie(), u.sukromny)

    // Z jednej adresy; zopakovaný odkaz sa neráta a inej adrese sa nič nestane.
    const adresa = { 'x-skusobna-adresa': '192.0.2.9' }
    const prvy = novyOdkaz()
    expect(await odosli(prvy, adresa)).toBe(204)
    for (let i = 0; i < 3; i++) expect(await odosli(prvy, adresa)).toBe(204)
    for (let i = 1; i < LIMITY_ODKAZOV.zAdresy; i++) expect(await odosli(novyOdkaz(), adresa)).toBe(204)
    const navyse = await posli('odkaz', kodujOdkaz(novyOdkaz()), adresa)
    expect(navyse.status).toBe(429)
    expect(Number(navyse.headers.get('retry-after'))).toBeGreaterThan(0)
    expect(await odosli(novyOdkaz())).toBe(204)
    expect(await riadky()).toHaveLength(LIMITY_ODKAZOV.zAdresy + 1)

    // Denný podiel zápisov: bez neho by schránku šlo celý deň plniť a vyprázdňovať.
    const pocitadlo = async () => (await server.sqlSchranky<{ hodnota: number }>('odkazy', "SELECT hodnota FROM pocitadla WHERE k = 'odkazy'"))[0]!.hodnota
    expect(await pocitadlo()).toBeGreaterThan(0)
    await server.sqlSchranky('odkazy', "UPDATE pocitadla SET hodnota = ? WHERE k = 'odkazy'", LIMITY_ODKAZOV.riadkovZaDen - 1)
    expect(await odosli(novyOdkaz())).toBe(503)
    expect(await pocitadlo()).toBeLessThanOrEqual(LIMITY_ODKAZOV.riadkovZaDen)
    await server.posunHodiny(DEN)
    expect(await odosli(novyOdkaz())).toBe(204)
    await server.posunHodiny(0)

    // Počet a objem.
    const napln = async (pocet: number, velkost: number) => {
      await server.sqlSchranky('odkazy', 'DELETE FROM odkazy')
      await server.sqlSchranky('odkazy', "DELETE FROM pocitadla WHERE k IN ('odkazy', 'odkazy_plno')")
      await server.sqlSchranky(
        'odkazy',
        `WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n WHERE x < ?)
         INSERT INTO odkazy SELECT printf('%032x', x), 1, randomblob(?), NULL, 0, ? FROM n`, pocet, velkost, Date.now() + DEN,
      )
      await server.prerusSchranku('odkazy')
    }
    await napln(LIMITY_ODKAZOV.pocet - 1, MALY)
    expect(await odosli(novyOdkaz())).toBe(204)
    expect(await odosli(novyOdkaz())).toBe(507)
    await napln(Math.floor(LIMITY_ODKAZOV.bajtov / VELKY), VELKY)
    expect(await odosli(novyOdkaz(VELKY))).toBe(507)
    expect(await odosli(novyOdkaz(MALY))).toBe(204)

    // Autor schránku uvoľní aj vtedy, keď je plná a podiel je minutý.
    await server.sqlSchranky('odkazy', "UPDATE pocitadla SET hodnota = ? WHERE k = 'odkazy'", LIMITY_ODKAZOV.riadkovZaDen)
    const uvolnit = (await vyber())[0]!.id
    expect((await autor({ ukon: 'odpovedz', id: uvolnit, zapecatene: b(randomBytes(MALY)) })).status).toBe(204)
    expect((await autor({ ukon: 'zmaz', ids: [uvolnit] })).status).toBe(204)
    expect(await odosli(novyOdkaz())).toBe(503)

    // Synchronizácia ide ďalej: nový účet, zmena aj záchranná záloha.
    const o = z.obalka(u.sukromny)
    await s.posliObalky(0, o)
    expect((await druhe.cakaj('nove')).obalky).toEqual([o])
    const novy = new Ucet()
    expect((await zaloz(server.url, novy.zariadenie(), novy.sukromny)).s).toBeDefined()
    expect((await fetch(server.url + cestaZachrany(nahodneId()))).status).toBe(404)
    // Odkazy do brány, ktorá stráži rozpočet synchronizácie, nezapísali nič.
    expect(await server.sqlSchranky('brana', "SELECT name FROM sqlite_master WHERE name = 'odkazy'")).toEqual([])
    expect(await server.sqlSchranky('brana', "SELECT k FROM pocitadla WHERE k = 'odkazy'")).toEqual([])
  }, 60_000)

  it('plná schránka sa po uspaní objektu neprepočítava, kým sa v nej niečo naozaj nezmení', async () => {
    await vycisti()
    await server.sqlSchranky('odkazy', "DELETE FROM pocitadla WHERE k = 'odkazy'")
    const cakajuci = novyOdkaz()
    expect(await odosli(cakajuci)).toBe(204)
    await server.sqlSchranky(
      'odkazy',
      `WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n WHERE x < ?)
       INSERT INTO odkazy SELECT printf('%032x', x), 1, randomblob(${MALY}), NULL, 0, ? FROM n`, LIMITY_ODKAZOV.pocet - 1, Date.now() + DEN,
    )
    await server.prerusSchranku('odkazy')
    expect(await odosli(novyOdkaz())).toBe(507)
    // Tabuľku vyprázdnime objektu za chrbtom. Keby ju po prebudení čítal celú, odkaz by prijal.
    await server.sqlSchranky('odkazy', 'DELETE FROM odkazy WHERE id != ?', cakajuci.id)
    await server.prerusSchranku('odkazy')
    expect(await odosli(novyOdkaz())).toBe(507)
    // Potvrdenie prevzatia vymysleného odkazu prepočet nevynúti.
    expect(await prevezmi(novyOdkaz())).toBe(204)
    expect(await odosli(novyOdkaz())).toBe(507)
    // Keď autor niečo zmaže, počíta sa znova.
    expect((await autor({ ukon: 'zmaz', ids: [cakajuci.id] })).status).toBe(204)
    expect(await odosli(novyOdkaz())).toBe(204)
    await vycisti()
  })

  it('výzvu autora nevytlačí dvesto cudzích', async () => {
    const moja = await vyzva()
    for (let i = 0; i < 200; i++) await posli('vyzva')
    const p: PoziadavkaAutora = { ukon: 'vyber', mam: [] }
    expect((await posli('autor', await podpisana(p, kluc, moja))).status).toBe(200)
  }, 30_000)
})

it('O7 (server) bez kľúča v odkazy.json server odkazy odmieta a objektu sa nedotkne', async () => {
  const bez = await spustiSkusobnyServer()
  try {
    for (const ukon of ['odkaz', 'odpovede', 'prevzate', 'vyzva', 'autor'] as const) {
      expect((await posli(ukon, ukon === 'odkaz' ? kodujOdkaz(novyOdkaz()) : new Uint8Array(1).fill(1), {}, bez)).status, ukon).toBe(ukon === 'vyzva' ? 413 : 404)
    }
    expect((await posli('vyzva', new Uint8Array(), {}, bez)).status).toBe(404)
    expect(await bez.sqlSchranky('odkazy', "SELECT name FROM sqlite_master WHERE name = 'odkazy'")).toEqual([])
  } finally {
    await bez.zastav()
  }
}, 30_000)
