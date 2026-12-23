// SPDX-License-Identifier: AGPL-3.0-only
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { dekodujObalku, dekodujZablokuj, dekodujZmazPriestor, DLZKA_HLAVICKY, LIMITY, ZATVORENIE } from '@poznamkovnik/protokol'
import { ahoj, chvilu, nahodneId, prihlas, Rodina, Spojenie, spravaZaloz, stopa, Ucet, zaloz } from './klient'
import { spustiSkusobnyServer } from './skusobny'
import type { SkusobnyServer } from './skusobny-typy'

const DEN = 86_400_000
let server: SkusobnyServer
let url: string
beforeAll(async () => {
  server = await spustiSkusobnyServer()
  url = server.url
}, 30_000)
afterAll(() => server?.zastav())

/** Nový účet so založeným súkromným priestorom a jedným pripojeným zariadením. */
async function novyUcet() {
  const ucet = new Ucet()
  const z = ucet.zariadenie()
  return { ucet, z, p: ucet.sukromny, ...(await zaloz(url, z, ucet.sukromny)) }
}
/** Rodina: hlavný účet H, dospelý D a dieťa C; každý má pripojené jedno zariadenie. */
async function novaRodina() {
  const [H, D, C] = [new Ucet(), new Ucet(), new Ucet()]
  const r = new Rodina(H)
  const [zh, zd, zc] = [H.zariadenie(), D.zariadenie(), C.zariadenie()]
  const { s: sh } = await zaloz(url, zh, r.id, r.retaz)
  for (const [kto, rola] of [[D, 'dospely'], [C, 'dieta']] as const) await pridajZaznam(sh, r, r.pridaj(H, kto, rola))
  const { s: sd } = await prihlas(url, zd, r.id)
  const { s: sc } = await prihlas(url, zc, r.id)
  return { H, D, C, r, zh, zd, zc, sh, sd, sc }
}
async function pridajZaznam(s: Spojenie, r: Rodina, zaznam: Uint8Array<ArrayBuffer>) {
  s.posli({ typ: 'clenstvo', n: r.retaz.length, zaznam })
  await s.cakaj('zaznamy')
  r.retaz.push(zaznam)
}

/** Priestor založený pred mesiacom: menší podiel nových sa ho už netýka. Platí po najbližšom uspaní objektu. */
const dospely = (kde: SkusobnyServer, priestor: string): Promise<unknown> =>
  kde.sql(priestor, "INSERT OR REPLACE INTO meta VALUES('zalozeny', ?)", Math.floor(Date.now() / DEN) - 30)

/** Odpoveď na `daj` príde až po odpovediach na všetko, čo spojenie poslalo predtým. */
const spracovane = (...spojenia: Spojenie[]) => Promise.all(spojenia.map((s) => s.daj(0)))
const chybyOd = (s: Spojenie, kod: string) => s.prijate.filter((m) => m.typ === 'chyba' && m.kod === kod)

describe('prihlásenie a založenie', () => {
  it('súkromný priestor sa založí, znova prihlási a druhé zariadenie sa ohlási prvému', async () => {
    const { ucet, z, p, s, vitaj } = await novyUcet()
    expect(vitaj).toMatchObject({ rola: 'hlavny', clenstvo_n: null, prilohy: false, okruhy: [{ okruh: 0, por_max: 0, epocha: 0 }] })
    expect(vitaj.kvoty).toMatchObject({ zmeny_max: 5_000_000 })
    const druhe = ucet.zariadenie()
    const { vitaj: v2 } = await prihlas(url, druhe, p)
    expect(v2.generacia).toBe(vitaj.generacia)
    expect(new Set(v2.zariadenia.map((x) => x.zariadenie))).toEqual(new Set([z.id, druhe.id]))
    expect((await s.cakaj('nove_zariadenie')).zariadenie).toBe(druhe.id)
  })

  it('E14 server hlási počet prítomných: moje a ostatných členov, bez zápisu a bez čísla zariadenia dvakrát', async () => {
    const posledny = async (s: Spojenie) => {
      await spracovane(s)
      const m = s.prijate.filter((x) => x.typ === 'pritomni').at(-1)
      return m?.typ === 'pritomni' ? [m.moje, m.ini] : undefined
    }
    const { D, r, sh, sd, sc } = await novaRodina()
    expect(await posledny(sh)).toEqual([0, 2])
    const druhe = D.zariadenie()
    const { s: d2 } = await prihlas(url, druhe, r.id)
    expect(await posledny(sd)).toEqual([1, 2])
    expect(await posledny(sc)).toEqual([0, 3])
    // Staré mŕtve spojenie toho istého zariadenia sa neráta druhý raz.
    const { s: znova } = await prihlas(url, druhe, r.id)
    expect(await posledny(sh)).toEqual([0, 3])
    expect(await posledny(znova)).toEqual([1, 2])
    const { zapisane } = await server.stav()
    await d2.zavri()
    expect(await posledny(sh)).toEqual([0, 3])
    await znova.zavri()
    await sc.zavri()
    for (let i = 0; i < 100 && (await posledny(sh))?.join() !== '0,1'; i++) await chvilu(20)
    expect(await posledny(sh)).toEqual([0, 1])
    // Hlásenie nič nezapisuje; odchod môže uložiť len počítadlo čítania.
    expect((await server.stav()).zapisane - zapisane).toBeLessThanOrEqual(3)
  })

  describe('predzvesti (0008)', () => {
    /** Posledná predzvesť, ktorú spojenie dostalo: zariadenie, okruh a kód. */
    const vidi = async (s: Spojenie): Promise<string[] | undefined> => {
      await spracovane(s)
      const m = s.prijate.filter((x) => x.typ === 'predzvesti').at(-1)
      return m?.typ === 'predzvesti' ? m.zoznam.map((p) => `${p.zariadenie}:${p.okruh}:${p.kod}:${p.pocet}`).sort() : undefined
    }
    const uvidi = async (s: Spojenie, co: string[]): Promise<void> => {
      for (let i = 0; i < 100 && (await vidi(s))?.join() !== co.join(); i++) await chvilu(20)
      expect(await vidi(s)).toEqual(co)
    }
    const caka = (kod: number, okruh: 0 | 1 = 0, pocet = 3) => ({ typ: 'caka', okruh, doky: Array.from({ length: LIMITY.dokumentovVPredzvesti }, nahodneId), pocet, vek: 1000, este: 60_000, kod }) as const

    it('E8 oznam nič nestojí; po odpojení ostane jeden riadok, po odoslaní žiadny', async () => {
      const { ucet, z, p, s } = await novyUcet()
      const druhe = ucet.zariadenie()
      const { s: t } = await prihlas(url, druhe, p)
      expect(await vidi(t)).toEqual([])
      const { zapisane } = await server.stav()
      s.posli(caka(0))
      s.posli(caka(1))
      await spracovane(s)
      await uvidi(t, [`${z.id}:0:1:3`])
      s.posli({ ...caka(0), pocet: 0 })
      await spracovane(s)
      await uvidi(t, [])
      s.posli(caka(0))
      await uvidi(t, [`${z.id}:0:0:3`])
      // Predzvesť prežije uspatie objektu a do tejto chvíle sa nič nezapísalo.
      await server.uspi(p)
      expect((await server.stav()).zapisane).toBe(zapisane)
      await s.zavri()
      await uvidi(t, [`${z.id}:0:2:3`])
      expect(await server.sql(p, "SELECT count(*) AS n FROM meta WHERE k LIKE 'caka:%'")).toEqual([{ n: 1 }])
      // Riadok sa ráta do denného podielu priestoru; opakované odpájanie by inak míňalo rozpočet potichu (D2).
      const ine = async (): Promise<number> => Number((await server.sql<{ v: number }>(p, "SELECT v FROM meta WHERE k = 'ine'"))[0]?.v ?? 0)
      const pred = await ine()
      const { s: znova } = await prihlas(url, z, p)
      znova.posli({ ...caka(0), pocet: 4 })
      await spracovane(znova)
      await znova.zavri()
      await uvidi(t, [`${z.id}:0:2:4`])
      expect(await ine()).toBeGreaterThan(pred)
      await t.zavri()
      await server.uspi(p)

      const { s: t2 } = await prihlas(url, druhe, p)
      expect(await vidi(t2)).toEqual([`${z.id}:0:2:4`])
      // Zariadenie je späť, ale zmeny ešte neposlalo; sám sa o svojej predzvesti dozvie tiež.
      const { s: s2 } = await prihlas(url, z, p)
      expect(await vidi(s2)).toEqual([`${z.id}:0:0:4`])
      await uvidi(t2, [`${z.id}:0:0:4`])
      s2.posli({ typ: 'posli', cislo: 1, okruh: 0, zostava: true, obalky: [z.obalka(p)] })
      await s2.cakaj('prijate')
      expect(await vidi(t2)).toEqual([`${z.id}:0:0:4`])
      s2.posli({ typ: 'posli', cislo: 2, okruh: 0, obalky: [z.obalka(p)] })
      await s2.cakaj('prijate')
      await uvidi(t2, [])
      expect(await server.sql(p, "SELECT count(*) AS n FROM meta WHERE k LIKE 'caka:%'")).toEqual([{ n: 0 }])
      // Čo zariadenie odoslalo, po jeho odchode už nikoho nestraší.
      await s2.zavri()
      expect(await vidi(t2)).toEqual([])
    })

    it('E8 zariadenie, ktoré sa znova pripojilo skôr, než server zbadal koniec starého spojenia, nič nezanechá', async () => {
      const { ucet, z, p, s } = await novyUcet()
      const { s: t } = await prihlas(url, ucet.zariadenie(), p)
      s.posli(caka(0))
      await spracovane(s)
      const { s: s2 } = await prihlas(url, z, p)
      await s.zavri()
      await uvidi(t, [])
      await spracovane(s2)
      expect(await server.sql(p, "SELECT count(*) AS n FROM meta WHERE k LIKE 'caka:%'")).toEqual([{ n: 0 }])
    })

    it('E10 dieťa predzvesť okruhu dospelých nedostane; odobraté ani zablokované zariadenie nestraší', async () => {
      const { H, D, r, zd, sh, sd, sc } = await novaRodina()
      sd.posli(caka(3, 1))
      sd.posli(caka(5, 0))
      await uvidi(sh, [`${zd.id}:0:5:3`, `${zd.id}:1:3:3`])
      await uvidi(sc, [`${zd.id}:0:5:3`])
      sc.posli(caka(1, 1))
      expect((await sc.chyba()).kod).toBe('bez_prava')
      await sd.zavri()
      const druhe = D.zariadenie()
      const { s: d2 } = await prihlas(url, druhe, r.id)
      // Plný server už nie je to podstatné: zariadenie treba zapnúť. Plné zariadenie tým nevyriešiš, kód ostáva.
      await uvidi(d2, [`${zd.id}:0:5:3`, `${zd.id}:1:2:3`])
      d2.posli({ typ: 'zablokuj', vyrok: D.vyrokZablokuj(zd.id) })
      await d2.cakaj('hotovo')
      await uvidi(sh, [])
      d2.posli(caka(7, 0))
      d2.posli(caka(7, 1))
      await uvidi(sc, [`${druhe.id}:0:7:3`])
      await d2.zavri()
      await pridajZaznam(sh, r, r.zaznam(H, { ukon: 'zmen_rolu', clen: D.clen, rola: 'dieta' }))
      await uvidi(sh, [`${druhe.id}:0:7:3`])
      await pridajZaznam(sh, r, r.zaznam(H, { ukon: 'odober', clen: D.clen }))
      await uvidi(sh, [])
      await uvidi(sc, [])
    })
  })

  it('V1 ahoj nečlena, cudzí podpis výzvy a výzva z iného spojenia sa odmietnu bez dát', async () => {
    const { z, p } = await novyUcet()
    const cudzi = new Ucet().zariadenie()
    const skus = async (sprava: (nonce: Uint8Array) => ReturnType<typeof ahoj>) => {
      const s = await Spojenie.otvor(url, p)
      const vyzva = await s.cakaj('vyzva')
      s.posli(sprava(vyzva.nonce))
      expect((await s.chyba()).kod).toBe('neznamy_clen')
      expect(await s.zatvorene).toBe(ZATVORENIE.neprihlasene)
      expect(s.prijate).toEqual([])
    }
    await skus((n) => ahoj(cudzi, p, n))
    // Osvedčenie člena, ale podpis iného zariadenia.
    await skus((n) => ahoj(z, p, n, { podpis: cudzi.kluc.podpis(n) }))
    const ine = await Spojenie.otvor(url, p)
    const inaVyzva = await ine.cakaj('vyzva')
    await skus(() => ahoj(z, p, inaVyzva.nonce))
    // Podpis pre iný priestor.
    await skus((n) => ahoj(z, nahodneId(), n))
  })

  it('pred prihlásením server neprijme nič iné', async () => {
    const { p } = await novyUcet()
    const s = await Spojenie.otvor(url, p)
    s.posli({ typ: 'daj', okruh: 0, od: 0, stopa: null })
    expect((await s.chyba()).kod).toBe('nespravne')
    await s.zatvorene
    const t = await Spojenie.otvor(url, p)
    t.posliBajty(new Uint8Array(50))
    expect((await t.chyba()).kod).toBe('nespravne')
    await t.zatvorene
  })

  it('starý protokol a stará aplikácia dostanú vlastný kód', async () => {
    const { z, p } = await novyUcet()
    for (const [zmena, kod] of [[{ protokol: 2 }, 'stary_protokol'], [{ aplikacia: '0.0.9' }, 'stara_aplikacia']] as const) {
      const s = await Spojenie.otvor(url, p)
      s.posli(ahoj(z, p, (await s.cakaj('vyzva')).nonce, zmena))
      expect((await s.chyba()).kod).toBe(kod)
    }
  })

  it('P13 súkromný priestor s cudzím Id sa nedá založiť', async () => {
    const obet = new Ucet()
    const utocnik = new Ucet().zariadenie()
    const s = await Spojenie.otvor(url, obet.sukromny)
    const { nonce, generacia } = await s.cakaj('vyzva')
    expect(generacia).toBeNull()
    s.posli(spravaZaloz(utocnik, obet.sukromny, nonce))
    expect((await s.chyba()).kod).toBe('bez_prava')
    // Ani s kartou obete: osvedčenie je podpísané inou identitou.
    const t = await Spojenie.otvor(url, obet.sukromny)
    t.posli(spravaZaloz(utocnik, obet.sukromny, (await t.cakaj('vyzva')).nonce, [], obet.karta))
    expect((await t.chyba()).kod).toBe('bez_prava')
  })

  it('priestor obsadený podvrhnutou rodinou dostane jeho pravý vlastník', async () => {
    const obet = new Ucet()
    const utocnik = new Ucet()
    const r = new Rodina(utocnik)
    Object.assign(r, { id: obet.sukromny, retaz: [] })
    r.retaz.push(r.pridaj(utocnik, utocnik, 'hlavny'))
    const { s: su } = await zaloz(url, utocnik.zariadenie(), obet.sukromny, r.retaz)
    const z = obet.zariadenie()
    const { s, vitaj } = await zaloz(url, z, obet.sukromny)
    expect(vitaj.clenstvo_n).toBeNull()
    // Útočník bol prihlásený skôr; v priestore obete už nedostane nič.
    await s.posliObalky(0, z.obalka(obet.sukromny))
    expect(await su.zatvorene).toBe(ZATVORENIE.zmenaClenstva)
    expect(su.prijate).toEqual([{ typ: 'pritomni', moje: 0, ini: 0 }, { typ: 'predzvesti', zoznam: [] }])
  })

  it('existujúci priestor sa druhý raz nezaloží', async () => {
    const { ucet, p } = await novyUcet()
    const s = await Spojenie.otvor(url, p)
    s.posli(spravaZaloz(ucet.zariadenie(), p, (await s.cakaj('vyzva')).nonce))
    expect((await s.chyba()).kod).toBe('existuje')
  })
})

