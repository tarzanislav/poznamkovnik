// SPDX-License-Identifier: MPL-2.0
//
// Zvonček nákupu z pohľadu zariadení (0019): čo je nové, kedy sa zvoní ostatným a čo má server o tomto zariadení.
// Kedy naozaj zazvoní, rozhoduje server a skúša to `server/test/zvoncek.test.ts`; oboje spolu `skutocny-server.test.ts`.
import { dekodujSpravuKlienta, ZVONCEK } from '@poznamkovnik/protokol'
import { describe, expect, test } from 'vitest'
import { NASTAVENIE_NAKUPU } from '../src/rozhranie'
import { kym, pockaj, posun, simulovanyCas } from './pomocky/cas'
import { overListok } from './pomocky/prehliadac'
import { SkusobnyPush } from './pomocky/push'
import { polozky, rodina, rodinny, sukromny } from './pomocky/scenare'
import type { ServerVPamati } from './pomocky/server'
import { sparuj, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const [MINUTA, HODINA, DEN] = [60_000, 3_600_000, 86_400_000]
const predvoleny = (z: Zariadenie) => rodinny(z).zoznamy.predvoleny.hodnota()
const pridaj = (z: Zariadenie, ...nazvy: string[]) => pockaj(rodinny(z).zoznamy.pridajPolozky(predvoleny(z), nazvy.map((nazov) => ({ nazov }))))
const nove = (z: Zariadenie) => z.jadro.nakup.nove.hodnota().flatMap((n) => n.polozky.map((p) => p.nazov))
/** Zavrie a otvorí aplikáciu; nové veci sa po otvorení načítajú z disku. */
async function restart(z: Zariadenie) {
  await pockaj(z.restart())
  await pockaj(z.jadro.nakup.nove.pripravene())
}
const id = (z: Zariadenie) => z.jadro.toto.kluce.id
const naServeri = (s: ServerVPamati, z: Zariadenie) => s.priestor(rodinny(z).kontext.id)
const zvoncek = (s: ServerVPamati, z: Zariadenie) => naServeri(s, z).zvonceky.get(id(z))
const zvonili = (s: ServerVPamati, z: Zariadenie) => naServeri(s, z).zazvonene.map((x) => x.okruh)
const volba = (z: Zariadenie, v: string) => pockaj(z.jadro.nastavenia.nastavZariadenie(NASTAVENIE_NAKUPU, v))

async function dvaja(push: SkusobnyPush['stav'] = 'povolene') {
  const { s, a, B: b } = await rodina({ B: 'dospely' })
  s.dorucuje = true
  // Server sa medzitým aktualizoval, zariadenia sa pripoja znova.
  for (const z of [a, b]) {
    z.vypniSiet()
    await posun(500)
    z.zapniSiet()
  }
  await zosynchronizovane(a, b)
  const [pa, pb] = [new SkusobnyPush(push).pripoj(a), new SkusobnyPush(push).pripoj(b)]
  for (const z of [a, b]) void z.jadro.nakup.nove.hodnota()
  await posun(500)
  return { s, a, b, pa, pb }
}

describe('nové veci v nákupe', () => {
  test('R100 nové je len to, čo pridal niekto iný po prvom spustení, a po pohľade na zoznam už nie je', async () => {
    const { a, B: b } = await rodina({ B: 'dospely' })
    await pridaj(a, 'staré')
    await zosynchronizovane(a, b)
    void b.jadro.nakup.nove.hodnota()
    void a.jadro.nakup.nove.hodnota()
    await kym(() => a.jadro.nakup.nove.nacitane() && b.jadro.nakup.nove.nacitane(), 'nové')
    expect([nove(a), nove(b)]).toEqual([[], []])

    await pridaj(a, 'mlieko', 'chlieb')
    await zosynchronizovane(a, b)
    expect([nove(a), nove(b)]).toEqual([[], ['mlieko', 'chlieb']])
    // Prežije aj zavretie aplikácie; kúpená vec už nová nie je.
    await restart(b)
    expect(nove(b)).toEqual(['mlieko', 'chlieb'])
    const mlieko = (await polozky(rodinny(a))).find((p) => p.nazov === 'mlieko')!
    await pockaj(rodinny(a).zoznamy.odskrtni(predvoleny(a), mlieko.id, true))
    await zosynchronizovane(a, b)
    expect(nove(b)).toEqual(['chlieb'])
    await pockaj(b.jadro.nakup.videne(predvoleny(b)))
    expect(nove(b)).toEqual([])
    await pridaj(a, 'maslo')
    await zosynchronizovane(a, b)
    expect(nove(b)).toEqual(['maslo'])
    await restart(b)
    expect(nove(b)).toEqual(['maslo'])
  })

  test('R100 kto sa na nové opýta až po pripojení (práca na pozadí v Androide), dostane ich na prvý raz', async () => {
    const { a, b } = await dvaja()
    await pockaj(b.restart())
    await pridaj(a, 'mlieko')
    await zosynchronizovane(a, b)
    await posun(5_000)
    const [n] = await pockaj(b.jadro.nakup.nove.pripravene())
    expect(n?.polozky.map((p) => p.nazov)).toEqual(['mlieko'])
  })

  test('R100 v súkromnom nákupe nič nové nie je a server sa o ňom nedozvie', async () => {
    const { s, a } = await dvaja()
    const p = sukromny(a).zoznamy
    await pockaj(p.pridajPolozky(p.predvoleny.hodnota(), [{ nazov: 'darček' }]))
    await zosynchronizovane(a)
    expect(nove(a)).toEqual([])
    expect(s.spravy.filter((x) => x.m.typ === 'zazvon')).toEqual([])
  })
})

describe('zazvonenie ostatným', () => {
  test('R101 zvoní sa až po potvrdení zmeny; čo sa pridalo bez internetu, zazvoní po pripojení aj po reštarte', async () => {
    const { s, a, b } = await dvaja()
    await pridaj(a, 'mlieko')
    expect(zvonili(s, a)).toEqual([])
    await zosynchronizovane(a)
    await posun(200)
    expect(zvonili(s, a)).toEqual([0])
    // Odškrtnutie ani úprava nikoho nebudí.
    const [mlieko] = await polozky(rodinny(a))
    await pockaj(rodinny(a).zoznamy.odskrtni(predvoleny(a), mlieko!.id, true))
    await zosynchronizovane(a, b)
    expect(zvonili(s, a)).toEqual([0])

    a.vypniSiet()
    await pridaj(a, 'z výťahu')
    await posun(MINUTA)
    await pockaj(a.restart())
    expect(zvonili(s, b)).toEqual([0])
    a.zapniSiet()
    await zosynchronizovane(a, b)
    await posun(200)
    expect(zvonili(s, b)).toEqual([0, 0])
    expect(nove(b)).toEqual(['z výťahu'])
  })

  test('R101 odchod z aplikácie hneď po pridaní zvonenie nestratí', async () => {
    const { s, a } = await dvaja()
    await pridaj(a, 'mlieko')
    await pockaj(a.jadro.synchronizacia.predPozadim())
    await posun(100)
    expect(zvonili(s, a)).toEqual([0])
  })

  test('R101 zoznam dospelých zvoní len ich okruhu', async () => {
    const { s, a } = await dvaja()
    const z = await pockaj(rodinny(a).zoznamy.hlavicky.pridaj({ nazov: 'Darčeky', triedenie: 'rucne' } as never, { okruh: 'dospeli' }))
    await pockaj(rodinny(a).zoznamy.pridajPolozky(z.id, [{ nazov: 'kniha' }]))
    await zosynchronizovane(a)
    await posun(200)
    expect(zvonili(s, a)).toEqual([1])
  })

  test('R101 starší server o zvončekoch nevie: nič sa mu neposiela a nič nezostane visieť', async () => {
    const { s, a, B: b } = await rodina({ B: 'dospely' })
    new SkusobnyPush().pripoj(b)
    await pridaj(a, 'mlieko')
    await zosynchronizovane(a, b)
    await posun(MINUTA)
    expect(s.spravy.filter((x) => ['zazvon', 'zvoncek', 'videne'].includes(x.m.typ))).toEqual([])
    // Po aktualizácii servera sa staré veci už neohlásia.
    s.dorucuje = true
    a.vypniSiet()
    await posun(500)
    a.zapniSiet()
    await zosynchronizovane(a)
    await posun(500)
    expect(zvonili(s, a)).toEqual([])
  })

  test('R102 kto sa na zoznam pozrel, povie to serveru raz a po výpadku siete hneď po pripojení', async () => {
    const { s, a, b } = await dvaja()
    await pridaj(a, 'mlieko')
    await zosynchronizovane(a, b)
    const videli = () => naServeri(s, b).videli.length
    b.vypniSiet()
    await pockaj(b.jadro.nakup.videne(predvoleny(b)))
    await posun(5_000)
    expect([nove(b), videli()]).toEqual([[], 0])
    b.zapniSiet()
    await zosynchronizovane(b)
    await posun(200)
    expect(videli()).toBe(1)
    for (let i = 0; i < 5; i++) await pockaj(b.jadro.nakup.videne(predvoleny(b)))
    expect(videli()).toBe(1)
    await posun(MINUTA)
    expect(videli()).toBe(2)
    // Kto zoznam prezerá stále, povie to aj tak najneskôr o desať sekúnd.
    for (let i = 0; i < 12; i++) {
      b.jadro.nakup.zbadane()
      await posun(1_000)
    }
    expect(videli()).toBe(3)
    // Aj ten, kto sa pozrel a hneď odišiel.
    await posun(MINUTA)
    const doteraz = videli()
    b.jadro.nakup.zbadane()
    await pockaj(b.jadro.synchronizacia.predPozadim())
    await posun(200)
    expect(videli()).toBe(doteraz + 1)
  })

  test('R102 „videné“ príde na server až po zazvonení na vec, ktorú človek vidí hneď', async () => {
    const { s, a, b } = await dvaja()
    // Mama má zoznam otvorený a obrazovka jej každú novú vec hneď ukáže.
    const zrus = b.jadro.nakup.nove.subscribe((n) => n.length > 0 && void b.jadro.nakup.videne(predvoleny(b)))
    const poradie = () => s.spravy.filter((x) => x.m.typ === 'zazvon' || x.m.typ === 'videne').map((x) => x.m.typ)
    await pridaj(a, 'mlieko')
    await posun(4_000)
    await pridaj(a, 'chlieb')
    await zosynchronizovane(a, b)
    await posun(20_000)
    zrus()
    expect(poradie().filter((x) => x === 'zazvon')).toHaveLength(2)
    expect(poradie().at(-1)).toBe('videne')
    expect(nove(b)).toEqual([])
  })
})

describe('zvonček tohto zariadenia', () => {
  test('R103 kým človek upozornenia nezapne, server o zariadení nič nemá; potom má balík a lístky na mesiac', async () => {
    const { s, b, pb } = await dvaja('mozno')
    await posun(10_000)
    expect(zvoncek(s, b)).toBeUndefined()
    expect(await pockaj(b.jadro.upozornenia.dorucovanie.zapni())).toEqual({ stav: 'zapnute' })
    await kym(() => zvoncek(s, b) !== undefined, 'zvonček')
    const z = zvoncek(s, b)!
    expect(z.opakovat).toBe(false)
    expect(z.adresa).toBe(pb.aktualny!.adresa)
    const n = await pb.otvor({ adresa: z.adresa!, balik: z.upozornenia[0]! })
    expect(n).toMatchObject({ title: 'Nákup sk', body: 'Pribudlo niečo nové', navigate: 'https://app.example/#/nakupy', tag: 'nakup', data: { kluc: 'nakup' } })

    // Predvolené tiché hodiny 22:00 až 7:00: jedno okno na deň, žiadne v noci a lístok platí celé okno, no najviac deň.
    expect(z.okna.length).toBeGreaterThanOrEqual(30)
    expect(z.okna.length).toBeLessThanOrEqual(32)
    for (const o of z.okna) {
      const l = await overListok(o.listok, z.kluc!)
      expect(l).toMatchObject({ aud: 'https://fcm.googleapis.com', exp: Math.floor((o.od + ZVONCEK.listok) / 1000) })
      expect(l.exp * 1000).toBeGreaterThan(o.do)
      expect(l.exp * 1000 - o.od).toBeLessThanOrEqual(DEN)
    }
    const hodiny = (cas: number) => Number(new Date(cas).toLocaleString('sk-SK', { timeZone: 'Europe/Bratislava', hour: '2-digit', hour12: false }))
    const pasmo = b.jadro.upozornenia.server.odberZvonceka()!.pasmo
    if (pasmo === 'Europe/Bratislava') for (const o of z.okna.slice(1, -1)) expect([hodiny(o.od), hodiny(o.do)]).toEqual([7, 22])
  })

  test('zmena voľby, tichých hodín a vypnutie sa prejavia; bez zmeny sa nič neposiela a lístky sa doplnia po desiatich dňoch', async () => {
    const { s, b } = await dvaja()
    await pockaj(b.jadro.upozornenia.dorucovanie.zapni())
    await kym(() => zvoncek(s, b) !== undefined, 'zvonček')
    const poslane = () => s.spravy.filter((x) => x.m.typ === 'zvoncek').length
    expect(poslane()).toBe(1)
    await pockaj(b.restart())
    new SkusobnyPush().pripoj(b)
    await zosynchronizovane(b)
    await posun(5_000)
    const poReštarte = poslane()
    await volba(b, 'opakovane')
    await posun(500)
    expect(zvoncek(s, b)!.opakovat).toBe(true)
    await pockaj(b.jadro.nastavenia.upravUcet({ tiche_hodiny: [] }))
    await posun(2_000)
    // Bez tichých hodín sa deň delí na okná po šestnástich hodinách.
    expect(zvoncek(s, b)!.okna.length).toBe(Math.ceil((30 * DEN + 5 * MINUTA) / (16 * HODINA)))
    const potom = poslane()
    expect(potom).toBe(poReštarte + 2)
    await posun(9 * DEN, HODINA)
    expect(poslane()).toBe(potom)
    await posun(2 * DEN, HODINA)
    b.jadro.nakup.prehodnot()
    await posun(1_000)
    expect(poslane()).toBe(potom + 1)
    await volba(b, 'nie')
    await posun(500)
    expect(zvoncek(s, b)).toBeUndefined()
    await volba(b, 'raz')
    await posun(500)
    expect(zvoncek(s, b)!.opakovat).toBe(false)
    await pockaj(b.jadro.upozornenia.dorucovanie.vypni())
    await posun(2_000)
    expect(zvoncek(s, b)).toBeUndefined()
  })

  test('kto si Nákupy vypne, tomu nezvonia a po zapnutí zasa áno', async () => {
    const { s, b } = await dvaja()
    await pockaj(b.jadro.nastavenia.nastavModul('nakupy', false))
    await pockaj(b.jadro.upozornenia.dorucovanie.zapni())
    await posun(5_000)
    expect(zvoncek(s, b)).toBeUndefined()
    await pockaj(b.jadro.nastavenia.nastavModul('nakupy', true))
    await kym(() => zvoncek(s, b) !== undefined, 'zvonček')
    await pockaj(b.jadro.nastavenia.nastavModul('nakupy', false))
    await kym(() => zvoncek(s, b) === undefined, 'bez zvončeka')
  })

  test('pri mnohých tichých hodinách sa zvonček nenahráva dookola', async () => {
    const { s, b } = await dvaja()
    await pockaj(b.jadro.nastavenia.upravUcet({ tiche_hodiny: [['01:00', '02:00'], ['07:00', '08:00'], ['13:00', '14:00'], ['19:00', '20:00']].map(([od, do_]) => ({ od: od!, do: do_!, dni: [1, 2, 3, 4, 5, 6, 7] })) }))
    await pockaj(b.jadro.upozornenia.dorucovanie.zapni())
    await kym(() => zvoncek(s, b) !== undefined, 'zvonček')
    await posun(5 * MINUTA)
    expect(zvoncek(s, b)!.okna.length).toBe(ZVONCEK.okien)
    expect(s.spravy.filter((x) => x.m.typ === 'zvoncek').length).toBeLessThanOrEqual(2)
  })

  test('R103 zvonček ostane, aj keď služba odmietla už viac odberov', async () => {
    const { s, b } = await dvaja()
    await pockaj(b.jadro.upozornenia.dorucovanie.zapni())
    await kym(() => zvoncek(s, b) !== undefined, 'zvonček')
    for (let i = 0; i < 4; i++) {
      const stara = zvoncek(s, b)!.adresa
      const p = naServeri(s, b)
      p.zvonceky.delete(id(b))
      p.zruseneZvonceky.add(id(b))
      for (const x of p.spojenia) if (x.zariadenie === id(b)) p.ohlasZvoncek(x)
      await kym(() => zvoncek(s, b) !== undefined, `zvonček po ${i + 1}. odmietnutí`)
      expect(zvoncek(s, b)!.adresa).not.toBe(stara)
    }
    expect(b.jadro.upozornenia.dorucovanie.stav.hodnota()).toMatchObject({ preco: 'sluzba' })
    // Zvonček zaznel, služba teda funguje.
    await pockaj(b.jadro.upozornenia.server.ukazane([{ kluc: 'nakup', kedy: Date.now(), odozva: false }]))
    await posun(1_000)
    expect(b.jadro.upozornenia.dorucovanie.stav.hodnota()).toEqual({ stav: 'zapnute' })
  })

  test('R103 odber, ktorý služba odmietla, sa vymení a zvonček sa nahrá s novým', async () => {
    const { s, b, pb } = await dvaja()
    await pockaj(b.jadro.upozornenia.dorucovanie.zapni())
    await kym(() => zvoncek(s, b) !== undefined, 'zvonček')
    const stara = zvoncek(s, b)!.adresa
    const p = naServeri(s, b)
    p.zvonceky.delete(id(b))
    p.zruseneZvonceky.add(id(b))
    for (const x of p.spojenia) if (x.zariadenie === id(b)) p.ohlasZvoncek(x)
    await kym(() => zvoncek(s, b) !== undefined, 'nový zvonček')
    expect(zvoncek(s, b)!.adresa).toBe(pb.aktualny!.adresa)
    expect(zvoncek(s, b)!.adresa).not.toBe(stara)
  })

  test('R103 zariadenie, ktoré prejde k inému účtu, zvonček doterajšieho na serveri nenechá', async () => {
    const { s, b } = await dvaja()
    await pockaj(b.jadro.upozornenia.dorucovanie.zapni())
    await kym(() => zvoncek(s, b) !== undefined, 'zvonček')
    const [od, priestor] = [s.ramce.length, rodinny(b).kontext.id]
    await pockaj((b.jadro as unknown as { ukonciPoZmeneUctu(): Promise<void> }).ukonciPoZmeneUctu())
    // Skúšobný server zahodí, čo prišlo tesne pred zatvorením, preto sa pozerá na odoslané.
    const poslane = s.ramce.slice(od).flatMap((r) => (r.smer === 'na_server' && r.url.includes(priestor) && typeof r.data !== 'string' ? [dekodujSpravuKlienta(r.data)] : []))
    expect(poslane).toContainEqual(expect.objectContaining({ typ: 'zvoncek', adresa: null }))
  })

  test('druhé zariadenie toho istého účtu má vlastný zvonček', async () => {
    const { s, a, b } = await dvaja()
    const tablet = new Zariadenie('T', s)
    await sparuj(b, tablet)
    await zosynchronizovane(a, b, tablet)
    new SkusobnyPush().pripoj(tablet)
    await pockaj(b.jadro.upozornenia.dorucovanie.zapni())
    await pockaj(tablet.jadro.upozornenia.dorucovanie.zapni())
    await kym(() => zvoncek(s, b) !== undefined && zvoncek(s, tablet) !== undefined, 'oba zvončeky')
    expect(zvoncek(s, b)!.adresa).not.toBe(zvoncek(s, tablet)!.adresa)
  })
})
