// SPDX-License-Identifier: MPL-2.0
//
// Prechod na ochranu 2 (0026) v nepohode: druhá strana so starou verziou, pád uprostred, dvaja hlavní naraz, člen, ktorý
// bol dlho preč, podvrhnutá karta a zlúčenie účtov. Celé jadro proti skutočnému Workeru; hladký priebeh skúša
// `skutocny-server.test.ts`.

import { bajtyNaText, cestaZachrany, dekodujSpravuKlienta, dekodujZaznam, naB64, naHex, type SpravaKlienta, zB64 } from '@poznamkovnik/protokol'
import { type SkusobnyServer, spustiSkusobnyServer } from '@poznamkovnik/server/skusobny'
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { overKartu2, vyrobKartu2 } from '../src/sifrovanie/karta'
import { kluceUctu, kluceUctu2 } from '../src/sifrovanie/kluce'
import { aadUctu, aadVstupu, dekodujQr, KanalParovania } from '../src/sifrovanie/parovanie'
import { nahodne } from '../src/sifrovanie/primitiva'
import { odpecat, odpecat2 } from '../src/sifrovanie/zapecat'
import { kym, pockaj, skutocnyCas } from './pomocky/cas'
import type { Soket } from '../src/siet/soket'
import { rodinny, sukromny } from './pomocky/scenare'
import { SkutocnaSiet } from './pomocky/skutocny'
import { dokonciParovanie, naKrok, pridajClena, sparuj, spojQr, stav, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

skutocnyCas()

/** Sieť, ktorej strážca vidí každú správu pre priestor skôr, než odíde; správa odíde, až keď zavolá `posli`. */
class StrazenaSiet extends SkutocnaSiet {
  straz: (kto: string, m: SpravaKlienta, posli: () => void) => void = (_kto, _m, posli) => posli()
  override soket(kto: string, url: string): Soket {
    const s = super.soket(kto, url)
    const posli = s.send.bind(s)
    if (!url.includes('/k/')) s.send = (d) => (typeof d === 'string' ? posli(d) : this.straz(kto, dekodujSpravuKlienta(d), () => posli(d)))
    return s
  }
}

let server: SkusobnyServer
let siet: StrazenaSiet
let otvorene: Zariadenie[] = []

beforeAll(async () => {
  server = await spustiSkusobnyServer({ nastavenia: { UCTY_MAX: '1000' } })
})
afterAll(() => server.zastav())
afterEach(async () => {
  vi.restoreAllMocks()
  for (const z of otvorene) await z.jadro?.zatvor().catch(() => {})
  otvorene = []
})

const zariadenie = (meno: string): Zariadenie => {
  const z = new Zariadenie(meno, siet)
  otvorene.push(z)
  return z
}
async function ucet(meno: string, poznamka?: string): Promise<Zariadenie> {
  const z = zariadenie(meno)
  await z.novyUcet(meno)
  if (poznamka !== undefined) await pockaj(sukromny(z).poznamky.vytvor({ nazov: poznamka }))
  await zosynchronizovane(z)
  return z
}
async function rodina<K extends string>(clenovia: Record<K, 'dospely' | 'dieta'>): Promise<{ a: Zariadenie; r: string } & Record<K, Zariadenie>> {
  siet = new StrazenaSiet(server.url)
  const a = await ucet('A')
  await pockaj(a.jadro.rodina.zaloz('Naša rodina'))
  await zosynchronizovane(a)
  const ini = {} as Record<K, Zariadenie>
  for (const [meno, rola] of Object.entries(clenovia) as [K, 'dospely' | 'dieta'][]) await pridajClena(a, (ini[meno] = zariadenie(meno)), `Osoba ${meno}`, rola)
  await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'spred prechodu' }))
  await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'pre dospelých' }, { okruh: 'dospeli' }))
  await zosynchronizovane(a, ...Object.values<Zariadenie>(ini))
  return { a, r: rodinny(a).kontext.id, ...ini }
}
const idClena = (z: Zariadenie): string => z.jadro.toto.ucet.idClena
const poznamky = async (p: ReturnType<typeof sukromny>): Promise<string[]> => (await pockaj(p.poznamky.hlavicky.pripravene())).map((x) => x.nazov).sort()
const stavRodiny = (z: Zariadenie) => z.jadro.zlozkaRodiny!.stav!
const ochranaUctu = (z: Zariadenie) => z.jadro.zlozkaSukromneho!.sync.ochrana
const prejdi = (z: Zariadenie) => pockaj(z.jadro.prejdiNaOchranu2())
/** Kým server po výpadku nebeží, nie je čo čítať. */
const zoServera = <T>(r: string, dotaz: string): Promise<T[]> => server.sql<T>(r, dotaz).catch(() => [])
const epochy = (r: string) => zoServera<{ okruh: number; e: number }>(r, 'SELECT okruh, max(epocha) e FROM kluce GROUP BY okruh ORDER BY okruh')
const bezPodozrenia = (...z: Zariadenie[]) => { for (const x of z) expect(x.udalost('podozrivy_server')).toEqual([]) }
/** Karta je zapísaná u každého a čaká sa už len na tých, ktorí ešte neprešli. */
const cakaNa = (kto: Zariadenie[], naKoho: Zariadenie[]) =>
  kym(() => kto.every((z) => JSON.stringify([...(z.jadro.ucet.ochrana.hodnota().rodina?.cakaNa ?? [])].sort()) === JSON.stringify(naKoho.map(idClena).sort())), 'karty ostatných')