describe('obálky', () => {
  it('uloží, potvrdí a rozpošle v poradí; nové zariadenie dočíta všetko od začiatku', async () => {
    const { ucet, z, p, s } = await novyUcet()
    const druhe = ucet.zariadenie()
    const { s: t } = await prihlas(url, druhe, p)
    const prve = [z.obalka(p), z.obalka(p)]
    const potvrdenie = await s.posliObalky(0, ...prve)
    expect(potvrdenie.vysledky.map((v) => 'por' in v && v.por)).toEqual([1, 2])
    expect(potvrdenie.stopa).toBe(stopa(prve[1]!))
    expect(await t.cakaj('nove')).toMatchObject({ okruh: 0, od: 1, stopa: stopa(prve[1]!), obalky: prve })
    const tretia = druhe.obalka(p)
    await t.posliObalky(0, tretia)
    expect((await s.cakaj('nove')).od).toBe(3)
    const zmeny = await t.daj(0)
    expect(zmeny).toMatchObject({ od: 1, do: 3, koniec: true, stopa: stopa(tretia), obalky: [...prve, tretia] })
    expect(await t.daj(0, 3, stopa(tretia))).toMatchObject({ od: 4, do: 3, koniec: true, stopa: stopa(tretia), obalky: [] })
  })

  it('správy jedného spojenia sa spracujú v poradí, aj keď sa neskoršia overí rýchlejšie', async () => {
    const { z, p, s } = await novyUcet()
    const davky = Array.from({ length: 10 }, (_, i) =>
      Array.from({ length: i % 2 ? 1 : 20 }, () => z.obalka(p, { velkost: i % 2 ? 16 : 30_000 })))
    davky.forEach((obalky, cislo) => s.posli({ typ: 'posli', cislo, okruh: 0, obalky }))
    const poradie: number[] = []
    for (let i = 0; i < 10; i++) poradie.push((await s.cakaj('prijate')).cislo)
    expect(poradie).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    const ulozene = await server.sql<{ stopa: { hex: string } }>(p, 'SELECT stopa FROM zmeny_0 ORDER BY por')
    expect(ulozene.map((r) => r.stopa.hex)).toEqual(davky.flat().map(stopa))
  })

  it('S10 (server) opakované odoslanie tej istej obálky je len riadok navyše', async () => {
    const { z, p, s } = await novyUcet()
    const o = z.obalka(p)
    const a = await s.posliObalky(0, o)
    const c = await s.posliObalky(0, o)
    expect([a, c].map((x) => x.vysledky[0])).toMatchObject([{ por: 1 }, { por: 2 }])
    expect((await s.daj(0)).obalky).toEqual([o, o])
  })

  it('S15 (server) nesediaca stopa a kurzor nad koncom radu dostanú generacia', async () => {
    const { z, p, s } = await novyUcet()
    const obalky = [z.obalka(p), z.obalka(p), z.obalka(p)]
    await s.posliObalky(0, ...obalky)
    for (const [od, st] of [[4, stopa(obalky[2]!)], [2, stopa(obalky[2]!)], [2, null], [0, stopa(obalky[0]!)]] as const) {
      s.posli({ typ: 'daj', okruh: 0, od, stopa: st })
      expect((await s.chyba()).kod).toBe('generacia')
    }
    // Server vrátený v čase: iný obsah na známej pozícii.
    await server.sql(p, 'DELETE FROM zmeny_0 WHERE por > 1')
    await s.posliObalky(0, z.obalka(p), z.obalka(p))
    s.posli({ typ: 'daj', okruh: 0, od: 3, stopa: stopa(obalky[2]!) })
    expect((await s.chyba()).kod).toBe('generacia')
  })

  it('S13 (server) veľký rad príde po dávkach do 1 MB', async () => {
    const { z, p, s } = await novyUcet()
    const obalky = Array.from({ length: 8 }, () => z.obalka(p, { velkost: 300_000 }))
    for (const o of obalky) await s.posliObalky(0, o)
    const prijate: Uint8Array[] = []
    let kurzor = { do: 0, stopa: null as string | null, koniec: false }
    let davok = 0
    while (!kurzor.koniec) {
      const d = await s.daj(0, kurzor.do, kurzor.stopa)
      expect(d.od).toBe(kurzor.do + 1)
      prijate.push(...d.obalky)
      kurzor = d
      davok += 1
    }
    expect(davok).toBe(3)
    expect(prijate).toEqual(obalky)
  })

  it('S19 (server) odmietnutá obálka neblokuje ostatné', async () => {
    const { z, p, s } = await novyUcet()
    const dok = nahodneId()
    await s.posliObalky(0, z.obalka(p, { dok }), z.obalka(p, { dok, druh: 3 }))
    await server.posunHodiny(31 * DEN)
    await server.budik(p)
    await server.posunHodiny(0)
    const desat = Array.from({ length: 10 }, (_, i) => z.obalka(p, i === 4 ? { dok } : {}))
    const { vysledky } = await s.posliObalky(0, ...desat)
    expect(vysledky.filter((v) => 'por' in v)).toHaveLength(9)
    expect(vysledky[4]).toEqual({ dok, kod: 'zmazany' })
    expect((await s.posliObalky(0, z.obalka(p))).vysledky[0]).toMatchObject({ por: 12 })
  })

  it('V2 (server) podpis iného zariadenia, iný priestor, iný okruh a poškodená obálka sa odmietnu', async () => {
    const { ucet, z, p, s } = await novyUcet()
    const druhe = ucet.zariadenie()
    const dobra = z.obalka(p)
    const pokazena = Uint8Array.from(dobra, (x, i) => (i === 70 ? x ^ 1 : x))
    const cudziPodpis = Uint8Array.from(druhe.obalka(p))
    cudziPodpis.set(dobra.subarray(23, 39), 23) // Id zariadenia z platnej obálky, podpis iného kľúča
    const zle = [pokazena, cudziPodpis, druhe.obalka(p), z.obalka(nahodneId()), z.obalka(p, { okruh: 1 }), dobra.slice(0, 40), new Uint8Array(3)]
    const { vysledky, stopa: st } = await s.posliObalky(0, ...zle)
    expect(vysledky.map((v) => 'kod' in v && v.kod)).toEqual(zle.map(() => 'nespravne'))
    expect(st).toBeNull()
    expect((await s.daj(0)).obalky).toEqual([])
    s.posli({ typ: 'posli', cislo: 9, okruh: 1, obalky: [z.obalka(p, { okruh: 1 })] })
    expect(await s.chyba()).toMatchObject({ kod: 'bez_prava', cislo: 9 })
  })

  it('V6 po uspaní objektu sa spojenia zachovajú a rola aj zariadenie sú z prílohy', async () => {
    const { sh, sd, zd, r } = await novaRodina()
    const pred = (await server.stav()).instancie
    await server.uspi(r.id)
    const o = zd.obalka(r.id, { okruh: 1 })
    expect((await sd.posliObalky(1, o)).vysledky[0]).toMatchObject({ por: 1 })
    expect((await sh.cakaj('nove')).obalky).toEqual([o])
    expect((await server.stav()).instancie).toBe(pred + 1)
  })

  it('S10 (server) výpadok uprostred: čo nebolo potvrdené, sa po novom spojení pošle znova a nič nechýba', async () => {
    const { z, p, s } = await novyUcet()
    const obalky = Array.from({ length: 60 }, () => z.obalka(p))
    const potvrdene = new Set<number>()
    let spojenie = s
    for (let kolo = 0; potvrdene.size < obalky.length && kolo < 20; kolo++) {
      const cakajuce = obalky.map((_, i) => i).filter((i) => !potvrdene.has(i))
      for (const i of cakajuce.slice(0, 20)) spojenie.posli({ typ: 'posli', cislo: i, okruh: 0, obalky: [obalky[i]!] })
      if (kolo < 4) await chvilu(kolo * 3)
      else await spojenie.cakaj('prijate').then((x) => potvrdene.add(x.cislo))
      if (kolo < 4) await server.prerus(p)
      else await chvilu(100)
      for (const m of spojenie.prijate) if (m.typ === 'prijate') potvrdene.add(m.cislo)
      if (kolo < 4) spojenie = (await prihlas(url, z, p)).s
      else spojenie.prijate.length = 0
    }
    expect(potvrdene.size).toBe(60)
    const ulozene = new Set((await spojenie.daj(0)).obalky.map(stopa))
    expect(obalky.every((o) => ulozene.has(stopa(o)))).toBe(true)
  }, 30_000)
})

