// SPDX-License-Identifier: AGPL-3.0-only
//
// Upozornenia do zavretej aplikácie na serveri (0009 B2). Balíky sú tu náhodné bajty: server do nich nevidí a výrobu
// skúša jadro. Všetko odchádza do miestnej náhrady služby.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { randomBytes } from 'node:crypto'
import { BUDIKY, DLZKA_BALIKA_UPOZORNENIA, naB64, type SpravaKlienta, type ZmenaBudikov } from '@poznamkovnik/protokol'
import { b, chvilu, nahodneId, prihlas, Rodina, sha, Spojenie, Ucet, type Zariadenie, zaloz } from './klient'
import { BUDIK_ZVONI_NACAS, spustiSkusobnuSluzbu, spustiSkusobnyServer } from './skusobny'
import type { SkusobnaSluzba, SkusobnyServer } from './skusobny-typy'

const [MINUTA, HODINA, DEN] = [60_000, 3_600_000, 86_400_000]
let sluzba: SkusobnaSluzba
let server: SkusobnyServer
beforeAll(async () => {
  sluzba = await spustiSkusobnuSluzbu()
  server = await spustiSkusobnyServer({ nastavenia: { UPOZORNENIA: 'zapnute', SKUSOBNA_SLUZBA: sluzba.url } })
}, 30_000)
afterAll(async () => {
  await server?.zastav()
  await sluzba?.zavri()
})
beforeEach(async () => {
  sluzba.odpovedaj(() => 201)
  await server.posunHodiny(0)
})

const listok = () => `${'a'.repeat(36)}.${naB64(b(randomBytes(110)))}.${naB64(b(randomBytes(64)))}`
const noveIdBudika = () => randomBytes(8).toString('hex')
const novaAdresa = (hostitel = 'web.push.apple.com') => `https://${hostitel}/${naB64(b(randomBytes(30)))}`

/** Odber jedného zariadenia a správy, ktoré s ním robí klient. */
class Odber {
  adresa = novaAdresa()
  readonly kluc = b(randomBytes(65))
  constructor(readonly z: Zariadenie) {}
  get odtlacok(): string {
    return Buffer.from(sha(new TextEncoder().encode(this.adresa)).subarray(0, 8)).toString('hex')
  }
  zmena(kedy: readonly number[], ostavaju: readonly string[] = []): ZmenaBudikov {
    return { zariadenie: this.z.id, adresa: this.adresa, kluc: this.kluc, ostavaju, nove: kedy.map((k) => ({ id: noveIdBudika(), kedy: k, listok: listok() })) }
  }
}
const sprava = (...zoznamy: ZmenaBudikov[]): Extract<SpravaKlienta, { typ: 'budiky' }> =>
  ({ typ: 'budiky', zoznamy, upozornenia: zoznamy.flatMap((z) => z.nove.map(() => b(randomBytes(DLZKA_BALIKA_UPOZORNENIA)))) })

async function novyUcet(kde = server) {
  const ucet = new Ucet()
  const z = ucet.zariadenie()
  const { s } = await zaloz(kde.url, z, ucet.sukromny)
  return { ucet, z, s, p: ucet.sukromny, o: new Odber(z) }
}
/** Posledný ohlásený stav; staršie správy sa zahodia. */
async function mam(s: Spojenie) {
  await s.daj(0)
  const m = s.prijate.filter((x) => x.typ === 'budiky_mam').at(-1)
  s.prijate.splice(0)
  return m?.typ === 'budiky_mam' ? m : undefined
}
const chybaNaBudiky = async (s: Spojenie, co: SpravaKlienta) => {
  s.prijate.splice(0)
  s.posli(co)
  await s.daj(0)
  const ch = s.prijate.find((x) => x.typ === 'chyba')
  s.prijate.splice(0)
  return ch?.typ === 'chyba' ? `${ch.na}:${ch.kod}` : undefined
}
const ulozene = async (p: string) => String((await server.sql<{ v: string }>(p, "SELECT v FROM meta WHERE k = 'budiky'"))[0]?.v ?? '')
const presne = (adresa: string) => sluzba.prijate.filter((x) => x.adresa === adresa)
const pockaj = async (co: () => boolean | Promise<boolean>) => {
  for (let i = 0; i < 250 && !(await co()); i++) await chvilu(20)
  expect(await co()).toBe(true)
}

