// SPDX-License-Identifier: MPL-2.0
//
// Uložené holé texty na hľadanie (moduly/ulozene-texty.ts): zrýchľujú, ale nikdy nesmú ukázať, čo už v poznámke nie je.

import { afterEach, describe, expect, test, vi } from 'vitest'
import { doBajtov, zBajtov } from '../src/dokumenty/verzie'
import { PREDPONA_TEXTU } from '../src/ulozisko/databaza'
import { kym, pockaj, posun, simulovanyCas } from './pomocky/cas'
import { Nahoda } from './pomocky/nahoda'
import { polozky, rodina, rodinny, sukromny } from './pomocky/scenare'
import { ServerVPamati } from './pomocky/server'
import { dokonciParovanie, sparuj, spojQr, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'
import { vypisDatabazu } from './zlate/vypis'

simulovanyCas()
afterEach(() => void vi.restoreAllMocks())

type Texty = readonly (readonly [string, unknown])[]
const jeText = (k: unknown): k is string => typeof k === 'string' && k.startsWith(PREDPONA_TEXTU)
const ulozene = (z: Zariadenie): Promise<Texty> =>
  z.jadro.spravca.db.citaj(['miestne'], async (t) => {
    const [k, h] = await Promise.all([t.kluce('miestne'), t.vsetky('miestne')])
    return k.map((x, i) => [x, h[i]] as const).filter((x): x is readonly [string, unknown] => jeText(x[0]))
  })
/** Vráti do zariadenia texty zo skoršej chvíle: presne to v ňom nechá staršia verzia aplikácie, ktorá o nich nevie. */
const vrat = (z: Zariadenie, texty: Texty): Promise<void> => z.jadro.spravca.db.zapis(['miestne'], (t) => texty.forEach(([k, h]) => t.uloz('miestne', h, k)))
const priprav = (z: Zariadenie): Promise<void> => pockaj(z.jadro.hladanie.priprav(async () => true))
const najdi = async (z: Zariadenie, dotaz: string): Promise<string[]> => (await pockaj(z.jadro.hladanie.hladaj(dotaz, { najviac: 1000 }))).map((v) => `${v.druh}|${v.id}|${v.uryvok}`).sort()

async function dvojica(): Promise<{ s: ServerVPamati; a: Zariadenie; b: Zariadenie }> {
  const s = new ServerVPamati()
  s.limitZaMinutu = Infinity
  const [a, b] = [new Zariadenie('A', s), new Zariadenie('B', s)]
  await a.novyUcet()
  await sparuj(a, b)
  await zosynchronizovane(a, b)
  return { s, a, b }
}

describe('U24 uložené texty na hľadanie', () => {
  test('U24 po novom otvorení sa hľadá bez otvárania dokumentov a nájde sa to isté', async () => {
    const { a, b } = await dvojica()
    for (let i = 0; i < 30; i++) await pockaj(sukromny(a).poznamky.vytvor({ nazov: `poznámka ${i}`, text: `${'x '.repeat(200)}\nžiarovky do izby ${i}` }))
    await pockaj(sukromny(a).zoznamy.pridajPolozky(sukromny(a).zoznamy.predvoleny.hodnota(), [{ nazov: 'žiarovka', poznamka: 'teplé svetlo' }]))
    await zosynchronizovane(a, b)
    await priprav(b)
    const pred = await najdi(b, 'ziarovka')
    expect(pred).toHaveLength(31)
    expect(await ulozene(b)).toHaveLength(31)

    await b.restart()
    const otvoreni = vi.spyOn(b.jadro.spravca, 'pouzi')
    expect(await najdi(b, 'ziarovka')).toEqual(pred)
    expect(await najdi(b, 'teple')).toHaveLength(1)
    expect(otvoreni).not.toHaveBeenCalled()

    // Čo ešte neodišlo, sa hľadá ako doteraz. Uloží sa, až keď to server potvrdí, a dokument sa kvôli tomu nečíta znova.
    b.vypniSiet()
    await pockaj(sukromny(b).poznamky.vytvor({ nazov: 'bez signálu', text: `${'y '.repeat(200)}žiarovka v garáži` }))
    await priprav(b)
    expect(await ulozene(b)).toHaveLength(31)
    await b.restart()
    expect(await najdi(b, 'garazi')).toHaveLength(1)
    b.zapniSiet()
    await zosynchronizovane(a, b)
    const znova = vi.spyOn(b.jadro.spravca, 'pouzi')
    await priprav(b)
    expect(await ulozene(b)).toHaveLength(32)
    expect(znova).not.toHaveBeenCalled()
  })

  test('U24 texty zo staršej chvíle po zmene tu, inde aj v staršej verzii: starý text sa nenájde, nový áno', async () => {
    const n = new Nahoda(2424)
    const { a, b } = await dvojica()
    const slova = Array.from({ length: 12 }, (_, i) => `slovo${String.fromCharCode(97 + i)}`)
    const text = (): string => `${'x '.repeat(200)}${n.vyber(slova)} ${n.vyber(slova)}`
    const ids: string[] = []
    const predvoleny = sukromny(a).zoznamy.predvoleny.hodnota()
    for (let i = 0; i < 8; i++) ids.push((await pockaj(sukromny(a).poznamky.vytvor({ nazov: `p${i}`, text: text() }))).id)
    await pockaj(sukromny(a).zoznamy.pridajPolozky(predvoleny, [{ nazov: n.vyber(slova) }]))
    await zosynchronizovane(a, b)
    await priprav(a)
    let stare = await ulozene(a)
    expect(stare).toHaveLength(9)
    let platnych = 0
    for (let kolo = 0; kolo < 25; kolo++) {
      const offline = n.ano(0.4)
      if (offline) a.vypniSiet()
      for (let i = 0; i < 1 + n.cele(3); i++) {
        const z = n.ano(0.5) ? a : b
        if (n.ano(0.3)) {
          const [p] = await polozky(sukromny(z))
          if (p === undefined || n.ano(0.5)) await pockaj(sukromny(z).zoznamy.pridajPolozky(predvoleny, [{ nazov: n.vyber(slova) }]))
          else await pockaj(sukromny(z).zoznamy.upravPolozku(predvoleny, p.id, { nazov: n.vyber(slova) }))
        } else await pockaj(sukromny(z).poznamky.dopln(n.vyber(ids), text(), 'koniec'))
      }
      if (!offline) await zosynchronizovane(a, b)
      if (n.ano(0.4)) await priprav(a)
      // Raz za čas ostanú v zariadení texty spred zmien, ako po návrate na staršiu verziu.
      if (n.ano(0.4)) await vrat(a, stare)
      const nove = await ulozene(a)
      if (n.ano(0.3)) stare = nove
      if (n.ano(0.5)) {
        a.zabi()
        await a.znova()
      } else await a.restart()
      const otvoreni = vi.spyOn(a.jadro.spravca, 'pouzi')
      const sTextami = await Promise.all(slova.map((x) => najdi(a, x)))
      if (otvoreni.mock.calls.length < 9) platnych++
      // To isté zariadenie bez uložených textov je predloha.
      await a.jadro.spravca.db.zapis(['miestne'], (t) => nove.forEach(([k]) => t.zmaz('miestne', k)))
      await a.restart()
      expect(sTextami, `kolo ${kolo}, semienko 2424`).toEqual(await Promise.all(slova.map((x) => najdi(a, x))))
      if (offline) a.zapniSiet()
      await zosynchronizovane(a, b)
      // Toľko reštartov za sebou by zariadenie zastavilo na strope spojení za hodinu (0002 §9).
      if (kolo % 5 === 4) await posun(3_600_000, 60_000)
    }
    // Uložené texty sa naozaj použili; inak by test nič neskúšal.
    expect(platnych).toBeGreaterThan(10)
  }, 120_000)

  test('U24 natrvalo zmazaná poznámka nenechá text nikde, ani po staršej verzii; poškodené riadky neprekážajú', async () => {
    const { a, b } = await dvojica()
    const p = await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'x', text: `${'x '.repeat(200)}TAJOMSTVO` }))
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'ostane', text: `${'x '.repeat(200)}ZVYSOK` }))
    await zosynchronizovane(a, b)
    await priprav(a)
    const stare = await ulozene(a)
    expect(JSON.stringify(stare)).toContain('TAJOMSTVO')
    const { prijimac } = a.jadro.zlozkaSukromneho!
    await pockaj(prijimac.zmazMiestne(a.jadro.spravca.riadok(p.priestor, p.id)!))
    expect(JSON.stringify(await ulozene(a))).not.toContain('TAJOMSTVO')

    await vrat(a, [...stare, [`${PREDPONA_TEXTU}zle`, { v: 1 }], [`${PREDPONA_TEXTU}ine`, 'nie je to riadok'], [`${PREDPONA_TEXTU}novsie`, { ...(stare[0]![1] as object), v: 99 }]])
    await a.restart()
    expect(await najdi(a, 'tajomstvo')).toEqual([])
    expect(await najdi(a, 'zvysok')).toHaveLength(1)
    await priprav(a)
    const text = (await vypisDatabazu(a.idb)).obchody['miestne']!.riadky.filter(([k]) => jeText(k))
    expect(text).toHaveLength(1)
    expect(JSON.stringify(text)).not.toContain('TAJOMSTVO')

    // Server potvrdil aj zmenu, ktorú zariadenie po zlyhanom zápise nemá; prečíta si ju znova bez toho, aby sa `odoslane` zmenilo.
    const druha = a.jadro.spravca.riadok(p.priestor, (await pockaj(sukromny(a).poznamky.hlavicky.pripravene()))[0]!.id)!
    druha.odoslane = doBajtov(new Map([...zBajtov(druha.odoslane), ['77', 5]]))
    a.jadro.hladanie.zmena(druha.priestor, druha.dok)
    await priprav(a)
    expect((await ulozene(a)).map(([, h]) => (h as { stopa: Uint8Array }).stopa)).not.toContainEqual(druha.odoslane)

    // Odchod z priestoru vezme aj jeho texty.
    await a.jadro.zahodPriestor(sukromny(a).kontext.id)
    expect(await ulozene(a)).toEqual([])
  })
})