describe('limity', () => {
  it('V3 kvóty majú správny kód a náhrobok prejde aj pri plnej kvóte', async () => {
    const { z, p, s } = await novyUcet()
    // Obálka nad 4 MB.
    const velka = new Uint8Array(4_100_000)
    velka.set(z.obalka(p))
    expect((await s.posliObalky(0, velka)).vysledky[0]).toMatchObject({ kod: 'plny' })
    // Najväčšia povolená prejde a zaplní väčšinu kvóty 5 MB.
    const dok = nahodneId()
    expect((await s.posliObalky(0, z.obalka(p, { dok, velkost: 3_999_800 }))).vysledky[0]).toMatchObject({ por: 1 })
    expect((await s.posliObalky(0, z.obalka(p, { velkost: 1_500_000 }))).vysledky[0]).toMatchObject({ kod: 'plny' })
    await s.posliObalky(0, z.obalka(p, { velkost: 880_000 }))
    const v = await s.posliObalky(0, z.obalka(p, { velkost: 100_000 }), z.obalka(p, { dok, druh: 3 }))
    expect(v.vysledky).toMatchObject([{ kod: 'plny' }, { dok, por: 3 }])
    // Veľký náhrobok by kvótu obchádzal.
    expect((await s.posliObalky(0, z.obalka(p, { druh: 3, velkost: 70_000 }))).vysledky[0]).toMatchObject({ kod: 'plny' })
    // 121. obálka za minútu (doteraz ich bolo 7).
    await s.posliObalky(0, ...Array.from({ length: 100 }, () => z.obalka(p, { druh: 4 })))
    await s.posliObalky(0, ...Array.from({ length: 13 }, () => z.obalka(p, { druh: 4 })))
    s.posli({ typ: 'posli', cislo: 5, okruh: 0, obalky: [z.obalka(p)] })
    const ch = await s.chyba()
    expect(ch).toMatchObject({ kod: 'pomalsie', cislo: 5 })
    expect(ch.skus_po! - Date.now()).toBeGreaterThan(0)
    expect(ch.skus_po! - Date.now()).toBeLessThanOrEqual(60_000)
  })

  it('V3 trinásty člen a 301. účet sa odmietnu kódom plny', async () => {
    const H = new Ucet()
    const r = new Rodina(H)
    const { s } = await zaloz(url, H.zariadenie(), r.id, r.retaz)
    while (r.retaz.length < 12) await pridajZaznam(s, r, r.pridaj(H, new Ucet(), 'dieta'))
    s.posli({ typ: 'clenstvo', n: 12, zaznam: r.pridaj(H, new Ucet(), 'dieta') })
    expect((await s.chyba()).kod).toBe('plny')

    const maly = await spustiSkusobnyServer({ nastavenia: { UCTY_MAX: '2' } })
    try {
      for (let i = 0; i < 2; i++) {
        const u = new Ucet()
        await zaloz(maly.url, u.zariadenie(), u.sukromny)
      }
      const u = new Ucet()
      const t = await Spojenie.otvor(maly.url, u.sukromny)
      t.posli(spravaZaloz(u.zariadenie(), u.sukromny, (await t.cakaj('vyzva')).nonce))
      expect((await t.chyba()).kod).toBe('plny')
    } finally {
      await maly.zastav()
    }
  }, 30_000)

  it('V11 (server) po uplynutí minúty prejde tá istá správa', async () => {
    const { z, p, s } = await novyUcet()
    const davky = [0, 1, 2].map(() => Array.from({ length: 100 }, () => z.obalka(p)))
    let posun = 0
    for (const [cislo, obalky] of davky.entries()) {
      s.posli({ typ: 'posli', cislo, okruh: 0, obalky })
      if (cislo > 0) {
        const { kod, skus_po } = await s.chyba()
        expect(kod).toBe('pomalsie')
        posun = skus_po! - Date.now()
        await server.posunHodiny(posun)
        s.posli({ typ: 'posli', cislo, okruh: 0, obalky })
      }
      await s.cakaj('prijate')
    }
    await server.posunHodiny(0)
    expect((await s.daj(0)).do).toBe(300)
  })

  it('zariadenie, ktoré sa pripája dookola, dostane pomalsie', async () => {
    const { z, p } = await novyUcet()
    for (let i = 0; i < 29; i++) await (await prihlas(url, z, p)).s.zavri()
    const s = await Spojenie.otvor(url, p)
    s.posli(ahoj(z, p, (await s.cakaj('vyzva')).nonce))
    expect((await s.chyba()).kod).toBe('pomalsie')
  })

  it('S16 (server) vyčerpaný denný limit: nič sa nepotvrdí, spojenie dostane preplnene a po polnoci zmeny prejdú', async () => {
    const { z, p, s } = await novyUcet()
    const obalky = [z.obalka(p), z.obalka(p)]
    await server.dennyLimit(true)
    s.posli({ typ: 'posli', cislo: 1, okruh: 0, obalky })
    const ch = await s.chyba()
    expect(ch.kod).toBe('preplnene')
    expect(ch.skus_po! % DEN).toBe(0)
    expect(s.prijate.some((m) => m.typ === 'prijate')).toBe(false)
    await server.dennyLimit(false)
    expect((await s.posliObalky(0, ...obalky)).vysledky).toMatchObject([{ por: 1 }, { por: 2 }])
    expect((await s.daj(0)).obalky).toEqual(obalky)
  })

  it('zlyhaný zápis nezmení ani stav v pamäti: epocha ostane stará a výmena sa dá zopakovať', async () => {
    const { H, r, sh, zh } = await novaRodina()
    const vymena = { typ: 'epocha', okruh: 0, nova: 1, n: 2, baliky: [H.balik(r.id, 0, 1, r.retaz, H.clen)] } as const
    await server.dennyLimit(true)
    sh.posli(vymena)
    expect((await sh.chyba()).kod).toBe('preplnene')
    await server.dennyLimit(false)
    expect((await sh.posliObalky(0, zh.obalka(r.id, { epocha: 1 }))).vysledky[0]).toMatchObject({ kod: 'epocha' })
    expect(await sh.chyba()).toMatchObject({ kod: 'epocha', aktualna: 0 })
    sh.posli(vymena)
    expect((await sh.cakaj('nova_epocha')).epocha).toBe(1)
  })

  it('limit vyčerpaný uprostred zakladania nenechá priestor založený napoly', async () => {
    const H = new Ucet()
    const r = new Rodina(H)
    const z = H.zariadenie()
    const s = await Spojenie.otvor(url, r.id)
    // Tabuľky a nastavenia sa zapíšu, záznam reťaze už nie.
    await server.dennyLimit(true, 12)
    s.posli(spravaZaloz(z, r.id, (await s.cakaj('vyzva')).nonce, r.retaz))
    expect((await s.chyba()).kod).toBe('preplnene')
    await server.dennyLimit(false)
    const t = await Spojenie.otvor(url, r.id)
    const vyzva = await t.cakaj('vyzva')
    expect(vyzva.generacia).toBeNull()
    t.posli(spravaZaloz(z, r.id, vyzva.nonce, r.retaz))
    expect((await t.cakaj('vitaj')).clenstvo_n).toBe(0)
  })

  it('V13 denný rozpočet riadkov zastaví zmeny, nie náhrobky, a po polnoci UTC pustí ďalej', async () => {
    const maly = await spustiSkusobnyServer({ nastavenia: { RIADKY_MAX: '1000', CERSTVE_DNI: '0' } })
    try {
      const ucty = await Promise.all([0, 1, 2].map(async () => {
        const u = new Ucet()
        const z = u.zariadenie()
        return { z, p: u.sukromny, s: (await zaloz(maly.url, z, u.sukromny)).s, prijate: 0, stop: 0 }
      }))
      let posun = 0
      for (let kolo = 0; kolo < 5; kolo++) {
        for (const u of ucty) {
          if (u.stop) continue
          u.s.posli({ typ: 'posli', cislo: kolo, okruh: 0, obalky: Array.from({ length: 100 }, () => u.z.obalka(u.p)) })
          const { vysledky } = await u.s.cakaj('prijate')
          u.prijate += vysledky.filter((v) => 'por' in v).length
          if (vysledky.some((v) => 'kod' in v && v.kod === 'preplnene')) {
            const ch = await u.s.chyba()
            expect(ch).toMatchObject({ kod: 'preplnene', cislo: kolo })
            expect(ch.skus_po! % DEN).toBe(0)
            u.stop = ch.skus_po!
          }
        }
        await maly.posunHodiny((posun += 61_000))
      }
      const spolu = ucty.reduce((a, u) => a + u.prijate, 0)
      console.log(`V13: prijatých ${spolu} z 1500 obálok pri hranici 1000 riadkov`)
      expect(ucty.some((u) => u.stop)).toBe(true)
      expect(spolu).toBeGreaterThan(700)
      expect(spolu).toBeLessThanOrEqual(1000 + 3 * 200)
      const u = ucty.find((x) => x.stop)!
      expect((await u.s.posliObalky(0, u.z.obalka(u.p, { druh: 3 }))).vysledky[0]).toHaveProperty('por')
      // Zastavenie prežije aj uspanie objektu.
      await maly.uspi(u.p)
      expect((await u.s.posliObalky(0, u.z.obalka(u.p))).vysledky[0]).toMatchObject({ kod: 'preplnene' })
      await maly.posunHodiny(u.stop - Date.now() + 1_000)
      expect((await u.s.posliObalky(0, u.z.obalka(u.p))).vysledky[0]).toHaveProperty('por')
    } finally {
      await maly.zastav()
    }
  }, 60_000)

  /** Nastaví, akoby priestor, ktorý už nie je nový, dnes zapísal `riadkov` riadkov. */
  const dnesZapisane = async (priestor: string, riadkov: number): Promise<void> => {
    await dospely(server, priestor)
    await server.sql(priestor, "INSERT OR REPLACE INTO meta VALUES('ine', ?)", riadkov)
    await server.sql(priestor, "INSERT OR REPLACE INTO meta VALUES('den', ?)", `${Math.floor(Date.now() / DEN)}:0`)
    await server.uspi(priestor)
  }

  it('V14 nad plnou kvótou je pre náhrobky len malá rezerva a správa rodiny ide ďalej', async () => {
    const H = new Ucet()
    const r = new Rodina(H)
    const z = H.zariadenie()
    const { s, vitaj } = await zaloz(url, z, r.id, r.retaz)
    const kvota = vitaj.kvoty.zmeny_max
    const D = new Ucet()
    await pridajZaznam(s, r, r.pridaj(H, D, 'dospely'))
    // Kvóta je pre dvoch ľudí dvojnásobná.
    for (let i = 0; i < 4; i++) await s.posliObalky(0, z.obalka(r.id, { velkost: 3_999_800 }))
    await s.posliObalky(0, z.obalka(r.id, { velkost: 3_900_000 }))
    expect((await s.posliObalky(0, z.obalka(r.id, { velkost: 200_000 }))).vysledky[0]).toMatchObject({ kod: 'plny' })
    // Obyčajný náhrobok prejde.
    expect((await s.posliObalky(0, z.obalka(r.id, { druh: 3, velkost: 60 }))).vysledky[0]).toHaveProperty('por')
    let prijatych = 0
    for (const zar of [H.zariadenie(), H.zariadenie()]) {
      const { s: t } = await prihlas(url, zar, r.id)
      const v = await t.posliObalky(0, ...Array.from({ length: 100 }, () => zar.obalka(r.id, { druh: 3, velkost: 8_000 })))
      prijatych += v.vysledky.filter((x) => 'por' in x).length
      expect(v.vysledky.at(-1)).toMatchObject({ kod: 'plny' })
    }
    expect(prijatych).toBeGreaterThan(20)
    const { zmeny } = (await prihlas(url, H.zariadenie(), r.id)).vitaj.kvoty
    console.log(`V14: rad ${zmeny} B pri kvóte ${2 * kvota} B`)
    // Rezerva 500 kB a réžia stránok databázy.
    expect(zmeny).toBeLessThanOrEqual(2 * kvota + 600_000)
    // Kto rezervu minul, nezabráni, aby ho hlavný účet odobral a vymenil kľúč, hoci kvóta odobratím klesne.
    await pridajZaznam(s, r, r.zaznam(H, { ukon: 'odober', clen: D.clen }))
    s.posli({ typ: 'epocha', okruh: 0, nova: 1, n: 2, baliky: [H.balik(r.id, 0, 1, r.retaz, H.clen)] })
    expect((await s.cakaj('nova_epocha')).epocha).toBe(1)
  }, 60_000)

  it('V14 po zastavení služby prejdú náhrobky a správa rodiny len do malej rezervy, ráno všetko', async () => {
    const { H, D, r, zh, sh } = await novaRodina()
    await sh.posliObalky(0, ...Array.from({ length: 10 }, () => zh.obalka(r.id)))
    const polnoc = (Math.floor(Date.now() / DEN) + 1) * DEN
    await dospely(server, r.id)
    await server.sql(r.id, "INSERT OR REPLACE INTO meta VALUES('stop', ?)", `${polnoc}:0:20`)
    await server.uspi(r.id)
    expect((await sh.posliObalky(0, zh.obalka(r.id))).vysledky[0]).toMatchObject({ kod: 'preplnene' })
    expect(await sh.chyba()).toMatchObject({ kod: 'preplnene', skus_po: polnoc })
    let prijatych = 0
    let posledny: unknown
    for (const zar of [zh, H.zariadenie(), H.zariadenie()]) {
      const { s } = await prihlas(url, zar, r.id)
      const { vysledky } = await s.posliObalky(0, ...Array.from({ length: 100 }, () => zar.obalka(r.id, { druh: 3, velkost: 60 })))
      prijatych += vysledky.filter((v) => 'por' in v).length
      posledny = vysledky.at(-1)
    }
    expect(posledny).toMatchObject({ kod: 'preplnene' })
    expect(prijatych).toBeGreaterThan(50)
    expect(prijatych).toBeLessThanOrEqual(200)
    // Vlastná rezerva správy rodiny: prvé zmeny prejdú, donekonečna nie.
    let zmien = 0
    let kod = ''
    while (kod === '' && zmien < 500) {
      const rola = zmien % 2 === 0 ? 'dieta' : 'dospely'
      const zaznam = r.zaznam(H, { ukon: 'zmen_rolu', clen: D.clen, rola })
      sh.posli({ typ: 'clenstvo', n: r.retaz.length, zaznam })
      await spracovane(sh)
      kod = sh.prijate.flatMap((m) => (m.typ === 'chyba' ? [m.kod] : []))[0] ?? ''
      if (kod === '') {
        r.retaz.push(zaznam)
        if (++zmien % 100 === 0) await server.posunHodiny((zmien / 100) * 61_000)
      }
    }
    expect(kod).toBe('preplnene')
    expect(zmien).toBeGreaterThan(5)
    expect(zmien).toBeLessThan(400)
    await server.posunHodiny(polnoc - Date.now() + 1_000)
    expect((await sh.posliObalky(0, zh.obalka(r.id))).vysledky[0]).toHaveProperty('por')
    await server.posunHodiny(0)
  }, 60_000)

  it('V14 jeden priestor nezapíše za deň viac než svoj podiel a ostatných nezastaví', async () => {
    const { z, p, s } = await novyUcet()
    await dnesZapisane(p, 4_990)
    const { vysledky } = await s.posliObalky(0, ...Array.from({ length: 20 }, () => z.obalka(p)))
    const prijatych = vysledky.filter((v) => 'por' in v).length
    expect(prijatych).toBeGreaterThan(5)
    expect(prijatych).toBeLessThanOrEqual(10)
    expect(await s.chyba()).toMatchObject({ kod: 'preplnene' })
    expect((await s.posliObalky(0, z.obalka(p, { druh: 3 }))).vysledky[0]).toHaveProperty('por')
    const iny = await novyUcet()
    expect((await iny.s.posliObalky(0, iny.z.obalka(iny.p))).vysledky[0]).toHaveProperty('por')
    // Nový deň má nový podiel.
    await server.posunHodiny(DEN)
    expect((await s.posliObalky(0, z.obalka(p))).vysledky[0]).toHaveProperty('por')
    await server.posunHodiny(0)
  })

  it('V14 balík, ktorý člen už má, sa znova nezapíše; priveľa balíkov ani správ neprejde', async () => {
    const { H, D, r, sh, sd } = await novaRodina()
    const riadkov = async () => (await server.stav()).zapisane
    const odovzdaj = (baliky: Uint8Array[]) => sh.posli({ typ: 'odovzdaj_okruh', okruh: 1, pre: D.clen, baliky })
    odovzdaj([H.balik(r.id, 1, 0, r.retaz, D.clen)])
    await sh.cakaj('hotovo')
    await sd.cakaj('nova_epocha')
    const pred = await riadkov()
    for (let i = 0; i < 50; i++) {
      odovzdaj([H.balik(r.id, 1, 0, r.retaz, D.clen)])
      await sh.cakaj('hotovo')
    }
    expect(await riadkov()).toBe(pred)
    expect(sd.prijate.filter((m) => m.typ === 'nova_epocha')).toEqual([])
    // Viac balíkov, než je epoch alebo členov.
    odovzdaj([H.balik(r.id, 1, 0, r.retaz, D.clen), H.balik(r.id, 1, 0, r.retaz, D.clen)])
    expect((await sh.chyba()).kod).toBe('nespravne')
    sh.posli({ typ: 'epocha', okruh: 1, nova: 1, n: 2, baliky: Array.from({ length: 4 }, () => H.balik(r.id, 1, 1, r.retaz, D.clen)) })
    expect((await sh.chyba()).kod).toBe('nespravne')
    expect(await riadkov()).toBe(pred)
    for (let i = 0; i < 80; i++) odovzdaj([])
    const ch = await sh.chyba()
    expect(ch).toMatchObject({ kod: 'pomalsie', na: 'odovzdaj_okruh' })
    expect(ch.skus_po! - Date.now()).toBeLessThanOrEqual(60_000)
  }, 30_000)

  it('V15 cudzie neprihlásené spojenia nevezmú miesto členovi', async () => {
    const { ucet, z, p, s } = await novyUcet()
    const cudzie: Spojenie[] = []
    for (let i = 0; i < 100; i++) cudzie.push(await Spojenie.otvor(url, p, '198.51.100.9'))
    // Vytlačené spojenie sa už neprihlási, ani keď patrí členovi; jeho zariadenie sa pripojí znova.
    cudzie[0]!.posli(ahoj(z, p, (await cudzie[0]!.cakaj('vyzva')).nonce))
    const { s: druhe } = await prihlas(url, ucet.zariadenie(), p)
    expect(cudzie[0]!.prijate).toEqual([])
    const o = z.obalka(p)
    expect((await s.posliObalky(0, o)).vysledky[0]).toHaveProperty('por')
    expect((await druhe.cakaj('nove')).obalky).toEqual([o])
    // Kto čaká medzi výzvou a prihlásením, prežije aj ďalšie spojenia; odchádzajú najstaršie.
    const pomaly = ucet.zariadenie()
    const t = await Spojenie.otvor(url, p)
    const { nonce } = await t.cakaj('vyzva')
    for (let i = 0; i < 15; i++) cudzie.push(await Spojenie.otvor(url, p, '198.51.100.10'))
    t.posli(ahoj(pomaly, p, nonce))
    expect((await t.cakaj('vitaj')).rola).toBe('hlavny')
    for (const c of cudzie) void c.zavri()
  }, 60_000)

  it('V16 strop účtov: prázdne a dávno opustené priestory miesto nezaberajú', async () => {
    const maly = await spustiSkusobnyServer({ nastavenia: { UCTY_MAX: '5' } })
    try {
      const skus = async (adresa?: string) => {
        const u = new Ucet()
        const zar = u.zariadenie()
        const t = await Spojenie.otvor(maly.url, u.sukromny, adresa)
        t.posli(spravaZaloz(zar, u.sukromny, (await t.cakaj('vyzva')).nonce))
        const kod = await Promise.race([t.cakaj('vitaj').then(() => 'ok', () => ''), t.chyba().then((c) => c.kod, () => '')])
        return { kod, u, zar, t }
      }
      for (let i = 0; i < 5; i++) expect((await skus('203.0.113.7')).kod).toBe('ok')
      expect((await skus()).kod).toBe('plny')
      // Nikto do nich nič nezapísal, o dva dni je miesto voľné.
      await maly.posunHodiny(2 * DEN)
      const zive = []
      for (let i = 0; i < 5; i++) {
        const x = await skus()
        expect(x.kod).toBe('ok')
        await x.t.posliObalky(0, ...Array.from({ length: 100 }, () => x.zar.obalka(x.u.sukromny)))
        await x.t.zavri()
        zive.push(x)
      }
      await chvilu(300) // hlásenie bráne po zatvorení posledného spojenia
      // Kto píše, ráta sa ďalej; zmazaný účet miesto hneď uvoľní.
      await maly.posunHodiny(30 * DEN)
      expect((await skus()).kod).toBe('plny')
      const { s: rusi } = await prihlas(maly.url, zive[0]!.zar, zive[0]!.u.sukromny)
      rusi.posli({ typ: 'zmaz_priestor', vyrok: zive[0]!.u.vyrokZmaz(zive[0]!.u.sukromny) })
      await rusi.chyba()
      await chvilu(100)
      expect((await skus()).kod).toBe('ok')
      expect((await skus()).kod).toBe('plny')
      // Po mesiacoch bez jediného zápisu sa miesto uvoľní, ale údaje ostanú.
      await maly.posunHodiny(100 * DEN)
      expect((await skus()).kod).toBe('ok')
      const { s: spat } = await prihlas(maly.url, zive[1]!.zar, zive[1]!.u.sukromny)
      expect((await spat.daj(0)).obalky).toHaveLength(100)
    } finally {
      await maly.zastav()
    }
  }, 60_000)

  /** Píše dávky po sto, kým ich server prijíma; vráti počet prijatých obálok. */
  const pisKymMoze = async (kde: SkusobnyServer, ucty: readonly { z: ReturnType<Ucet['zariadenie']>; p: string; s: Spojenie }[], davok: number): Promise<number[]> => {
    const prijate = ucty.map(() => 0)
    const stoji = new Set<number>()
    for (let kolo = 0; kolo < davok && stoji.size < ucty.length; kolo++) {
      for (const [i, u] of ucty.entries()) {
        if (stoji.has(i)) continue
        const { vysledky } = await u.s.posliObalky(0, ...Array.from({ length: 100 }, () => u.z.obalka(u.p)))
        prijate[i]! += vysledky.filter((v) => 'por' in v).length
        if (vysledky.some((v) => 'kod' in v && v.kod === 'preplnene')) stoji.add(i)
      }
      await kde.posunHodiny((kolo + 1) * 61_000)
    }
    await kde.posunHodiny(0)
    return prijate
  }
  const ucetNa = async (kde: SkusobnyServer) => {
    const u = new Ucet()
    const z = u.zariadenie()
    return { u, z, p: u.sukromny, ...(await zaloz(kde.url, z, u.sukromny)) }
  }

  it('V19 čerstvé účty minú len svoju časť denného rozpočtu, starším ostane zvyšok', async () => {
    const maly = await spustiSkusobnyServer({ nastavenia: { RIADKY_MAX: '4000' } })
    try {
      const starsi = await ucetNa(maly)
      await dospely(maly, starsi.p)
      await maly.uspi(starsi.p)
      const cerstve = await Promise.all(Array.from({ length: 8 }, () => ucetNa(maly)))
      const prijate = await pisKymMoze(maly, cerstve, 12)
      const spolu = prijate.reduce((a, b) => a + b, 0)
      console.log(`V19: osem čerstvých účtov zapísalo ${spolu} riadkov, vyhradenú majú štvrtinu zo 4000`)
      expect(spolu).toBeGreaterThan(500)
      // Štvrtina rozpočtu a to, čo každý účet zapíše, kým sa pri ďalšom hlásení dozvie, že je preč.
      expect(spolu).toBeLessThanOrEqual(1_000 + 8 * 200)
      // Nový človek dnes už nepíše, zmazať však môže a jeho zmeny odídu po polnoci.
      const novy = cerstve[0]!
      expect((await novy.s.posliObalky(0, novy.z.obalka(novy.p))).vysledky[0]).toMatchObject({ kod: 'preplnene' })
      expect((await novy.s.posliObalky(0, novy.z.obalka(novy.p, { druh: 3 }))).vysledky[0]).toHaveProperty('por')
      // Starší účet píše ďalej celý deň.
      expect(await pisKymMoze(maly, [starsi], 8)).toEqual([800])
      await maly.posunHodiny(DEN)
      expect((await novy.s.posliObalky(0, novy.z.obalka(novy.p))).vysledky[0]).toHaveProperty('por')
    } finally {
      await maly.zastav()
    }
  }, 60_000)

  it('V19 nový účet má prvý týždeň menší podiel, potom bežný; stovky poznámok sa doň zmestia', async () => {
    const { z, p, s } = await novyUcet()
    const nastav = async (riadkov: number, zalozenyPred: number) => {
      const den = Math.floor(Date.now() / DEN)
      await server.sql(p, "INSERT OR REPLACE INTO meta VALUES('ine', ?), ('den', ?), ('zalozeny', ?)", riadkov, `${den}:0`, den - zalozenyPred)
      await server.uspi(p)
      return Object.keys((await s.posliObalky(0, z.obalka(p))).vysledky[0]!).includes('por')
    }
    expect(await nastav(900, 6)).toBe(true)
    expect(await nastav(1_000, 6)).toBe(false)
    expect(await nastav(1_000, 7)).toBe(true)
    expect(await nastav(5_000, 7)).toBe(false)
  })

  it('V19 čím viac z rozpočtu je preč, tým skôr sa zastaví ten, kto píše najviac', async () => {
    const maly = await spustiSkusobnyServer()
    try {
      const den = Math.floor(Date.now() / DEN)
      const sluzba = (riadkov: number) => maly.sqlSchranky('brana', "INSERT OR REPLACE INTO pocitadla(k, den, hodnota) VALUES('riadky', ?, ?)", den, riadkov)
      /** Starší účet, ktorý dnes zapísal `riadkov`, pošle ešte 200 zmien a ohlási ich; čo sa stane s ďalšou? */
      const po200 = async (riadkov: number) => {
        const x = await ucetNa(maly)
        await maly.sql(x.p, "INSERT OR REPLACE INTO meta VALUES('ine', ?), ('nahlasene', ?), ('den', ?), ('zalozeny', ?)", riadkov, riadkov, `${den}:0`, den - 30)
        await maly.uspi(x.p)
        const druhe = x.u.zariadenie()
        const { s: t } = await prihlas(maly.url, druhe, x.p)
        for (const [zar, sp] of [[x.z, x.s], [druhe, t]] as const) {
          await sp.posliObalky(0, ...Array.from({ length: 100 }, () => zar.obalka(x.p)))
        }
        await spracovane(x.s, t)
        const zmena = (await t.posliObalky(0, druhe.obalka(x.p))).vysledky[0]!
        const nahrobok = (await t.posliObalky(0, druhe.obalka(x.p, { druh: 3 }))).vysledky[0]!
        expect(nahrobok, 'mazať sa dá vždy').toHaveProperty('por')
        return 'por' in zmena ? 'píše' : zmena.kod
      }
      await ucetNa(maly) // tabuľky počítadiel vzniknú s prvým účtom
      await sluzba(10_000)
      expect(await po200(3_000)).toBe('píše')
      await sluzba(41_000)
      expect(await po200(3_000)).toBe('preplnene')
      expect(await po200(1_000)).toBe('píše')
      await sluzba(61_000)
      expect(await po200(1_000)).toBe('preplnene')
      expect(await po200(100)).toBe('píše')
      await sluzba(81_000)
      expect(await po200(0)).toBe('preplnene')
    } finally {
      await maly.zastav()
    }
  }, 60_000)

  it('V20 rezerva náhrobkov nad plnou kvótou sa každý deň obnovuje a obnovenie z koša prejde vždy', async () => {
    // Vlastný server: posúva dni a počítadlá služby by iným testom nesedeli.
    const maly = await spustiSkusobnyServer()
    try {
      const { z, p, s } = await ucetNa(maly)
      const [vKosi, inde] = [nahodneId(), nahodneId()]
      await s.posliObalky(0, z.obalka(p, { dok: vKosi, druh: 3 }), z.obalka(p, { velkost: 3_900_000 }))
      const den = Math.floor(Date.now() / DEN)
      await maly.sql(p, "INSERT OR REPLACE INTO meta VALUES('nad_kvotu', ?)", `${den}:499990`)
      await maly.sql(p, 'INSERT INTO zmeny_0 SELECT 100, randomblob(16), 1, randomblob(8), zeroblob(1200000)')
      await maly.uspi(p)
      const vysledok = async (o: Uint8Array<ArrayBuffer>) => (await s.posliObalky(0, o)).vysledky[0]
      expect(await vysledok(z.obalka(p))).toMatchObject({ kod: 'plny' })
      expect(await vysledok(z.obalka(p, { druh: 3 }))).toMatchObject({ kod: 'plny' })
      // Zrušiť sa dá len náhrobok, ktorý na serveri je; inak by rezerva nemala hranicu.
      expect(await vysledok(z.obalka(p, { dok: inde, druh: 4 }))).toMatchObject({ kod: 'plny' })
      expect(await vysledok(z.obalka(p, { dok: vKosi, druh: 4 }))).toHaveProperty('por')
      expect(await vysledok(z.obalka(p, { dok: vKosi, druh: 4 }))).toMatchObject({ kod: 'plny' })
      // Zajtra prejdú ďalšie stovky zmazaní, nie však neobmedzene.
      await maly.posunHodiny(DEN)
      let prijatych = 0
      for (let i = 0; i < 6; i++) {
        const { vysledky } = await s.posliObalky(0, ...Array.from({ length: 100 }, () => z.obalka(p, { druh: 3, velkost: 60 })))
        prijatych += vysledky.filter((v) => 'por' in v).length
        await maly.posunHodiny(DEN + (i + 1) * 61_000)
      }
      console.log(`V20: na druhý deň prešlo ${prijatych} náhrobkov`)
      expect(prijatych).toBeGreaterThan(100)
      expect(prijatych).toBeLessThan(400)
    } finally {
      await maly.zastav()
    }
  }, 30_000)

  it('V21 „naposledy videné“ sa zapíše najviac raz za týždeň a pripojené zariadenie má čas presný', async () => {
    // Vlastný server: posúva dni a počítadlá služby by iným testom nesedeli.
    const maly = await spustiSkusobnyServer()
    try {
      const { u: ucet, z, p, s } = await ucetNa(maly)
      const druhe = ucet.zariadenie()
      const videne = async () => {
        const r = await maly.sql<{ zariadenie: string; naposledy: number }>(p, 'SELECT zariadenie, naposledy FROM zariadenia')
        return new Map(r.map((x) => [x.zariadenie, x.naposledy]))
      }
      await (await prihlas(maly.url, druhe, p)).s.zavri()
      const prve = (await videne()).get(druhe.id)!
      // Šesť dní po sebe sa nezapíše nič, siedmy deň áno.
      const pred = (await maly.stav()).zapisane
      for (let i = 1; i <= 6; i++) {
        await maly.posunHodiny(i * DEN)
        const { s: t, vitaj } = await prihlas(maly.url, druhe, p)
        const moje = vitaj.zariadenia.find((x) => x.zariadenie === druhe.id)!
        expect(moje.naposledy).toBeGreaterThan(Date.now() + i * DEN - 60_000)
        await t.zavri()
      }
      expect((await videne()).get(druhe.id)).toBe(prve)
      expect((await maly.stav()).zapisane).toBe(pred)
      await maly.posunHodiny(7 * DEN + 1_000)
      await (await prihlas(maly.url, druhe, p)).s.zavri()
      expect((await videne()).get(druhe.id)).toBeGreaterThan(prve + 7 * DEN)
      // Prvé zariadenie je pripojené celý čas; keď po desiatich dňoch odíde, čas sa doplní.
      await maly.posunHodiny(10 * DEN)
      await s.zavri()
      await chvilu(100)
      expect((await videne()).get(z.id)).toBeGreaterThan(Date.now() + 10 * DEN - 60_000)
      await maly.posunHodiny(0)
    } finally {
      await maly.zastav()
    }
  }, 30_000)

  it('V22 počet živých účtov sa udržiava, raz za deň sa opraví a miesto určuje premenná', async () => {
    const maly = await spustiSkusobnyServer({ nastavenia: { UCTY_MAX: '4', VELKOST_MAX_MB: '10' } })
    try {
      const skus = async (): Promise<string> => {
        const u = new Ucet()
        const t = await Spojenie.otvor(maly.url, u.sukromny)
        t.posli(spravaZaloz(u.zariadenie(), u.sukromny, (await t.cakaj('vyzva')).nonce))
        return t.jednaZ(['vitaj', 'chyba']).then((m) => (m.typ === 'chyba' ? m.kod : 'ok'))
      }
      const den = Math.floor(Date.now() / DEN)
      const pocet = async () => (await maly.sqlSchranky<{ hodnota: number }>('brana', "SELECT hodnota FROM pocitadla WHERE k = 'zivi_sukromny'"))[0]?.hodnota
      const nastav = (k: string, d: number, h: number) => maly.sqlSchranky('brana', 'INSERT OR REPLACE INTO pocitadla(k, den, hodnota) VALUES(?, ?, ?)', k, d, h)
      const x = await ucetNa(maly)
      expect(await skus()).toBe('ok')
      expect(await pocet()).toBe(2)
      // Zápis do priestoru počet nezmení, zmazanie ho zníži.
      await x.s.posliObalky(0, ...Array.from({ length: 100 }, () => x.z.obalka(x.p)))
      await x.s.zavri()
      await chvilu(300)
      expect(await pocet()).toBe(2)
      const { s: rusi } = await prihlas(maly.url, x.z, x.p)
      rusi.posli({ typ: 'zmaz_priestor', vyrok: x.u.vyrokZmaz(x.p) })
      await rusi.chyba()
      await chvilu(100)
      expect(await pocet()).toBe(1)
      // Počíta sa z udržiavaného čísla, nie z celej tabuľky; keby sa pokazilo, na druhý deň sa samo opraví.
      await nastav('zivi_sukromny', den, 4)
      expect(await skus()).toBe('plny')
      await maly.posunHodiny(DEN)
      expect(await skus()).toBe('ok')
      expect(await pocet()).toBe(2)
      // Strop miesta je premenná.
      await nastav('velkost_mb', 0, 10)
      expect(await skus()).toBe('plny')
      await nastav('velkost_mb', 0, 9)
      expect(await skus()).toBe('ok')
    } finally {
      await maly.zastav()
    }
  }, 30_000)

  it('V7 deň účtu: jedna obálka je jeden zapísaný riadok', async () => {
    const { ucet, z, p, s } = await novyUcet()
    const pred = (await server.stav()).zapisane
    for (let i = 0; i < 60; i++) await s.posliObalky(0, z.obalka(p))
    const poObalkach = (await server.stav()).zapisane - pred
    expect(poObalkach).toBe(60)
    // Desať otvorení každého z dvoch zariadení.
    const druhe = ucet.zariadenie()
    for (let i = 0; i < 10; i++) for (const x of [z, druhe]) await (await prihlas(url, x, p)).s.zavri()
    const spolu = (await server.stav()).zapisane - pred
    console.log(`V7: 60 obálok = ${poObalkach} riadkov, celý deň účtu = ${spolu} riadkov (odhad 65)`)
    expect(spolu).toBeLessThanOrEqual(97)
  }, 30_000)

  it('uspávanie medzi obálkami nestratí počet zapísaných riadkov', async () => {
    const { z, p, s } = await novyUcet()
    const sucet = async () => (await server.sqlSchranky<{ hodnota: number }>('brana', "SELECT hodnota FROM pocitadla WHERE k = 'riadky'"))[0]?.hodnota ?? 0
    const pred = await sucet()
    for (let i = 0; i < 3; i++) {
      await s.posliObalky(0, ...Array.from({ length: 70 }, () => z.obalka(p)))
      await spracovane(s) // aj hlásenie bráne
      await server.uspi(p)
      await server.posunHodiny((i + 1) * 61_000)
    }
    await s.posliObalky(0, z.obalka(p))
    await spracovane(s)
    await server.posunHodiny(0)
    expect(await sucet()).toBeGreaterThanOrEqual(pred + 200)
  })
})