/** Rodina prešla raz a všetci dospelí v nej majú to isté: reťaz, kľúče všetkých epoch, obsah aj balíky po novom. */
async function presli(r: string, dospeli: Zariadenie[], epocha: number): Promise<void> {
  await kym(() => dospeli.every((z) => stavRodiny(z).retaz.stav.ochrana === 2), 'všetci vedia o prechode')
  await kym(async () => (await epochy(r)).filter((x) => x.e === epocha).length === 2, `epocha ${epocha}`)
  const kluce = (z: Zariadenie) => ([0, 1] as const).map((o) => stavRodiny(z).okruh(o)!.kluce.map((k) => `${k.epocha}:${naHex(k.kluc)}`))
  await kym(() => dospeli.every((z) => kluce(z).every((k) => k.length === epocha + 1)), 'kľúče všetkých epoch')
  await zosynchronizovane(...dospeli)
  for (const z of dospeli) {
    expect(kluce(z)).toEqual(kluce(dospeli[0]!))
    expect(naHex(stavRodiny(z).retaz.hlava)).toBe(naHex(stavRodiny(dospeli[0]!).retaz.hlava))
    expect(await stav(z, { priestor: r })).toEqual(await stav(dospeli[0]!, { priestor: r }))
  }
  expect(stavRodiny(dospeli[0]!).retaz.zaznamy.filter((x) => dekodujZaznam(x).ukon === 'povys')).toHaveLength(1)
  await kym(async () => (await zoServera<{ n: number }>(r, "SELECT count(*) n FROM kluce WHERE hex(substr(data, 1, 1)) <> '02'"))[0]?.n === 0, 'balíky len po novom')
}

const jePovys = (m: SpravaKlienta): boolean => m.typ === 'clenstvo' && dekodujZaznam(m.zaznam).ukon === 'povys'

// ───────── Párovanie medzi verziami (§4.3) ─────────

type Sprava = Record<string, unknown>
/**
 * Čo ide kanálom párovania. `stara`: strana s vydanou verziou; nové polia nepošle a cudzie nevidí. `uprav`: strana,
 * ktorá pravidlá obchádza.
 */
function kanal({ stara, uprav = (m) => m }: { stara?: 'odovzdava' | 'prijima' | undefined; uprav?: (m: Sprava) => Sprava } = {}): Sprava[] {
  vi.restoreAllMocks()
  const bezNovych = (m: Sprava): Sprava => Object.fromEntries(Object.entries(m).filter(([k]) => !['zar_kem_pk', 'karta2', 'pecat'].includes(k)))
  const { zasifruj, otvor } = KanalParovania.prototype
  const spravy: Sprava[] = []
  vi.spyOn(KanalParovania.prototype, 'zasifruj').mockImplementation(function (this: KanalParovania, m: object) {
    const von = stara !== undefined && (m as Sprava)['rola'] === stara ? bezNovych(m as Sprava) : uprav(m as Sprava)
    spravy.push(von)
    return zasifruj.call(this, von)
  })
  vi.spyOn(KanalParovania.prototype, 'otvor').mockImplementation(function (this: KanalParovania, ramec: Uint8Array) {
    const m = otvor.call(this, ramec)
    return stara !== undefined && m['rola'] !== undefined && m['rola'] !== stara ? bezNovych(m) : m
  })
  return spravy
}
const CLEN = { kto: 'clen', meno: 'Nový', rola: 'dospely' } as const
const zacniParovanie = async (a: Zariadenie, n: Zariadenie, ucel: 'zariadenie' | 'clen', snima: 'nove' | 'stare' = 'nove') => {
  const x = await spojQr(a, await n.zaciatok(), ucel, ucel === 'clen' ? CLEN : { kto: 'moje' }, snima)
  x.dokoncene.catch(() => {})
  return x
}

