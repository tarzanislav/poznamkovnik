// SPDX-License-Identifier: MPL-2.0
//
// Skupina E z docs/testy-jadra.md: rozpočet odosielania (0006). Test padne, keď niekto zmení jadro tak, že
// zariadenia začnú posielať viac obálok, alebo keď zoznam príde neskoro.

import { dekodujSpravuKlienta } from '@poznamkovnik/protokol'
import { describe, expect, test } from 'vitest'
import { CASY_ODOSLANIA, trieda } from '../src/siet/planovac'
import { kym, pockaj, posun, simulovanyCas } from './pomocky/cas'
import { dveZariadenia, nazvy, pis, polozky, rodina, rodinny, sukromny } from './pomocky/scenare'
import type { ServerVPamati } from './pomocky/server'
import { sparuj, stav, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const S = 1000
const MIN = 60 * S

/** Obálky, správy a bajty, ktoré zariadenia poslali od zavolania. */
function meraj(s: ServerVPamati) {
  const [spravy, ramce] = [s.spravy.length, s.ramce.length]
  return () => {
    const moje = s.spravy.slice(spravy)
    const posli = moje.flatMap((x) => (x.m.typ === 'posli' ? [x.m] : []))
    return {
      obalok: posli.reduce((n, m) => n + m.obalky.length, 0),
      davok: posli.length,
      sprav: moje.length,
      bajtov: s.ramce.slice(ramce).reduce((n, r) => n + (r.smer === 'na_server' && typeof r.data !== 'string' ? r.data.length : 0), 0),
    }
  }
}
type Vysledok = ReturnType<ReturnType<typeof meraj>>
const vypis = (co: string, v: Vysledok & Record<string, unknown>): void => void (process.env['MERANIE'] && console.log(co, JSON.stringify(v)))

/** Píše do otvorenej poznámky tak, ako človek: vety po 40 znakov, medzi nimi prestávka na rozmyslenie. */
async function pisDlho(z: Zariadenie, p: ReturnType<typeof sukromny>, id: string, minut: number): Promise<{ zatvor: () => Promise<void>; napisane: string }> {
  const o = await pockaj(p.poznamky.otvor(id))
  let napisane = ''
  const koniec = Date.now() + minut * MIN
  for (let i = 0; Date.now() < koniec; i++) {
    const kusok = `slovo${i % 97} `
    pis(o, kusok)
    o.oznamPisanie()
    napisane += kusok
    await posun(i % 12 === 11 ? 5 * S : 1500, 500)
  }
  expect(z.jadro).toBeDefined()
  return { zatvor: () => pockaj(o.zatvor()), napisane }
}

describe('rozpočet odosielania', () => {
  test('E1 tridsať položiek zapísaných za 4 minúty: zoznam je na serveri do 3 s od poslednej', async () => {
    const { s, a, b } = await dveZariadenia()
    b.vypniSiet()
    await posun(MIN)
    const zoznam = sukromny(a).zoznamy.predvoleny.hodnota()
    const m = meraj(s)
    for (let i = 0; i < 30; i++) {
      await pockaj(sukromny(a).zoznamy.pridajPolozky(zoznam, [{ nazov: `vec ${i}` }]))
      // Našepkávač sa zapisuje popri tom do iného dokumentu; nesmie zdvojnásobiť počet obálok.
      await pockaj(sukromny(a).zoznamy.zapamataj(`vec ${i}`, { kategoria: 'mliecne' }))
      if (i < 29) await posun(8 * S - 100)
    }
    await posun(3 * S)
    const rad = s.priestor(sukromny(a).kontext.id).rady[0]
    expect(rad.at(-1)!.dok).toBe(zoznam)
    // Počítač sa vypne hneď potom; telefón má všetko.
    a.zabi()
    a.vypniSiet()
    b.zapniSiet()
    await posun(20 * S)
    expect(await nazvy(sukromny(b), zoznam)).toHaveLength(30)
    const v = m()
    vypis('E1', v)
    expect(v.obalok).toBeLessThanOrEqual(36)
  })

  test('E2 nákup sám: 30 odškrtnutí za 25 minút je najviac 12 obálok; keď sa niekto pripojí, vidí ich do 3 s', async () => {
    const { s, a, b } = await dveZariadenia()
    const { zoznamy } = sukromny(a)
    const zoznam = zoznamy.predvoleny.hodnota()
    await pockaj(zoznamy.pridajPolozky(zoznam, Array.from({ length: 32 }, (_, i) => ({ nazov: `vec ${i}` }))))
    await zosynchronizovane(a, b)
    b.vypniSiet()
    await posun(MIN)
    const veci = await polozky(sukromny(a), zoznam)
    const koniec = zoznamy.vObchode(zoznam)
    const m = meraj(s)
    for (let i = 0; i < 30; i++) {
      await pockaj(zoznamy.odskrtni(zoznam, veci[i]!.id, true))
      await posun(50 * S, 500)
    }
    const v = m()
    vypis('E2', v)
    expect(v.obalok).toBeLessThanOrEqual(12)
    // Druhé zariadenie sa otvorí uprostred zbierania: čakajúce odíde hneď, nové už nečakajú.
    await pockaj(zoznamy.odskrtni(zoznam, veci[30]!.id, true))
    await posun(500)
    b.zapniSiet()
    const odskrtnute = async (): Promise<number> => (await polozky(sukromny(b), zoznam)).filter((x) => x.odskrtnute).length
    await kym(async () => (await odskrtnute()) === 31, 'odškrtnutie po pripojení', 15 * S)
    await pockaj(zoznamy.odskrtni(zoznam, veci[31]!.id, true))
    await kym(async () => (await odskrtnute()) === 32, 'odškrtnutie pri dvoch', 3 * S)
    koniec()
  })

  test('E3 nákup dvoch ľudí naraz: druhý vidí odškrtnutie do 3 s', async () => {
    const { s, a, b } = await rodina({ b: 'dospely' })
    s.oneskorenie = 200 // slabší signál v obchode
    const { zoznamy } = rodinny(a)
    const zoznam = zoznamy.predvoleny.hodnota()
    await pockaj(zoznamy.pridajPolozky(zoznam, Array.from({ length: 30 }, (_, i) => ({ nazov: `vec ${i}` }))))
    await zosynchronizovane(a, b)
    const veci = await polozky(rodinny(a), zoznam)
    const konce = [zoznamy.vObchode(zoznam), rodinny(b).zoznamy.vObchode(zoznam)]
    const m = meraj(s)
    const oneskorenia: number[] = []
    for (let i = 0; i < 30; i++) {
      const [ja, druhy] = i % 2 === 0 ? [a, b] : [b, a]
      const od = Date.now()
      await pockaj(rodinny(ja).zoznamy.odskrtni(zoznam, veci[i]!.id, true))
      await kym(async () => (await polozky(rodinny(druhy), zoznam)).find((x) => x.id === veci[i]!.id)?.odskrtnute === true, 'odškrtnutie u druhého', 10 * S)
      oneskorenia.push(Date.now() - od)
      await posun(20 * S, 500)
    }
    for (const k of konce) k()
    vypis('E3', { ...m(), najviac: Math.max(...oneskorenia) })
    expect(oneskorenia.filter((x) => x <= 3 * S).length).toBeGreaterThanOrEqual(29)
    expect(m().obalok).toBeLessThanOrEqual(32)
  })

  test('E4 vlastná poznámka písaná 20 minút: najviac 10 obálok a po zatvorení hneď celá', async () => {
    const { s, a, b } = await dveZariadenia()
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'denník' }))
    await zosynchronizovane(a, b)
    b.vypniSiet()
    await posun(MIN)
    const m = meraj(s)
    const { zatvor, napisane } = await pisDlho(a, sukromny(a), p.id, 20)
    await zatvor()
    await posun(500)
    const v = m()
    vypis('E4', v)
    expect(v.obalok).toBeLessThanOrEqual(10)
    a.zabi()
    a.vypniSiet()
    b.zapniSiet()
    await posun(20 * S)
    expect(await pockaj(sukromny(b).poznamky.text(p.id))).toBe(napisane)
  })

  // Kto píše bez prestávky a druhý má vidieť text do 20 s, pošle za 20 minút najmenej 60 dávok. Menej obálok
  // a rýchlejší text naraz nejde; tu má prednosť ten, kto číta (0006).
  test('E5 spoločná poznámka, ktorú druhý práve číta: text vidí do 20 s a dávka ide najviac raz za 20 s', async () => {
    const { s, a, b } = await rodina({ b: 'dospely' })
    const p = await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'spoločná' }))
    await zosynchronizovane(a, b)
    const m = meraj(s)
    let najviac = 0
    let napisane = ''
    const o = await pockaj(rodinny(a).poznamky.otvor(p.id))
    const kedy: number[] = []
    const koniec = Date.now() + 20 * MIN
    for (let i = 0; Date.now() < koniec; i++) {
      const kusok = `slovo${i % 97} `
      pis(o, kusok)
      o.oznamPisanie()
      napisane += kusok
      kedy.push(...Array.from(kusok, () => Date.now()))
      await posun(i % 12 === 11 ? 5 * S : 1500, 500)
      const vidi = (await pockaj(rodinny(b).poznamky.text(p.id))).length
      if (vidi < napisane.length) najviac = Math.max(najviac, Date.now() - kedy[vidi]!)
    }
    await pockaj(o.zatvor())
    await zosynchronizovane(a, b)
    const spolocne = { priestor: rodinny(a).kontext.id }
    expect((await stav(b, spolocne)).odtlacok).toBe((await stav(a, spolocne)).odtlacok)
    vypis('E5', { ...m(), najviac })
    expect(m().obalok).toBeLessThanOrEqual(62)
    expect(najviac).toBeLessThanOrEqual(21 * S)
  })

  test('E6 odchod: čo čakalo na dávku, odíde a spojenie sa zavrie; pri návrate je hneď nové', async () => {
    const { s, a, b } = await dveZariadenia()
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'x' }))
    await zosynchronizovane(a, b)
    const spojeni = (): number => s.priestor(sukromny(a).kontext.id).spojenia.size
    expect(spojeni()).toBe(2)
    await pockaj(sukromny(a).poznamky.uprav(p.id, { nazov: 'tesne pred odchodom' }))
    await pockaj(a.jadro.synchronizacia.predPozadim({ zavriPo: 0 }))
    await posun(100)
    expect(spojeni()).toBe(1)
    // V pozadí sa samo nepripája a B zatiaľ niečo zmení.
    await pockaj(sukromny(b).zoznamy.pridajPolozky(sukromny(b).zoznamy.predvoleny.hodnota(), [{ nazov: 'mlieko' }]))
    await posun(20 * MIN, S)
    expect(spojeni()).toBe(1)
    expect((await pockaj(sukromny(b).poznamky.hlavicky.pripravene())).map((x) => x.nazov)).toEqual(['tesne pred odchodom'])
    expect(a.jadro.synchronizacia.cerstvost(sukromny(a).kontext.id).hodnota().aktualne).toBe(false)
    a.jadro.synchronizacia.teraz()
    await posun(300, 20)
    expect(await nazvy(sukromny(a))).toEqual(['mlieko'])
    expect(a.jadro.synchronizacia.cerstvost(sukromny(a).kontext.id).hodnota()).toEqual({ aktualne: true, caka: [] })
    // Počítač spojenie drží ešte päť minút a kratší odchod si ani nevšimne.
    await pockaj(a.jadro.synchronizacia.predPozadim())
    await posun(4 * MIN, S)
    expect(spojeni()).toBe(2)
    await posun(2 * MIN, S)
    expect(spojeni()).toBe(1)
  })

  test('E6 kto sa vráti skôr, než sa odchod dokončí, nemá spiacu aplikáciu', async () => {
    const { s, a, b } = await dveZariadenia()
    const spojeni = (): number => s.priestor(sukromny(a).kontext.id).spojenia.size
    // Server odpovedá pomaly, odchod preto trvá; človek sa vráti počas neho aj tesne po ňom.
    s.oneskorenie = 700
    for (const ms of [0, 10, 500, 1500, 2900, 3100, 5000]) {
      await pockaj(sukromny(a).zoznamy.pridajPolozky(sukromny(a).zoznamy.predvoleny.hodnota(), [{ nazov: `vec ${ms}` }]))
      const odchod = a.jadro.synchronizacia.predPozadim({ zavriPo: 0 })
      await posun(ms, 10)
      a.jadro.synchronizacia.teraz()
      await pockaj(odchod)
      await posun(15 * S)
      expect([ms, spojeni(), a.jadro.synchronizacia.cerstvost(sukromny(a).kontext.id).hodnota().aktualne]).toEqual([ms, 2, true])
    }
    await zosynchronizovane(a, b)
  })

  test('E11 „Ísť nakupovať“ dotiahne novinky, ale bez signálu nečaká dlhšie než 2 s; čerstvosť neklame', async () => {
    const { s, a, b } = await dveZariadenia()
    const id = sukromny(a).kontext.id
    const { synchronizacia } = b.jadro
    b.vypniSiet()
    await posun(MIN)
    const naposledy = synchronizacia.cerstvost(id).hodnota()
    expect(naposledy.aktualne).toBe(false)
    expect(Date.now() - naposledy.k!).toBeLessThan(2 * MIN)
    await pockaj(sukromny(a).zoznamy.pridajPolozky(sukromny(a).zoznamy.predvoleny.hodnota(), [{ nazov: 'maslo' }]))
    await zosynchronizovane(a)
    const od = Date.now()
    expect(await pockaj(synchronizacia.dotiahni(id))).toBe(false)
    expect(Date.now() - od).toBeLessThanOrEqual(2 * S + 200)
    // Po reštarte bez signálu vie povedať, z kedy zoznam je.
    await b.restart()
    expect(b.jadro.synchronizacia.cerstvost(id).hodnota()).toEqual({ aktualne: false, k: naposledy.k, caka: [] })
    b.server.zapni('B')
    await posun(11 * S)
    expect(await pockaj(b.jadro.synchronizacia.dotiahni(id))).toBe(true)
    expect(await nazvy(sukromny(b))).toEqual(['maslo'])
    // Polozavreté spojenie: dotiahnutie neuverí staršej odpovedi.
    await posun(11 * S)
    s.filter = (r) => (r.kto === 'B' ? { data: [] } : undefined)
    expect(await pockaj(b.jadro.synchronizacia.dotiahni(id))).toBe(false)
    s.filter = undefined
  })

  test('E12 slabý signál: pokusy, ktoré na server nedošli, sa do stropu nerátajú a kým niečo čaká, skúša sa každých 30 s', async () => {
    const { s, a, b } = await dveZariadenia()
    a.vypniSiet()
    await pockaj(sukromny(a).zoznamy.pridajPolozky(sukromny(a).zoznamy.predvoleny.hodnota(), [{ nazov: 'chlieb' }]))
    // Dve hodiny v obchode bez signálu: oveľa viac pokusov, než je strop spojení za hodinu.
    const pred = s.pocetSpojeni.get('A')!
    await posun(2 * 60 * MIN, S)
    expect(s.pocetSpojeni.get('A')! - pred).toBeGreaterThan(150)
    a.server.zapni('A')
    await posun(40 * S, 500)
    expect(await nazvy(sukromny(b))).toEqual(['chlieb'])
    // Keď nečaká nič a server odpovedá, strop platí ďalej.
    for (let i = 0; i < 40; i++) {
      s.pretrhni('A')
      await posun(20 * S, S)
    }
    const spojeni = s.spravy.filter((x) => x.kto === 'A' && x.m.typ === 'ahoj').length
    expect(spojeni).toBeLessThanOrEqual(40)
  })

  test('E13 trieda podľa druhu a účelu: nový druh je „hneď“ a časy sa menia podľa prítomných', async () => {
    expect(['poznamka', 'zosity'].map((d) => trieda(d, 'uprav'))).toEqual(['pokojne', 'pokojne'])
    expect(['poznamka', 'zosity'].map((d) => trieda(d, 'presun'))).toEqual(['hned', 'hned'])
    expect([trieda('zoznam', 'odskrtni'), trieda('zoznam', 'odskrtni_v_obchode'), trieda('ucet', 'kluce'), trieda('ucet', 'nastavenia'), trieda('clenovia', 'rodina'), trieda('novy-druh', 'x')]).toEqual(['hned', 'nakup', 'hned', 'pokojne', 'hned', 'hned'])
    // Vlastné zariadenia, iný člen, nikto: kedy odíde poznámka po jedinej zmene.
    const { s, a, b } = await rodina({ b: 'dospely' })
    const a2 = new Zariadenie('A2', s)
    await sparuj(a, a2)
    await zosynchronizovane(a, a2, b)
    const p = await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'x' }))
    await zosynchronizovane(a, a2, b)
    const zaKolko = async (): Promise<number> => {
      const od = s.ramce.length
      const cas = Date.now()
      await pockaj(rodinny(a).poznamky.uprav(p.id, { farba: Math.floor(Math.random() * 8) }))
      const odislo = (): number | undefined => s.ramce.slice(od).find((r) => r.kto === 'A' && r.smer === 'na_server' && typeof r.data !== 'string' && dekodujSpravuKlienta(r.data).typ === 'posli')?.cas
      await kym(() => odislo() !== undefined, 'odoslanie poznámky', 60 * S)
      return Math.round((odislo()! - cas) / S)
    }
    expect(await zaKolko()).toBe(CASY_ODOSLANIA.pokojneIny.po / S)
    b.vypniSiet()
    await posun(S)
    expect(await zaKolko()).toBe(CASY_ODOSLANIA.pokojneMoje.po / S)
    a2.vypniSiet()
    await posun(S)
    expect(await zaKolko()).toBe(CASY_ODOSLANIA.pokojneNikto.po / S)
    // Kým server o prítomných nepovedal nič (starší server), predpokladá sa, že niekto pripojený je.
    s.upravSpravu = (m) => (m.typ === 'pritomni' ? undefined : m)
    s.pretrhni('A')
    await posun(5 * S)
    expect(await zaKolko()).toBe(CASY_ODOSLANIA.pokojneIny.po / S)
  })
})