describe('budíky', () => {
  it.runIf(BUDIK_ZVONI_NACAS)('V23 uloží, potvrdí všetkým zariadeniam a v pravý čas odovzdá službe presne to, čo dostal', async () => {
    const { ucet, z, s, p, o } = await novyUcet()
    expect(await mam(s)).toEqual({ typ: 'budiky_mam', zapisov: 0, zariadenia: [] })
    const druhe = ucet.zariadenie()
    const { s: t } = await prihlas(server.url, druhe, p)
    const kedy = Date.now() + 1_500
    const zmena = o.zmena([kedy, kedy + DEN])
    const co = sprava(zmena)
    s.posli(co)
    const stav = { zariadenie: z.id, odtlacok: o.odtlacok, zruseny: false, dnes: 0, budiky: zmena.nove.map((n) => n.id) }
    expect(await mam(s)).toEqual({ typ: 'budiky_mam', zapisov: 1, zariadenia: [stav] })
    expect(await mam(t)).toEqual({ typ: 'budiky_mam', zapisov: 1, zariadenia: [stav] })
    expect(presne(o.adresa)).toEqual([])
    // Budík zvoní sám, aj keď objekt medzitým zaspí a nikto nie je pripojený.
    await s.zavri()
    await t.zavri()
    await pockaj(() => presne(o.adresa).length === 1)
    expect(Date.now()).toBeGreaterThanOrEqual(kedy)
    const [doslo] = presne(o.adresa)
    expect(doslo!.balik).toEqual(new Uint8Array(co.upozornenia[0]!))
    expect(doslo!.metoda).toBe('POST')
    expect(doslo!.hlavicky).toMatchObject({
      authorization: `vapid t=${zmena.nove[0]!.listok}, k=${naB64(o.kluc)}`, 'content-encoding': 'aes128gcm', urgency: 'high', 'content-length': '1126',
    })
    expect(Number(doslo!.hlavicky['ttl'])).toBeGreaterThan(11 * 3600)
    // Služba nedostane nič, čo by hovorilo o účte alebo priestore; `cf-worker` pridáva Cloudflare a je v ňom meno servera.
    expect(Object.keys(doslo!.hlavicky).sort()).toEqual(['authorization', 'cf-worker', 'content-encoding', 'content-length', 'content-type', 'ttl', 'urgency'])
    const { s: znova } = await prihlas(server.url, z, p)
    expect(await mam(znova)).toEqual({ typ: 'budiky_mam', zapisov: 1, zariadenia: [{ ...stav, dnes: 1, budiky: [zmena.nove[1]!.id] }] })
    // Po odpovedi služby smie objekt hneď zaspať; čo beží naprázdno, míňa bezplatný plán.
    const od = Date.now()
    await server.uspi(p)
    expect(Date.now() - od).toBeLessThan(2_000)
    // Druhé zvonenie to isté neodovzdá.
    await server.budik(p)
    expect(presne(o.adresa)).toHaveLength(1)
  })

  it('V23 zmena platí celá: čo v nej neostáva, neprejde, a nová adresa začína prázdna', async () => {
    const { s, o, p, z } = await novyUcet()
    const cas = Date.now() + HODINA
    const prva = o.zmena([cas, cas + 1, cas + 2])
    s.posli(sprava(prva))
    const [a, bb, c] = prva.nove.map((n) => n.id) as [string, string, string]
    const druha = o.zmena([cas + 3], [a, c, 'ff'.repeat(8)])
    s.posli(sprava(druha))
    expect((await mam(s))!.zariadenia[0]!.budiky).toEqual([a, c, druha.nove[0]!.id])
    expect(await ulozene(p)).not.toContain(bb)
    // Tá istá správa druhý raz (potvrdenie sa stratilo) nič nepokazí ani nezapíše.
    const { zapisane } = await server.stav()
    s.posli(sprava(o.zmena([], [a, c, druha.nove[0]!.id])))
    expect(await mam(s)).toMatchObject({ zapisov: 2 })
    expect((await server.stav()).zapisane).toBe(zapisane)
    const stara = o.adresa
    o.adresa = novaAdresa('fcm.googleapis.com')
    s.posli(sprava(o.zmena([cas], [a])))
    expect((await mam(s))!.zariadenia).toMatchObject([{ odtlacok: o.odtlacok, budiky: [expect.any(String)] }])
    expect(await ulozene(p)).not.toContain(stara)
    s.posli({ typ: 'budiky', zoznamy: [{ zariadenie: z.id, adresa: null, kluc: null, ostavaju: [], nove: [] }], upozornenia: [] })
    expect(await mam(s)).toMatchObject({ zariadenia: [] })
    expect(await ulozene(p)).not.toContain(o.adresa)
  })

  it('V24 stropy: počet, deň, dopredu, zariadenia, zápisy; nad strop sa neuloží nič', async () => {
    const { ucet, s, o, p } = await novyUcet()
    const cas = Date.now()
    const poDnoch = (pocet: number, zaDen: number) => Array.from({ length: pocet }, (_, i) => cas + DEN * (1 + Math.floor(i / zaDen)) + i)
    expect(await chybaNaBudiky(s, sprava(o.zmena([cas + BUDIKY.dopredu + 2 * HODINA])))).toBe('budiky:nespravne')
    expect(await chybaNaBudiky(s, sprava(o.zmena([cas - 2 * HODINA])))).toBe('budiky:nespravne')
    expect(await chybaNaBudiky(s, sprava(o.zmena(Array.from({ length: BUDIKY.zaDen + 1 }, (_, i) => (Math.floor(cas / DEN) + 3) * DEN + i))))).toBe('budiky:plny')
    // Cudzia adresa; neznáme zariadenie sa len preskočí.
    expect(await chybaNaBudiky(s, sprava({ ...o.zmena([]), adresa: 'https://fcm.googleapis.com@zly.example/' }))).toBe('budiky:nespravne')
    expect(await chybaNaBudiky(s, sprava({ ...o.zmena([cas + HODINA]), zariadenie: nahodneId() }))).toBeUndefined()
    const dva = o.zmena([cas + HODINA])
    expect(await chybaNaBudiky(s, sprava({ ...dva, nove: [dva.nove[0]!, dva.nove[0]!] }))).toBe('budiky:nespravne')
    expect(await ulozene(p)).toBe('')

    const plny = o.zmena(poDnoch(BUDIKY.naZariadenie, 10))
    s.posli(sprava(plny))
    expect((await mam(s))!.zariadenia[0]!.budiky).toHaveLength(BUDIKY.naZariadenie)
    expect(await chybaNaBudiky(s, sprava(o.zmena([cas + 20 * DEN], plny.nove.map((n) => n.id))))).toBe('budiky:plny')

    // Šieste zariadenie s budíkmi už nie; po odhlásení niektorého áno.
    const ine: Odber[] = []
    for (let i = 0; i < BUDIKY.zariadeni; i++) {
      const z = ucet.zariadenie()
      await (await prihlas(server.url, z, p)).s.zavri()
      ine.push(new Odber(z))
    }
    for (const x of ine.slice(1)) s.posli(sprava(x.zmena([cas + DEN])))
    expect((await mam(s))!.zariadenia).toHaveLength(BUDIKY.zariadeni)
    expect(await chybaNaBudiky(s, sprava(ine[0]!.zmena([cas + DEN])))).toBe('budiky:plny')
    const zrus = { zariadenie: ine[1]!.z.id, adresa: null, kluc: null, ostavaju: [], nove: [] }
    s.posli(sprava(zrus, ine[0]!.zmena([cas + DEN])))
    expect((await mam(s))!.zariadenia.map((x) => x.zariadenie)).toContain(ine[0]!.z.id)

    // Denný počet zmien celého účtu; odhlásiť sa dá aj nad ním a o polnoci začne znova.
    const { zapisov } = (await mam(s)) ?? { zapisov: 6 }
    for (let i = zapisov; i < BUDIKY.zapisovZaDen; i++) s.posli(sprava(ine[0]!.zmena([cas + DEN])))
    await s.daj(0)
    s.posli(sprava(ine[0]!.zmena([cas + DEN])))
    const ch = await s.chyba()
    expect(ch).toMatchObject({ na: 'budiky', kod: 'preplnene', skus_po: (Math.floor(Date.now() / DEN) + 1) * DEN })
    s.posli(sprava({ ...zrus, zariadenie: ine[0]!.z.id }))
    expect((await mam(s))!.zariadenia.map((x) => x.zariadenie)).not.toContain(ine[0]!.z.id)
    await server.posunHodiny(DEN)
    s.posli(sprava(ine[0]!.zmena([cas + 2 * DEN])))
    expect(await mam(s)).toMatchObject({ zapisov: 1 })
  }, 30_000)

  it('V24 najviac 20 doručení za deň a nové zoznamy to neobídu', async () => {
    const { s, o, p } = await novyUcet()
    // Poludnie UTC, aby sa všetko stalo v jeden deň.
    const den = (Math.floor(Date.now() / DEN) + 1) * DEN + DEN / 2
    await server.posunHodiny(den - Date.now())
    s.posli(sprava(o.zmena(Array.from({ length: BUDIKY.zaDen - 1 }, () => den + MINUTA))))
    await s.daj(0)
    await server.posunHodiny(den + 2 * MINUTA - Date.now())
    await server.budik(p)
    expect(presne(o.adresa)).toHaveLength(BUDIKY.zaDen - 1)
    expect(await mam(s)).toMatchObject({ zariadenia: [{ dnes: BUDIKY.zaDen - 1, budiky: [] }] })
    expect(await chybaNaBudiky(s, sprava(o.zmena([den + HODINA, den + HODINA])))).toBe('budiky:plny')
    // Ani s novou adresou.
    o.adresa = novaAdresa()
    expect(await chybaNaBudiky(s, sprava(o.zmena([den + HODINA, den + HODINA])))).toBe('budiky:plny')
    s.posli(sprava(o.zmena([den + HODINA, den + DEN])))
    expect(await mam(s)).toMatchObject({ zariadenia: [{ dnes: BUDIKY.zaDen - 1, budiky: [expect.any(String), expect.any(String)] }] })
  })

  it('V24 ani odhlásenie zariadenia denný počet doručení nevynuluje: účet ich má za deň najviac 100', async () => {
    const { s, o, p } = await novyUcet()
    const den = (Math.floor(Date.now() / DEN) + 1) * DEN + DEN / 2
    const najviac = BUDIKY.zaDen * BUDIKY.zariadeni
    let odmietnute: string | undefined
    for (let kolo = 0; kolo < 7; kolo++) {
      const cas = den + kolo * 10 * MINUTA
      await server.posunHodiny(cas - Date.now())
      odmietnute = await chybaNaBudiky(s, sprava(o.zmena(Array.from({ length: BUDIKY.zaDen }, () => cas + MINUTA))))
      await server.posunHodiny(cas + 2 * MINUTA - Date.now())
      await server.budik(p)
      s.posli(sprava({ zariadenie: o.z.id, adresa: null, kluc: null, ostavaju: [], nove: [] }))
      await s.daj(0)
    }
    expect(presne(o.adresa)).toHaveLength(najviac)
    expect(odmietnute).toBe('budiky:preplnene')
    // Na zajtra sa zoznam nahrať dá a ďalší deň sa počíta znova.
    s.prijate.splice(0)
    s.posli(sprava(o.zmena([den + DEN])))
    expect(await mam(s)).toMatchObject({ zariadenia: [{ budiky: [expect.any(String)] }] })
    await server.posunHodiny(den + DEN + 1 - Date.now())
    await server.budik(p)
    expect(presne(o.adresa)).toHaveLength(najviac + 1)
    // Tesne po polnoci sa nedá schovať za včerajší čas.
    const u = await novyUcet()
    const polnoc = den + DEN + DEN / 2
    await server.posunHodiny(polnoc + MINUTA - Date.now())
    for (let i = 0; i < 2; i++) {
      u.s.posli(sprava(u.o.zmena(Array.from({ length: BUDIKY.zaDen }, () => polnoc - MINUTA))))
      await u.s.daj(0)
      await server.budik(u.p)
    }
    expect(presne(u.o.adresa)).toHaveLength(BUDIKY.zaDen)
  }, 30_000)

  it('V24 zoznam neznámeho, odpojeného a zrušeného zariadenia sa preskočí, ostatné platia', async () => {
    const { ucet, s, o, p } = await novyUcet()
    const [odpojene, zrusene, nezname] = [new Odber(ucet.zariadenie()), new Odber(ucet.zariadenie()), new Odber(ucet.zariadenie())]
    for (const x of [odpojene, zrusene]) await (await prihlas(server.url, x.z, p)).s.zavri()
    const cas = Date.now()
    s.posli(sprava(zrusene.zmena([cas + HODINA])))
    await s.daj(0)
    sluzba.odpovedaj((a) => (a === zrusene.adresa ? 410 : 201))
    await server.posunHodiny(HODINA + 1)
    await server.budik(p)
    s.posli({ typ: 'zablokuj', vyrok: ucet.vyrokZablokuj(odpojene.z.id) })
    await mam(s)
    const moja = o.zmena([cas + DEN, cas + 2 * DEN])
    const co = sprava(odpojene.zmena([cas + DEN]), nezname.zmena([cas + DEN, cas + DEN + 1]), zrusene.zmena([cas + DEN]), moja)
    s.posli(co)
    expect((await mam(s))!.zariadenia).toEqual([
      expect.objectContaining({ zariadenie: zrusene.z.id, zruseny: true, budiky: [] }),
      expect.objectContaining({ zariadenie: o.z.id, zruseny: false, budiky: moja.nove.map((n) => n.id) }),
    ])
    // Každé upozornenie má svoj balík, nie balík z preskočeného zoznamu.
    await server.posunHodiny(DEN + 1)
    await server.budik(p)
    expect(presne(o.adresa).map((x) => x.balik)).toEqual([new Uint8Array(co.upozornenia[4]!)])
    expect(presne(odpojene.adresa)).toEqual([])
    expect(presne(nezname.adresa)).toEqual([])
  })

  it('V24 budíky má len súkromný priestor vlastného účtu a rátajú sa do jeho denného podielu', async () => {
    const [H, D] = [new Ucet(), new Ucet()]
    const r = new Rodina(H)
    const zh = H.zariadenie()
    const { s: sh } = await zaloz(server.url, zh, r.id, r.retaz)
    expect(await mam(sh)).toBeUndefined()
    expect(await chybaNaBudiky(sh, sprava(new Odber(zh).zmena([Date.now() + HODINA])))).toBe('budiky:bez_prava')
    expect(D.sukromny).not.toBe(H.sukromny)

    const { s, o, p } = await novyUcet()
    // Nový účet smie dnes 1 000 riadkov.
    const obalky = Array.from({ length: 100 }, () => o.z.obalka(p, { velkost: 40 }))
    for (let i = 0; i < 10; i++) {
      await s.posliObalky(0, ...obalky)
      await server.posunHodiny(60_000 * (i + 1))
    }
    expect(await chybaNaBudiky(s, sprava(o.zmena([Date.now() + 2 * HODINA])))).toBe('budiky:preplnene')

    // A naopak: čo stáli budíky, z toho istého podielu ubudne.
    await server.posunHodiny(0)
    const u = await novyUcet()
    u.s.posli(sprava(u.o.zmena([Date.now() + 2 * HODINA])))
    await u.s.daj(0)
    await server.sql(u.p, "UPDATE meta SET v = json_set(v, '$.riadkov', 1000) WHERE k = 'budiky'")
    await server.prerus(u.p)
    const { s: znova } = await prihlas(server.url, u.z, u.p)
    expect(await chybaNaBudiky(znova, sprava(u.o.zmena([Date.now() + 3 * HODINA])))).toBe('budiky:preplnene')
  }, 30_000)

  it('V25 výpadok služby: ešte o minútu a o päť, potom dosť; iný budík tým nemešká', async () => {
    const { s, o, p } = await novyUcet()
    const cas = Date.now()
    const zmena = o.zmena([cas + HODINA, cas + HODINA + 2 * MINUTA])
    s.posli(sprava(zmena))
    await s.daj(0)
    const po = async (minut: number) => {
      await server.posunHodiny(HODINA + minut * MINUTA + 1_000 - (Date.now() - cas))
      await server.budik(p)
      return presne(o.adresa).length
    }
    sluzba.odpovedaj(() => 503)
    expect(await po(0)).toBe(1)
    expect(await po(0.5)).toBe(1)
    expect(await po(1.1)).toBe(2)
    sluzba.odpovedaj(() => 429)
    expect(await po(2.1)).toBe(3) // druhý budík v svojom čase
    sluzba.odpovedaj(() => 201)
    expect(await po(3.2)).toBe(4) // druhý po minúte prešiel
    sluzba.odpovedaj(() => 500)
    expect(await po(6.2)).toBe(5) // prvý po piatich minútach, posledný raz
    expect(await po(30)).toBe(5)
    expect(await mam(s)).toMatchObject({ zariadenia: [{ dnes: 2, zruseny: false, budiky: [] }] })
    expect(await ulozene(p)).not.toContain(zmena.nove[0]!.listok)
  })

  it('V25 presmerovanie sa nenasleduje a nezmysel od služby nič nezruší', async () => {
    const { s, o, p } = await novyUcet()
    const cas = Date.now()
    s.posli(sprava(o.zmena([cas + HODINA])))
    sluzba.odpovedaj(() => 307)
    await s.daj(0)
    await server.posunHodiny(HODINA + 1)
    await server.budik(p)
    expect(presne(o.adresa)).toHaveLength(1)
    expect(sluzba.prijate.some((x) => x.adresa === '')).toBe(false)
    expect(await mam(s)).toMatchObject({ zariadenia: [{ zruseny: false, budiky: [] }] })
  })

  it('V25 404 a 410: odber aj zoznam zmiznú, zariadenie sa to dozvie a s tou istou adresou sa nevráti', async () => {
    for (const stav of [404, 410, 403]) {
      await server.posunHodiny(0)
      const { ucet, z, s, o, p } = await novyUcet()
      const druhe = new Odber(ucet.zariadenie())
      await (await prihlas(server.url, druhe.z, p)).s.zavri()
      const cas = Date.now()
      s.posli(sprava(o.zmena([cas + HODINA, cas + DEN]), druhe.zmena([cas + DEN])))
      sluzba.odpovedaj((a) => (a === o.adresa ? stav : 201))
      await s.daj(0)
      await server.posunHodiny(HODINA + 1)
      await server.budik(p)
      expect(await mam(s)).toMatchObject({ zariadenia: [{ zariadenie: z.id, odtlacok: o.odtlacok, zruseny: true, budiky: [] }, { zruseny: false, budiky: [expect.any(String)] }] })
      expect(await ulozene(p)).not.toContain(o.adresa)
      s.posli(sprava(o.zmena([cas + DEN])))
      expect(await mam(s)).toMatchObject({ zariadenia: [{ zruseny: true, budiky: [] }, {}] })
      o.adresa = novaAdresa()
      s.posli(sprava(o.zmena([cas + DEN])))
      expect(await mam(s)).toMatchObject({ zariadenia: [{ zruseny: false, odtlacok: o.odtlacok }, {}] })
    }
  })

  it.runIf(BUDIK_ZVONI_NACAS)('V25 pretrhnutá reťaz budíkov sa pri prihlásení obnoví; pád uprostred doručovania upozornenie nestratí', async () => {
    const { z, s, o, p } = await novyUcet()
    const zmena = o.zmena([Date.now() + 2_000])
    s.posli(sprava(zmena))
    await s.daj(0)
    // Budík sa v Cloudflare stratil a objekt o tom nevie.
    await server.sql(p, 'SELECT 1')
    await server.zrusBudik(p)
    await server.uspi(p)
    await chvilu(2_200)
    expect(presne(o.adresa)).toEqual([])
    await prihlas(server.url, z, p)
    await pockaj(() => presne(o.adresa).length === 1)

    // Objekt skončí, kým čaká na službu: poistka je nastavená skôr, než ju zavolal.
    sluzba.odpovedaj(() => 'mlci')
    const { s: t, o: o2, p: p2 } = await novyUcet()
    t.posli(sprava(o2.zmena([Date.now() - 1])))
    await pockaj(() => presne(o2.adresa).length === 1)
    await server.prerus(p2)
    expect(await ulozene(p2)).toContain(o2.adresa)
    sluzba.odpovedaj(() => 201)
    await server.posunHodiny(MINUTA)
    expect(Math.abs((await server.budik(p2))! - Date.now() - MINUTA)).toBeLessThan(10_000)
    expect(presne(o2.adresa)).toHaveLength(2)
  })

  it('V25 vyčerpaný denný limit budík nezhodí a pomalá služba nezdrží synchronizáciu', async () => {
    const { s, o, p } = await novyUcet()
    s.posli(sprava(o.zmena([Date.now() + HODINA])))
    await s.daj(0)
    await server.posunHodiny(HODINA + 1)
    await server.dennyLimit(true)
    await server.budik(p)
    await server.dennyLimit(false)
    // Upozornenie odišlo, zapísať sa to nedalo; po polnoci sa pokračuje.
    expect(presne(o.adresa)).toHaveLength(1)
    await server.posunHodiny(HODINA + MINUTA)
    await server.budik(p)
    expect(await mam(s)).toMatchObject({ zariadenia: [{ budiky: [] }] })

    sluzba.odpovedaj(() => 'mlci')
    s.posli(sprava(o.zmena([Date.now() + HODINA + 2_000])))
    await s.daj(0)
    await server.posunHodiny(HODINA + 3 * MINUTA)
    const doteraz = presne(o.adresa).length
    const budik = server.budik(p)
    await chvilu(300)
    // Čo sa práve odovzdáva, ďalšie zvonenie neodovzdá druhý raz.
    await server.budik(p)
    const od = Date.now()
    expect((await s.posliObalky(0, o.z.obalka(p))).vysledky).toHaveLength(1)
    expect(Date.now() - od).toBeLessThan(2_000)
    await budik
    expect(presne(o.adresa)).toHaveLength(doteraz + 1)
  }, 30_000)

  it.runIf(BUDIK_ZVONI_NACAS)('V25 upozornenie na adresu, ktorú server už nepozná, sa zahodí a budík sa netočí dookola', async () => {
    const { s, o, p, z } = await novyUcet()
    s.posli(sprava(o.zmena([Date.now() + 1_000])))
    await s.daj(0)
    // Ako po vydaní, ktoré zo zoznamu služieb jedného hostiteľa vyradí. Ďalej ide skutočný čas, aby budík zvonil sám.
    await server.sql(p, "UPDATE meta SET v = replace(v, 'web.push.apple.com', 'stara-sluzba.example') WHERE k = 'budiky'")
    await server.prerus(p)
    const { budiky } = await server.stav()
    await chvilu(2_500)
    expect((await server.stav()).budiky - budiky).toBe(1)
    expect(sluzba.prijate.some((x) => x.adresa.includes('stara-sluzba'))).toBe(false)
    expect(await ulozene(p)).not.toContain('stara-sluzba')
    // Zariadenie sa dozvie, že odber neplatí, a vypýta si nový.
    const { s: znova } = await prihlas(server.url, z, p)
    expect(await mam(znova)).toMatchObject({ zariadenia: [{ zariadenie: z.id, zruseny: true, budiky: [] }] })
  })

  it('V25 kým služba neodpovedá a niet čo odovzdať, ďalšie zvonenie je najskôr o minútu', async () => {
    const { s, o, p } = await novyUcet()
    sluzba.odpovedaj(() => 'mlci')
    const cas = Date.now()
    // Druhý čas nezaniká s prvým: bez neho by zvonenie posunula poistka.
    s.posli(sprava(o.zmena([cas + HODINA, cas + DEN])))
    await s.daj(0)
    await server.posunHodiny(HODINA + 1)
    const prve = server.budik(p)
    await chvilu(300)
    await server.budik(p)
    expect(await server.budik(p)).toBeGreaterThanOrEqual(cas + HODINA + MINUTA)
    expect(presne(o.adresa)).toHaveLength(1)
    await prve
  }, 30_000)

  it('V26 odpojené zariadenie, zmazaný účet, vypnuté doručovanie a 60 dní ticha po sebe nenechajú adresu', async () => {
    const { ucet, s, o, p } = await novyUcet()
    const druhe = new Odber(ucet.zariadenie())
    await (await prihlas(server.url, druhe.z, p)).s.zavri()
    const cas = Date.now()
    s.posli(sprava(o.zmena([cas + DEN]), druhe.zmena([cas + DEN])))
    expect((await mam(s))!.zariadenia).toHaveLength(2)
    s.posli({ typ: 'zablokuj', vyrok: ucet.vyrokZablokuj(druhe.z.id) })
    expect((await mam(s))!.zariadenia.map((x) => x.zariadenie)).toEqual([o.z.id])
    expect(await ulozene(p)).not.toContain(druhe.adresa)
    s.posli(sprava(druhe.zmena([cas + DEN])))
    expect((await mam(s))!.zariadenia.map((x) => x.zariadenie)).toEqual([o.z.id])
    expect(await ulozene(p)).not.toContain(druhe.adresa)

    // Všetko doručené a 60 dní sa nikto nepripojil.
    await server.posunHodiny(DEN + 1)
    await server.budik(p)
    expect(await ulozene(p)).toContain(o.adresa)
    await server.posunHodiny(59 * DEN)
    await server.budik(p)
    expect(await ulozene(p)).toContain(o.adresa)
    await server.posunHodiny(61 * DEN)
    await server.budik(p)
    expect(await ulozene(p)).toBe('')

    const u = await novyUcet()
    u.s.posli(sprava(u.o.zmena([Date.now() + 62 * DEN])))
    expect((await mam(u.s))!.zariadenia).toHaveLength(1)
    u.s.posli({ typ: 'zmaz_priestor', vyrok: u.ucet.vyrokZmaz(u.p) })
    await u.s.zatvorene
    expect(await server.sql(u.p, 'SELECT k FROM meta')).toEqual([{ k: 'vyrok' }])
    await server.budik(u.p)
    expect(presne(u.o.adresa)).toEqual([])
  })

  it('V26 vypínač: vypnutý server nič neohlási, neprijme ani nedoručí a čo mal, zahodí', async () => {
    const vypnuty = await spustiSkusobnyServer({ nastavenia: { SKUSOBNA_SLUZBA: sluzba.url } })
    try {
      const { s, o, p } = await novyUcet(vypnuty)
      expect(await mam(s)).toBeUndefined()
      expect(await chybaNaBudiky(s, sprava(o.zmena([Date.now() + HODINA])))).toBe('budiky:bez_prava')
      // Zoznam z čias, keď bolo doručovanie zapnuté.
      const stav = { den: 0, zapisov: 0, riadkov: 3, zmazat: null, zariadenia: { [o.z.id]: { odtlacok: o.odtlacok, odber: { adresa: o.adresa, kluc: naB64(o.kluc) }, dnes: 0, budiky: [{ id: noveIdBudika(), kedy: Date.now(), listok: listok(), balik: naB64(b(randomBytes(1126))) }] } } }
      await vypnuty.sql(p, "INSERT INTO meta(k, v) VALUES('budiky', ?)", JSON.stringify(stav))
      await vypnuty.uspi(p)
      await vypnuty.budik(p)
      expect(presne(o.adresa)).toEqual([])
      expect(await vypnuty.sql(p, "SELECT k FROM meta WHERE k = 'budiky'")).toEqual([])
    } finally {
      await vypnuty.zastav()
    }
  }, 30_000)

  it('V27 upozornenie a trvalé zmazanie sa o budík delia a jedno druhému neprekáža', async () => {
    const { s, o, p } = await novyUcet()
    const cas = Date.now()
    const dok = nahodneId()
    s.posli(sprava(o.zmena([cas + HODINA, cas + 3 * DEN])))
    await s.posliObalky(0, o.z.obalka(p, { dok }), o.z.obalka(p, { dok, druh: 3 }))
    const zmazane = async () => (await server.sql(p, 'SELECT hotovo FROM nahrobky'))[0]
    await server.uspi(p)
    for (const [po, dorucene] of [[HODINA + 1, 1], [3 * DEN + 1, 2]] as const) {
      await server.posunHodiny(po)
      const { precitane } = await server.stav()
      await server.budik(p)
      expect(presne(o.adresa)).toHaveLength(dorucene)
      expect(await zmazane()).toEqual({ hotovo: 0 })
      expect((await server.stav()).precitane - precitane).toBeLessThan(40)
    }
    // Po poslednom upozornení zazvoní raz poistka a potom až zmazanie.
    await server.uspi(p)
    expect(await server.budik(p)).toBeLessThan(cas + 3 * DEN + 5 * MINUTA)
    const zmazat = (Math.floor((cas + 30 * DEN) / DEN) + 1) * DEN
    expect(await server.budik(p)).toBe(zmazat)
    await server.posunHodiny(31 * DEN + MINUTA)
    await server.budik(p)
    expect(await zmazane()).toEqual({ hotovo: 1 })

    // Naopak: náhrobok bol skôr a upozornenie ho neodsunie.
    const u = await novyUcet()
    const d2 = nahodneId()
    await u.s.posliObalky(0, u.o.z.obalka(u.p, { dok: d2 }), u.o.z.obalka(u.p, { dok: d2, druh: 3 }))
    const kedyZmazat = await server.budik(u.p)
    await server.uspi(u.p)
    u.s.posli(sprava(u.o.zmena([Date.now() + 31 * DEN + HODINA])))
    await u.s.daj(0)
    await server.posunHodiny(31 * DEN + 2 * HODINA)
    await server.budik(u.p)
    expect(presne(u.o.adresa)).toHaveLength(1)
    await server.budik(u.p)
    await server.uspi(u.p)
    expect(await server.budik(u.p)).toBe(kedyZmazat)
  })

  it('V27 po uspaní objektu nové neskoršie upozornenie trvalé zmazanie neodsunie', async () => {
    const { s, o, p } = await novyUcet()
    const cas = Date.now()
    const dok = nahodneId()
    await s.posliObalky(0, o.z.obalka(p, { dok }), o.z.obalka(p, { dok, druh: 3 }))
    const zmazat = (Math.floor((cas + 30 * DEN) / DEN) + 1) * DEN
    await server.posunHodiny(10 * DEN)
    await server.uspi(p)
    s.posli(sprava(o.zmena([cas + 35 * DEN])))
    expect((await mam(s))!.zariadenia[0]!.budiky).toHaveLength(1)
    expect(await server.budik(p)).toBe(zmazat)
    // Ani keď sa budík stratí a obnoví ho až prihlásenie.
    await server.zrusBudik(p)
    await server.uspi(p)
    await prihlas(server.url, o.z, p)
    expect(await server.budik(p)).toBe(zmazat)
  })
})