describe('ochrana 2: párovanie medzi verziami', () => {
  /** Ako bolo tajomstvo zapečatené, povedia až kľúče toho, kto ho dostal. */
  const poStarom = (n: Zariadenie, ucel: 'zariadenie' | 'clen', qr: string, spravy: Sprava[]): boolean => {
    const { schranka } = dekodujQr(qr)!
    const { ucet: u, kluce } = n.jadro.toto
    const z = zB64(String(spravy.find((m) => m['typ'] === 'tajomstva')!['zapecatene']))
    try {
      const text = bajtyNaText(ucel === 'zariadenie' ? odpecat(kluce.kx, z, aadUctu(schranka, kluce.podpis.verejny)) : odpecat(u.kx, z, aadVstupu(schranka, u.identita.verejny)))
      expect(text).toContain(ucel === 'zariadenie' ? naB64(u.koren) : 'okruhy')
      return true
    } catch {
      if (ucel === 'clen') expect(bajtyNaText(odpecat2(kluceUctu2(u), z, aadVstupu(schranka, u.identita.verejny, 2)))).toContain('okruhy')
      return false
    }
  }

  for (const [ucel, stara, kto] of [
    ['zariadenie', undefined, 'nikto'], ['zariadenie', 'prijima', 'nové zariadenie'], ['zariadenie', 'odovzdava', 'staré zariadenie'],
    ['clen', undefined, 'nikto'], ['clen', 'prijima', 'nový člen'], ['clen', 'odovzdava', 'hlavný účet'],
  ] as const) {
    test(`ochrana 1, ${ucel}, starú verziu má ${kto}: ${stara === undefined ? 'tajomstvo je zapečatené po novom' : 'prejde to po starom'}`, async () => {
      const { a } = await rodina({})
      for (const snima of ['nove', 'stare'] as const) {
        const spravy = kanal({ stara })
        const n = zariadenie(`N ${snima}`)
        const x = await zacniParovanie(a, n, ucel, snima)
        await dokonciParovanie(x.odovzdava, x.prijima)
        n.prevezmi(await pockaj(x.dokoncene))
        expect(poStarom(n, ucel, (x.odovzdava.qr ?? x.prijima.qr)!, spravy)).toBe(stara !== undefined)
        await kym(() => n.jadro.rodina.priestor.hodnota() !== undefined, 'rodina')
        await zosynchronizovane(a, n)
        expect(await poznamky(rodinny(n))).toEqual(['pre dospelých', 'spred prechodu'])
        bezPodozrenia(a, n)
      }
    })
  }

  test('ochrana 2: starému zariadeniu ani starému členovi sa neodovzdá nič; kto má novú, dostane tajomstvo po novom', async () => {
    const { a } = await rodina({})
    await prejdi(a)
    await presli(rodinny(a).kontext.id, [a], 1)
    const { n } = stavRodiny(a).retaz
    for (const ucel of ['zariadenie', 'clen'] as const) {
      for (const snima of ['nove', 'stare'] as const) {
        const spravy = kanal({ stara: 'prijima' })
        const stare = zariadenie(`stare ${ucel} ${snima}`)
        const x = await zacniParovanie(a, stare, ucel, snima)
        await kym(() => x.odovzdava.stav.hodnota().krok === 'zlyhalo' && x.prijima.stav.hodnota().krok === 'zlyhalo', 'odmietnutie')
        expect(x.odovzdava.stav.hodnota()).toEqual({ krok: 'zlyhalo', kod: 'stara_druha_strana' })
        expect(spravy.filter((m) => m['typ'] === 'tajomstva')).toEqual([])
        expect([stare.uschova.obsah.size, stavRodiny(a).retaz.n]).toEqual([0, n])
      }
      const spravy = kanal()
      const nove = zariadenie(`nove ${ucel}`)
      const y = await zacniParovanie(a, nove, ucel)
      await dokonciParovanie(y.odovzdava, y.prijima)
      nove.prevezmi(await pockaj(y.dokoncene))
      expect(poStarom(nove, ucel, y.odovzdava.qr!, spravy)).toBe(false)
      await kym(() => nove.jadro.rodina.priestor.hodnota() !== undefined, 'rodina')
      await zosynchronizovane(a, nove)
      await kym(() => ochranaUctu(nove) === 2, 'ochrana účtu')
      expect(await poznamky(rodinny(nove))).toEqual(['pre dospelých', 'spred prechodu'])
    }
  })

  test('účet s ochranou 2 odovzdalo zariadenie so starou verziou: nové sa prihlási rovno po novom', async () => {
    siet = new StrazenaSiet(server.url)
    const a = await ucet('A', 'moja')
    const stare = zariadenie('stare')
    await sparuj(a, stare)
    siet.vypni('stare')
    await prejdi(a)
    // Staré zariadenie sa na server neprihlási, schránka na párovanie mu však funguje.
    siet.zapni('stare')
    siet.straz = (kto, _, posli) => (kto === 'stare' ? undefined : posli())
    kanal({ stara: 'odovzdava' })
    const n = zariadenie('N')
    await sparuj(stare, n)
    await zosynchronizovane(a, n)
    expect([ochranaUctu(n), await poznamky(sukromny(n))]).toEqual([2, ['moja']])
    bezPodozrenia(a, n)
  })

  test('karta 2 niekoho iného, poškodená karta 2 aj krátky kľúč zariadenia párovanie ukončia skôr, než sa ukážu číslice', async () => {
    const { a } = await rodina({})
    const cudzia = kluceUctu2(kluceUctu(nahodne(32)))
    const poskodena = (t: unknown): string => {
      const k = zB64(String(t))
      k[2500]! ^= 1
      return naB64(k)
    }
    // Karta 2 s mojou krivkou, ktorú však podpísal niekto, kto má len jej verejnú časť.
    const ukradnuta = (t: unknown): string => {
      const { krivka } = overKartu2(zB64(String(t))).identita
      return naB64(vyrobKartu2({ ...cudzia, identita: { krivka: { verejny: krivka, tajny: cudzia.identita.krivka.tajny }, pq: cudzia.identita.pq } }, 1))
    }
    for (const ochrana of [1, 2] as const) {
      if (ochrana === 2) {
        await prejdi(a)
        await presli(rodinny(a).kontext.id, [a], 1)
      }
      const { n } = stavRodiny(a).retaz
      for (const [ucel, pole, zmen] of [
        ['clen', 'karta2', () => naB64(vyrobKartu2(cudzia, 1))], ['clen', 'karta2', poskodena], ['clen', 'karta2', ukradnuta], ['zariadenie', 'zar_kem_pk', () => naB64(nahodne(32))],
      ] as const) {
        const spravy = kanal({ uprav: (m) => (m[pole] === undefined ? m : { ...m, [pole]: zmen(m[pole]) }) })
        const u = zariadenie(`U${otvorene.length}`)
        const x = await zacniParovanie(a, u, ucel)
        await kym(() => x.odovzdava.stav.hodnota().krok === 'zlyhalo' && x.prijima.stav.hodnota().krok === 'zlyhalo', 'odmietnutie')
        expect(x.odovzdava.stav.hodnota()).toEqual({ krok: 'zlyhalo', kod: 'neplatne' })
        expect(spravy.map((m) => m['typ'])).not.toContain('tajomstva')
        expect([u.uschova.obsah.size, stavRodiny(a).retaz.n]).toEqual([0, n])
      }
    }
  })
})

