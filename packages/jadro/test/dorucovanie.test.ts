// SPDX-License-Identifier: MPL-2.0
//
// Upozornenia do zavretej aplikácie z pohľadu zariadení (0009 B1): kto zoznam nahrá, kedy a čo o tom aplikácia povie.
// Server je v pamäti, skutočný Worker skúša `skutocny-server.test.ts`.
import { BUDIKY, naB64, naHex, zB64 } from '@poznamkovnik/protokol'
import { describe, expect, test } from 'vitest'
import type { PriestorJadra } from '../src/moduly/priestor'
import { vyberNaServer } from '../src/pripomienky/vyber'
import type { Novy, Pripomienka } from '../src/rozhranie'
import { dobehni, kym, pockaj, posun, riadene, simulovanyCas, ZACIATOK } from './pomocky/cas'
import { Nahoda } from './pomocky/nahoda'
import { overListok } from './pomocky/prehliadac'
import { SkusobnyPush } from './pomocky/push'
import { rodina, rodinny, sukromny } from './pomocky/scenare'
import { ServerVPamati } from './pomocky/server'
import { sparuj, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const [MINUTA, HODINA, DEN] = [60_000, 3_600_000, 86_400_000]
const PASMO = 'Europe/Bratislava'
/** Miestny čas v pásme, v ktorom testy bežia, je iný než v Bratislave; pripomienky majú vždy bratislavský. */
const nova = (nazov: string, kedy: number, navyse: Partial<Novy<Pripomienka>> = {}): Novy<Pripomienka> => {
  const miestny = new Date(kedy + HODINA).toISOString()
  return { nazov, termin: { datum: miestny.slice(0, 10), cas: miestny.slice(11, 16), pasmo: PASMO }, predstihy: [0], stupnovanie: 'vypnute', stav: 'aktivna', ...navyse }
}
const pridaj = (p: PriestorJadra, ...x: Parameters<typeof nova>) => pockaj(p.pripomienky.pridaj(nova(...x)))
const dorucovanie = (z: Zariadenie) => z.jadro.upozornenia.dorucovanie
const priestorNaServeri = (s: ServerVPamati, z: Zariadenie) => s.priestor(sukromny(z).kontext.id)
const zoznam = (s: ServerVPamati, z: Zariadenie) => priestorNaServeri(s, z).budiky.get(z.jadro.toto.kluce.id)
const sprav = (s: ServerVPamati, kto?: string) => s.spravy.filter((x) => x.m.typ === 'budiky' && (kto === undefined || x.kto === kto)).length
const vypniTicho = (z: Zariadenie) => pockaj(z.jadro.nastavenia.upravUcet({ tiche_hodiny: [] }))
const stavVeci = async (z: Zariadenie, id: string): Promise<string | undefined> => {
  const d = await pockaj(dorucovanie(z).pre(id).pripravene())
  return d === undefined ? undefined : d.stav === 'len_otvorena' ? d.preco : d.stav
}

async function dve(push: SkusobnyPush['stav'] = 'povolene') {
  const s = new ServerVPamati()
  s.dorucuje = true
  const [a, b] = [new Zariadenie('A', s), new Zariadenie('B', s)]
  await a.novyUcet('Mama')
  await vypniTicho(a)
  await zosynchronizovane(a)
  await sparuj(a, b)
  await zosynchronizovane(a, b)
  const [pa, pb] = [new SkusobnyPush(push).pripoj(a), new SkusobnyPush(push).pripoj(b)]
  await posun(500)
  return { s, a, b, pa, pb }
}
/** Čo zoznam zariadenia na serveri naozaj obsahuje; každý balík otvorí jeho prehliadač. */
async function obsah(s: ServerVPamati, z: Zariadenie, push: SkusobnyPush): Promise<string[]> {
  const v = zoznam(s, z)
  const otvorene = await Promise.all((v?.zoznam ?? []).map(async (x) => {
    const n = await push.otvor({ adresa: v!.adresa, balik: x.balik })
    expect(n.data.kedy).toBe(x.kedy)
    expect(await overListok(x.listok, v!.kluc)).toMatchObject({ aud: 'https://fcm.googleapis.com', exp: Math.floor(x.kedy / 1000) + 12 * 3600 })
    return `${x.kedy} ${n.title}`
  }))
  return otvorene.sort()
}

describe('upozornenia do zavretej aplikácie', () => {
  test('R39 (časť) pripomienka napísaná na počítači zazvoní na zavretom telefóne, vybavená nie', async () => {
    const { s, a, b, pa, pb } = await dve('mozno')
    // Kým to človek nechce, nikto sa ho na nič nepýta a server o ničom nevie.
    await pridaj(sukromny(a), 'pred zapnutím', ZACIATOK + 3 * HODINA)
    await posun(40_000)
    expect([pa.otazok, pb.otazok, sprav(s)]).toEqual([0, 0, 0])
    expect(dorucovanie(a).stav.hodnota()).toEqual({ stav: 'vypnute', preco: 'nezapnute' })
    expect(await pockaj(dorucovanie(b).zapni())).toEqual({ stav: 'zapnute' })
    expect(pb.otazok).toBe(1)
    await zosynchronizovane(a, b)
    await kym(() => zoznam(s, b)?.zoznam.length === 1, 'zoznam telefónu')
    await pockaj(b.jadro.zatvor())

    const lieky = await pridaj(sukromny(a), 'Zobrať lieky', ZACIATOK + 2 * HODINA)
    const kostym = await pridaj(sukromny(a), 'Kostým', ZACIATOK + 4 * HODINA)
    await posun(3000)
    expect(await obsah(s, b, pb)).toEqual([`${ZACIATOK + 2 * HODINA} Zobrať lieky`, `${ZACIATOK + 3 * HODINA} pred zapnutím`, `${ZACIATOK + 4 * HODINA} Kostým`])
    await pockaj(sukromny(a).pripomienky.hotovo(kostym.id))
    await posun(3000)
    expect(zoznam(s, b)!.zoznam).toHaveLength(2)
    await posun(2 * HODINA, 1000)
    expect(s.dorucene).toHaveLength(1)
    const n = await pb.otvor(s.dorucene[0]!)
    expect(n).toEqual({
      title: 'Zobrať lieky', body: 'pripomienka 2026-12-22 20:00', lang: 'sk', navigate: `https://app.example/#/pripomienky/${lieky.id}`,
      tag: `${lieky.id}|2026-12-22T20:00|0`, data: { kluc: `${lieky.id}|2026-12-22T20:00|0`, kedy: ZACIATOK + 2 * HODINA, zmeskane: 'zmeškané sk' },
    })
    // Počítač upozornenia nemá zapnuté, na server o ňom nešlo nič.
    expect(zoznam(s, a)).toBeUndefined()
  })

  test('R39 po otvorení sa nahlási, čo zaznelo, a otvorená aplikácia to neopakuje', async () => {
    const { s, a, pa } = await dve()
    await pockaj(dorucovanie(a).zapni())
    await pockaj(a.jadro.nastavenia.upravUcet({ tiche_hodiny: [{ od: '22:00', do: '07:00', dni: [1, 2, 3, 4, 5, 6, 7] }] }))
    for (const [nazov, po] of [['večer', 2], ['v noci', 6], ['nad ránom', 10]] as const) await pridaj(sukromny(a), nazov, ZACIATOK + po * HODINA)
    await posun(3000)
    expect(zoznam(s, a)!.zoznam).toHaveLength(2)
    a.zabi()
    await posun(14 * HODINA, 1000)
    const ukazane = await Promise.all(s.dorucene.map((d) => pa.otvor(d)))
    expect(ukazane.map((n) => n.title)).toEqual(['večer', 'v noci + nad ránom'])
    await a.znova()
    pa.pripoj(a)
    void dorucovanie(a).ukazane(ukazane.map((n) => ({ kluc: n.data.kluc, kedy: n.data.kedy, odozva: false })))
    await posun(2000)
    expect(a.jadro.upozornenia.plan.hodnota()).toEqual([])
    // Bez hlásenia by prišiel súhrn zmeškaných.
    await pockaj(a.restart())
    await posun(1000)
    expect(a.jadro.upozornenia.plan.hodnota()).toEqual([])
  })

  test('R40 (časť) „príde aj so zavretou aplikáciou“ sa povie až po potvrdení servera a platí aj bez internetu', async () => {
    const { s, a, pa } = await dve()
    await pockaj(dorucovanie(a).zapni())
    a.vypniSiet()
    const { id } = await pridaj(sukromny(a), 'rúra', ZACIATOK + HODINA)
    const daleko = await pridaj(sukromny(a), 'narodeniny', ZACIATOK + 200 * DEN)
    const cudzia = 'nikto'
    await posun(5000)
    expect([await stavVeci(a, id), await stavVeci(a, daleko.id), await stavVeci(a, cudzia)]).toEqual(['posiela_sa', 'neskor', undefined])
    a.zapniSiet()
    await kym(async () => (await stavVeci(a, id)) === 'pride', 'potvrdenie servera')
    expect(zoznam(s, a)!.zoznam).toHaveLength(2)
    a.vypniSiet()
    await pockaj(a.restart())
    pa.pripoj(a)
    await posun(1000)
    expect(await stavVeci(a, id)).toBe('pride')
    // Zmena bez internetu sľub hneď zruší.
    await pockaj(sukromny(a).pripomienky.uprav(id, { nazov: 'vypnúť rúru' }))
    await posun(500)
    expect(await stavVeci(a, id)).toBe('posiela_sa')
    await pockaj(sukromny(a).pripomienky.hotovo(id))
    await posun(500)
    expect(await stavVeci(a, id)).toBeUndefined()
  })

  test('R40 (časť) odchod do pozadia hneď po zápise zoznam ešte odošle', async () => {
    const { s, a } = await dve()
    await pockaj(dorucovanie(a).zapni())
    await posun(5000)
    const { id } = await pridaj(sukromny(a), 'o 20 minút vypnúť rúru', ZACIATOK + 20 * MINUTA)
    expect(await stavVeci(a, id)).not.toBe('pride')
    const pred = sprav(s)
    const odchod = a.jadro.synchronizacia.predPozadim()
    await posun(300)
    await pockaj(odchod)
    expect(sprav(s)).toBe(pred + 1)
    expect(zoznam(s, a)!.zoznam).toHaveLength(1)
    expect(await stavVeci(a, id)).toBe('pride')
  })

  test('R40 (časť) vypnutý alebo starší server: nič sa neposiela, na nič sa nepýta a aplikácia to povie', async () => {
    const { s, a } = await dve('mozno')
    s.dorucuje = false
    s.pretrhni()
    await zosynchronizovane(a)
    const { id } = await pridaj(sukromny(a), 'x', ZACIATOK + HODINA)
    await kym(async () => (await stavVeci(a, id)) === 'server', 'pravda o serveri')
    expect(dorucovanie(a).stav.hodnota()).toEqual({ stav: 'vypnute', preco: 'server' })
    await posun(60_000)
    expect(sprav(s)).toBe(0)
    // Zapnutie servera sa zistí pri najbližšom spojení.
    s.dorucuje = true
    s.pretrhni()
    await kym(async () => (await stavVeci(a, id)) === 'nezapnute', 'server doručuje')
  })

  test('R40 (časť) správu, ktorú aplikácia nepozná, preskočí a pracuje ďalej; tak ju uvidí staršia pri novšom serveri', async () => {
    const { s, a, b } = await dve()
    s.filter = (r) => (r.smer === 'od_servera' && typeof r.data !== 'string' ? { data: [Uint8Array.of(200, 0, 0, 0, 2, 123, 125), r.data] } : undefined)
    s.pretrhni()
    await pockaj(dorucovanie(b).zapni())
    const { id } = await pridaj(sukromny(a), 'x', ZACIATOK + HODINA)
    await zosynchronizovane(a, b)
    await kym(async () => (await stavVeci(b, id)) === 'pride', 'zoznam')
  })

  test('R40 (časť) odmietnuté povolenie, iPhone bez plochy, prehliadač bez podpory a cudzia služba', async () => {
    for (const [stav, preco] of [['mozno', 'odmietnute'], ['odmietnute', 'odmietnute'], ['plocha', 'plocha'], ['nevie', 'nevie']] as const) {
      const { s, a, pa } = await dve(stav)
      pa.odpoved = 'odmietnute'
      expect(await pockaj(dorucovanie(a).zapni())).toEqual({ stav: 'vypnute', preco })
      const { id } = await pridaj(sukromny(a), 'x', ZACIATOK + HODINA)
      await posun(3000)
      expect(await stavVeci(a, id)).toBe(preco)
      expect([pa.odbery.length, sprav(s)]).toEqual([0, 0])
    }
    const { s, a, pa } = await dve()
    pa.hostitel = 'push.example.org'
    expect(await pockaj(dorucovanie(a).zapni())).toEqual({ stav: 'vypnute', preco: 'nevie' })
    expect(pa.aktualny).toBeUndefined()
    // Povolenie zobraté v nastaveniach prehliadača: odber z účtu zmizne a server zabudne.
    const d = await dve()
    await pockaj(dorucovanie(d.a).zapni())
    await pridaj(sukromny(d.a), 'x', ZACIATOK + HODINA)
    await kym(() => zoznam(d.s, d.a)?.zoznam.length === 1, 'zoznam')
    d.pa.stav = 'odmietnute'
    d.a.jadro.synchronizacia.teraz()
    await kym(() => zoznam(d.s, d.a) === undefined, 'odhlásenie')
    expect(d.a.jadro.udaje.zariadenia().some((z) => z.odber !== undefined)).toBe(false)
    expect(sprav(s)).toBe(0)
  })

  test('R40 (časť) vypnutie v Nastaveniach a „neukazovať text“', async () => {
    const { s, a, pa } = await dve()
    await pockaj(dorucovanie(a).zapni())
    await pridaj(sukromny(a), 'tajné', ZACIATOK + HODINA)
    await kym(() => zoznam(s, a)?.zoznam.length === 1, 'zoznam')
    await pockaj(a.jadro.nastavenia.upravUcet({ skryt_text_upozorneni: true }))
    await posun(3000)
    expect(await obsah(s, a, pa)).toEqual([`${ZACIATOK + HODINA} skryté sk`])
    pa.jazyk = 'de'
    a.jadro.synchronizacia.teraz()
    await posun(3000)
    expect(await obsah(s, a, pa)).toEqual([`${ZACIATOK + HODINA} skryté de`])
    await pockaj(a.jadro.nastavenia.nastavModul('pripomienky', false))
    await posun(3000)
    expect(zoznam(s, a)!.zoznam).toEqual([])
    await pockaj(dorucovanie(a).vypni())
    await posun(3000)
    expect(priestorNaServeri(s, a).budiky.size).toBe(0)
    expect(pa.aktualny).toBeUndefined()
  })

  test('R42 (časť) vymenený alebo zrušený odber: nová adresa, nový kľúč a celý zoznam znova', async () => {
    const { s, a, b, pa } = await dve()
    await pockaj(dorucovanie(a).zapni())
    const { id } = await pridaj(sukromny(a), 'x', ZACIATOK + HODINA)
    await kym(async () => (await stavVeci(a, id)) === 'pride', 'zoznam')
    const prvy = { ...zoznam(s, a)! }
    // Prehliadač odber zahodil (vymazané dáta stránky); zistí sa to po návrate do aplikácie.
    pa.aktualny = undefined
    a.jadro.synchronizacia.teraz()
    await kym(() => zoznam(s, a)!.adresa !== prvy.adresa && zoznam(s, a)!.zoznam.length === 1, 'nový odber')
    expect(naHex(zoznam(s, a)!.kluc)).not.toBe(naHex(prvy.kluc))
    expect(await obsah(s, a, pa)).toHaveLength(1)
    expect(await stavVeci(a, id)).toBe('pride')
    // Službe odber vypršal: dozvie sa to server pri doručení a zariadenie od neho.
    s.zruseneAdresy.add(zoznam(s, a)!.adresa)
    const vyprsana = zoznam(s, a)!.adresa
    a.vypniSiet()
    const druha = await pridaj(sukromny(b), 'y', ZACIATOK + 3 * HODINA)
    await posun(HODINA + MINUTA, 1000)
    expect(zoznam(s, a)).toMatchObject({ zruseny: true, zoznam: [] })
    // Cudzie zariadenie mŕtvu adresu neoživuje.
    await pridaj(sukromny(b), 'z', ZACIATOK + 4 * HODINA)
    await posun(60_000)
    expect(zoznam(s, a)).toMatchObject({ zruseny: true, zoznam: [] })
    a.zapniSiet()
    await kym(async () => (await stavVeci(a, druha.id)) === 'pride', 'tretí odber')
    expect(zoznam(s, a)!.adresa).not.toBe(vyprsana)
    // Tretíkrát po sebe bez jediného doručenia: aplikácia to prizná, a keď niečo príde, odvolá.
    s.zruseneAdresy.add(zoznam(s, a)!.adresa)
    await posun(2 * HODINA, 1000)
    await kym(async () => (await stavVeci(a, druha.id)) === undefined && dorucovanie(a).stav.hodnota().stav === 'vypnute', 'služba odmieta')
    expect(dorucovanie(a).stav.hodnota()).toEqual({ stav: 'vypnute', preco: 'sluzba' })
    await pockaj(dorucovanie(a).ukazane([{ kluc: 'vyzva', kedy: Date.now(), odozva: false }]))
    await posun(1000)
    expect(dorucovanie(a).stav.hodnota()).toEqual({ stav: 'zapnute' })
  })

  test('R42 (časť) po odpojení zariadenia si ostatné odber vymenia, lebo to odpojené pozná ich tajomstvá', async () => {
    const { s, a, b, pa, pb } = await dve()
    await pockaj(dorucovanie(a).zapni())
    await pockaj(dorucovanie(b).zapni())
    await zosynchronizovane(a, b)
    await pridaj(sukromny(a), 'x', ZACIATOK + HODINA)
    await posun(3000)
    const [stary, idB] = [zoznam(s, a)!.adresa, b.jadro.toto.kluce.id]
    expect(priestorNaServeri(s, a).budiky.size).toBe(2)
    await pockaj(a.jadro.ucet.zablokujZariadenie(idB))
    await kym(() => zoznam(s, a)?.adresa !== stary && zoznam(s, a)?.zoznam.length === 1, 'nový odber')
    await posun(60_000)
    expect(priestorNaServeri(s, a).budiky.has(idB)).toBe(false)
    expect(pa.odbery).toHaveLength(2)
    // Odpojené zariadenie si vlastný odber v prehliadači zruší.
    expect(pb.aktualny).toBeUndefined()
    // Vymení sa raz, nie po každom otvorení.
    await pockaj(a.restart())
    pa.pripoj(a)
    await posun(60_000)
    expect(pa.odbery).toHaveLength(2)
    // Odpojenému sa už nič nechystá.
    const { id } = await pridaj(sukromny(a), 'y', ZACIATOK + 2 * HODINA)
    await posun(5000)
    expect(await stavVeci(a, id)).toBe('pride')
  })

  /** Tri zariadenia jedného účtu so zapnutými upozorneniami a jednou pripomienkou o päť hodín. */
  async function tri() {
    const { s, a, b } = await dve()
    const c = new Zariadenie('C', s)
    await sparuj(a, c)
    new SkusobnyPush().pripoj(c)
    await zosynchronizovane(a, b, c)
    for (const z of [a, b, c]) await pockaj(dorucovanie(z).zapni())
    await zosynchronizovane(a, b, c)
    const x = await pridaj(sukromny(a), 'x', ZACIATOK + 5 * HODINA)
    await kym(async () => (await stavVeci(a, x.id)) === 'pride' && priestorNaServeri(s, a).budiky.size === 3, 'tri zoznamy', 120_000)
    return { s, a, b, c, x }
  }

  test('R42 (časť) tretie zariadenie odpojí druhé: prvé, stále otvorené, nahráva ďalej', async () => {
    const { s, a, b, c, x } = await tri()
    const idB = b.jadro.toto.kluce.id
    await pockaj(c.jadro.ucet.zablokujZariadenie(idB))
    await posun(90_000)
    const y = await pridaj(sukromny(a), 'y', ZACIATOK + 2 * HODINA)
    await pockaj(sukromny(a).pripomienky.hotovo(x.id))
    await posun(5000)
    expect(await stavVeci(a, y.id)).toBe('pride')
    expect(dorucovanie(a).stav.hodnota()).toEqual({ stav: 'zapnute' })
    for (const z of [a, c]) expect(zoznam(s, z)!.zoznam.map((n) => n.kedy)).toEqual([ZACIATOK + 2 * HODINA])
    expect(priestorNaServeri(s, a).budiky.has(idB)).toBe(false)
    // Zoznam pre odpojené sa neposiela dookola.
    const pred = sprav(s)
    await posun(HODINA, 1000)
    expect(sprav(s) - pred).toBeLessThanOrEqual(1)
  })

  test('R42 (časť) po strate servera dostane svoj zoznam hneď každý, kto sa pripojí', async () => {
    const { s, a, b, c } = await tri()
    const idB = b.jadro.toto.kluce.id
    b.zabi()
    await pockaj(c.jadro.zatvor())
    a.vypniSiet()
    s.priestory = new Map()
    a.zapniSiet()
    await zosynchronizovane(a)
    const z = await pridaj(sukromny(a), 'z', ZACIATOK + 3 * HODINA)
    await kym(async () => (await stavVeci(a, z.id)) === 'pride', 'nový server', 60_000)
    expect([...priestorNaServeri(s, a).budiky.keys()]).toEqual([a.jadro.toto.kluce.id])
    // Telefón sa k novému serveru pripojil len na chvíľu a nič nenahral; urobí to zaň počítač, len čo sa pripojí znova.
    priestorNaServeri(s, a).zariadenia.set(idB, { clen: a.jadro.toto.ucet.idClena, naposledy: 0 })
    a.vypniSiet()
    await posun(2000)
    a.zapniSiet()
    await kym(() => zoznam(s, b)?.zoznam.length === 2, 'zoznam telefónu', 120_000)
  })

  test('R42 (časť) keď server odmietne zoznam iného zariadenia, vlastný prejde a neskúša sa dookola', async () => {
    const { s, a, b } = await tri()
    const idB = b.jadro.toto.kluce.id
    b.zabi()
    s.odmietniBudiky = (m) => (m.zoznamy.some((z) => z.zariadenie === idB) ? 'plny' : undefined)
    const y = await pridaj(sukromny(a), 'y', ZACIATOK + 2 * HODINA)
    await kym(async () => (await stavVeci(a, y.id)) === 'pride', 'vlastný zoznam')
    expect(dorucovanie(a).stav.hodnota()).toEqual({ stav: 'zapnute' })
    const pred = sprav(s, 'A')
    await posun(HODINA, 1000)
    expect(sprav(s, 'A') - pred).toBeLessThanOrEqual(3)
    // Len čo prekážka pominie, prejde s ďalšou zmenou aj cudzí.
    s.odmietniBudiky = undefined
    await pridaj(sukromny(a), 'w', ZACIATOK + 4 * HODINA)
    await posun(60_000)
    expect(zoznam(s, b)!.zoznam.map((n) => n.kedy)).toEqual(zoznam(s, a)!.zoznam.map((n) => n.kedy))
  })

  test('R42 (časť) keď server odmietne všetko, aplikácia nesľubuje a sama to skúsi znova', async () => {
    const { s, a } = await dve()
    await pockaj(dorucovanie(a).zapni())
    s.odmietniBudiky = () => 'nespravne'
    const { id } = await pridaj(sukromny(a), 'x', ZACIATOK + 5 * HODINA)
    await posun(60_000)
    expect(dorucovanie(a).stav.hodnota()).toEqual({ stav: 'vypnute', preco: 'server' })
    expect(await stavVeci(a, id)).toBe('server')
    // Keď človek to, čo prekážalo, vráti, netreba čakať.
    await pockaj(sukromny(a).pripomienky.zmaz(id))
    await posun(1000)
    expect(dorucovanie(a).stav.hodnota()).toEqual({ stav: 'zapnute' })
    await pockaj(sukromny(a).pripomienky.obnov(id))
    await posun(2 * HODINA, 1000)
    expect(sprav(s, 'A')).toBeLessThanOrEqual(5)
    expect(await stavVeci(a, id)).toBe('server')
    s.odmietniBudiky = undefined
    await posun(HODINA, 1000)
    expect(await stavVeci(a, id)).toBe('pride')
    expect(dorucovanie(a).stav.hodnota()).toEqual({ stav: 'zapnute' })
  })

  test('R39 (časť) na opakované upozornenie sa reaguje raz a vedia to aj ostatné moje zariadenia', async () => {
    const { s, a, b } = await dve()
    await pockaj(dorucovanie(a).zapni())
    await zosynchronizovane(a, b)
    const odozvy = () => b.jadro.udaje.zariadenia().find((z) => z.id === a.jadro.toto.kluce.id)!.odozvy
    const obycajna = await pridaj(sukromny(a), 'obyčajná', ZACIATOK + 10 * MINUTA)
    const dolezita = await pridaj(sukromny(a), 'dôležitá', ZACIATOK + 20 * MINUTA, { stupnovanie: 'bezne' })
    await posun(5000)
    const naServeri = zoznam(s, a)!.zoznam.length
    expect(naServeri).toBeGreaterThan(2)
    await posun(21 * MINUTA, 1000)
    const kluce = (id: string) => [`${id}|2026-12-22T18:${id === obycajna.id ? 10 : 20}|0`]
    await pockaj(a.jadro.upozornenia.odozva(kluce(obycajna.id)))
    await posun(5000)
    expect([Object.keys(odozvy() ?? {}), zoznam(s, a)!.zoznam.length]).toEqual([[], naServeri - 2])
    await pockaj(a.jadro.upozornenia.odozva(kluce(dolezita.id)))
    await posun(MINUTA)
    expect([Object.keys(odozvy() ?? {}), zoznam(s, a)!.zoznam]).toEqual([kluce(dolezita.id), []])
  })

  test('R39 (časť) kto ešte nedočítal rodinu, zoznam neprepíše, ani keď práve niečo zapísal', async () => {
    const { s, a, r } = await rodina({})
    s.dorucuje = true
    s.pretrhni()
    const c = new Zariadenie('C', s)
    await sparuj(a, c)
    await vypniTicho(a)
    await zosynchronizovane(a, c)
    const [pa, pc] = [new SkusobnyPush().pripoj(a), new SkusobnyPush().pripoj(c)]
    for (const z of [a, c]) await pockaj(dorucovanie(z).zapni())
    await zosynchronizovane(a, c)
    await posun(MINUTA)
    a.vypniSiet()
    const x = await pridaj(rodinny(c), 'od rodiny', ZACIATOK + 5 * HODINA)
    await pockaj(rodinny(c).pripomienky.pridel(x.id, c.jadro.toto.ucet.idClena))
    await kym(() => zoznam(s, a)?.zoznam.length === 1, 'zoznam od druhého zariadenia')
    // Rodinný priestor je na pomalej sieti stále na ceste.
    s.upravSpravu = (m, p, k) => (p.id === r && k.kto === 'A' && m.typ === 'zmeny' ? undefined : m)
    a.zapniSiet()
    await pridaj(sukromny(a), 'moja', ZACIATOK + 6 * HODINA)
    await posun(10_000)
    expect(await obsah(s, a, pa)).toEqual([`${ZACIATOK + 5 * HODINA} od rodiny`])
    s.upravSpravu = undefined
    s.pretrhni()
    await posun(MINUTA)
    for (const [z, push] of [[a, pa], [c, pc]] as const) expect(await obsah(s, z, push)).toEqual([`${ZACIATOK + 5 * HODINA} od rodiny`, `${ZACIATOK + 6 * HODINA} moja`])
  })

  test('R40 (časť) spoločné zariadenie odber nemá; úloha od iného člena príde po otvorení', async () => {
    const { s, a, t, b } = await rodina({ b: 'dospely', t: 'zariadenie' })
    s.dorucuje = true
    s.pretrhni()
    await zosynchronizovane(a, b, t)
    for (const z of [a, b]) await vypniTicho(z)
    const [pa, pb, pt] = [a, b, t].map((z) => new SkusobnyPush().pripoj(z)) as [SkusobnyPush, SkusobnyPush, SkusobnyPush]
    expect(await pockaj(dorucovanie(t).zapni())).toEqual({ stav: 'vypnute', preco: 'spolocne' })
    expect(pt.odbery).toEqual([])
    await pockaj(dorucovanie(b).zapni())
    await posun(3000)
    await pockaj(b.jadro.zatvor())
    const x = await pridaj(rodinny(a), 'kostým', ZACIATOK + 5 * HODINA)
    await pockaj(rodinny(a).pripomienky.pridel(x.id, b.jadro.toto.ucet.idClena))
    await zosynchronizovane(a, t)
    await posun(60_000)
    expect(zoznam(s, b)).toBeUndefined()
    await b.znova()
    pb.pripoj(b)
    await kym(() => zoznam(s, b)?.zoznam.length === 1, 'zoznam po otvorení', 120_000)
    expect(await obsah(s, b, pb)).toEqual([`${ZACIATOK + 5 * HODINA} kostým`])
    expect(pa.odbery).toEqual([])
  })

  test('R40 (časť) piatim zariadeniam server doručuje, šieste sa dozvie, že jemu nie', async () => {
    const { s, a, b, pa } = await dve()
    await pockaj(dorucovanie(b).zapni())
    const odber = b.jadro.udaje.zariadenia().find((z) => z.odber !== undefined)!.odber!
    const ine = Array.from({ length: BUDIKY.zariadeni - 1 }, (_, i) => naHex(new Uint8Array(16).fill(i + 1)))
    for (const [i, id] of ine.entries()) {
      priestorNaServeri(s, a).zariadenia.set(id, { clen: a.jadro.toto.ucet.idClena, naposledy: 0 })
      await pockaj(b.jadro.udaje.zapisUpozornenia(id, { odber: { ...odber, adresa: `${odber.adresa}-${i}`, od: i } }))
    }
    await zosynchronizovane(a, b)
    const { id } = await pridaj(sukromny(a), 'x', ZACIATOK + HODINA)
    expect(await pockaj(dorucovanie(a).zapni())).toEqual({ stav: 'vypnute', preco: 'vela_zariadeni' })
    expect(pa.aktualny).toBeDefined()
    await posun(60_000)
    expect(await stavVeci(a, id)).toBe('vela_zariadeni')
    expect([...priestorNaServeri(s, a).budiky.keys()].sort()).toEqual([...ine, b.jadro.toto.kluce.id].sort())
    // Jedno z piatich služba odhlásila; jeho miesto patrí ďalšiemu.
    Object.assign(priestorNaServeri(s, a).budiky.get(ine[0]!)!, { zruseny: true, zoznam: [] })
    priestorNaServeri(s, a).budiky.delete(ine[0]!)
    await pockaj(b.jadro.udaje.zapisUpozornenia(ine[0]!, { odber: null }))
    await kym(async () => (await stavVeci(a, id)) === 'pride', 'uvoľnené miesto', 120_000)
  })

  test('R40 nad denný počet zmien aplikácia nesľubuje a po polnoci to dobehne', async () => {
    const { s, a } = await dve()
    await pockaj(dorucovanie(a).zapni())
    await pridaj(sukromny(a), 'x', ZACIATOK + 10 * HODINA)
    await posun(3000)
    priestorNaServeri(s, a).zapisovBudikov = BUDIKY.zapisovZaDen
    const { id } = await pridaj(sukromny(a), 'y', ZACIATOK + 11 * HODINA)
    await posun(60_000)
    expect(await stavVeci(a, id)).toBe('dnes_dost')
    // Odmietnutá zmena sa do polnoci neskúša znova; raz to skúsi aj druhé zariadenie.
    expect([sprav(s, 'A'), sprav(s, 'B')]).toEqual([2, 1])
    priestorNaServeri(s, a).zapisovBudikov = 0
    await posun(8 * HODINA, 1000)
    expect(await stavVeci(a, id)).toBe('pride')
  })

  test('R42 (časť) kto zapisuje celý večer, denný počet zmien neminie', async () => {
    const { s, a } = await dve()
    await pockaj(dorucovanie(a).zapni())
    await posun(3000)
    // Skutočný server počet hlási v každej odpovedi.
    for (let i = 0; i < 80; i++) {
      await pridaj(sukromny(a), `vec ${i}`, ZACIATOK + 3 * DEN + i * 12 * HODINA)
      await posun(10_000)
    }
    await posun(70_000)
    expect(sprav(s)).toBeLessThan(45)
    expect(zoznam(s, a)!.zoznam.length).toBeGreaterThan(30)
  })

  test('R42 (časť) dve otvorené zariadenia nerobia to isté a zoznam neprepisuje ten, kto má staré údaje', async () => {
    const { s, a, b, pa, pb } = await dve()
    await pockaj(dorucovanie(a).zapni())
    await pockaj(dorucovanie(b).zapni())
    await zosynchronizovane(a, b)
    await posun(60_000)
    const pred = [sprav(s, 'A'), sprav(s, 'B')]
    for (let i = 0; i < 4; i++) {
      await pridaj(sukromny(a), `vec ${i}`, ZACIATOK + (i + 1) * HODINA)
      await posun(40_000)
    }
    // Jedna zmena = jedna správa pre obe zariadenia, a poslal ju ten, kto ju urobil.
    expect([sprav(s, 'A'), sprav(s, 'B')]).toEqual([pred[0]! + 4, pred[1]!])
    expect(await obsah(s, a, pa)).toEqual(await obsah(s, b, pb))
    expect(zoznam(s, b)!.zoznam).toHaveLength(4)
    // B sa po čase bez internetu vráti so starými údajmi: najprv dočíta, až potom porovnáva.
    b.vypniSiet()
    await pridaj(sukromny(a), 'nová', ZACIATOK + 6 * HODINA)
    await posun(5000)
    b.zapniSiet()
    await posun(60_000)
    expect(zoznam(s, b)!.zoznam).toHaveLength(5)
    expect(sprav(s, 'B')).toBe(pred[1]!)
  })

  test('R42 zariadenia s rôznou verziou si zoznam neprepisujú dookola', async () => {
    const { s, a, b } = await dve()
    await pockaj(dorucovanie(a).zapni())
    await zosynchronizovane(a, b)
    await pridaj(sukromny(a), 'x', ZACIATOK + 5 * HODINA)
    await posun(5000)
    // Iná verzia: počíta iné Id, akoby rátala s údajom, ktorý druhá nepozná.
    ;(b.jadro.upozornenia.server.o as { kluc: Uint8Array }).kluc = new Uint8Array(32)
    const pred = sprav(s)
    await posun(2 * HODINA, 1000)
    expect(sprav(s) - pred).toBeLessThanOrEqual(4)
    expect(zoznam(s, a)!.zoznam).toHaveLength(1)
  })

  test('K14 čo vidí a ukladá server: žiadny text, názov, kľúč odberu ani tajomstvo', async () => {
    const { s, a, b, pb } = await dve()
    await pockaj(dorucovanie(b).zapni())
    await zosynchronizovane(a, b)
    await pridaj(sukromny(a), 'KANARIK-pripomienka', ZACIATOK + HODINA)
    await pockaj(sukromny(a).terminy.pridaj({ nazov: 'KANARIK-termin', kategoria: 'lekar', do: '2027-01-24', miesto: 'KANARIK-miesto' }))
    await posun(3000)
    const v = zoznam(s, b)!
    expect(v.zoznam.length).toBeGreaterThan(1)
    const odber = a.jadro.udaje.zariadenia().find((z) => z.odber !== undefined)!.odber!
    const { p256dh, auth, tajny, kluc, adresa } = odber
    expect(adresa).toBe(pb.aktualny!.adresa)
    const rec = (x: Uint8Array): string => Array.from(x, (c) => String.fromCharCode(c)).join('')
    const videl = [...s.ramce.map((r) => (typeof r.data === 'string' ? r.data : rec(r.data as Uint8Array))), ...v.zoznam.map((x) => rec(x.balik) + x.listok + x.id), v.adresa, rec(v.kluc)].join('\n')
    // Kontrola kontroly: čo server naozaj dostal, sa v odtlačku nájde.
    expect(videl).toContain(adresa)
    expect(videl).toContain(kluc)
    const tajne = [p256dh, auth, tajny].flatMap((x) => [x, naHex(zB64(x)), rec(zB64(x))])
    for (const t of ['KANARIK', 'pripomienka 2026', 'lekar', 'sk-SK', PASMO, ...tajne, naB64(a.jadro.toto.ucet.koren)]) expect(videl.includes(t), t.slice(0, 20)).toBe(false)
    // Všetky balíky sú rovnako dlhé a Id sa medzi zariadeniami neopakujú.
    expect(new Set(v.zoznam.map((x) => x.balik.length))).toEqual(new Set([1126]))
    await pockaj(dorucovanie(a).zapni())
    await posun(3000)
    const idA = new Set(zoznam(s, a)!.zoznam.map((x) => x.id))
    expect(idA.size).toBe(v.zoznam.length)
    expect(zoznam(s, b)!.zoznam.some((x) => idA.has(x.id))).toBe(false)
  })

  test('R41 náhodná séria dvoch zariadení: zoznam na serveri vždy skončí zhodný s plánom', async () => {
    const semienok = Number(process.env['SEMIENOK'] ?? 3)
    for (let semienko = 1; semienko <= semienok; semienko++) {
      await riadene(semienko, async () => {
        const n = new Nahoda(semienko)
        const { s, a, b, pa, pb } = await dve()
        const ticho = semienko % 2 === 0 ? [] : [{ od: '20:00', do: '09:00', dni: [1, 2, 3, 4, 5, 6, 7] }]
        await pockaj(a.jadro.nastavenia.upravUcet({ tiche_hodiny: ticho }))
        for (const z of [a, b]) await pockaj(dorucovanie(z).zapni())
        const zariadenia = [{ z: a, push: pa, zije: true }, { z: b, push: pb, zije: true }]
        for (let krok = 0; krok < 60; krok++) {
          const kto = zariadenia[n.cele(2)]!
          const { z } = kto
          const uloha = n.cele(12)
          if (!kto.zije) {
            await z.znova()
            kto.push.pripoj(z)
            kto.zije = true
          }
          const vsetky = await pockaj(sukromny(z).pripomienky.vsetky.pripravene())
          const p = vsetky[n.cele(Math.max(1, vsetky.length))]
          if (uloha < 5) await pridaj(sukromny(z), `vec ${krok}`, Date.now() + n.cele(60 * 48) * MINUTA, n.cele(3) === 0 ? { opakovanie: 'FREQ=DAILY' } : {})
          else if (uloha === 5 && p) await pockaj(sukromny(z).pripomienky.hotovo(p.id))
          else if (uloha === 6 && p) await pockaj(sukromny(z).pripomienky.zmaz(p.id))
          else if (uloha === 7 && p) await pockaj(sukromny(z).pripomienky.uprav(p.id, { nazov: `zmena ${krok}` }))
          else if (uloha === 8) z.vypniSiet()
          else if (uloha === 9) z.zapniSiet()
          else if (uloha === 10) await Promise.race([z.jadro.synchronizacia.predPozadim(), posun(4000)])
          else if (uloha === 11) {
            z.zabi()
            kto.zije = false
          }
          await posun(n.cele(3) === 0 ? n.cele(HODINA) : n.cele(5000), 1000)
        }
        for (const kto of zariadenia) {
          if (!kto.zije) {
            await kto.z.znova()
            kto.push.pripoj(kto.z)
          }
          kto.z.zapniSiet()
        }
        await zosynchronizovane(a, b)
        await posun(3 * MINUTA)
        const pripomienky = await pockaj(sukromny(a).pripomienky.vsetky.pripravene())
        for (const { z, push } of zariadenia) {
          const { pasmo } = z.jadro.udaje.zariadenia().find((x) => x.id === z.jadro.toto.kluce.id)!.odber!
          const v = vyberNaServer(Date.now(), { pripomienky, terminy: [] }, { ja: z.jadro.toto.ucet.idClena, pasmo, tiche_hodiny: ticho, odozvy: new Map(), dnes: zoznam(s, z)!.dnes })
          const nadpis = (t: string): string => (t.length > 120 ? `${t.slice(0, 119).trimEnd()}…` : t)
          const ma = [...v.upozornenia.map((u) => `${u.kedy} ${nadpis(u.polozky.map((x) => x.zaznam.nazov).join(' + '))}`), ...(v.vyzva === undefined ? [] : [`${v.vyzva} Poznámkovník`])].sort()
          expect(await obsah(s, z, push), `semienko ${semienko}, ${z.meno}`).toEqual(ma)
          await pockaj(z.jadro.zatvor())
        }
        await dobehni()
      })
    }
  }, 600_000)
})