describe('U27 hľadanie vidí len to, čo človek', () => {
  const dlhy = 'x '.repeat(200)

  test('U27 poznámka okruhu dospelých sa po znížení roly na dieťa nenájde a po vrátení roly áno', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'darček', text: `${dlhy}prekvapenie bicykel` }, { okruh: 'dospeli' }))
    await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'pre všetkých', text: `${dlhy}bicykel do servisu` }))
    await zosynchronizovane(a, b)
    await priprav(b)
    expect(await najdi(b, 'bicykel')).toHaveLength(2)
    expect(JSON.stringify(await ulozene(b))).toContain('prekvapenie')

    const clen = b.jadro.toto.ucet.idClena
    await pockaj(a.jadro.rodina.zmenRolu(clen, 'dieta'))
    await zosynchronizovane(a, b)
    const vidno = async (): Promise<void> => {
      expect(await najdi(b, 'bicykel')).toHaveLength(1)
      expect(await najdi(b, 'prekvapenie')).toEqual([])
    }
    await vidno()
    // Po novom otvorení by sa text vzal z uložených; výťah s názvom a začiatkom je v zariadení tiež.
    await b.restart()
    await vidno()
    await zosynchronizovane(a, b)
    await priprav(b)
    await vidno()

    await pockaj(a.jadro.rodina.zmenRolu(clen, 'dospely'))
    await zosynchronizovane(a, b)
    expect(await najdi(b, 'prekvapenie')).toHaveLength(1)
  })

  test('U27 poznámky odloženého účtu sa nenájdu a nezaberú miesto medzi 200 výsledkami', async () => {
    const s = new ServerVPamati()
    s.limitZaMinutu = Infinity
    const a = new Zariadenie('A', s)
    await a.novyUcet('Mama')
    await zosynchronizovane(a)
    const pc = new Zariadenie('PC', s)
    await pc.novyUcet()
    for (let i = 0; i < 150; i++) await pockaj(sukromny(pc).poznamky.vytvor({ nazov: `nákup ${i}`, text: `mlieko ${i}` }))
    await zosynchronizovane(pc)
    await priprav(pc)
    const stary = sukromny(pc).kontext.id
    // Pri spojení účtov sa poznámky skopírujú; originály ostanú v zariadení 30 dní.
    const { odovzdava, prijima, dokoncene } = await spojQr(a, pc.jadro.ucet.pripojInam(), 'zariadenie', { kto: 'moje' })
    await dokonciParovanie(odovzdava, prijima)
    await pockaj(dokoncene)
    await kym(() => pc.udalost('ucet_zmeneny').length === 1, 'iný účet')
    await pc.znova()
    await zosynchronizovane(a, pc)
    expect(pc.jadro.spravca.riadky.get(stary)?.size).toBeGreaterThanOrEqual(150)

    const vidno = new Set((await pockaj(sukromny(pc).poznamky.hlavicky.pripravene())).map((x) => x.id))
    expect(vidno.size).toBe(150)
    const vysledky = await pockaj(pc.jadro.hladanie.hladaj('mlieko', { druhy: ['poznamka'], najviac: 200 }))
    expect(new Set(vysledky.map((v) => v.id))).toEqual(vidno)
    expect(await pockaj(pc.jadro.hladanie.hladaj('mlieko', { priestor: stary }))).toEqual([])
  }, 120_000)
})