describe('čítanie', () => {
  /** Rad s `pocet` platnými riadkami v okruhu; obsah je náhodný, server doň aj tak nevidí. */
  const naplnRad = async (kde: SkusobnyServer, priestor: string, pocet: number, okruh = 0): Promise<void> => {
    await kde.sql(priestor, `WITH RECURSIVE c(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM c WHERE i < ${pocet})
      INSERT INTO zmeny_${okruh} SELECT i, randomblob(16), 1, randomblob(8), randomblob(60) FROM c`)
    // Riadky nepribudli dnes: do denného podielu zápisov sa nerátajú a priestor nie je nový.
    await dospely(kde, priestor)
    await kde.sql(priestor, "INSERT OR REPLACE INTO meta VALUES('den', ?), ('nahlasene', ?)", `${Math.floor(Date.now() / DEN)}:${pocet}`, pocet)
    await kde.uspi(priestor)
  }
  /** Nastaví, akoby priestor dnes už prečítal `riadkov` riadkov. */
  const dnesPrecitane = async (kde: SkusobnyServer, priestor: string, riadkov: number): Promise<void> => {
    await dospely(kde, priestor)
    await kde.sql(priestor, "INSERT OR REPLACE INTO meta VALUES('citane', ?)", `${Math.floor(Date.now() / DEN)}:${riadkov}:${riadkov}`)
    await kde.uspi(priestor)
  }
  /** Stiahne rad od kurzora po koniec ako skutočný klient; pri odmietnutí vráti chybu. */
  const stiahni = async (s: Spojenie, okruh: 0 | 1 = 0, od = 0, stopaOd: string | null = null) => {
    let [kurzor, st, obalok] = [od, stopaOd, 0]
    for (;;) {
      s.posli({ typ: 'daj', okruh, od: kurzor, stopa: st })
      const m = await s.jednaZ(['zmeny', 'chyba'], 10_000)
      if (m.typ === 'chyba') return { obalok, kurzor, stopa: st, chyba: m }
      obalok += m.obalky.length
      kurzor = m.do
      st = m.stopa
      if (m.koniec) return { obalok, kurzor, stopa: st, chyba: undefined }
    }
  }
  const polnoc = () => (Math.floor(Date.now() / DEN) + 1) * DEN

  it('V17 mazanie, budík a prihlásenie neprechádzajú rad ani náhrobky zbytočne', async () => {
    const { r, zh, sh } = await novaRodina()
    await naplnRad(server, r.id, 5_000)
    await naplnRad(server, r.id, 5_000, 1)
    await server.sql(r.id, "INSERT OR REPLACE INTO meta VALUES('den', ?), ('nahlasene', 10000)", `${Math.floor(Date.now() / DEN)}:10000`)
    // Pred 20 dňami zmazaných 300 vecí; budík na ne čaká.
    await sh.posliObalky(0, zh.obalka(r.id, { druh: 3 }))
    await server.sql(r.id, `WITH RECURSIVE c(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM c WHERE i < 300)
      INSERT INTO nahrobky SELECT 0, randomblob(16), ? + i, 0, '[]' FROM c`, Date.now() + 40 * DEN)
    await server.uspi(r.id)
    const riadkov: Record<string, number> = {}
    const zmeraj = async (co: string, uloha: () => Promise<unknown>) => {
      const pred = (await server.stav()).precitane
      await uloha()
      riadkov[co] = (await server.stav()).precitane - pred
    }
    const [{ stopa: st }] = (await server.sql<{ stopa: { hex: string } }>(r.id, 'SELECT stopa FROM zmeny_0 WHERE por = 5001')) as [{ stopa: { hex: string } }]
    await server.uspi(r.id)
    await zmeraj('prebudenie a daj na konci radu', () => stiahni(sh, 0, 5_001, st.hex))
    await zmeraj('posli 1 zmena', () => sh.posliObalky(0, zh.obalka(r.id)))
    await zmeraj('posli 50 náhrobkov', () => sh.posliObalky(0, ...Array.from({ length: 50 }, () => zh.obalka(r.id, { druh: 3 }))))
    await zmeraj('posli 20 okamžitých zmazaní', () =>
      sh.posliObalky(1, ...Array.from({ length: 20 }, () => zh.obalka(r.id, { okruh: 1, druh: 3, hned: true }))))
    await zmeraj('ping', async () => sh.posliBajty('ping'))
    await zmeraj('opakované prihlásenie', async () => (await prihlas(url, zh, r.id)).s)
    await zmeraj('daj, dávka 2 000 riadkov', () => sh.daj(0))
    await server.posunHodiny(50 * DEN)
    await zmeraj('budík, 351 zmazaných vecí', () => server.budik(r.id))
    await server.posunHodiny(0)
    console.log(`V17: prečítané riadky pri rade 2 × 5 000: ${JSON.stringify(riadkov)}`)
    expect(riadkov['posli 1 zmena']).toBeLessThan(30)
    expect(riadkov['posli 50 náhrobkov']).toBeLessThan(200)
    expect(riadkov['posli 20 okamžitých zmazaní']).toBeLessThan(5_500)
    expect(riadkov['ping']).toBe(0)
    expect(riadkov['opakované prihlásenie']).toBeLessThan(60)
    expect(riadkov['budík, 351 zmazaných vecí']).toBeLessThan(8_000)
    expect(await server.sql(r.id, 'SELECT * FROM nahrobky WHERE hotovo = 0')).toEqual([])
  }, 30_000)

  it('V17 veci zmazané v ten istý deň majú jeden budík', async () => {
    const { z, p, s } = await novyUcet()
    const budiky = new Set<number | null>()
    for (let i = 0; i < 3; i++) {
      const dok = nahodneId()
      await s.posliObalky(0, z.obalka(p, { dok }), z.obalka(p, { dok, druh: 3 }))
      budiky.add(await server.budik(p))
    }
    expect(budiky.size).toBe(1)
    const budik = [...budiky][0]!
    // Nikdy nie skôr než po 30 dňoch a najviac o deň neskôr.
    expect(budik % DEN).toBe(0)
    expect(budik).toBeGreaterThan(Date.now() + 30 * DEN - 60_000)
    expect(budik).toBeLessThanOrEqual(Date.now() + 31 * DEN)
    await server.posunHodiny(budik - Date.now())
    await server.budik(p)
    await server.posunHodiny(0)
    expect((await s.daj(0)).obalky.filter((o) => o.length === DLZKA_HLAVICKY)).toHaveLength(3)
  })

  it('V18 poctivá rodina s plným radom na strop čítania nenarazí', async () => {
    // Šesť ľudí, 60 MB kvóta: 250 000 riadkov po najmenej 240 B. Prečíta ich nové zariadenie aj zariadenie
    // obnovené záchranným kódom, ostatných 16 celý deň otvára aplikáciu a dočítava, čo pribudlo.
    const ludia = Array.from({ length: 6 }, () => new Ucet())
    const r = new Rodina(ludia[0]!)
    const zariadenia = ludia.flatMap((u, i) => Array.from({ length: i < 4 ? 3 : 2 }, () => u.zariadenie()))
    const { s } = await zaloz(url, zariadenia[0]!, r.id, r.retaz)
    for (const u of ludia.slice(1)) await pridajZaznam(s, r, r.pridaj(ludia[0]!, u, 'dospely'))
    await naplnRad(server, r.id, 200_000)
    await naplnRad(server, r.id, 50_000, 1)
    await server.sql(r.id, "INSERT OR REPLACE INTO meta VALUES('den', ?), ('nahlasene', 250000)", `${Math.floor(Date.now() / DEN)}:250000`)
    await server.uspi(r.id)
    const { precitane: pred, zapisane } = await server.stav()
    let kurzory: { kurzor: number; stopa: string | null }[] = []
    for (const z of [ludia[1]!.zariadenie(), ludia[2]!.zariadenie()]) {
      const { s: t } = await prihlas(url, z, r.id)
      const v = [await stiahni(t, 0), await stiahni(t, 1)]
      expect(v.map((x) => [x.chyba, x.obalok])).toEqual([[undefined, 200_000], [undefined, 50_000]])
      kurzory = v
      await t.zavri()
    }
    // Stráženie čítania nesmie míňať zápisy: pol milióna prečítaných riadkov, len stovky zapísaných.
    const strazenie = (await server.stav()).zapisane - zapisane
    expect(strazenie).toBeLessThan(500)
    for (let kolo = 0; kolo < 10; kolo++) {
      await s.posliObalky(0, ...Array.from({ length: 36 }, () => zariadenia[0]!.obalka(r.id)))
      for (const z of zariadenia) {
        const { s: t } = await prihlas(url, z, r.id)
        const v = await stiahni(t, 0, kurzory[0]!.kurzor, kurzory[0]!.stopa)
        expect([v.chyba, v.obalok]).toEqual([undefined, 36 * (kolo + 1)])
        await t.zavri()
      }
      await server.posunHodiny((kolo + 1) * 61_000)
    }
    await server.posunHodiny(0)
    console.log(`V18: deň plnej rodiny s dvoma úplnými stiahnutiami prečítal ${(await server.stav()).precitane - pred} riadkov z podielu 1 000 000; dve stiahnutia zapísali ${strazenie}`)
  }, 180_000)

  it('V18 poctivý účet s plným súkromným radom stiahne štyri zariadenia v jeden deň', async () => {
    const { ucet, p } = await novyUcet()
    await naplnRad(server, p, 21_000)
    for (let i = 0; i < 4; i++) {
      const { s } = await prihlas(url, ucet.zariadenie(), p)
      expect(await stiahni(s)).toMatchObject({ obalok: 21_000, chyba: undefined })
      await s.zavri()
    }
  }, 60_000)

  it('V18 slučka sťahovania sa zastaví aj cez uspávanie a nové spojenia, iný priestor ide ďalej, po polnoci znova', async () => {
    const { ucet, z, p, s } = await novyUcet()
    // Jedno stiahnutie je menej než 2 000 riadkov, takže sa samo nezapíše; počet drží príloha spojenia.
    await naplnRad(server, p, 1_500)
    await dnesPrecitane(server, p, 250_000)
    const zapisanePred = (await server.stav()).zapisane
    const slucka = ucet.zariadenie()
    let t = (await prihlas(url, slucka, p)).s
    let kol = 0
    let chyba
    for (; kol < 80 && !chyba; kol++) {
      chyba = (await stiahni(t)).chyba
      // Pokazený klient so sťahovaním počká, kým objekt zaspí, alebo sa pripojí znova.
      if (kol % 4 < 2) await server.uspi(p)
      else {
        await t.zavri()
        t = (await prihlas(url, slucka, p)).s
      }
    }
    // Podiel je 300 000: zvyšných 50 000 je 33 stiahnutí, k tomu prihlásenia a prebudenia.
    console.log(`V18: slučka sa zastavila po ${kol} stiahnutiach a ${(await server.stav()).zapisane - zapisanePred} zapísaných riadkoch`)
    expect(chyba).toMatchObject({ kod: 'preplnene', na: 'daj', okruh: 0, skus_po: polnoc() })
    expect(kol).toBeGreaterThan(28)
    expect(kol).toBeLessThanOrEqual(34)
    expect((await server.stav()).zapisane - zapisanePred).toBeLessThan(60)
    // Písať sa dá ďalej a zariadenie, ktorému chýba len koniec, ho dostane aj po úplnom vyčerpaní podielu.
    await dnesPrecitane(server, p, 300_000)
    const o = z.obalka(p)
    expect((await s.posliObalky(0, o)).vysledky[0]).toMatchObject({ por: 1_501 })
    const [{ stopa: st }] = (await server.sql<{ stopa: { hex: string } }>(p, 'SELECT stopa FROM zmeny_0 WHERE por = 1500')) as [{ stopa: { hex: string } }]
    expect((await s.daj(0, 1_500, st.hex)).obalky).toEqual([o])
    expect((await s.daj(0, 1_501, stopa(o))).koniec).toBe(true)
    // Iný účet nič nezistí.
    const iny = await novyUcet()
    await naplnRad(server, iny.p, 3_000)
    expect(await stiahni(iny.s)).toMatchObject({ obalok: 3_000, chyba: undefined })
    await server.posunHodiny(polnoc() - Date.now() + 1_000)
    expect(await stiahni(t)).toMatchObject({ obalok: 1_501, chyba: undefined })
    await server.posunHodiny(0)
  }, 60_000)

  it('V18 nad podielom sa odloží aj okamžité zmazanie, členstvo a kľúče až po rezerve', async () => {
    const { r, zd, sd } = await novaRodina()
    const daj = async () => {
      sd.posli({ typ: 'daj_clenstvo', od: 0 })
      sd.posli({ typ: 'daj_kluce', okruh: 0 })
      return [(await sd.jednaZ(['zaznamy', 'chyba'])).typ, (await sd.jednaZ(['kluce', 'chyba'])).typ]
    }
    const dok = nahodneId()
    await sd.posliObalky(1, zd.obalka(r.id, { dok, okruh: 1 }))
    sd.prijate.splice(0)
    await dnesPrecitane(server, r.id, 1_000_000)
    const hned = zd.obalka(r.id, { dok, okruh: 1, druh: 3, hned: true })
    expect((await sd.posliObalky(1, hned)).vysledky[0]).toMatchObject({ kod: 'preplnene' })
    expect(await sd.chyba()).toMatchObject({ na: 'posli', kod: 'preplnene' })
    expect(await daj()).toEqual(['zaznamy', 'kluce'])
    await dnesPrecitane(server, r.id, 1_020_000)
    expect(await daj()).toEqual(['chyba', 'chyba'])
    await server.posunHodiny(DEN)
    expect((await sd.posliObalky(1, hned)).vysledky[0]).toHaveProperty('por')
    expect((await sd.daj(1)).obalky[0]!.length).toBe(DLZKA_HLAVICKY)
    await server.posunHodiny(0)
  })

  it('V19 čerstvé účty neminú ani rozpočet čítania; koniec radu dostane každý', async () => {
    const maly = await spustiSkusobnyServer({ nastavenia: { CITANIE_MAX: '100000' } })
    try {
      const novy = async (starsi: boolean) => {
        const u = new Ucet()
        const z = u.zariadenie()
        const { s } = await zaloz(maly.url, z, u.sukromny)
        await naplnRad(maly, u.sukromny, 4_000)
        if (!starsi) await maly.sql(u.sukromny, "INSERT OR REPLACE INTO meta VALUES('zalozeny', ?)", Math.floor(Date.now() / DEN))
        await maly.uspi(u.sukromny)
        return s
      }
      const starsi = await novy(true)
      let stiahnutych = 0
      for (const s of await Promise.all([0, 1, 2, 3].map(() => novy(false)))) {
        for (let i = 0; i < 12 && !(await stiahni(s)).chyba; i++) stiahnutych += 1
      }
      console.log(`V19: štyri čerstvé účty stiahli rad ${stiahnutych}-krát, spolu ${stiahnutych * 4_000} riadkov zo 100 000`)
      expect(stiahnutych * 4_000).toBeGreaterThan(12_000)
      expect(stiahnutych * 4_000).toBeLessThanOrEqual(25_000 + 4 * 14_000)
      for (let i = 0; i < 5; i++) expect((await stiahni(starsi)).chyba).toBeUndefined()
    } finally {
      await maly.zastav()
    }
  }, 60_000)

  it('V18 denný rozpočet čítania celej služby zastaví veľké sťahovanie všetkým a po polnoci ho pustí', async () => {
    const maly = await spustiSkusobnyServer({ nastavenia: { CITANIE_MAX: '30000' } })
    try {
      const ucty = await Promise.all([0, 1].map(async () => {
        const u = new Ucet()
        const z = u.zariadenie()
        const { s } = await zaloz(maly.url, z, u.sukromny)
        await naplnRad(maly, u.sukromny, 6_000)
        return { z, p: u.sukromny, s }
      }))
      const [a, b] = ucty as [(typeof ucty)[0], (typeof ucty)[0]]
      let stiahnutych = 0
      const zastav = async (u: typeof a) => {
        for (let i = 0; i < 20; i++) {
          const { chyba } = await stiahni(u.s)
          if (chyba) return chyba
          stiahnutych += 1
        }
        return undefined
      }
      expect(await zastav(a)).toMatchObject({ kod: 'preplnene', skus_po: polnoc() })
      // Druhý priestor sa o zastavení dozvie pri svojom prvom hlásení.
      expect(await zastav(b)).toMatchObject({ kod: 'preplnene' })
      console.log(`V18: pri rozpočte 30 000 riadkov prešlo ${stiahnutych} stiahnutí po 6 000 riadkov`)
      expect(stiahnutych).toBeGreaterThanOrEqual(5)
      expect(stiahnutych).toBeLessThanOrEqual(8)
      // Zápisy idú ďalej.
      expect((await a.s.posliObalky(0, a.z.obalka(a.p))).vysledky[0]).toHaveProperty('por')
      await maly.posunHodiny(polnoc() - Date.now() + 1_000)
      expect((await stiahni(a.s)).obalok).toBe(6_001)
    } finally {
      await maly.zastav()
    }
  }, 60_000)
})

