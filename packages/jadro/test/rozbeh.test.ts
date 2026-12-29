// SPDX-License-Identifier: MPL-2.0
//
// Prvé spustenie, kým sa knižnica dokumentov ešte len sťahuje: účet vzniká skôr než jeho prvý dokument.

import { bajtyNaText, textNaBajty } from '@poznamkovnik/protokol'
import { afterEach, describe, expect, test, vi } from 'vitest'
import type { Kniznica, Rozbeh } from '../src/rozhranie'
import { kodNaText, novyKod } from '../src/sifrovanie/zachrana'
import { Databaza } from '../src/ulozisko/databaza'
import { dobehni, kym, pockaj, posun, simulovanyCas } from './pomocky/cas'
import { sukromny } from './pomocky/scenare'
import { ServerVPamati } from './pomocky/server'
import { Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()
afterEach(() => void vi.restoreAllMocks())

const nikdy = (): Promise<never> => new Promise(() => {})

/**
 * Zabije zariadenie pri zápise s poradím `kolky` (úschova aj databáza sa rátajú spolu), tesne pred ním alebo tesne po
 * ňom. Čo by mŕtva aplikácia chcela zapísať potom, sa už nestane.
 */
function padPriZapise(a: Zariadenie, kolky: number, kedy: 'pred' | 'po'): { readonly nastal: () => boolean; odvolaj(): void } {
  let poradie = 0
  let nastal = false
  const databazy = new Set<Databaza>()
  const mrtve = new WeakSet<Databaza>()
  const zabi = (): Promise<never> => {
    nastal = true
    for (const d of databazy) mrtve.add(d)
    a.zabi()
    return nikdy()
  }
  const zapis = <T>(f: () => Promise<T>): Promise<T> => {
    if (nastal || ++poradie !== kolky) return f()
    return kedy === 'pred' ? zabi() : f().then(zabi)
  }
  const doDatabazy = Databaza.prototype.zapis
  vi.spyOn(Databaza.prototype, 'zapis').mockImplementation(function (this: Databaza, ...x: Parameters<typeof doDatabazy>) {
    if (mrtve.has(this)) return nikdy()
    databazy.add(this)
    return zapis(() => doDatabazy.apply(this, x))
  } as typeof doDatabazy)
  const { uloz } = a.uschova
  vi.spyOn(a.uschova, 'uloz').mockImplementation((n, b) => zapis(() => uloz(n, b)))
  return { nastal: () => nastal, odvolaj: () => (poradie = Infinity) }
}

/** Účet je celý: dá sa v ňom písať, odosiela a záchranný kód ho vráti na čistom zariadení. */
async function overUcet(s: ServerVPamati, a: Zariadenie, popis: string): Promise<void> {
  await pockaj(sukromny(a).poznamky.vytvor({ nazov: popis }))
  const kod = await pockaj(a.jadro.ucet.zachrannyKod())
  await zosynchronizovane(a)
  await posun(2000)
  const n = new Zariadenie(`obnova ${popis}`, s)
  n.prevezmi(await pockaj((await n.zaciatok()).obnovZKodu(kod)))
  expect(n.jadro.toto.ucet.idClena, popis).toBe(a.jadro.toto.ucet.idClena)
  await zosynchronizovane(a, n)
  expect((await pockaj(sukromny(n).poznamky.hlavicky.pripravene())).map((x) => x.nazov), popis).toEqual([popis])
  for (const z of [a, n]) await pockaj(z.jadro.zatvor())
}

describe('účet bez čakania na knižnicu dokumentov', () => {
  test('U21 pád pri ktoromkoľvek zápise prvého spustenia: čisté zariadenie, alebo celý účet aj so záchranným kódom', async () => {
    const vysledky = new Map<string, number>()
    for (const kedy of ['pred', 'po'] as const) {
      for (let kolky = 1; ; kolky++) {
        const popis = `${kedy} zápisom ${kolky}`
        const s = new ServerVPamati()
        const a = new Zariadenie('A', s)
        const pad = padPriZapise(a, kolky, kedy)
        const vznika = (await a.zaciatok()).novyUcet()
        let hotove = false
        vznika.then(() => (hotove = true), () => {})
        await kym(() => hotove || pad.nastal(), `${popis}: účet alebo pád`)
        // Zápisy, ktoré idú až po odovzdaní jadra (spojenie so serverom), skúša U1.
        if (hotove && !pad.nastal()) {
          pad.odvolaj()
          expect(kolky, 'pád zastihol úschovu aj prvý dokument').toBeGreaterThan(3)
          a.prevezmi(await vznika)
          await overUcet(s, a, popis)
          vi.restoreAllMocks()
          break
        }
        const maUcet = a.uschova.obsah.has('zariadenie')
        const po = await pockaj(a.otvor())
        expect(po.stav, popis).toBe(maUcet ? 'pripravene' : 'prazdne')
        vysledky.set(po.stav, (vysledky.get(po.stav) ?? 0) + 1)
        if (po.stav === 'pripravene') a.prevezmi(po.jadro)
        if (po.stav === 'prazdne') a.prevezmi(await pockaj(po.zaciatok.novyUcet()))
        await overUcet(s, a, popis)
        vi.restoreAllMocks()
      }
    }
    // Pád zastihol oboje; inak by test nič neskúšal.
    expect(vysledky.get('prazdne')).toBeGreaterThan(1)
    expect(vysledky.get('pripravene')).toBeGreaterThan(2)
  }, 120_000)

  test('U36 okno, v ktorom sa nezačína, zariadenie pustí a nič v ňom nenechá', async () => {
    const s = new ServerVPamati()
    const a = new Zariadenie('A', s)
    const karta = await pockaj(a.otvor())
    expect((await pockaj(a.otvor())).stav, 'kým ho drží').toBe('uz_otvorene')
    if (karta.stav !== 'prazdne') throw new Error(karta.stav)
    karta.zavri()
    expect(a.uschova.obsah.size).toBe(0)
    // Zámok sa uvoľní až o chvíľku; aplikácia to pri otváraní skúša viackrát.
    await dobehni()
    const plocha = await pockaj(a.otvor())
    if (plocha.stav !== 'prazdne') throw new Error(plocha.stav)
    a.prevezmi(await pockaj(plocha.zaciatok.novyUcet()))
    await overUcet(s, a, 'z plochy')
  })

  test('U22 kým sa knižnica sťahuje, účet je uložený, text prežije pád a po výpadku sa pokračuje', async () => {
    const s = new ServerVPamati()
    const a = new Zariadenie('A', s)
    let stiahnuta = false
    let pokusov = 0
    const kniznica: Kniznica = {
      pripravena: () => stiahnuta,
      priprav: () => (pokusov++, stiahnuta ? Promise.resolve() : Promise.reject(new TypeError('Failed to fetch'))),
    }
    a.kniznica = kniznica
    const z = await a.zaciatok()
    // Dve ťuknutia za sebou nesmú založiť dva účty.
    const [r, r2] = await pockaj(Promise.all([z.rozbehni(), z.rozbehni()]))
    expect(r2).toBe(r)
    expect(pokusov, 'na založenie účtu knižnicu netreba').toBe(0)
    const ucet = a.uschova.obsah.get('zariadenie')
    expect(ucet).toBeDefined()
    await pockaj(r.nastavenia.nastavZariadenie('m0.text', 'Kúpiť mlieko'))
    // Výpadok pri sťahovaní nič nezatvorí ani nezmení.
    await expect(pockaj(r.pripravZvysok())).rejects.toThrow('Failed to fetch')
    await pockaj(r.nastavenia.nastavZariadenie('m0.text', 'Kúpiť mlieko a chlieb'))
    expect((await pockaj(a.druheOkno())).stav).toBe('uz_otvorene')

    const text = (x: Pick<Rozbeh['nastavenia'], 'zariadenie'>): Promise<string> => pockaj(x.zariadenie('m0.text', '').pripravene())
    a.zabi()
    const znova = await pockaj(a.otvor())
    if (znova.stav !== 'rozbehnute') throw new Error(`čakal som rozbehnuté zariadenie, je ${znova.stav}`)
    expect(await text(znova.rozbeh.nastavenia)).toBe('Kúpiť mlieko a chlieb')
    expect(a.uschova.obsah.get('zariadenie')).toEqual(ucet)

    stiahnuta = true
    await pockaj(znova.rozbeh.pripravZvysok())
    a.prevezmi(await pockaj(znova.rozbeh.dokonci()))
    expect(await text(a.jadro.nastavenia)).toBe('Kúpiť mlieko a chlieb')
    await overUcet(s, a, 'po výpadku')
  })

  test('U23 kód, ktorý v úschove ostal po inom účte, sa k účtu z párovania nepridá', async () => {
    const s = new ServerVPamati()
    const a = new Zariadenie('A', s)
    await a.novyUcet()
    await zosynchronizovane(a)
    const zaloha = a.jadro.udaje.zachrana().id
    // Prvé spustenie, ktoré padlo tesne pred uložením účtu, nechalo v úschove svoj kód.
    const b = new Zariadenie('B', s)
    const pad = padPriZapise(b, 2, 'pred')
    void (await b.zaciatok()).novyUcet()
    await kym(pad.nastal, 'pád')
    vi.restoreAllMocks()
    const zvysok = b.uschova.obsah.get('zachranny-kod')
    expect([...b.uschova.obsah.keys()]).toEqual(['zachranny-kod'])
    // Účet A sa sem dostane bez kódu (staršie zariadenie ho nemalo) a aplikácia spadne pred prvým dokumentom.
    await pockaj(a.jadro.zatvor())
    b.uschova.obsah.set('zariadenie', a.uschova.obsah.get('zariadenie')!)
    expect(b.uschova.obsah.get('zachranny-kod')).toBe(zvysok)
    s.offline.add('B')
    await b.znova()
    expect(b.jadro.udaje.zachrana().id).toBeUndefined()
    await expect(pockaj(b.jadro.ucet.zachrannyKod()), 'cudzí kód sa ani neukáže').rejects.toMatchObject({ kod: 'offline' })
    s.offline.delete('B')
    b.zapniSiet()
    await zosynchronizovane(b)
    expect(b.jadro.udaje.zachrana().id).toBe(zaloha)
  })

  test('U25 účet sa uložil, zlyhalo len čítanie späť: druhé ťuknutie pokračuje s ním a jeho kódom', async () => {
    const s = new ServerVPamati()
    const a = new Zariadenie('A', s)
    const z = await a.zaciatok()
    const { nacitaj } = a.uschova
    vi.spyOn(a.uschova, 'nacitaj').mockImplementation((n) => (a.uschova.obsah.has(n) ? Promise.reject(new Error('čítanie zlyhalo')) : nacitaj(n)))
    await expect(pockaj(z.rozbehni())).rejects.toThrow('čítanie zlyhalo')
    const ulozene = new Map(a.uschova.obsah)
    expect([...ulozene.keys()].sort()).toEqual(['zachranny-kod', 'zariadenie'])
    // Kým sa nedá prečítať, nesmie sa ani nič založiť.
    await expect(pockaj(z.rozbehni())).rejects.toThrow('čítanie zlyhalo')
    vi.restoreAllMocks()
    a.prevezmi(await pockaj((await pockaj(z.rozbehni())).dokonci()))
    expect(a.uschova.obsah).toEqual(ulozene)
    await overUcet(s, a, 'po neúspešnom čítaní')
  })

  test('U25 kód v úschove bez zálohy (dve chyby úložiska v staršej verzii): neukáže sa, kým nezačne platiť', async () => {
    const s = new ServerVPamati()
    const a = new Zariadenie('A', s)
    await pockaj((await a.zaciatok()).rozbehni())
    // Druhé ťuknutie zapísalo nový kód, ale druhý účet už nie.
    const kod = novyKod()
    a.uschova.obsah.set('zachranny-kod', kod)
    a.zabi()
    s.offline.add('A')
    await a.znova()
    await posun(5000)
    await expect(pockaj(a.jadro.ucet.zachrannyKod())).rejects.toMatchObject({ kod: 'offline' })
    // Zálohu sa nepodarí nahrať.
    const { fetch } = s
    s.fetch = (kto, url, m) => (m?.method === 'PUT' ? Promise.reject(new TypeError('sieť')) : fetch(kto, url, m))
    s.offline.delete('A')
    a.zapniSiet()
    await zosynchronizovane(a)
    await posun(5000)
    await expect(pockaj(a.jadro.ucet.zachrannyKod())).rejects.toMatchObject({ kod: 'offline' })
    s.fetch = fetch
    s.pretrhni('A')
    await kym(() => a.jadro.udaje.zachrana().id !== undefined, 'overený kód')
    // Človek si ho v staršej verzii mohol odpísať, preto platí práve ten.
    expect(await pockaj(a.jadro.ucet.zachrannyKod())).toBe(kodNaText(kod))
    await overUcet(s, a, 'kód bez zálohy')
  })

  test('U25 kód v úschove patrí inému účtu: neukáže sa a účet dostane vlastný', async () => {
    const s = new ServerVPamati()
    const iny = new Zariadenie('I', s)
    await iny.novyUcet()
    await zosynchronizovane(iny)
    await kym(() => s.zalohy.size === 1, 'záloha iného účtu')
    const a = new Zariadenie('A', s)
    await pockaj((await a.zaciatok()).rozbehni())
    a.uschova.obsah.set('zachranny-kod', iny.uschova.obsah.get('zachranny-kod')!)
    a.zabi()
    await a.znova()
    await kym(() => a.jadro.udaje.zachrana().id !== undefined, 'nový kód')
    expect(a.jadro.udaje.zachrana().id).not.toBe(iny.jadro.udaje.zachrana().id)
    await overUcet(s, a, 'po cudzom kóde')
    await overUcet(s, iny, 'iný účet')
  })

  test('U25 účet z verzie 0.1.0, ktorej pád nechal kód mimo dokumentu: ukázaný kód dostane zálohu', async () => {
    const s = new ServerVPamati()
    const a = new Zariadenie('A', s)
    await pockaj((await a.zaciatok()).rozbehni())
    const { novy_kod: _, ...zaznam } = JSON.parse(bajtyNaText(a.uschova.obsah.get('zariadenie')!)) as Record<string, unknown>
    a.uschova.obsah.set('zariadenie', textNaBajty(JSON.stringify(zaznam)))
    a.zabi()
    await a.znova()
    const kod = await pockaj(a.jadro.ucet.zachrannyKod())
    await kym(() => a.jadro.udaje.zachrana().id !== undefined, 'kód v dokumente')
    expect(await pockaj(a.jadro.ucet.zachrannyKod())).toBe(kod)
    await overUcet(s, a, 'z verzie 0.1.0')
  })
})