test('U28 príprava hľadania, ktorú zastihne vymazanie zariadenia, už doň žiadny text nezapíše', async () => {
  const a = new Zariadenie('A', new ServerVPamati())
  await a.novyUcet()
  for (const nazov of ['prvá', 'druhá']) await pockaj(sukromny(a).poznamky.vytvor({ nazov, text: `${'x '.repeat(200)}TAJOMSTVO` }))
  await zosynchronizovane(a)
  // Prvý text je pripravený a čaká na dávku, keď človek zariadenie vymaže.
  let pusti = (): void => {}
  let otazok = 0
  const priprava = a.jadro.hladanie.priprav(() => (++otazok < 2 ? Promise.resolve(true) : new Promise((s) => (pusti = () => s(true)))))
  await kym(() => otazok === 2, 'príprava čaká')
  const { db } = a.jadro.spravca
  const zmaz = db.zmazVsetko.bind(db)
  let poVymazani: unknown
  vi.spyOn(db, 'zmazVsetko').mockImplementation(async () => {
    await zmaz()
    pusti()
    await priprava
    poVymazani = (await vypisDatabazu(a.idb)).obchody['miestne']!.riadky
  })
  await pockaj(a.jadro.ucet.zmazUcet())
  expect(poVymazani).toEqual([])
  expect((await vypisDatabazu(a.idb)).obchody['miestne']!.riadky).toEqual([])
})
