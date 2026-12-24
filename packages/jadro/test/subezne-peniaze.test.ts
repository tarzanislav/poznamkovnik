// SPDX-License-Identifier: MPL-2.0
//
// Čo sa stane s peniazmi a dátumami, keď dvaja ťuknú naraz alebo má niekto staršiu verziu: R90 až R94 (docs/testy-jadra.md),
// nálezy L3 až L7 z KONTROLY-7. Mená a sumy sú vymyslené.

import type { LoroMap } from 'loro-crdt'
import { describe, expect, test } from 'vitest'
import type { RozpocetJadra } from '../src/moduly/rozpocty'
import { opakovaniePlatby } from '../src/rozpocet'
import { idVydavkov, vydavokZPlatby } from '../src/rozpocet/zaznamy'
import type { Novy, PravidelnaPlatba, Sledovane, Transakcia } from '../src/rozhranie'
import { pockaj, posun, simulovanyCas } from './pomocky/cas'
import { dveZariadenia, rodina, rodinny, sukromny } from './pomocky/scenare'
import { stav, type Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const moj = (z: Zariadenie): RozpocetJadra => sukromny(z).rozpocty.rozpocet!
const spolocny = (z: Zariadenie): RozpocetJadra => rodinny(z).rozpocty.rozpocet!
const daj = <T>(s: Sledovane<T>): Promise<T> => pockaj(s.pripravene())
const vydavok = (datum: string, suma: number, navyse: Partial<Novy<Transakcia>> = {}): Novy<Transakcia> => ({ datum, suma, druh: 'vydavok', kategoria: 'potraviny', ...navyse })
const najom = (dalsia: string): Novy<PravidelnaPlatba> => ({ nazov: 'Nájom', suma: 55_000, kategoria: 'byvanie', dalsia, opakovanie: opakovaniePlatby(1, dalsia) })
const dni = async (r: RozpocetJadra, od: string, po: string): Promise<string[]> => (await daj(r.transakcie(od, po))).map((t) => t.datum).sort()
const dalsia = async (r: RozpocetJadra, id: string): Promise<string> => (await daj(r.pravidelne.vsetky)).find((p) => p.id === id)!.dalsia
const naDen = (den: string) => ({ dalsia: den, opakovanie: opakovaniePlatby(1, den) })

async function naraz(a: Zariadenie, b: Zariadenie, urob: () => Promise<unknown>): Promise<void> {
  a.vypniSiet()
  b.vypniSiet()
  await pockaj(urob())
  a.zapniSiet()
  b.zapniSiet()
  await posun(5000)
  await zosynchronizovane(a, b)
  const priestor = (rodinny(a) ?? sukromny(a)).kontext.id
  expect((await stav(a, { priestor })).text).toBe((await stav(b, { priestor })).text)
}
/** Aby pri strete vyhrávali zápisy tohto zariadenia: v dokumente rozpočtu ich má viac. */
async function predbehni(r: RozpocetJadra): Promise<void> {
  for (let i = 1; i <= 12; i++) await r.kategorie.uprav('potraviny', { limit: i * 1000 })
}

describe('pravidelná platba od dvoch naraz', () => {
  test('R90 druhý bez internetu posunie splatnosť o pár dní a zaplatí tiež: v mesiaci je jeden nájom', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const { id } = await pockaj(spolocny(a).pravidelne.pridaj(najom('2027-01-05')))
    await zosynchronizovane(a, b)
    await naraz(a, b, async () => {
      await spolocny(a).zaplat(id)
      await posun(1000)
      await spolocny(b).pravidelne.uprav(id, naDen('2027-01-08'))
      await spolocny(b).zaplat(id)
    })
    for (const z of [a, b]) {
      expect(await dni(spolocny(z), '2027-01-01', '2027-02-28')).toHaveLength(1)
      expect(await dalsia(spolocny(z), id)).toBe('2027-02-08')
      expect(await daj(spolocny(z).kosTransakcii)).toEqual([])
    }
  })

  test('R90 dve naozajstné platby v jednom mesiaci ostanú dve; druhé ťuknutie na tú istú splatnosť nie', async () => {
    const { a, b } = await dveZariadenia()
    const { id } = await pockaj(moj(a).pravidelne.pridaj(najom('2027-01-05')))
    await pockaj(moj(a).zaplat(id))
    // Majiteľ bytu chce ďalší nájom už koncom januára.
    await pockaj(moj(a).pravidelne.uprav(id, naDen('2027-01-28')))
    await zosynchronizovane(a, b)
    await naraz(a, b, () => Promise.all([moj(a).zaplat(id), moj(b).zaplat(id)]))
    for (const z of [a, b]) {
      expect(await dni(moj(z), '2027-01-01', '2027-12-31')).toEqual(['2027-01-05', '2027-01-28'])
      expect(await dalsia(moj(z), id)).toBe('2027-02-28')
    }
    // Kto platbu vráti na deň, ktorý už zaplatený je, druhý výdavok nedostane.
    for (const den of ['2027-01-05', '2027-01-28']) {
      await pockaj(moj(a).pravidelne.uprav(id, naDen(den)))
      await pockaj(moj(a).zaplat(id))
    }
    expect(await dni(moj(a), '2027-01-01', '2027-12-31')).toEqual(['2027-01-05', '2027-01-28'])
  })

  test('R90 Id výdavku: mesačná a ročná podľa mesiaca, týždenná a dvojtýždenná podľa dňa, aby sa dve platby v mesiaci nezliali', () => {
    const id = (dalsia: string, opakovanie: string): string => idVydavkov({ id: 'p', dalsia, opakovanie })[0]!
    expect([id('2027-01-05', 'FREQ=MONTHLY;BYMONTHDAY=5'), id('2027-01-08', 'FREQ=MONTHLY;BYMONTHDAY=8'), id('2027-02-05', 'FREQ=MONTHLY;BYMONTHDAY=5')]).toEqual(['p:2027-01', 'p:2027-01', 'p:2027-02'])
    expect([id('2027-03-31', 'FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=31'), id('2027-03-01', 'FREQ=YEARLY'), id('2028-03-01', 'FREQ=YEARLY')]).toEqual(['p:2027-03', 'p:2027-03', 'p:2028-03'])
    // Tieto opakovania táto verzia nezapíše ani neposunie; keď ich novšia pridá, Id už budú správne.
    for (const [pravidlo, krok] of [['FREQ=WEEKLY', 7], ['FREQ=WEEKLY;INTERVAL=2', 14]] as const) {
      const vMesiaci = Array.from({ length: Math.ceil(31 / krok) }, (_, i) => id(`2027-01-${String(1 + i * krok).padStart(2, '0')}`, pravidlo))
      expect(new Set(vMesiaci).size).toBe(vMesiaci.length)
      expect(vMesiaci[0]).toBe('p:2027-01-01')
    }
    const p = { ...najom('2027-01-28'), id: 'p' } as PravidelnaPlatba
    const [prve, druhe] = idVydavkov(p) as [string, string]
    expect(vydavokZPlatby(p, 'ja', new Map())).toMatchObject({ vydavok: { id: prve }, uzJe: false })
    expect(vydavokZPlatby(p, 'ja', new Map([[prve, '2027-01-28']]))).toMatchObject({ uzJe: true })
    expect(vydavokZPlatby(p, 'ja', new Map([[prve, '2027-01-05']]))).toMatchObject({ vydavok: { id: druhe }, uzJe: false })
    expect(vydavokZPlatby(p, 'ja', new Map([[druhe, '2027-01-28']]))).toMatchObject({ uzJe: true })
  })

  test.each([['ten, čo zaplatil', 'b'], ['ten, čo vrátil', 'a']] as const)('R91 jeden zaplatí a hneď vráti, druhý v tom istom čase zaplatí: zaplatené ostane aj s výdavkom (navrch má %s)', async (_, vyhra) => {
    const { a, b } = await rodina({ b: 'dospely' })
    const { id } = await pockaj(spolocny(a).pravidelne.pridaj(najom('2027-01-05')))
    await zosynchronizovane(a, b)
    await naraz(a, b, async () => {
      await predbehni(spolocny({ a, b }[vyhra]))
      if (vyhra === 'a') for (let i = 0; i < 12; i++) await spolocny(a).pridajTransakciu(vydavok('2027-01-02', 100 + i))
      await spolocny(b).zaplat(id)
      const v = await spolocny(a).zaplat(id)
      await posun(2000)
      await v.vrat()
      // Kým sa nespojili, je na tomto zariadení naozaj nezaplatené.
      expect([await dalsia(spolocny(a), id), await dni(spolocny(a), '2027-01-03', '2027-01-31')]).toEqual(['2027-01-05', []])
    })
    for (const z of [a, b]) {
      expect(await dni(spolocny(z), '2027-01-03', '2027-01-31')).toEqual(['2027-01-05'])
      expect(await dalsia(spolocny(z), id)).toBe('2027-02-05')
      expect(await daj(spolocny(z).kosTransakcii)).toEqual([])
    }
    // Zmazať sa dá aj potom a zmazané ostane; platba sa tým nevráti.
    const [t] = await daj(spolocny(b).transakcie('2027-01-03', '2027-01-31'))
    await pockaj(spolocny(b).zmazTransakciu(t!.id))
    await zosynchronizovane(a, b)
    await a.restart()
    for (const z of [a, b]) expect([await dni(spolocny(z), '2027-01-03', '2027-01-31'), (await daj(spolocny(z).kosTransakcii)).length]).toEqual([[], 1])
    await pockaj(spolocny(a).obnovTransakciu(t!.id))
    await zosynchronizovane(a, b)
    expect(await dni(spolocny(b), '2027-01-03', '2027-01-31')).toEqual(['2027-01-05'])
  })

  test('R91 druhý medzitým zaplatil dva mesiace; obaja vrátia; vrátenie po tom, čo o platbe druhého viem', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const { id } = await pockaj(spolocny(a).pravidelne.pridaj(najom('2027-01-05')))
    await zosynchronizovane(a, b)
    await naraz(a, b, async () => {
      await spolocny(b).zaplat(id)
      await spolocny(b).zaplat(id)
      await (await spolocny(a).zaplat(id)).vrat()
    })
    const vsetko = async (z: Zariadenie) => [await dalsia(spolocny(z), id), await dni(spolocny(z), '2027-01-01', '2027-12-31')]
    for (const z of [a, b]) expect(await vsetko(z)).toEqual(['2027-03-05', ['2027-01-05', '2027-02-05']])
    // Obaja si to rozmyslia: nezaplatené a výdavok nikde.
    await naraz(a, b, async () => {
      for (const z of [a, b]) await (await spolocny(z).zaplat(id)).vrat()
    })
    for (const z of [a, b]) expect(await vsetko(z)).toEqual(['2027-03-05', ['2027-01-05', '2027-02-05']])
    // Ťukli naraz, spojili sa, a až potom jeden vráti: platí ten druhý.
    let v: { vrat(): Promise<void> } | undefined
    await naraz(a, b, async () => {
      v = await spolocny(a).zaplat(id)
      await spolocny(b).zaplat(id)
    })
    await pockaj(v!.vrat())
    await zosynchronizovane(a, b)
    for (const z of [a, b]) expect(await vsetko(z)).toEqual(['2027-04-05', ['2027-01-05', '2027-02-05', '2027-03-05']])
  })
})