describe('mazanie', () => {
  it('S17 (server) po 30 dňoch ostanú z obálok len hlavičky, náhrobok celý a poradie platí', async () => {
    const { z, p, s } = await novyUcet()
    const dok = nahodneId()
    const iny = z.obalka(p)
    const nahrobok = z.obalka(p, { dok, druh: 3 })
    await s.posliObalky(0, z.obalka(p, { dok }), iny, z.obalka(p, { dok }), nahrobok)
    await server.posunHodiny(29 * DEN)
    expect(await server.budik(p)).toBeGreaterThan(Date.now() + 29 * DEN)
    expect((await s.daj(0)).obalky.every((o) => o.length > DLZKA_HLAVICKY)).toBe(true)
    await server.posunHodiny(31 * DEN)
    await server.budik(p)
    await server.posunHodiny(0)
    const zmeny = await s.daj(0)
    expect(zmeny.obalky.map((o) => o.length === DLZKA_HLAVICKY)).toEqual([true, false, true, false])
    expect(dekodujObalku(zmeny.obalky[0]!)).toMatchObject({ prazdna: true, dok })
    expect(zmeny.obalky[1]).toEqual(iny)
    expect(zmeny.obalky[3]).toEqual(nahrobok)
    expect(zmeny).toMatchObject({ do: 4, koniec: true, stopa: stopa(nahrobok) })
    // Kurzor, ktorý ukazuje na vyprázdnený riadok, platí ďalej.
    const st = (await server.sql<{ stopa: { hex: string } }>(p, 'SELECT stopa FROM zmeny_0 WHERE por = 3'))[0]!.stopa.hex
    expect((await s.daj(0, 3, st)).obalky).toEqual([nahrobok])
  })

  it('S18 (server) obnovenie do 30 dní náhrobok zruší', async () => {
    const { z, p, s } = await novyUcet()
    const dok = nahodneId()
    await s.posliObalky(0, z.obalka(p, { dok }), z.obalka(p, { dok, druh: 3 }))
    await server.posunHodiny(29 * DEN)
    await s.posliObalky(0, z.obalka(p, { dok, druh: 4 }))
    await server.posunHodiny(60 * DEN)
    await server.budik(p)
    await server.posunHodiny(0)
    expect((await s.daj(0)).obalky.every((o) => o.length > DLZKA_HLAVICKY)).toBe(true)
    expect(await server.sql(p, 'SELECT * FROM nahrobky')).toEqual([])
  })

  it('S20 (server) náhrobok dieťaťa pôsobí len vo vlastnom okruhu a hned v okruhu vsetci sa odmietne', async () => {
    const { r, zd, zc, sd, sc } = await novaRodina()
    const dok = nahodneId()
    await sd.posliObalky(1, zd.obalka(r.id, { dok, okruh: 1 }))
    await sc.posliObalky(0, zc.obalka(r.id, { dok, druh: 3 }))
    await server.posunHodiny(31 * DEN)
    await server.budik(r.id)
    await server.posunHodiny(0)
    expect((await sd.daj(1)).obalky[0]!.length).toBeGreaterThan(DLZKA_HLAVICKY)
    // Príznak `hned` sa do okruhu `vsetci` nedá ani zakódovať, útočník ho dopíše ručne.
    const podvrh = zc.obalka(r.id, { druh: 3 })
    podvrh[39] = 1
    expect((await sc.posliObalky(0, podvrh)).vysledky[0]).toMatchObject({ kod: 'nespravne' })
  })

  it('S34 (server) hned v okruhu dospeli vyprázdni obsah okamžite a natrvalo', async () => {
    const { r, zd, sd } = await novaRodina()
    const dok = nahodneId()
    await sd.posliObalky(1, zd.obalka(r.id, { dok, okruh: 1 }), zd.obalka(r.id, { dok, okruh: 1, druh: 3, hned: true }))
    expect((await sd.daj(1)).obalky.map((o) => o.length === DLZKA_HLAVICKY)).toEqual([true, false])
    for (const druh of [1, 4] as const) {
      expect((await sd.posliObalky(1, zd.obalka(r.id, { dok, okruh: 1, druh }))).vysledky[0]).toMatchObject({ kod: 'zmazany' })
    }
  })

  it('S32 (server) zoznam príloh náhrobku sa uloží a zlúči', async () => {
    const { z, p, s } = await novyUcet()
    const dok = nahodneId()
    const [a, c] = [nahodneId(), nahodneId()]
    for (const id of [a, c]) {
      s.posli({ typ: 'posli', cislo: 1, okruh: 0, prilohy: { [dok]: [id] }, obalky: [z.obalka(p, { dok, druh: 3 })] })
      await s.cakaj('prijate')
    }
    const [r] = await server.sql<{ prilohy: string }>(p, 'SELECT prilohy FROM nahrobky')
    expect(new Set(JSON.parse(r!.prilohy) as string[])).toEqual(new Set([a, c]))
  })
})