// ───────── Pád a súbeh (§4.2, §10) ─────────

describe('ochrana 2: prechod rodiny v nepohode', () => {
  for (const [kedy, epocha] of [
    ['záznam odišiel, odpoveď už neprišla', undefined], ['pred výmenou prvého kľúča', 0], ['medzi výmenou prvého a druhého kľúča', 1],
  ] as const) {
    test(`hlavné zariadenie spadne, keď ${kedy}: po štarte výmenu dokončí`, async () => {
      const { a, b, r } = await rodina({ b: 'dospely' })
      await prejdi(a)
      await cakaNa([a, b], [b])
      let spadlo = false
      siet.straz = (kto, m, posli) => {
        if (spadlo || kto !== 'A') return posli()
        if (epocha === undefined ? !jePovys(m) : !(m.typ === 'epocha' && m.okruh === epocha)) return posli()
        spadlo = true
        // Záznam server dostane, výmena kľúča nestihne odísť.
        if (epocha === undefined) posli()
        a.zabi()
      }
      await prejdi(b)
      await kym(() => spadlo, 'pád')
      await kym(() => stavRodiny(b).retaz.stav.ochrana === 2, 'druhý člen o prechode vie')
      expect((await epochy(r)).map((x) => x.e)).toEqual(epocha === 1 ? [1, 0] : [0, 0])
      // Čo sa napíše, kým nový kľúč nie je, počká v zariadení; starým sa už nešifruje.
      const naServeri = async () => (await server.sql<{ n: number }>(r, 'SELECT count(*) n FROM zmeny_1'))[0]!.n
      const pred = await naServeri()
      await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'kým hlavný nebežal' }, { okruh: 'dospeli' }))
      await kym(() => b.stavSync.caka > 0, 'zmena čaká na kľúč')
      expect(await naServeri()).toBe(pred)
      await a.znova()
      await presli(r, [a, b], 1)
      expect(await poznamky(rodinny(a))).toEqual(['kým hlavný nebežal', 'pre dospelých', 'spred prechodu'])
      await a.restart()
      await presli(r, [a, b], 1)
      bezPodozrenia(a, b)
    })
  }

  test('server vypadne hneď po zázname a znova uprostred výmeny: všetko sa dokončí samo', async () => {
    const { a, b, r } = await rodina({ b: 'dospely' })
    await prejdi(a)
    await cakaNa([a, b], [b])
    const vypadky: string[] = []
    siet.straz = (kto, m, posli) => {
      const co = jePovys(m) ? 'povys' : m.typ === 'epocha' ? `epocha ${m.okruh}` : undefined
      if (kto !== 'A' || co === undefined || vypadky.includes(co)) return posli()
      vypadky.push(co)
      // Epocha okruhu 0 sa stratí, ostatné server prijme a potom vypadne.
      if (co !== 'epocha 0') posli()
      void server.prerus(r)
    }
    await prejdi(b)
    await presli(r, [a, b], 1)
    expect(vypadky).toEqual(['povys', 'epocha 0', 'epocha 1'])
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'potom' }))
    await kym(async () => (await poznamky(rodinny(a))).includes('potom'), 'nový kľúč funguje')
    bezPodozrenia(a, b)
  })

  test('dva hlavné účty prevádzajú rodinu v tej istej chvíli: v reťazi je jeden prechod a oba majú rovnaké kľúče', async () => {
    const { a, b, d, r } = await rodina({ b: 'dospely', d: 'dieta' })
    await pockaj(a.jadro.rodina.zmenRolu(idClena(b), 'hlavny'))
    await zosynchronizovane(a, b, d)
    await prejdi(a)
    await prejdi(b)
    await cakaNa([a, b], [d])
    // Prechod aj obe výmeny odídu, až keď sa na to isté chystajú oba účty.
    const cakaju = new Map<string, Map<string, () => void>>()
    const stretli = new Set<string>()
    siet.straz = (kto, m, posli) => {
      const co = jePovys(m) ? 'povys' : m.typ === 'epocha' ? `epocha ${m.okruh}` : undefined
      if (co === undefined || stretli.has(co) || !['A', 'b'].includes(kto)) return posli()
      const spolu = (cakaju.get(co) ?? new Map<string, () => void>()).set(kto, posli)
      cakaju.set(co, spolu)
      if (spolu.size < 2) return
      stretli.add(co)
      for (const f of spolu.values()) f()
    }
    await prejdi(d)
    await presli(r, [a, b], 1)
    expect([...stretli]).toEqual(['povys', 'epocha 0', 'epocha 1'])
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'od druhého' }))
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'od prvého' }))
    await zosynchronizovane(a, b, d)
    await kym(async () => (await poznamky(rodinny(d))).length === 3, 'poznámky u dieťaťa')
    expect(await poznamky(rodinny(d))).toEqual(['od druhého', 'od prvého', 'spred prechodu'])
    expect(await stav(d, { priestor: r })).toEqual(await stav(a, { priestor: r, okruh: 0 }))
    bezPodozrenia(a, b, d)
  })

  test('hlavné zariadenie po zázname spadne a nevráti sa: výmenu dokončí druhý hlavný účet', async () => {
    const { a, b, d, r } = await rodina({ b: 'dospely', d: 'dieta' })
    await pockaj(a.jadro.rodina.zmenRolu(idClena(b), 'hlavny'))
    await prejdi(a)
    await prejdi(b)
    await cakaNa([a, b], [d])
    let spadlo = false
    // Prechod spraví prvý účet; druhý sa oň v tej chvíli ešte nepokúsi.
    siet.straz = (kto, m, posli) => {
      if (kto === 'b' && jePovys(m) && !spadlo) return
      posli()
      if (kto !== 'A' || !jePovys(m)) return
      spadlo = true
      a.zabi()
    }
    await prejdi(d)
    await kym(() => spadlo, 'pád')
    await presli(r, [b], 1)
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'bez prvého' }))
    await kym(async () => (await poznamky(rodinny(d))).includes('bez prvého'), 'nový kľúč u dieťaťa')
    await a.znova()
    await presli(r, [a, b], 1)
    bezPodozrenia(a, b, d)
  })

  test('člen, ktorý bol preč počas dvoch výmen kľúčov aj počas prechodu, prečíta všetko', async () => {
    const { a, b, c, x, y, r } = await rodina({ b: 'dospely', c: 'dospely', x: 'dieta', y: 'dieta' })
    for (const z of [a, b, c]) await prejdi(z)
    await cakaNa([a, b, c], [x, y])
    siet.vypni('c')
    await pockaj(rodinny(c).poznamky.vytvor({ nazov: 'od neprítomného' }))
    await pockaj(rodinny(c).poznamky.vytvor({ nazov: 'od neprítomného dospelým' }, { okruh: 'dospeli' }))
    const pis = async (kedy: string): Promise<void> => {
      await pockaj(rodinny(a).poznamky.vytvor({ nazov: `${kedy} a` }))
      await pockaj(rodinny(b).poznamky.vytvor({ nazov: `${kedy} b` }, { okruh: 'dospeli' }))
      await zosynchronizovane(a, b)
    }
    await pockaj(a.jadro.rodina.odober(idClena(x)))
    await kym(async () => (await epochy(r)).filter((e) => e.e === 1).length === 2, 'výmena po odobratí')
    await zosynchronizovane(a, b)
    await pis('1. epocha')
    expect(stavRodiny(a).retaz.stav.ochrana).toBe(1)
    // S posledným, kto neprešiel, odíde aj prekážka prechodu.
    await pockaj(a.jadro.rodina.odober(idClena(y)))
    await kym(() => stavRodiny(b).retaz.stav.ochrana === 2 && [0, 1].every((o) => !stavRodiny(a).trebaVymenit(o as 0 | 1)), 'prechod')
    await zosynchronizovane(a, b)
    await pis('po prechode')
    const epocha = stavRodiny(a).najvyssiaEpocha(0)!
    expect(epocha).toBeGreaterThanOrEqual(2)
    // Vráti sa po reštarte, s kľúčom epochy 0 a so starou reťazou.
    await c.restart()
    expect([stavRodiny(c).retaz.stav.ochrana, stavRodiny(c).najvyssiaEpocha(0)]).toEqual([1, 0])
    c.zapniSiet()
    await presli(r, [a, b, c], epocha)
    expect(await poznamky(rodinny(c))).toEqual([
      '1. epocha a', '1. epocha b', 'od neprítomného', 'od neprítomného dospelým', 'po prechode a', 'po prechode b', 'pre dospelých', 'spred prechodu',
    ])
    expect(await poznamky(rodinny(b))).toEqual(await poznamky(rodinny(c)))
    bezPodozrenia(a, b, c)
  })

  test('cudzia platná karta 2 pod mojím menom: moje zariadenie ju ohlási a nahradí, rodina prejde s pravou', async () => {
    const { a, b, d, r } = await rodina({ b: 'dospely', d: 'dieta' })
    await prejdi(a)
    await prejdi(b)
    await cakaNa([a, b], [d])
    // Vyrobí ju len ten, kto prelomil moju krivku; druhý kľúč je jeho.
    const [moje, cudzie] = [kluceUctu2(a.jadro.toto.ucet), kluceUctu2(kluceUctu(nahodne(32)))]
    const podvrh = overKartu2(vyrobKartu2({ ...cudzie, identita: { krivka: moje.identita.krivka, pq: cudzie.identita.pq } }, 1))
    expect(podvrh.id).toBe(idClena(a))
    const zapisana = (z: Zariadenie) => naHex(z.jadro.zlozkaRodiny!.clenovia!.karty().get(idClena(a))!.odtlacok)
    siet.vypni('A')
    await b.jadro.zlozkaRodiny!.clenovia!.zapisKartu(podvrh)
    await zosynchronizovane(b)
    expect(zapisana(b)).toBe(naHex(podvrh.odtlacok))
    a.zapniSiet()
    await kym(() => a.udalost('podozrivy_server').length > 0, 'ohlásenie')
    expect(a.udalost('podozrivy_server')).toEqual([{ druh: 'podozrivy_server', dovod: 'cudzia karta pod mojím menom' }])
    await kym(() => [a, b].every((z) => zapisana(z) === naHex(moje.odtlacok)), 'pravá karta u všetkých')
    await prejdi(d)
    await presli(r, [a, b], 1)
    expect(naHex(stavRodiny(b).retaz.karta2(idClena(a))!.odtlacok)).toBe(naHex(moje.odtlacok))
    expect(a.udalost('podozrivy_server')).toHaveLength(1)
    bezPodozrenia(b, d)
  })
})