describe('spotreba', () => {
  it('E16 riadky a požiadavky bežného a najhoršieho dňa jedného účtu', async () => {
    /** Riadky podľa účtovania priestoru (aj `setAlarm`) a zvonenia budíka. */
    const den = async (zariadeni: number, casov: number, zmien: number, spolu: boolean) => {
      const u = await novyUcet()
      const odbery = [u.o]
      for (let i = 1; i < zariadeni; i++) {
        const z = u.ucet.zariadenie()
        await (await prihlas(server.url, z, u.p)).s.zavri()
        odbery.push(new Odber(z))
      }
      // Celý beh v jednom dni UTC.
      const zaciatok = (Math.floor(Date.now() / DEN) + 1) * DEN
      await server.posunHodiny(zaciatok - Date.now())
      const casy = odbery.map((_, k) => Array.from({ length: casov }, (__, i) => zaciatok + HODINA + i * HODINA + (spolu ? 0 : k * 7 * MINUTA)))
      u.s.posli(sprava(...odbery.map((o, k) => o.zmena(casy[k]!.slice(0, 40 / zariadeni)))))
      await u.s.daj(0)
      const stav = async () => JSON.parse(await ulozene(u.p)) as { riadkov: number; zariadenia: Record<string, { budiky: { id: string; kedy: number }[] }> }
      // Zvyšok po častiach, lebo v jednej správe je najviac 40 balíkov; do dňa sa neráta.
      for (let i = 40 / zariadeni; i < casov; i += 40 / zariadeni) {
        const mamich = (await stav()).zariadenia
        u.s.posli(sprava(...odbery.map((o, k) => o.zmena(casy[k]!.slice(i, i + 40 / zariadeni), mamich[o.z.id]!.budiky.map((x) => x.id)))))
        await u.s.daj(0)
      }
      const pred = (await stav()).riadkov
      const { budiky } = await server.stav()
      const dorucenych = sluzba.prijate.length
      for (let i = 0; i < zmien; i++) {
        const { zariadenia } = await stav()
        const o = odbery[0]!
        u.s.posli(sprava(o.zmena([zaciatok + 5 * DEN + i], zariadenia[o.z.id]!.budiky.filter((x) => x.kedy < zaciatok + 5 * DEN).map((x) => x.id))))
        await u.s.daj(0)
      }
      for (const cas of [...new Set(casy.flat())].sort((x, y) => x - y)) {
        await server.posunHodiny(cas + 1000 - Date.now())
        await server.budik(u.p)
      }
      return { riadkov: (await stav()).riadkov - pred, budikov: (await server.stav()).budiky - budiky, odchadzajucich: sluzba.prijate.length - dorucenych }
    }
    const bezny = await den(1, 3, 2, true)
    const vela = await den(2, 10, 6, true)
    const najhorsi = await den(5, 20, 58, false)
        // Tieto čísla sú v 0009 B2; kto ich zvýši, musí prepočítať rozpočet pre 300 účtov.
    expect(bezny).toEqual({ riadkov: 8, budikov: 3, odchadzajucich: 3 })
    expect(vela).toEqual({ riadkov: 26, budikov: 10, odchadzajucich: 20 })
    expect(najhorsi.budikov).toBe(100)
    expect(najhorsi.odchadzajucich).toBe(100)
    expect(najhorsi.riadkov).toBeLessThanOrEqual(260)
  }, 120_000)
})