describe('rodina', () => {
  it('R3 dieťa nedostane ani nezapíše nič z okruhu dospeli', async () => {
    const { r, zc, zd, sc, sd, sh } = await novaRodina()
    await sd.posliObalky(1, zd.obalka(r.id, { okruh: 1 }))
    await sh.cakaj('nove')
    sc.posli({ typ: 'posli', cislo: 1, okruh: 1, obalky: [zc.obalka(r.id, { okruh: 1 })] })
    expect((await sc.chyba()).kod).toBe('bez_prava')
    sc.posli({ typ: 'daj', okruh: 1, od: 0, stopa: null })
    expect((await sc.chyba()).kod).toBe('bez_prava')
    sc.posli({ typ: 'daj_kluce', okruh: 1 })
    expect((await sc.chyba()).kod).toBe('bez_prava')
    expect(sc.prijate.filter((m) => m.typ !== 'pritomni' && m.typ !== 'predzvesti')).toEqual([])
    const { vitaj } = await prihlas(url, zc, r.id)
    expect(vitaj.okruhy.map((o) => o.okruh)).toEqual([0])
  })

  it('R4 (server) starý záznam, cudzí podpis a skrátená reťaz sa neprijmú', async () => {
    const { H, C, D, r, sh, sc } = await novaRodina()
    const starePridanie = r.retaz[1]!
    await pridajZaznam(sh, r, r.zaznam(H, { ukon: 'zmen_rolu', clen: D.clen, rola: 'dieta' }))
    sc.posli({ typ: 'clenstvo', n: r.retaz.length, zaznam: starePridanie })
    expect(await sc.chyba()).toMatchObject({ kod: 'clenstvo', n: 3 })
    sc.posli({ typ: 'clenstvo', n: 2, zaznam: starePridanie })
    expect((await sc.chyba()).kod).toBe('clenstvo')
    // Dieťa si samo zvýši rolu, alebo podpíše v mene hlavného účtu.
    sc.posli({ typ: 'clenstvo', n: 4, zaznam: r.zaznam(C, { ukon: 'zmen_rolu', clen: C.clen, rola: 'hlavny' }) })
    expect((await sc.chyba()).kod).toBe('bez_prava')
    sc.posli({ typ: 'clenstvo', n: 4, zaznam: r.zaznam(C, { ukon: 'zmen_rolu', clen: C.clen, rola: 'hlavny', podpisal: H.identita.pk }) })
    expect((await sc.chyba()).kod).toBe('bez_prava')
    // Záznam z inej rodiny toho istého zakladateľa (K10).
    const ina = new Rodina(H)
    ina.retaz.push(...r.retaz.slice(1))
    sh.posli({ typ: 'clenstvo', n: 4, zaznam: ina.pridaj(H, new Ucet(), 'dieta') })
    expect((await sh.chyba()).kod).toBe('bez_prava')
    sh.posli({ typ: 'daj_clenstvo', od: 0 })
    expect((await sh.cakaj('zaznamy')).zaznamy).toEqual(r.retaz)
  })

  it('R8 (server) z dvoch súbežných záznamov a epoch sa prijme jeden', async () => {
    const { H, D, C, r, sh, sd, zd } = await novaRodina()
    await pridajZaznam(sh, r, r.zaznam(H, { ukon: 'zmen_rolu', clen: D.clen, rola: 'hlavny' }))
    expect(await sd.zatvorene).toBe(ZATVORENIE.zmenaClenstva)
    const { s: sd2 } = await prihlas(url, zd, r.id)
    sh.posli({ typ: 'clenstvo', n: 4, zaznam: r.zaznam(H, { ukon: 'zmen_rolu', clen: C.clen, rola: 'dospely' }) })
    sd2.posli({ typ: 'clenstvo', n: 4, zaznam: r.zaznam(D, { ukon: 'odober', clen: C.clen }) })
    await spracovane(sh, sd2)
    expect([sh, sd2].flatMap((s) => chybyOd(s, 'clenstvo'))).toHaveLength(1)
    sh.prijate.length = 0
    sh.posli({ typ: 'daj_clenstvo', od: 4 })
    const { zaznamy } = await sh.cakaj('zaznamy')
    expect(zaznamy).toHaveLength(1)
    r.retaz.push(new Uint8Array(zaznamy[0]!))
    // Epochy: obaja chcú 1, prijme sa prvá.
    for (const [s, u] of [[sh, H], [sd2, D]] as const) {
      s.posli({ typ: 'epocha', okruh: 0, nova: 1, n: 4, baliky: [u.balik(r.id, 0, 1, r.retaz, H.clen), u.balik(r.id, 0, 1, r.retaz, D.clen)] })
    }
    await sh.cakaj('nova_epocha')
    await sd2.cakaj('nova_epocha')
    await spracovane(sh, sd2)
    const chyby = [sh, sd2].flatMap((s) => chybyOd(s, 'epocha'))
    expect(chyby).toHaveLength(1)
    expect(await server.sql(r.id, 'SELECT DISTINCT epocha FROM kluce')).toEqual([{ epocha: 1 }])
  })

  it('R9 (server) balík nepodpísaný hlavným účtom, pre cudzieho alebo mimo hlavy reťaze sa neuloží', async () => {
    const { H, D, C, r, sh, sd } = await novaRodina()
    const posli = async (s: Spojenie, ...baliky: Uint8Array[]) => {
      s.posli({ typ: 'epocha', okruh: 1, nova: 1, n: r.retaz.length - 1, baliky })
      return (await s.chyba()).kod
    }
    expect(await posli(sd, D.balik(r.id, 1, 1, r.retaz, H.clen))).toBe('bez_prava')
    expect(await posli(sh, D.balik(r.id, 1, 1, r.retaz, D.clen))).toBe('bez_prava')
    expect(await posli(sh, H.balik(r.id, 1, 1, r.retaz, C.clen))).toBe('bez_prava') // dieťa na okruh nemá právo
    expect(await posli(sh, H.balik(r.id, 1, 1, r.retaz, new Ucet().clen))).toBe('bez_prava')
    expect(await posli(sh, H.balik(r.id, 1, 1, r.retaz.slice(0, 2), D.clen))).toBe('bez_prava') // staršia hlava
    expect(await posli(sh, H.balik(nahodneId(), 1, 1, r.retaz, D.clen))).toBe('bez_prava') // iná rodina (K10)
    expect(await posli(sh, H.balik(r.id, 1, 2, r.retaz, D.clen))).toBe('bez_prava') // iná epocha než v hlavičke
    expect(await server.sql(r.id, 'SELECT * FROM kluce')).toEqual([])
    sh.posli({ typ: 'epocha', okruh: 1, nova: 2, n: 2, baliky: [] })
    expect(await sh.chyba()).toMatchObject({ kod: 'epocha', aktualna: 0 })
  })

  it('R13 (server) posledný hlavný účet sa nedá odobrať ani znížiť a rodina s členmi zmazať', async () => {
    const { H, r, sh } = await novaRodina()
    for (const z of [r.zaznam(H, { ukon: 'odober', clen: H.clen }), r.zaznam(H, { ukon: 'zmen_rolu', clen: H.clen, rola: 'dospely' })]) {
      sh.posli({ typ: 'clenstvo', n: 3, zaznam: z })
      expect((await sh.chyba()).kod).toBe('bez_prava')
    }
    sh.posli({ typ: 'zmaz_priestor', vyrok: H.vyrokZmaz(r.id) })
    expect((await sh.chyba()).kod).toBe('bez_prava')
  })

  it('R20 (server) hlavný účet dostane zoznam členov bez kľúča a doplní ich', async () => {
    const { H, D, r, zh, zd, sd } = await novaRodina()
    const { s, vitaj } = await prihlas(url, zh, r.id)
    const chyba = (o: number) => vitaj.chybaju_kluce!.filter((x) => x.okruh === o).map((x) => x.clen)
    expect(chyba(0)).toHaveLength(3)
    expect(new Set(chyba(1))).toEqual(new Set([H.clen, D.clen]))
    s.posli({ typ: 'odovzdaj_okruh', okruh: 1, pre: D.clen, baliky: [H.balik(r.id, 1, 0, r.retaz, D.clen)] })
    await s.cakaj('hotovo')
    // Čakajúci člen sa o kľúči dozvie hneď a dostane ho.
    await sd.cakaj('nova_epocha')
    sd.posli({ typ: 'daj_kluce', okruh: 1 })
    expect((await sd.cakaj('kluce')).baliky).toHaveLength(1)
    expect((await prihlas(url, zh, r.id)).vitaj.chybaju_kluce).not.toContainEqual({ clen: D.clen, okruh: 1 })
    expect((await prihlas(url, zd, r.id)).vitaj.chybaju_kluce).toBeUndefined()
  })

  it('R23 (server) balík od bývalého hlavného účtu sa po výmene kľúča ráta ako chýbajúci', async () => {
    const { H, D, C, r, zh, zd, sh, sd } = await novaRodina()
    await pridajZaznam(sh, r, r.zaznam(H, { ukon: 'zmen_rolu', clen: D.clen, rola: 'hlavny' }))
    await sd.zatvorene
    const { s: sd2 } = await prihlas(url, zd, r.id)
    for (const u of [H, D, C]) {
      sd2.posli({ typ: 'odovzdaj_okruh', okruh: 0, pre: u.clen, baliky: [D.balik(r.id, 0, 0, r.retaz, u.clen)] })
      await sd2.cakaj('hotovo')
    }
    const chyba = async () => (await prihlas(url, zh, r.id)).vitaj.chybaju_kluce!.filter((x) => x.okruh === 0).map((x) => x.clen)
    expect(await chyba()).toEqual([])
    await pridajZaznam(sh, r, r.zaznam(H, { ukon: 'odober', clen: D.clen }))
    expect(new Set(await chyba())).toEqual(new Set([H.clen, C.clen]))
    for (const u of [H, C]) {
      sh.posli({ typ: 'odovzdaj_okruh', okruh: 0, pre: u.clen, baliky: [H.balik(r.id, 0, 0, r.retaz, u.clen)] })
      await sh.cakaj('hotovo')
    }
    expect(await chyba()).toEqual([])
  })

  it('R21 (server) po odobratí a znížení roly server spojenie hneď zavrie a nič ďalšie mu nepošle', async () => {
    const { H, D, C, r, zh, zd, sh, sd, sc } = await novaRodina()
    // Všetko naraz bez čakania: záznam a hneď za ním zmena v okruhu.
    sh.posli({ typ: 'clenstvo', n: 3, zaznam: r.zaznam(H, { ukon: 'zmen_rolu', clen: D.clen, rola: 'dieta' }) })
    sh.posli({ typ: 'posli', cislo: 1, okruh: 1, obalky: [zh.obalka(r.id, { okruh: 1 })] })
    sd.posli({ typ: 'posli', cislo: 2, okruh: 1, obalky: [zd.obalka(r.id, { okruh: 1 })] })
    await sh.cakaj('prijate')
    expect(await sd.zatvorene).toBe(ZATVORENIE.zmenaClenstva)
    expect(sd.prijate.filter((m) => m.typ === 'nove')).toEqual([])
    r.retaz.push(new Uint8Array((await sh.cakaj('zaznamy')).zaznamy[0]!))
    sh.prijate.length = 0
    sh.posli({ typ: 'clenstvo', n: 4, zaznam: r.zaznam(H, { ukon: 'odober', clen: C.clen }) })
    sh.posli({ typ: 'posli', cislo: 3, okruh: 0, obalky: [zh.obalka(r.id)] })
    await sh.cakaj('prijate')
    expect(await sc.zatvorene).toBe(ZATVORENIE.zmenaClenstva)
    expect(sc.prijate.filter((m) => m.typ === 'nove')).toEqual([])
    const s = await Spojenie.otvor(url, r.id)
    // Dôkaz o odobratí: záznam dostal ešte pred zatvorením a znova pri ďalšom pokuse, nič novšie však nie.
    await sc.cakaj('zaznamy') // zníženie D
    const odobratie = (await sc.cakaj('zaznamy')).zaznamy[0]!
    r.retaz.push(new Uint8Array(odobratie))
    await pridajZaznam(sh, r, r.pridaj(H, new Ucet(), 'dieta'))
    s.posli(ahoj(C.zariadenie(), r.id, (await s.cakaj('vyzva')).nonce))
    expect((await s.chyba()).kod).toBe('neznamy_clen')
    expect((await s.cakaj('zaznamy')).zaznamy).toEqual(r.retaz.slice(0, 5))
    // Kto v rodine nikdy nebol, nedostane nič.
    const t = await Spojenie.otvor(url, r.id)
    t.posli(ahoj(new Ucet().zariadenie(), r.id, (await t.cakaj('vyzva')).nonce))
    expect((await t.chyba()).kod).toBe('neznamy_clen')
    expect(t.prijate).toEqual([])
  })

  it('V12 súbeh 200 obálok starej epochy a novej epochy', async () => {
    const { H, r, sh, sd, zh, zd } = await novaRodina()
    const stare = Array.from({ length: 200 }, (_, i) => (i % 2 ? zh : zd).obalka(r.id))
    stare.forEach((o, i) => {
      if (i === 90) sh.posli({ typ: 'epocha', okruh: 0, nova: 1, n: 2, baliky: [H.balik(r.id, 0, 1, r.retaz, H.clen)] })
      ;(i % 2 ? sh : sd).posli({ typ: 'posli', cislo: i, okruh: 0, obalky: [o] })
    })
    await sh.cakaj('nova_epocha')
    await sh.posliObalky(0, zh.obalka(r.id, { epocha: 1 }))
    await spracovane(sh, sd)
    const epochy = (await sh.daj(0)).obalky.map((o) => dekodujObalku(o).epocha)
    const prvaNova = epochy.indexOf(1)
    expect(prvaNova).toBeGreaterThan(0)
    expect(epochy.slice(prvaNova)).not.toContain(0)
    expect(epochy.length).toBeLessThan(201)
    const odmietnute = [...sh.prijate, ...sd.prijate].filter((m) => m.typ === 'chyba')
    expect(odmietnute.every((m) => m.typ === 'chyba' && m.kod === 'epocha' && m.aktualna === 1)).toBe(true)
  }, 30_000)

  it('S14 (server) po strate servera priestor obnoví dospelý s celou reťazou, epochu nastaví až hlavný účet', async () => {
    const { H, D, C, r, zh, zd, zc, sd } = await novaRodina()
    const o = zd.obalka(r.id)
    await sd.posliObalky(0, o)
    await server.zabudni(r.id)
    // Dieťa priestor znova nezaloží; skrátená reťaz bez vlastného člena tiež nie.
    for (const [z, retaz] of [[zc, r.retaz], [zc, r.retaz.slice(0, 2)]] as const) {
      const s = await Spojenie.otvor(url, r.id)
      const vyzva = await s.cakaj('vyzva')
      expect(vyzva.generacia).toBeNull()
      s.posli(spravaZaloz(z, r.id, vyzva.nonce, retaz, H.karta))
      expect((await s.chyba()).kod).toBe('bez_prava')
    }
    const { s, vitaj } = await zaloz(url, zd, r.id, r.retaz, H.karta)
    expect(vitaj).toMatchObject({ rola: 'dospely', clenstvo_n: 2, okruhy: [{ epocha: null }, { epocha: null }] })
    expect((await s.posliObalky(0, o)).vysledky[0]).toMatchObject({ kod: 'epocha' })
    expect(await s.chyba()).toMatchObject({ kod: 'epocha', aktualna: null })
    const { s: h } = await prihlas(url, zh, r.id)
    h.posli({ typ: 'epocha', okruh: 0, nova: 0, n: 2, baliky: [H, D, C].map((u) => H.balik(r.id, 0, 0, r.retaz, u.clen)) })
    expect((await s.cakaj('nova_epocha')).epocha).toBe(0)
    expect((await s.posliObalky(0, o)).vysledky[0]).toMatchObject({ por: 1 })
  })
})