// ───────── Zlúčenie, zmazanie a rodina, ktorá prejde počas párovania ─────────

describe('ochrana 2: zlúčenie účtov a zmazanie účtu', () => {
  /** Zariadenie `e` s účtom prejde na účet zariadenia `a` a prinesie si svoje poznámky. */
  async function zluc(a: Zariadenie, e: Zariadenie): Promise<void> {
    const { odovzdava, prijima, dokoncene } = await spojQr(a, e.jadro.ucet.pripojInam(), 'zariadenie', { kto: 'moje' })
    await dokonciParovanie(odovzdava, prijima)
    await pockaj(dokoncene)
    await kym(() => e.udalost('ucet_zmeneny').length === 1, 'zmena účtu')
    await e.znova()
    await zosynchronizovane(a, e)
  }
  const naServeri = async (id: string) => (await server.sql<{ v: number }>(id, "SELECT v FROM meta WHERE k = 'ochrana'"))[0]?.v ?? 1

  for (const [doterajsia, cielova] of [[2, 1], [1, 2], [2, 2]] as const) {
    test(`účet s ochranou ${doterajsia} sa zlúči do účtu s ochranou ${cielova}: poznámky sú spolu a ochrana je tá, ktorú má cieľ`, async () => {
      siet = new StrazenaSiet(server.url)
      const [a, e] = [await ucet('A', 'od A'), await ucet('E', 'od E')]
      if (doterajsia === 2) await prejdi(e)
      if (cielova === 2) await prejdi(a)
      await zosynchronizovane(a, e)
      await zluc(a, e)
      const { id } = sukromny(a).kontext
      expect([ochranaUctu(a), ochranaUctu(e), await naServeri(id)]).toEqual([cielova, cielova, cielova])
      for (const z of [a, e]) expect(await poznamky(sukromny(z))).toEqual(['od A', 'od E'])
      expect(await stav(e, { priestor: id })).toEqual(await stav(a))
      // Účet, ktorý ešte neprešiel, prejde aj zo zariadenia, čo si pamätá ochranu svojho starého účtu.
      await prejdi(e)
      await zosynchronizovane(a, e)
      expect([ochranaUctu(a), ochranaUctu(e), await naServeri(id)]).toEqual([2, 2, 2])
      await a.restart()
      await e.restart()
      await pockaj(sukromny(e).poznamky.vytvor({ nazov: 'potom' }))
      await zosynchronizovane(a, e)
      await kym(async () => (await poznamky(sukromny(a))).includes('potom'), 'nová poznámka')
      bezPodozrenia(a, e)
    })
  }

  test('dve zariadenia zapnú ochranu 2 v tej istej chvíli: účet prejde raz a obe to vedia', async () => {
    siet = new StrazenaSiet(server.url)
    const a = await ucet('A', 'moja')
    const b = zariadenie('B')
    await sparuj(a, b)
    await zosynchronizovane(a, b)
    const cakaju: (() => void)[] = []
    siet.straz = (_kto, m, posli) => {
      if (m.typ !== 'povys' || cakaju.length === 2) return posli()
      if (cakaju.push(posli) === 2) for (const f of cakaju) f()
    }
    await Promise.all([prejdi(a), prejdi(b)])
    expect(cakaju).toHaveLength(2)
    await zosynchronizovane(a, b)
    expect([ochranaUctu(a), ochranaUctu(b)]).toEqual([2, 2])
    expect(await stav(a)).toEqual(await stav(b))
    bezPodozrenia(a, b)
  })

  test('zmazanie účtu s ochranou 2: na serveri nič neostane a dôkaz prijme aj zariadenie, ktoré o prechode ešte nevie', async () => {
    siet = new StrazenaSiet(server.url)
    const a = await ucet('A', 'moja')
    const [b, c] = [zariadenie('B'), zariadenie('C')]
    await sparuj(a, b)
    await sparuj(a, c)
    await zosynchronizovane(a, b, c)
    const { id } = sukromny(a).kontext
    const zaloha = `${server.url}${cestaZachrany(a.jadro.udaje.zachrana().id!)}`
    await kym(async () => (await fetch(zaloha)).ok, 'záloha')
    siet.vypni('C')
    await prejdi(a)
    await zosynchronizovane(a, b)
    expect([ochranaUctu(b), ochranaUctu(c)]).toEqual([2, 1])
    await pockaj(a.jadro.ucet.zmazUcet())
    expect(await zoServera(id, 'SELECT * FROM zmeny_0')).toEqual([])
    expect((await fetch(zaloha)).ok).toBe(false)
    expect(a.uschova.obsah.size).toBe(0)
    await kym(() => b.udalost('priestor_zmazany').length === 1, 'oznam na druhom zariadení')
    c.zapniSiet()
    await kym(() => c.udalost('priestor_zmazany').length + c.udalost('podozrivy_server').length > 0, 'oznam na zariadení, ktoré bolo preč')
    bezPodozrenia(b, c)
    expect(c.udalost('priestor_zmazany')).toHaveLength(1)
  })

  test('zmazanie účtu, ktorý je v rodine s ochranou 2: z rodiny odíde a ostatní si vymenia kľúče', async () => {
    const { a, b, r } = await rodina({ b: 'dospely' })
    await prejdi(a)
    await prejdi(b)
    await presli(r, [a, b], 1)
    await pockaj(b.jadro.ucet.zmazUcet())
    expect(b.uschova.obsah.size).toBe(0)
    await presli(r, [a], 2)
    expect([...stavRodiny(a).retaz.stav.clenovia.keys()]).toEqual([idClena(a)])
    bezPodozrenia(a, b)
  })
})