describe('mena, keď spoločný rozpočet začnú dvaja', () => {
  // Tak, ako to robí obrazovka: prvý zápis určí menu podľa jazyka toho, kto píše.
  const zacni = async (z: Zariadenie, mena: 'EUR' | 'CZK', ...sumy: number[]): Promise<void> => {
    const { rozpocty } = rodinny(z)
    for (const suma of sumy) {
      if ((await spolocny(z).hlavicka.pripravene())!.vytvorene === 0) await rozpocty.uprav(spolocny(z).id, { mena })
      await spolocny(z).pridajTransakciu(vydavok('2026-12-20', suma))
      await posun(1000)
    }
  }
  /** Mena rozpočtu a každá suma v mene, v ktorej sa naozaj ráta. */
  const vidno = async (z: Zariadenie): Promise<unknown> => {
    const { mena } = (await daj(spolocny(z).hlavicka))!
    return [mena, (await daj(spolocny(z).transakcie('2026-12-01', '2027-12-31'))).map((t) => `${t.suma} ${t.mena ?? mena}`).sort()]
  }

  test.each([['prvý', 'EUR', 'CZK'], ['druhý', 'CZK', 'EUR']] as const)('R92 obaja bez internetu, každý v inej mene (%s poradie): suma ostane v mene, v ktorej ju človek napísal, a rozpočet v tej, ktorá bola skôr', async (_, mojaMena, jehoMena) => {
    const { a, b } = await rodina({ b: 'dospely' })
    await naraz(a, b, async () => {
      await zacni(a, mojaMena, 2340, 100)
      await zacni(b, jehoMena, 50_000, 60_000)
      const { id } = await spolocny(b).pravidelne.pridaj(najom('2027-01-05'))
      await spolocny(b).zaplat(id)
    })
    const spravne = [mojaMena, [`100 ${mojaMena}`, `2340 ${mojaMena}`, `50000 ${jehoMena}`, `55000 ${jehoMena}`, `60000 ${jehoMena}`]]
    for (const z of [a, b]) expect(await vidno(z)).toEqual(spravne)
    expect((await daj(spolocny(a).pravidelne.vsetky))[0]!.mena).toBe(jehoMena)
    // Kto potom zmení menu rozpočtu, sumy tým nezamení.
    await pockaj(rodinny(a).rozpocty.uprav(spolocny(a).id, { mena: jehoMena }))
    await zosynchronizovane(a, b)
    for (const z of [a, b]) expect(await vidno(z)).toEqual([jehoMena, spravne[1]])
  })

  test('R92 rozpočet už beží a druhý ho bez internetu začne neskôr v inej mene: staré sumy sa nezmenia', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    b.vypniSiet()
    await pockaj(zacni(a, 'EUR', 1100, 1200))
    await zosynchronizovane(a)
    await pockaj(zacni(a, 'EUR', 1300))
    await naraz(a, b, async () => {
      await zacni(b, 'CZK', 50_000)
      await predbehni(spolocny(b))
      await zacni(b, 'CZK', 60_000)
    })
    for (const z of [a, b]) expect(await vidno(z)).toEqual(['EUR', ['1100 EUR', '1200 EUR', '1300 EUR', '50000 CZK', '60000 CZK']])
  })

  test('R92 kto si menu hneď po prvých zápisoch zmení, tomu zápisy ostanú v rozpočte; po odoslaní sa mena k sume nepíše', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    a.vypniSiet()
    await pockaj(zacni(a, 'CZK', 500, 700))
    await pockaj(spolocny(a).zaplat((await pockaj(spolocny(a).pravidelne.pridaj(najom('2027-01-05')))).id))
    await pockaj(spolocny(a).pridajTransakciu(vydavok('2026-12-21', 900, { mena: 'EUR' })))
    await pockaj(rodinny(a).rozpocty.uprav(spolocny(a).id, { mena: 'EUR' }))
    expect(await vidno(a)).toEqual(['EUR', ['500 EUR', '55000 EUR', '700 EUR', '900 EUR']])
    await pockaj(rodinny(a).rozpocty.uprav(spolocny(a).id, { mena: 'CZK' }))
    // Čo človek sám napísal v eurách, v eurách ostane.
    expect(await vidno(a)).toEqual(['CZK', ['500 CZK', '55000 CZK', '700 CZK', '900 EUR']])
    a.zapniSiet()
    await posun(5000)
    await zosynchronizovane(a, b)
    expect((await daj(spolocny(b).pravidelne.vsetky))[0]!.mena).toBe('CZK')
    for (const z of [a, b]) expect((await pockaj(spolocny(z).pridajTransakciu(vydavok('2026-12-22', 800)))).mena).toBeUndefined()
    // Súkromný rozpočet nikto iný nezačne, tam sa mena k sume nepíše nikdy.
    a.vypniSiet()
    expect((await pockaj(moj(a).pridajTransakciu(vydavok('2026-12-22', 800)))).mena).toBeUndefined()
  })
})