describe('blokovanie a zmazanie priestoru', () => {
  it('P11 (server) zablokované zariadenie dostane výrok hneď aj pri ďalšom pokuse', async () => {
    const { ucet, z, p, s } = await novyUcet()
    const b = ucet.zariadenie()
    const { s: sb } = await prihlas(url, b, p)
    const vyrok = ucet.vyrokZablokuj(b.id)
    s.posli({ typ: 'zablokuj', vyrok })
    await s.cakaj('hotovo')
    const ch = await sb.chyba()
    expect(ch).toMatchObject({ kod: 'zablokovane', vyrok })
    expect(dekodujZablokuj(ch.vyrok!).zariadenie).toBe(b.id)
    expect(await sb.zatvorene).toBe(ZATVORENIE.zablokovane)
    const znova = await Spojenie.otvor(url, p)
    znova.posli(ahoj(b, p, (await znova.cakaj('vyzva')).nonce))
    expect(await znova.chyba()).toMatchObject({ kod: 'zablokovane', vyrok })
    const { vitaj } = await prihlas(url, z, p)
    expect(vitaj.zariadenia.find((x) => x.zariadenie === b.id)?.zablokovane).toBeGreaterThan(0)
  })

  it('člen rodiny nezablokuje zariadenie iného člena', async () => {
    const { D, zh, sd, r } = await novaRodina()
    sd.posli({ typ: 'zablokuj', vyrok: D.vyrokZablokuj(zh.id) })
    await sd.cakaj('hotovo') // výrok platí len pre jeho vlastný účet
    expect((await prihlas(url, zh, r.id)).vitaj.rola).toBe('hlavny')
    sd.posli({ typ: 'zablokuj', vyrok: new Ucet().vyrokZablokuj(zh.id) })
    expect((await sd.chyba()).kod).toBe('bez_prava')
  })

  it('V8 zmaz_priestor: neplatný výrok nič nezmaže, po platnom ostane len výrok', async () => {
    const { ucet, z, p, s } = await novyUcet()
    await s.posliObalky(0, z.obalka(p, { velkost: 900_000 }))
    const iny = new Ucet()
    for (const vyrok of [iny.vyrokZmaz(p), ucet.vyrokZmaz(nahodneId())]) {
      s.posli({ typ: 'zmaz_priestor', vyrok })
      expect((await s.chyba()).kod).toBe('bez_prava')
    }
    expect((await s.daj(0)).obalky).toHaveLength(1)
    const vyrok = ucet.vyrokZmaz(p)
    s.posli({ typ: 'zmaz_priestor', vyrok })
    expect(await s.chyba()).toMatchObject({ kod: 'zmazany_priestor', vyrok })
    await s.zatvorene
    const tabulky = await server.sql<{ name: string }>(p, "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_%' ESCAPE '\\'")
    expect(tabulky.map((t) => t.name)).toEqual(['meta'])
    expect((await server.sql(p, 'SELECT k FROM meta')).map((r) => r.k)).toEqual(['vyrok'])
    // S19 z 0003 §7.5: oneskorené zariadenie dostane dôkaz a priestor sa nedá založiť znova.
    const t = await Spojenie.otvor(url, p)
    const ch = await t.chyba()
    expect(ch.kod).toBe('zmazany_priestor')
    expect(dekodujZmazPriestor(ch.vyrok!)).toMatchObject({ priestor: p, identitaPk: ucet.identita.pk })
    await t.zatvorene
  })

  it('rodinu zmaže jej jediný zostávajúci člen', async () => {
    const H = new Ucet()
    const r = new Rodina(H)
    const { s } = await zaloz(url, H.zariadenie(), r.id, r.retaz)
    s.posli({ typ: 'zmaz_priestor', vyrok: H.vyrokZmaz(r.id) })
    expect((await s.chyba()).kod).toBe('zmazany_priestor')
  })
})

describe('odolnosť', () => {
  it('neznámy typ, náhodné bajty a text spojenie nezhodia', async () => {
    const { z, p, s } = await novyUcet()
    s.posliBajty(Uint8Array.of(200, 0, 0, 0, 2, 123, 125))
    s.posliBajty('text')
    for (let i = 0; i < 50; i++) s.posliBajty(crypto.getRandomValues(new Uint8Array(1 + (i * 7) % 300)))
    for (let i = 0; i < 52; i++) expect((await s.chyba()).kod).toBe('nespravne')
    expect((await s.posliObalky(0, z.obalka(p))).vysledky[0]).toMatchObject({ por: 1 })
  })

  it('V9 (server) ping dostane pong bez prebudenia objektu', async () => {
    const { p, s } = await novyUcet()
    await server.uspi(p)
    const pred = (await server.stav()).instancie
    for (let i = 0; i < 10; i++) {
      const pong = new Promise((ok) => s.ws.addEventListener('message', (e: MessageEvent) => ok(e.data), { once: true }))
      s.posliBajty('ping')
      expect(await pong).toBe('pong')
    }
    expect((await server.stav()).instancie).toBe(pred)
  })
})