describe('ochrana 2: rodina prejde počas párovania nového člena', () => {
  test('rodinu prevedie druhý hlavný účet práve vtedy, keď prvý posiela záznam o novom členovi', async () => {
    const { a, b, d, r } = await rodina({ b: 'dospely', d: 'dieta' })
    await pockaj(a.jadro.rodina.zmenRolu(idClena(b), 'hlavny'))
    await prejdi(a)
    await prejdi(b)
    await cakaNa([a, b], [d])
    const n = zariadenie('N')
    const x = await zacniParovanie(a, n, 'clen')
    const { kontrolnyKod } = await naKrok(x.prijima, 'caka_na_potvrdenie')
    await naKrok(x.odovzdava, 'caka_na_potvrdenie')
    // Záznam o členovi počká na ceste, kým sa druhý účet nerozhodne previesť rodinu; prechod príde na server prvý.
    let clen: (() => void) | undefined
    siet.straz = (kto, m, posli) => {
      if (kto === 'A' && m.typ === 'clenstvo' && !jePovys(m) && clen === undefined) clen = posli
      else posli()
      if (kto === 'b' && jePovys(m)) clen!()
    }
    await pockaj(x.odovzdava.potvrd({ kod: kontrolnyKod! }))
    await pockaj(x.prijima.potvrd({ kod: (await naKrok(x.odovzdava, 'caka_na_opisanie')).kontrolnyKod }))
    await kym(() => clen !== undefined, 'nový člen na ceste')
    await prejdi(d)
    await naKrok(x.odovzdava, 'hotovo')
    n.prevezmi(await pockaj(x.dokoncene))
    await presli(r, [a, b, n], 1)
    expect(stavRodiny(a).retaz.stav.clenovia.size).toBe(4)
    bezPodozrenia(a, b, d, n)
  })

  for (const [stara, snima] of [[false, 'nove'], [false, 'stare'], [true, 'nove']] as const) {
    test(`medzi číslicami a odovzdaním (sníma ${snima === 'nove' ? 'nový' : 'hlavný'}, nový člen má ${stara ? 'starú' : 'novú'} verziu)`, async () => {
      const { a, b, r } = await rodina({ b: 'dospely' })
      await prejdi(a)
      await cakaNa([a, b], [b])
      const spravy = kanal(stara ? { stara: 'prijima' } : {})
      const n = zariadenie('N')
      const x = await zacniParovanie(a, n, 'clen', snima)
      const { kontrolnyKod } = await naKrok(x.prijima, 'caka_na_potvrdenie')
      await naKrok(x.odovzdava, 'caka_na_potvrdenie')
      await prejdi(b)
      await presli(r, [a, b], 1)
      if (stara) {
        // Číslice sedia, človek ich opísal, no rodina už starú kartu neprijme.
        await pockaj(x.odovzdava.potvrd({ kod: kontrolnyKod! }))
        await pockaj(x.prijima.potvrd({ kod: (await naKrok(x.odovzdava, 'caka_na_opisanie')).kontrolnyKod }))
        await kym(() => x.odovzdava.stav.hodnota().krok === 'zlyhalo', 'odmietnutie')
        expect(x.odovzdava.stav.hodnota()).toEqual({ krok: 'zlyhalo', kod: 'stara_druha_strana' })
        expect(spravy.map((m) => m['typ'])).not.toContain('tajomstva')
        expect([n.uschova.obsah.size, stavRodiny(a).retaz.stav.clenovia.size]).toEqual([0, 2])
        return
      }
      await dokonciParovanie(x.odovzdava, x.prijima)
      n.prevezmi(await pockaj(x.dokoncene))
      await presli(r, [a, b, n], 1)
      await kym(() => ochranaUctu(n) === 2, 'účet nového člena')
      expect(await poznamky(rodinny(n))).toEqual(['pre dospelých', 'spred prechodu'])
      bezPodozrenia(a, b, n)
    })
  }

  test('záznam o prechode je práve na ceste, keď človek dokončí párovanie: nový člen v rodine bude', async () => {
    const { a, b, r } = await rodina({ b: 'dospely' })
    await prejdi(a)
    await cakaNa([a, b], [b])
    const n = zariadenie('N')
    const x = await zacniParovanie(a, n, 'clen')
    const { kontrolnyKod } = await naKrok(x.prijima, 'caka_na_potvrdenie')
    await naKrok(x.odovzdava, 'caka_na_potvrdenie')
    let pusti: (() => void) | undefined
    siet.straz = (kto, m, posli) => {
      if (kto === 'A' && jePovys(m) && pusti === undefined) pusti = posli
      else posli()
    }
    await prejdi(b)
    await kym(() => pusti !== undefined, 'prechod na ceste')
    await pockaj(x.odovzdava.potvrd({ kod: kontrolnyKod! }))
    const o = await naKrok(x.odovzdava, 'caka_na_opisanie')
    await pockaj(x.prijima.potvrd({ kod: o.kontrolnyKod }))
    await kym(() => x.odovzdava.stav.hodnota().krok !== 'caka_na_opisanie', 'súhlas')
    pusti!()
    await naKrok(x.odovzdava, 'hotovo')
    n.prevezmi(await pockaj(x.dokoncene))
    await presli(r, [a, b, n], 1)
    bezPodozrenia(a, b, n)
  })
})