describe('dátum zo staršej verzie', () => {
  /** Verzia 0.1.2 pri úprave aj pri „Hotovo“ zapíše len pole; mapu `posunute_na` nepozná. */
  const stara = async (p: { cast(o: 0): { zmenZaznam(id: string, u: string, f: (m: LoroMap) => void): Promise<void> } | undefined }, id: string, pole: string, h: unknown): Promise<void> => {
    await pockaj(p.cast(0)!.zmenZaznam(id, 'uprav', (m) => m.set(pole, h as never)))
  }
  const cas = (datum: string) => ({ datum, cas: '07:00', pasmo: 'Europe/Bratislava' })

  test('R93 „Hotovo“ v novej verzii a potom skorší dátum zo staršej: platí ten, ktorý človek napísal', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const [p, t] = [rodinny(a).pripomienky, rodinny(a).terminy]
    const smeti = (await pockaj(p.pridaj({ nazov: 'smeti', termin: cas('2026-12-23'), opakovanie: 'FREQ=WEEKLY', predstihy: [0], stupnovanie: 'vypnute', stav: 'aktivna' } as never))).id
    const stk = (await pockaj(t.pridaj({ kategoria: 'stk', nazov: 'STK', do: '2026-12-30', opakovat_po_mesiacoch: 24 } as never))).id
    const plyn = (await pockaj(t.pridaj({ kategoria: 'ine', nazov: 'plyn', do: '2026-12-23', opakovat_po_mesiacoch: 1 } as never))).id
    const vidno = async (z: Zariadenie) => {
      const [pripomienky, terminy] = [await daj(rodinny(z).pripomienky.vsetky), await daj(rodinny(z).terminy.vsetky)]
      return [pripomienky.find((x) => x.id === smeti)!.termin.datum, ...[stk, plyn].map((id) => terminy.find((x) => x.id === id)!.do)]
    }
    await pockaj(p.hotovo(smeti))
    for (const id of [stk, plyn]) await pockaj(t.hotovo(id))
    await zosynchronizovane(a, b)
    expect(await vidno(b)).toEqual(['2026-12-30', '2028-12-22', '2027-01-23'])

    await stara(rodinny(b).pripomienky, smeti, 'termin', cas('2026-12-28'))
    await stara(rodinny(b).terminy, stk, 'do', '2028-11-15')
    await stara(rodinny(b).terminy, plyn, 'do', '2026-12-10')
    await zosynchronizovane(a, b)
    for (const z of [a, b]) expect(await vidno(z)).toEqual(['2026-12-28', '2028-11-15', '2026-12-10'])

    // Ďalšie „Hotovo“ v novej verzii ráta od toho, čo je vidno; starý posun ho nepreskočí. Vrátiť sa dá tiež.
    const v = await pockaj(t.hotovo(plyn))
    expect((await vidno(a))[2]).toBe('2027-01-10')
    await pockaj(v.vrat())
    expect((await vidno(a))[2]).toBe('2026-12-10')
    await pockaj(t.hotovo(plyn))
    await zosynchronizovane(a, b)
    // Neskorší dátum a „Hotovo“ zo staršej verzie platia ako doteraz.
    await stara(rodinny(b).terminy, plyn, 'do', '2027-02-10')
    await zosynchronizovane(a, b)
    for (const z of [a, b]) expect((await vidno(z))[2]).toBe('2027-02-10')
  })

  test('R93 dátum opravený v novej verzii súbežne s „Hotovo“ druhého platí ako doteraz: neskorší z nich, nech vyhrá ktorýkoľvek zápis', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const t = rodinny(a).terminy
    const ids: string[] = []
    for (const nazov of ['prvý', 'druhý', 'tretí']) ids.push((await pockaj(t.pridaj({ kategoria: 'ine', nazov, do: '2026-12-23', opakovat_po_mesiacoch: 1 } as never))).id)
    await zosynchronizovane(a, b)
    const [prvy, druhy, treti] = ids as [string, string, string]
    await naraz(a, b, async () => {
      for (let i = 0; i < 12; i++) await rodinny(a).terminy.uprav(prvy, { nazov: `prvý ${i}` })
      for (const id of [prvy, druhy]) await rodinny(a).terminy.uprav(id, { do: '2026-12-28' })
      for (let i = 0; i < 40; i++) await rodinny(b).terminy.uprav(druhy, { nazov: `druhý ${i}` })
      for (const id of [prvy, druhy]) await rodinny(b).terminy.hotovo(id)
      // Vrátené „Hotovo“ nezruší to, kam vec posunul druhý.
      for (let i = 0; i < 2; i++) await rodinny(b).terminy.hotovo(treti)
      for (let i = 0; i < 40; i++) await rodinny(a).terminy.uprav(treti, { nazov: `tretí ${i}` })
      await (await rodinny(a).terminy.hotovo(treti)).vrat()
    })
    for (const z of [a, b]) {
      const v = await daj(rodinny(z).terminy.vsetky)
      expect(ids.map((id) => v.find((x) => x.id === id)!.do)).toEqual(['2027-01-23', '2027-01-23', '2027-02-23'])
    }
  })
})
