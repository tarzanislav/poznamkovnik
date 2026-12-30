// SPDX-License-Identifier: MPL-2.0
//
// Zvonček pridelenej pripomienky z pohľadu zariadení (0022): komu a kedy sa pošle „zazvoň“, kedy „videné“ a čo má server
// o tomto zariadení. Kedy naozaj zazvoní, rozhoduje server a skúša to `server/test/zvoncek.test.ts`.
import { describe, expect, test } from 'vitest'
import { NASTAVENIE_NAKUPU, NASTAVENIE_PRIDELENYCH, type Novy, type Pripomienka } from '../src/rozhranie'
import { kym, pockaj, posun, simulovanyCas } from './pomocky/cas'
import { SkusobnyPush } from './pomocky/push'
import { rodina, rodinny, sukromny } from './pomocky/scenare'
import type { ServerVPamati } from './pomocky/server'
import { type Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const MINUTA = 60_000
const nova = (nazov: string): Novy<Pripomienka> => ({ nazov, termin: { datum: '2026-12-23', cas: '07:00', pasmo: 'Europe/Bratislava' }, predstihy: [0], stupnovanie: 'vypnute', stav: 'aktivna' })
const clen = (z: Zariadenie) => z.jadro.toto.ucet.idClena
const id = (z: Zariadenie) => z.jadro.toto.kluce.id
const naServeri = (s: ServerVPamati, z: Zariadenie) => s.priestor(rodinny(z).kontext.id)
const zvoncek = (s: ServerVPamati, z: Zariadenie) => naServeri(s, z).zvoncekyPripomienok.get(id(z))
/** Komu sa malo zazvoniť, po správach. */
const zvonilo = (s: ServerVPamati, z: Zariadenie) => naServeri(s, z).pridelene.map((x) => x.komu)
const videli = (s: ServerVPamati, z: Zariadenie) => naServeri(s, z).videliPridelene.length
const volba = (z: Zariadenie, v: string) => pockaj(z.jadro.nastavenia.nastavZariadenie(NASTAVENIE_PRIDELENYCH, v))
async function prideleny(z: Zariadenie, nazov: string, komu: Zariadenie): Promise<string> {
  const { id } = await pockaj(rodinny(z).pripomienky.pridaj(nova(nazov)))
  await pockaj(rodinny(z).pripomienky.pridel(id, clen(komu)))
  return id
}
const nove = ['zvoncek_pripomienky', 'pridelene', 'pridelene_videne']

/** Mama (a), otec (b) a dcéra (c). */
async function traja(push: SkusobnyPush['stav'] = 'povolene', pred: (s: ServerVPamati) => void = () => {}) {
  const { s, a, b, c } = await rodina({ b: 'dospely', c: 'dieta' })
  s.dorucuje = true
  pred(s)
  // Server sa medzitým aktualizoval, zariadenia sa pripoja znova.
  for (const z of [a, b, c]) {
    z.vypniSiet()
    await posun(500)
    z.zapniSiet()
  }
  await zosynchronizovane(a, b, c)
  const pushe = [a, b, c].map((z) => new SkusobnyPush(push).pripoj(z))
  await posun(500)
  return { s, a, b, c, pb: pushe[1]! }
}

describe('komu a kedy zazvoniť', () => {
  test('R120 zazvoní sa po potvrdení pridelenia a len tomu, komu vec patrí; premenovanie, vybavenie, „Beriem“ ani presun nikoho nebudia', async () => {
    const { s, a, b, c } = await traja()
    const kostym = await prideleny(a, 'kostým', b)
    expect(zvonilo(s, a)).toEqual([])
    await zosynchronizovane(a, b, c)
    await posun(200)
    expect(zvonilo(s, a)).toEqual([[clen(b)]])
    // Druhé zariadenia o tom, že im niečo prišlo, serveru nehovoria nič.
    expect(naServeri(s, a).pridelene.map((x) => x.kto)).toEqual([id(a)])

    const p = rodinny(a).pripomienky
    await pockaj(p.uprav(kostym, { nazov: 'kostým na besiedku', termin: { datum: '2026-12-24', cas: '08:00', pasmo: 'Europe/Bratislava' } }))
    await pockaj(rodinny(b).pripomienky.prijmi(kostym))
    await pockaj(rodinny(b).pripomienky.hotovo(kostym))
    await zosynchronizovane(a, b, c)
    await pockaj(p.zrusHotovo(kostym))
    const v = await pockaj(p.zmaz(kostym))
    await pockaj(v.vrat())
    const spolocna = await pockaj(p.pridaj(nova('spoločná')))
    await zosynchronizovane(a, b, c)
    await pockaj(rodinny(b).pripomienky.prijmi(spolocna.id))
    await zosynchronizovane(a, b, c)
    // Seba človek nebudí.
    await prideleny(a, 'moja', a)
    await zosynchronizovane(a, b, c)
    await posun(MINUTA)
    expect(zvonilo(s, a)).toHaveLength(1)

    // Nový príjemca áno, pôvodný nie; dieťa smie prideliť dospelému. Termín sa prideľuje rovnako.
    await pockaj(p.pridel(kostym, clen(c)))
    await zosynchronizovane(a, b, c)
    await posun(200)
    expect(zvonilo(s, a).slice(1)).toEqual([[clen(c)]])
    await prideleny(c, 'odviezť ma', a)
    await zosynchronizovane(a, b, c)
    const stk = await pockaj(rodinny(a).terminy.pridaj({ kategoria: 'stk', nazov: 'STK', do: '2027-02-10' }))
    await pockaj(rodinny(a).terminy.pridel(stk.id, clen(b)))
    await zosynchronizovane(a, b, c)
    await posun(200)
    expect(zvonilo(s, a).slice(2)).toEqual([[clen(a)], [clen(b)]])
    // Zrušenie pridelenia ani presun medzi dospelých nebudí nikoho.
    await pockaj(p.pridel(kostym, undefined))
    await pockaj(rodinny(a).terminy.presun(stk.id, { priestor: rodinny(a).kontext.id, okruh: 'dospeli' }))
    await zosynchronizovane(a, b, c)
    await posun(200)
    expect(zvonilo(s, a)).toHaveLength(4)
  })

  test('R120 bez internetu: po pripojení jedna správa s každým príjemcom raz, len za to, čo stále platí, aj po zavretí aplikácie', async () => {
    const { s, a, b, c } = await traja()
    a.vypniSiet()
    await prideleny(a, 'jedna', b)
    await prideleny(a, 'dva', b)
    const omyl = await prideleny(a, 'omylom otcovi', b)
    await pockaj(rodinny(a).pripomienky.pridel(omyl, clen(c)))
    const zrusena = await prideleny(a, 'zrušená', c)
    await pockaj(rodinny(a).pripomienky.pridel(zrusena, undefined))
    await posun(MINUTA)
    await pockaj(a.restart())
    expect(zvonilo(s, b)).toEqual([])
    a.zapniSiet()
    await zosynchronizovane(a, b, c)
    await posun(200)
    expect(zvonilo(s, b).map((x) => [...x].sort())).toEqual([[clen(b), clen(c)].sort()])
    await pockaj(a.restart())
    await zosynchronizovane(a, b, c)
    await posun(MINUTA)
    expect(zvonilo(s, b)).toHaveLength(1)

    // Komu sa všetko medzitým zrušilo, tomu nezazvoní.
    a.vypniSiet()
    const nic = await prideleny(a, 'rozmyslená', b)
    await pockaj(rodinny(a).pripomienky.zmaz(nic))
    a.zapniSiet()
    await zosynchronizovane(a, b, c)
    await posun(MINUTA)
    expect(zvonilo(s, b)).toHaveLength(1)
  })

  test('R120 kým server pridelenie nepotvrdí, nezvoní sa: kto by aplikáciu otvoril, nič nové by v nej nenašiel', async () => {
    const { s, a, b } = await traja()
    // Potvrdenie sa cestou stráca.
    s.upravSpravu = (m) => (m.typ === 'prijate' ? undefined : m)
    await prideleny(a, 'kostým', b)
    await posun(8_000)
    expect(s.spravy.some((x) => x.kto === 'A' && x.m.typ === 'posli')).toBe(true)
    expect(zvonilo(s, a)).toEqual([])
    s.upravSpravu = undefined
    await posun(MINUTA)
    await zosynchronizovane(a, b)
    await posun(200)
    expect(zvonilo(s, a)).toEqual([[clen(b)]])
  })

  test('R120 odchod z aplikácie hneď po pridelení zvonenie nestratí', async () => {
    const { s, a, b } = await traja()
    await prideleny(a, 'kostým', b)
    await pockaj(a.jadro.synchronizacia.predPozadim())
    await posun(100)
    expect(zvonilo(s, a)).toEqual([[clen(b)]])
  })

  test('R120 vec len pre dospelých nezazvoní dieťaťu a o mojom priestore sa server nedozvie nič', async () => {
    const { s, a, b, c } = await traja()
    const p = rodinny(a).pripomienky
    const darcek = await pockaj(p.pridaj(nova('darček'), { okruh: 'dospeli' }))
    await pockaj(p.pridel(darcek.id, clen(c)))
    await zosynchronizovane(a, b, c)
    await posun(200)
    expect(zvonilo(s, a)).toEqual([])
    await pockaj(p.pridel(darcek.id, clen(b)))
    const moja = await pockaj(sukromny(a).pripomienky.pridaj(nova('tajná')))
    await pockaj(sukromny(a).pripomienky.pridel(moja.id, clen(b)))
    await zosynchronizovane(a, b, c)
    await posun(200)
    expect(zvonilo(s, a)).toEqual([[clen(b)]])
  })

  test('R125 server 0.3.0 zvonček pridelených nepozná: nič nové sa mu nepošle, nákup zvoní ďalej a po jeho aktualizácii sa staré neohlási', async () => {
    const { s, a, b, c } = await traja('povolene', (x) => (x.bezPridelenych = true))
    await pockaj(b.jadro.upozornenia.dorucovanie.zapni())
    await prideleny(a, 'kostým', b)
    await zosynchronizovane(a, b, c)
    await pockaj(rodinny(b).pripomienky.oznacVidene((await pockaj(rodinny(b).pripomienky.vsetky.pripravene()))[0]!.id))
    await prideleny(a, 'nevidená', b)
    await pockaj(rodinny(a).zoznamy.pridajPolozky(rodinny(a).zoznamy.predvoleny.hodnota(), [{ nazov: 'mlieko' }]))
    await zosynchronizovane(a, b, c)
    await posun(MINUTA)
    expect(s.spravy.filter((x) => nove.includes(x.m.typ))).toEqual([])
    expect(naServeri(s, b).zvonceky.has(id(b))).toBe(true)
    expect(naServeri(s, a).zazvonene).toHaveLength(1)

    s.bezPridelenych = false
    for (const z of [a, b]) {
      z.vypniSiet()
      await posun(500)
      z.zapniSiet()
    }
    await zosynchronizovane(a, b, c)
    await kym(() => zvoncek(s, b) !== undefined, 'zvonček po aktualizácii servera')
    expect(zvonilo(s, a)).toEqual([])
  })
})

describe('videné', () => {
  test('R121 kto pridelené videl alebo prijal, povie to serveru raz, až po zazvonení a po výpadku siete hneď po pripojení', async () => {
    const { s, a, b, c } = await traja()
    const kostym = await prideleny(a, 'kostým', b)
    await zosynchronizovane(a, b, c)
    await posun(200)
    // Cudziu vec otvorením nikto neumlčí.
    await pockaj(rodinny(c).pripomienky.oznacVidene(kostym))
    await posun(MINUTA)
    expect(videli(s, a)).toBe(0)
    await pockaj(rodinny(b).pripomienky.oznacVidene(kostym))
    await posun(1_000)
    expect(videli(s, a)).toBe(0)
    await posun(5_000)
    expect(videli(s, a)).toBe(1)
    for (let i = 0; i < 3; i++) await pockaj(rodinny(b).pripomienky.oznacVidene(kostym))
    await posun(MINUTA)
    expect(videli(s, a)).toBe(1)
    const poradie = s.spravy.filter((x) => ['pridelene', 'pridelene_videne'].includes(x.m.typ)).map((x) => x.m.typ)
    expect(poradie).toEqual(['pridelene', 'pridelene_videne'])
    // O nákupe sa tým nepovie nič.
    expect(naServeri(s, a).videli).toEqual([])

    const druha = await prideleny(a, 'druhá', b)
    await zosynchronizovane(a, b, c)
    b.vypniSiet()
    await pockaj(rodinny(b).pripomienky.prijmi(druha))
    await posun(10_000)
    expect(videli(s, a)).toBe(1)
    b.zapniSiet()
    await zosynchronizovane(b)
    await posun(200)
    expect(videli(s, a)).toBe(2)
    // Oznam v otvorenej aplikácii.
    b.jadro.pridelene.zbadane()
    await pockaj(b.jadro.synchronizacia.predPozadim())
    await posun(200)
    expect(videli(s, a)).toBe(3)
  })
})

describe('zvonček tohto zariadenia', () => {
  test('R122 balík má pevnú vetu a otvorí Pripomienky; voľba, modul aj skrytý text platia a s nákupom sa nepletú', async () => {
    const { s, b, pb } = await traja('mozno')
    await posun(10_000)
    expect(zvoncek(s, b)).toBeUndefined()
    expect(await pockaj(b.jadro.upozornenia.dorucovanie.zapni())).toEqual({ stav: 'zapnute' })
    const nakup = () => naServeri(s, b).zvonceky.get(id(b))
    await kym(() => zvoncek(s, b) !== undefined && nakup() !== undefined, 'oba zvončeky')
    const z = zvoncek(s, b)!
    expect(z).toMatchObject({ opakovat: false, adresa: pb.aktualny!.adresa })
    expect(z.okna.map((o) => [o.od, o.do])).toEqual(nakup()!.okna.map((o) => [o.od, o.do]))
    // Podpis vidí služba prehliadača ako tému; s rovnakým by jedno upozornenie nahradilo druhé.
    expect(z.podpis).not.toBe(nakup()!.podpis)
    const obsah = async () => pb.otvor({ adresa: zvoncek(s, b)!.adresa!, balik: zvoncek(s, b)!.upozornenia[0]! })
    expect(await obsah()).toMatchObject({ title: 'Pripomienky sk', body: 'Niekto ti pridelil pripomienku', navigate: 'https://app.example/#/pripomienky', tag: 'pridelene', renotify: true, data: { kluc: 'pridelene' } })

    const poslane = () => s.spravy.filter((x) => x.m.typ === 'zvoncek_pripomienky').length
    expect(poslane()).toBe(1)
    await posun(5 * MINUTA)
    expect(poslane()).toBe(1)
    const [podpis, adresa] = [nakup()!.podpis, nakup()!.adresa]
    await volba(b, 'nie')
    await posun(500)
    expect([zvoncek(s, b), nakup()?.podpis]).toEqual([undefined, podpis])
    await volba(b, 'raz')
    await pockaj(b.jadro.nastavenia.nastavZariadenie(NASTAVENIE_NAKUPU, 'nie'))
    await posun(500)
    expect([zvoncek(s, b)?.adresa, nakup()]).toEqual([adresa, undefined])
    await pockaj(b.jadro.nastavenia.upravUcet({ skryt_text_upozorneni: true }))
    await posun(2_000)
    expect(await obsah()).toMatchObject({ title: 'skryté sk', body: '' })
    await pockaj(b.jadro.nastavenia.nastavModul('pripomienky', false))
    await posun(2_000)
    expect(zvoncek(s, b)).toBeUndefined()
    await pockaj(b.jadro.nastavenia.nastavModul('pripomienky', true))
    await posun(2_000)
    expect(zvoncek(s, b)).toBeDefined()
    await pockaj(b.jadro.upozornenia.dorucovanie.vypni())
    await posun(2_000)
    expect(zvoncek(s, b)).toBeUndefined()
  })

  test('R122 čo zaznelo pri zavretej aplikácii, sa po otvorení neberie ako pripomienka, a odchod z účtu zruší oba zvončeky', async () => {
    const { s, b } = await traja()
    await pockaj(b.jadro.upozornenia.dorucovanie.zapni())
    await kym(() => zvoncek(s, b) !== undefined && naServeri(s, b).zvonceky.has(id(b)), 'oba zvončeky')
    await pockaj(b.jadro.upozornenia.dorucovanie.ukazane([{ kluc: 'pridelene', kedy: Date.now(), odozva: false }]))
    expect(JSON.stringify(await pockaj(b.jadro.upozornenia.plan.pripravene()))).not.toContain('pridelene')
    const od = s.spravy.length
    b.jadro.pridelene.odhlas()
    b.jadro.nakup.odhlas()
    await posun(500)
    expect(s.spravy.slice(od).filter((x) => x.m.typ.startsWith('zvoncek')).map((x) => [x.m.typ, (x.m as { adresa?: unknown }).adresa]).sort()).toEqual([['zvoncek', null], ['zvoncek_pripomienky', null]])
  })
})
