// SPDX-License-Identifier: MPL-2.0
//
// Pripomienky a termíny medzi zariadeniami: R15, R16, R22, S22 a súbežné zmeny (docs/testy-jadra.md).

import { describe, expect, test, vi } from 'vitest'
import type { PriestorJadra } from '../src/moduly/priestor'
import { casTerminu } from '../src/pripomienky'
import type { Novy, Pripomienka, Termin, Zmena } from '../src/rozhranie'
import { pockaj, posun, simulovanyCas } from './pomocky/cas'
import { dveZariadenia, rodina, rodinny, sukromny } from './pomocky/scenare'
import { dokonciParovanie, spojQr, stav, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const PASMO = 'Europe/Bratislava'
const HODINA = 3_600_000
const nova = (nazov: string, navyse: Partial<Novy<Pripomienka>> = {}): Novy<Pripomienka> => ({ nazov, termin: { datum: '2026-12-23', cas: '07:00', pasmo: PASMO }, predstihy: [0], stupnovanie: 'vypnute', stav: 'aktivna', ...navyse })
const termin = (nazov: string, navyse: Partial<Novy<Termin>> = {}): Novy<Termin> => ({ kategoria: 'stk', nazov, do: '2027-02-10', ...navyse })
const idClena = (z: Zariadenie): string => z.jadro.toto.ucet.idClena

const jedna = async (p: PriestorJadra, id: string): Promise<Pripomienka> => (await pockaj(p.pripomienky.vsetky.pripravene())).find((x) => x.id === id)!
const jeden = async (p: PriestorJadra, id: string): Promise<Termin> => (await pockaj(p.terminy.vsetky.pripravene())).find((x) => x.id === id)!
const nazvy = async (p: PriestorJadra, kde: 'vsetky' | 'kos' = 'vsetky'): Promise<string[]> => [...(await pockaj(p.pripomienky[kde].pripravene())), ...(await pockaj(p.terminy[kde].pripravene()))].map((x) => x.nazov).sort()

/** Obe zariadenia urobia svoje bez toho, aby o sebe vedeli; potom sa spoja. */
async function naraz(a: Zariadenie, b: Zariadenie, urob: () => Promise<unknown>): Promise<void> {
  a.vypniSiet()
  b.vypniSiet()
  await pockaj(urob())
  a.zapniSiet()
  b.zapniSiet()
  await posun(5000)
  await zosynchronizovane(a, b)
  expect((await stav(a, { priestor: rodinny(a)?.kontext.id ?? sukromny(a).kontext.id })).text).toBe((await stav(b, { priestor: rodinny(b)?.kontext.id ?? sukromny(b).kontext.id })).text)
}

describe('pripomienky a termíny', () => {
  test('S22 (časť) prvá pripomienka na dvoch zariadeniach bez internetu je v jednom dokumente', async () => {
    const { a, b } = await dveZariadenia()
    await naraz(a, b, async () => {
      await sukromny(a).pripomienky.pridaj(nova('z telefónu'))
      await sukromny(b).pripomienky.pridaj(nova('z počítača'))
      await sukromny(a).terminy.pridaj(termin('termín z telefónu'))
      await sukromny(b).terminy.pridaj(termin('termín z počítača'))
    })
    for (const z of [a, b]) {
      expect(await nazvy(sukromny(z))).toEqual(['termín z počítača', 'termín z telefónu', 'z počítača', 'z telefónu'])
      const druhy = [...z.jadro.spravca.riadky.get(sukromny(z).kontext.id)!.values()].map((r) => r.druh)
      for (const d of ['pripomienky', 'terminy']) expect(druhy.filter((x) => x === d)).toHaveLength(1)
    }
  })

  test('R15 pridelenie: videné, prijaté, hotovo a zmena „Komu“', async () => {
    const { a, b, c } = await rodina({ b: 'dospely', c: 'dieta' })
    const { id } = await pockaj(rodinny(a).pripomienky.pridaj(nova('kostým')))
    await pockaj(rodinny(a).pripomienky.pridel(id, idClena(b)))
    await zosynchronizovane(a, b, c)
    expect(b.udalost('pridelene_mne')).toEqual([{ druh: 'pridelene_mne', co: 'pripomienka', id, pridelil: idClena(a) }])
    expect([...a.udalost('pridelene_mne'), ...c.udalost('pridelene_mne')]).toEqual([])
    // Kto vec nemá pridelenú, jej otvorením nič nepotvrdí a nemôže ju prevziať.
    await pockaj(rodinny(c).pripomienky.oznacVidene(id))
    await expect(pockaj(rodinny(c).pripomienky.prijmi(id))).rejects.toMatchObject({ kod: 'neplatne' })
    await pockaj(rodinny(b).pripomienky.oznacVidene(id))
    await posun(1000)
    await pockaj(rodinny(b).pripomienky.prijmi(id))
    await zosynchronizovane(a, b, c)
    const videna = await jedna(rodinny(a), id)
    expect(videna).toMatchObject({ komu: idClena(b), pridelil: idClena(a) })
    expect(videna.videne).toBeGreaterThanOrEqual(videna.pridelene!)
    expect(videna.prijate).toBeGreaterThan(videna.pridelene!)

    await pockaj(rodinny(b).pripomienky.hotovo(id))
    await zosynchronizovane(a, b, c)
    for (const z of [a, b, c]) expect(await jedna(rodinny(z), id)).toMatchObject({ stav: 'hotova', hotovo_kto: idClena(b) })
    await pockaj(rodinny(a).pripomienky.zrusHotovo(id))
    await pockaj(rodinny(a).pripomienky.pridel(id, idClena(c)))
    await zosynchronizovane(a, b, c)
    const cele = await Promise.all([a, b, c].map((z) => jedna(rodinny(z), id)))
    expect(cele[1]).toEqual(cele[0])
    expect(cele[2]).toEqual(cele[0])
    expect(cele[0]).toMatchObject({ komu: idClena(c), stav: 'aktivna' })
    for (const k of ['videne', 'prijate', 'hotovo_kto', 'hotovo_kedy']) expect(cele[0]).not.toHaveProperty(k)
    expect(c.udalost('pridelene_mne')).toHaveLength(1)
    expect(b.udalost('pridelene_mne')).toHaveLength(1)
  })

  test('R16 opakovaná pripomienka: ďalší pondelok 18:00 aj cez letný čas, vrátenie, súbeh platí celý', async () => {
    const { a, b } = await dveZariadenia()
    const p = sukromny(a).pripomienky
    const pondelok = { datum: '2027-03-22', cas: '18:00', pasmo: PASMO }
    const { id } = await pockaj(p.pridaj(nova('krúžok', { termin: pondelok, opakovanie: 'FREQ=WEEKLY;BYDAY=MO' })))
    expect(casTerminu(pondelok)).toBe(Date.UTC(2027, 2, 22, 17))
    const v = await pockaj(p.hotovo(id))
    const dalsi = (await jedna(sukromny(a), id)).termin
    expect(dalsi).toEqual({ ...pondelok, datum: '2027-03-29' })
    expect(casTerminu(dalsi)).toBe(Date.UTC(2027, 2, 29, 16))
    await zosynchronizovane(a, b)
    expect(await jedna(sukromny(b), id)).toEqual(await jedna(sukromny(a), id))
    await pockaj(v.vrat())
    expect(await jedna(sukromny(a), id)).toMatchObject({ termin: pondelok, stav: 'aktivna' })
    await zosynchronizovane(a, b)

    const [inyDen, inaHodina] = [{ ...pondelok, datum: '2027-03-23' }, { ...pondelok, cas: '19:30' }]
    await naraz(a, b, async () => {
      await sukromny(a).pripomienky.uprav(id, { termin: inyDen })
      await sukromny(b).pripomienky.uprav(id, { termin: inaHodina })
    })
    expect([inyDen, inaHodina]).toContainEqual((await jedna(sukromny(a), id)).termin)
  })

  test('R22 súbežné vybavenie termínu ostane dvakrát; tiché hodiny sa prenesú celé', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const { id } = await pockaj(rodinny(a).terminy.pridaj(termin('STK', { opakovat_po_mesiacoch: 24 })))
    await zosynchronizovane(a, b)
    await naraz(a, b, async () => {
      await rodinny(a).terminy.hotovo(id)
      await rodinny(b).terminy.hotovo(id)
    })
    for (const z of [a, b]) {
      const t = await jeden(rodinny(z), id)
      expect(t.vybavenia.map((x) => x.kto).sort()).toEqual([idClena(a), idClena(b)].sort())
      expect(t).toMatchObject({ do: '2028-12-22' })
      expect(t.hotovo_kedy).toBeUndefined()
    }
    // @ts-expect-error vybavenia pridáva len hotovo()
    const zla: Zmena<Termin> = { vybavenia: [] }
    await pockaj(rodinny(a).terminy.uprav(id, zla))
    expect((await jeden(rodinny(a), id)).vybavenia).toHaveLength(2)

    const { a: telefon, b: pocitac } = await dveZariadenia()
    const tiche_hodiny = [
      { od: '21:00', do: '06:30', dni: [1, 2, 3, 4, 7] },
      { od: '23:00', do: '09:00', dni: [5, 6] },
    ]
    await pockaj(telefon.jadro.nastavenia.upravUcet({ tiche_hodiny }))
    await zosynchronizovane(telefon, pocitac)
    expect(pocitac.jadro.nastavenia.ucet.hodnota().tiche_hodiny).toEqual(tiche_hodiny)
  })

  test('termín, ktorý sa neopakuje: vybavenie, vrátenie a zrušenie po čase', async () => {
    const { a, b } = await dveZariadenia()
    const t = sukromny(a).terminy
    const { id } = await pockaj(t.pridaj(termin('Reklamácia práčky', { kategoria: 'zaruka' })))
    const v = await pockaj(t.hotovo(id))
    expect(await jeden(sukromny(a), id)).toMatchObject({ hotovo_kto: idClena(a), vybavenia: [{ kto: idClena(a) }] })
    await pockaj(v.vrat())
    expect(await jeden(sukromny(a), id)).toMatchObject({ vybavenia: [] })
    expect((await jeden(sukromny(a), id)).hotovo_kedy).toBeUndefined()
    await pockaj(t.hotovo(id))
    await posun(10 * 60_000)
    await pockaj(t.zrusHotovo(id))
    await zosynchronizovane(a, b)
    expect(await jeden(sukromny(b), id)).toMatchObject({ vybavenia: [] })
    expect((await jeden(sukromny(b), id)).hotovo_kedy).toBeUndefined()
  })
})

/** Súbeh vyhráva ten, kto v dokumente urobil viac zmien. Týmto sa dá určiť, čia zmena prepíše druhú. */
async function predbehni(p: PriestorJadra, druh: 'pripomienky' | 'terminy', id: string): Promise<void> {
  for (let i = 0; i < 12; i++) await p[druh].uprav(id, { nazov: `verzia ${i}` })
}

describe('dvaja naraz', () => {
  test.each([0, 1, 2, 3])('R32 jeden vybaví, druhý odloží: platí vybavené, pri jednorazovej aj opakovanej (pokus %i)', async (i) => {
    const { a, b } = await rodina({ b: 'dospely' })
    const raz = (await pockaj(rodinny(a).pripomienky.pridaj(nova('raz')))).id
    const denne = (await pockaj(rodinny(a).pripomienky.pridaj(nova('denne', { opakovanie: 'FREQ=DAILY' })))).id
    await zosynchronizovane(a, b)
    await posun(13 * HODINA, HODINA)
    await zosynchronizovane(a, b)
    const [vybavuje, odklada] = i % 2 === 0 ? [a, b] : [b, a]
    const vyhra = i < 2 ? odklada : vybavuje
    const odlozene = Date.now() + 2 * HODINA
    await naraz(a, b, async () => {
      await predbehni(rodinny(vyhra), 'pripomienky', raz)
      for (const id of [raz, denne]) {
        await rodinny(odklada).pripomienky.odloz(id, odlozene)
        await rodinny(vybavuje).pripomienky.hotovo(id)
      }
    })
    for (const z of [a, b]) {
      expect(await jedna(rodinny(z), raz)).toMatchObject({ stav: 'hotova', hotovo_kto: idClena(vybavuje) })
      const d = await jedna(rodinny(z), denne)
      expect(d).toMatchObject({ stav: 'aktivna', termin: { datum: '2026-12-24' } })
      expect(d.odlozene_do).toBeUndefined()
      await pockaj(z.jadro.upozornenia.plan.pripravene())
      await posun(100)
      expect(z.jadro.upozornenia.plan.hodnota().some((u) => u.kedy === odlozene)).toBe(false)
    }
  })

  test.each([['skoršie ťuknutie', 0], ['neskoršie ťuknutie', 1]] as const)('R32 dve „Hotovo“ na opakovanej veci cez hranicu výskytu: vybavená neskôr ostane vybavená (navrch má %s)', async (_, vyhra) => {
    const { a, b } = await rodina({ b: 'dospely' })
    const spat = Date.now()
    const p = (z: Zariadenie) => rodinny(z).pripomienky
    const denne = (await pockaj(p(a).pridaj(nova('vyniesť smeti', { opakovanie: 'FREQ=DAILY' })))).id
    const styrikrat = (await pockaj(p(a).pridaj(nova('kvapky', { opakovanie: 'FREQ=DAILY;COUNT=4' })))).id
    const celodenna = (await pockaj(p(a).pridaj(nova('zaliať', { opakovanie: 'FREQ=DAILY', termin: { datum: '2026-12-23', pasmo: PASMO } })))).id
    const najom = (await pockaj(rodinny(a).terminy.pridaj(termin('nájom', { kategoria: 'ine', do: '2026-12-23', opakovat_po_mesiacoch: 1 })))).id
    await zosynchronizovane(a, b)
    const kto = [a, b][vyhra]!
    a.vypniSiet()
    b.vypniSiet()
    await pockaj((async () => {
      for (const id of [denne, styrikrat, celodenna]) await predbehni(rodinny(kto), 'pripomienky', id)
      await predbehni(rodinny(kto), 'terminy', najom)
    })())
    // Mama vybaví utorok ráno, otec bez internetu stredu ráno; vidí ešte utorok.
    await posun(Date.UTC(2026, 11, 23, 7) - spat, HODINA)
    for (const id of [denne, styrikrat, celodenna]) await pockaj(p(a).hotovo(id))
    await pockaj(rodinny(a).terminy.hotovo(najom))
    // Nájom sa rozchádza až o mesiac.
    await posun(24 * HODINA, HODINA)
    for (const id of [denne, styrikrat, celodenna]) await pockaj(p(b).hotovo(id))
    await posun(31 * 24 * HODINA, 6 * HODINA)
    for (const id of [denne, celodenna]) await pockaj(p(b).hotovo(id))
    await pockaj(rodinny(b).terminy.hotovo(najom))
    const uB = await Promise.all([denne, styrikrat, celodenna].map((id) => jedna(rodinny(b), id)))
    await naraz(a, b, async () => {})
    for (const z of [a, b]) {
      const v = await Promise.all([denne, styrikrat, celodenna].map((id) => jedna(rodinny(z), id)))
      expect(v.map((x) => [x.termin, x.opakovanie, x.stav])).toEqual(uB.map((x) => [x.termin, x.opakovanie, x.stav]))
      expect((await jeden(rodinny(z), najom)).do).toBe('2027-02-23')
      await pockaj(z.jadro.upozornenia.plan.pripravene())
      await posun(100)
      const zmeskane = z.jadro.upozornenia.plan.hodnota().filter((u) => u.druh === 'zmeskane').flatMap((u) => u.polozky.map((x) => x.zaznam.id))
      for (const id of [denne, celodenna, najom]) expect(zmeskane).not.toContain(id)
    }
  })

  test('R32 vrátené „Hotovo“, zmena dátumu na skorší a presun ďalej platia', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const p = rodinny(a).pripomienky
    const { id } = await pockaj(p.pridaj(nova('smeti', { opakovanie: 'FREQ=DAILY' })))
    const datum = async (z = a) => (await jedna(rodinny(z), id)).termin.datum
    const datumy: string[] = []
    for (let i = 0; i < 3; i++) {
      await pockaj(p.hotovo(id))
      datumy.push(await datum())
    }
    expect(datumy).toEqual(['2026-12-24', '2026-12-25', '2026-12-26'])
    const v = await pockaj(p.hotovo(id))
    expect(await datum()).toBe('2026-12-27')
    await pockaj(v.vrat())
    expect(await datum()).toBe('2026-12-26')
    await pockaj(p.uprav(id, { termin: { datum: '2026-12-24', cas: '09:00', pasmo: PASMO } }))
    expect(await datum()).toBe('2026-12-24')
    await pockaj(p.hotovo(id))
    await pockaj(p.presun(id, { priestor: rodinny(a).kontext.id, okruh: 'dospeli' }))
    await zosynchronizovane(a, b)
    expect([await datum(), await datum(b)]).toEqual(['2026-12-25', '2026-12-25'])
    const { id: t } = await pockaj(rodinny(a).terminy.pridaj(termin('STK', { opakovat_po_mesiacoch: 24 })))
    const w = await pockaj(rodinny(a).terminy.hotovo(t))
    expect((await jeden(rodinny(a), t)).do).toBe('2028-12-22')
    await pockaj(w.vrat())
    expect((await jeden(rodinny(a), t)).do).toBe('2027-02-10')
    await pockaj(rodinny(a).terminy.hotovo(t))
    await pockaj(rodinny(a).terminy.uprav(t, { do: '2027-03-01' }))
    expect((await jeden(rodinny(a), t)).do).toBe('2027-03-01')
  })

  test('R30 cudzia oprava názvu nezahodí upozornenie vopred, ktoré som ešte nevidel; vlastná zmena dátumu áno', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const DEN = 24 * HODINA
    // Poistka o 65 dní: Strážca sa má ozvať o päť dní.
    const { id } = await pockaj(rodinny(a).terminy.pridaj(termin('Poiska', { kategoria: 'poistka', do: '2027-02-25' })))
    await zosynchronizovane(a, b)
    await pockaj(b.jadro.zatvor())
    await posun(10 * DEN, HODINA)
    await pockaj(rodinny(a).terminy.uprav(id, { nazov: 'Poistka' }))
    await zosynchronizovane(a)
    await posun(DEN, HODINA)
    await b.znova()
    await zosynchronizovane(a, b)
    const prve = async (z: Zariadenie): Promise<string | undefined> => {
      await pockaj(z.jadro.upozornenia.plan.pripravene())
      await posun(200)
      return z.jadro.upozornenia.plan.hodnota().find((u) => u.polozky.some((x) => x.zaznam.id === id))?.druh
    }
    expect(await prve(b)).toBe('zmeskane')
    // Kto dátum sám posunul, vie o ňom; druhému to povedať treba.
    await pockaj(rodinny(b).terminy.uprav(id, { do: '2027-02-22' }))
    await zosynchronizovane(a, b)
    expect(await prve(b)).toBeUndefined()
    expect(await prve(a)).toBe('zmeskane')
  })

  test('R32 „Beriem“ ťuknú dvaja: všade ostane ten istý jeden, s celým pridelením od neho', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const ids: string[] = []
    for (let i = 0; i < 6; i++) ids.push((await pockaj(rodinny(a).pripomienky.pridaj(nova(`vec ${i}`)))).id)
    await zosynchronizovane(a, b)
    await naraz(a, b, async () => {
      for (const id of ids) {
        await rodinny(a).pripomienky.prijmi(id)
        await new Promise((s) => setTimeout(s, 1))
        await rodinny(b).pripomienky.prijmi(id)
      }
    })
    for (const id of ids) {
      const [u, v] = [await jedna(rodinny(a), id), await jedna(rodinny(b), id)]
      expect(v).toEqual(u)
      expect([idClena(a), idClena(b)]).toContain(u.komu)
      expect(u.pridelil).toBe(u.komu)
      expect(u.prijate).toBeGreaterThanOrEqual(u.pridelene!)
    }
  })

  test.each(['prvý', 'druhý'])('R32 kým jeden vec potvrdí, druhý ju pridelí inému: nový nemá ani videné, ani prijaté (vyhráva %s)', async (kto) => {
    const { a, b, c } = await rodina({ b: 'dospely', c: 'dospely' })
    const { id } = await pockaj(rodinny(a).terminy.pridaj(termin('poistka')))
    await pockaj(rodinny(a).terminy.pridel(id, idClena(b)))
    await zosynchronizovane(a, b, c)
    await naraz(a, b, async () => {
      await predbehni(rodinny(kto === 'prvý' ? b : a), 'terminy', id)
      await rodinny(b).terminy.prijmi(id)
      await new Promise((s) => setTimeout(s, 5000))
      await rodinny(a).terminy.pridel(id, idClena(c))
    })
    const t = await jeden(rodinny(a), id)
    expect(t.komu).toBe(idClena(c))
    expect(t.videne).toBeUndefined()
    expect(t.prijate).toBeUndefined()
    await zosynchronizovane(a, b, c)
    await pockaj(rodinny(c).terminy.oznacVidene(id))
    expect((await jeden(rodinny(c), id)).videne).toBeGreaterThanOrEqual(t.pridelene!)
  })

  test('R32 vrátenie „Hotovo“ nechá to, čo medzitým zmenil niekto iný', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const { id } = await pockaj(rodinny(a).pripomienky.pridaj(nova('tréning', { opakovanie: 'FREQ=WEEKLY;COUNT=5' })))
    const v = await pockaj(rodinny(a).pripomienky.hotovo(id))
    await zosynchronizovane(a, b)
    expect(await jedna(rodinny(b), id)).toMatchObject({ termin: { datum: '2026-12-30' }, opakovanie: 'FREQ=WEEKLY;COUNT=4' })
    const presunuty = { datum: '2027-01-02', cas: '09:00', pasmo: PASMO }
    await pockaj(rodinny(b).pripomienky.uprav(id, { termin: presunuty }))
    await zosynchronizovane(a, b)
    await pockaj(v.vrat())
    expect(await jedna(rodinny(a), id)).toMatchObject({ termin: presunuty, opakovanie: 'FREQ=WEEKLY;COUNT=5' })
  })
})

/** Stav, ktorý po súbežných presunoch určuje náhoda: okruh tvrdí, že záznam odišiel do toho druhého. */
const oznacPresunute = (z: Zariadenie, okruh: 0 | 1, id: string): Promise<void> => {
  const { spravca } = z.jadro
  return spravca.pouzi(rodinny(z).pripomienky.cast(okruh)!.kam, (d) => spravca.zmen(d, 'presun', (doc) => void doc.getMap('pripomienky').ensureMergeableMap(id).set('zmazane', 1)))
}

describe('práva a priestory', () => {
  test('R34 dieťa a spoločné zariadenie nevidia veci dospelých ani po presune, ani v koši a hľadaní', async () => {
    const { a, b, c } = await rodina({ b: 'dieta', c: 'zariadenie' })
    const { id } = await pockaj(rodinny(a).pripomienky.pridaj(nova('KANARIK darček')))
    await pockaj(rodinny(a).terminy.pridaj(termin('len dospelí'), { okruh: 'dospeli' }))
    await zosynchronizovane(a, b, c)
    expect(await nazvy(rodinny(b))).toEqual(['KANARIK darček'])
    await pockaj(rodinny(a).pripomienky.presun(id, { priestor: rodinny(a).kontext.id, okruh: 'dospeli' }))
    await zosynchronizovane(a, b, c)
    expect(await jedna(rodinny(a), id)).toMatchObject({ nazov: 'KANARIK darček', okruh: 'dospeli' })
    expect(await nazvy(rodinny(a), 'kos')).toEqual([])
    for (const z of [b, c]) {
      expect([...(await nazvy(rodinny(z))), ...(await nazvy(rodinny(z), 'kos'))]).toEqual([])
      expect(await pockaj(z.jadro.hladanie.hladaj('KANARIK'))).toEqual([])
      expect(rodinny(z).pripomienky.cast(1)).toBeUndefined()
      await expect(pockaj(rodinny(z).pripomienky.pridaj(nova('x'), { okruh: 'dospeli' }))).rejects.toMatchObject({ kod: 'bez_prava' })
    }
    // A späť: záznam je v pôvodnom dokumente znova celý.
    await pockaj(rodinny(a).pripomienky.presun(id, { priestor: rodinny(a).kontext.id, okruh: 'vsetci' }))
    await zosynchronizovane(a, b, c)
    expect(await jedna(rodinny(b), id)).toMatchObject({ nazov: 'KANARIK darček', okruh: 'vsetci', termin: { cas: '07:00' } })
    expect(await nazvy(rodinny(a))).toEqual(['KANARIK darček', 'len dospelí'])
  })

  test('R34 dvaja naraz presúvajú tam a späť: dospelým záznam ostane celý, nikde nie je dvakrát', async () => {
    const { a, b, c } = await rodina({ b: 'dospely', c: 'dieta' })
    const priestor = rodinny(a).kontext.id
    const { id } = await pockaj(rodinny(a).pripomienky.pridaj(nova('darček')))
    await zosynchronizovane(a, b, c)
    // Jeden ju presunie k dospelým a späť, druhý len k dospelým; každý okruh potom môže tvrdiť, že je v tom druhom.
    await naraz(a, b, async () => {
      await rodinny(a).pripomienky.presun(id, { priestor, okruh: 'dospeli' })
      await rodinny(a).pripomienky.presun(id, { priestor, okruh: 'vsetci' })
      await rodinny(b).pripomienky.presun(id, { priestor, okruh: 'dospeli' })
      await predbehni(rodinny(b), 'pripomienky', id)
    })
    for (const okruh of [0, 1] as const) await pockaj(oznacPresunute(a, okruh, id))
    await zosynchronizovane(a, b, c)
    for (const z of [a, b]) expect(await jedna(rodinny(z), id)).toMatchObject({ okruh: 'dospeli', termin: { cas: '07:00' } })
    expect(await nazvy(rodinny(c))).toEqual([])
    await pockaj(rodinny(b).pripomienky.uprav(id, { nazov: 'darček pre mamu' }))
    await zosynchronizovane(a, b, c)
    expect(await nazvy(rodinny(a))).toEqual(['darček pre mamu'])
    // Jeden ju zmaže k dospelým presunutú, druhý ešte v pôvodnom okruhu: v koši je raz a dá sa vrátiť.
    await pockaj(rodinny(a).pripomienky.presun(id, { priestor, okruh: 'vsetci' }))
    await zosynchronizovane(a, b, c)
    await naraz(a, b, async () => {
      await rodinny(a).pripomienky.presun(id, { priestor, okruh: 'dospeli' })
      await rodinny(a).pripomienky.zmaz(id)
      await predbehni(rodinny(b), 'pripomienky', id)
      await rodinny(b).pripomienky.uprav(id, { nazov: 'darček pre mamu' })
      await rodinny(b).pripomienky.zmaz(id)
    })
    expect(await nazvy(rodinny(a), 'kos')).toEqual(['darček pre mamu'])
    await pockaj(rodinny(a).pripomienky.obnov(id))
    await zosynchronizovane(a, b, c)
    expect(await nazvy(rodinny(b))).toEqual(['darček pre mamu'])
    // Presunutá do môjho priestoru z rodiny naozaj odíde.
    await pockaj(rodinny(b).pripomienky.presun(id, { priestor: sukromny(b).kontext.id }))
    await zosynchronizovane(a, b, c)
    for (const z of [a, b, c]) expect(await nazvy(rodinny(z))).toEqual([])
    expect(await nazvy(sukromny(b))).toEqual(['darček pre mamu'])
  })

  test('R34 dieťa maže a presúva len to, čo samo zapísalo; dospelý, ktorému znížia rolu, veci dospelých prestane vidieť', async () => {
    const { a, b, c } = await rodina({ b: 'dieta', c: 'dospely' })
    const rodicova = (await pockaj(rodinny(a).pripomienky.pridaj(nova('od mamy')))).id
    const vlastna = (await pockaj(rodinny(b).pripomienky.pridaj(nova('úloha')))).id
    await pockaj(rodinny(a).terminy.pridaj(termin('len dospelí'), { okruh: 'dospeli' }))
    await zosynchronizovane(a, b, c)
    await expect(pockaj(rodinny(b).pripomienky.zmaz(rodicova))).rejects.toMatchObject({ kod: 'bez_prava' })
    await expect(pockaj(rodinny(b).pripomienky.presun(rodicova, { priestor: sukromny(b).kontext.id }))).rejects.toMatchObject({ kod: 'bez_prava' })
    await pockaj(rodinny(b).pripomienky.zmaz(vlastna))
    await pockaj(rodinny(b).pripomienky.obnov(vlastna))
    await pockaj(rodinny(b).pripomienky.presun(vlastna, { priestor: sukromny(b).kontext.id }))
    expect(await nazvy(sukromny(b))).toEqual(['úloha'])

    expect(await nazvy(rodinny(c))).toContain('len dospelí')
    expect(await pockaj(c.jadro.hladanie.hladaj('dospeli'))).toHaveLength(1)
    await pockaj(a.jadro.rodina.zmenRolu(idClena(c), 'dieta'))
    await zosynchronizovane(a, b, c)
    expect(await nazvy(rodinny(c))).toEqual(['od mamy'])
    expect(await pockaj(c.jadro.hladanie.hladaj('dospeli'))).toEqual([])
    await pockaj(a.jadro.rodina.zmenRolu(idClena(c), 'dospely'))
    await zosynchronizovane(a, b, c)
    await posun(1000)
    expect(await nazvy(rodinny(c))).toEqual(['len dospelí', 'od mamy'])
  })

  test('R34 presun do môjho priestoru zruší pridelenie; odchod z rodiny s kópiou vezme aj pripomienky a termíny', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const { id } = await pockaj(rodinny(b).pripomienky.pridaj(nova('spoločná')))
    await pockaj(rodinny(b).pripomienky.pridel(id, idClena(a)))
    await pockaj(rodinny(b).pripomienky.presun(id, { priestor: sukromny(b).kontext.id }))
    expect((await jedna(sukromny(b), id)).komu).toBeUndefined()
    const stk = (await pockaj(rodinny(b).terminy.pridaj(termin('STK', { opakovat_po_mesiacoch: 24, miesto: 'stanica' })))).id
    await pockaj(rodinny(b).terminy.hotovo(stk))
    await pockaj(rodinny(b).terminy.pridaj(termin('len dospelí'), { okruh: 'dospeli' }))
    await zosynchronizovane(a, b)
    expect(await nazvy(rodinny(a))).toEqual(['STK', 'len dospelí'])
    const vRodine = await jeden(rodinny(b), stk)
    await pockaj(b.jadro.rodina.opusti({ kopia: true }))
    await zosynchronizovane(a, b)
    expect(await nazvy(sukromny(b))).toEqual(['STK', 'spoločná'])
    expect(await jeden(sukromny(b), stk)).toEqual({ ...vRodine, priestor: sukromny(b).kontext.id })
    // V pláne je už len to, čo je moje.
    await posun(1000)
    expect((await pockaj(b.jadro.upozornenia.plan.pripravene())).every((u) => u.polozky.every((x) => (x.co === 'pripomienka' || x.co === 'termin') && x.zaznam.priestor === sukromny(b).kontext.id))).toBe(true)
  })

  test('P16 spojenie účtov: jeden dokument pripomienok so záznamami oboch, moje ostane moje', async () => {
    const { s, a } = await dveZariadenia()
    const pc = new Zariadenie('PC', s)
    await pc.novyUcet('PC')
    await pockaj(sukromny(a).pripomienky.pridaj(nova('z telefónu')))
    const { id } = await pockaj(sukromny(pc).pripomienky.pridaj(nova('z počítača')))
    await pockaj(sukromny(pc).pripomienky.prijmi(id))
    await pockaj(sukromny(pc).terminy.pridaj(termin('pas')))
    await zosynchronizovane(a, pc)
    const { odovzdava, prijima, dokoncene } = await spojQr(a, pc.jadro.ucet.pripojInam(), 'zariadenie', { kto: 'moje' })
    await dokonciParovanie(odovzdava, prijima)
    await pockaj(dokoncene)
    await pc.znova()
    await zosynchronizovane(a, pc)
    for (const z of [a, pc]) {
      expect(await nazvy(sukromny(z))).toEqual(['pas', 'z počítača', 'z telefónu'])
      expect((await jedna(sukromny(z), id)).komu).toBe(idClena(a))
      expect([...z.jadro.spravca.riadky.get(sukromny(z).kontext.id)!.values()].filter((r) => r.druh === 'pripomienky')).toHaveLength(1)
    }
  })

  test('R34 kôš, hľadanie a záloha pripomienky a termíny poznajú', async () => {
    const { a, b } = await dveZariadenia()
    let p = sukromny(a)
    const { id } = await pockaj(p.pripomienky.pridaj(nova('Zavolať opravárovi', { opakovanie: 'FREQ=MONTHLY;BYDAY=1MO', predstihy: [60, 0] })))
    const stk = (await pockaj(p.terminy.pridaj(termin('Kontrola auta', { miesto: 'stanica Žilina', opakovat_po_mesiacoch: 24 })))).id
    await pockaj(p.terminy.hotovo(stk))
    const hotova = (await pockaj(p.pripomienky.pridaj(nova('hotová vec')))).id
    await pockaj(p.pripomienky.hotovo(hotova))
    expect(await pockaj(a.jadro.hladanie.hladaj('opravar'))).toMatchObject([{ druh: 'pripomienka', id, nazov: 'Zavolať opravárovi', priestor: p.kontext.id }])
    expect(await pockaj(a.jadro.hladanie.hladaj('zilina'))).toMatchObject([{ druh: 'termin', id: stk }])
    expect(await pockaj(a.jadro.hladanie.hladaj('zilina', { druhy: ['pripomienka'] }))).toEqual([])
    expect(await pockaj(a.jadro.hladanie.hladaj('opravar', { od: Date.now() + 1 }))).toEqual([])

    // Aj z textov uložených pre rýchle prvé hľadanie; po úprave sa starý text nenájde.
    await zosynchronizovane(a, b)
    await pockaj(a.jadro.hladanie.priprav(async () => true))
    await a.restart()
    const od = Date.now()
    expect(await pockaj(a.jadro.hladanie.hladaj('opravar'))).toMatchObject([{ druh: 'pripomienka', id }])
    expect(await pockaj(a.jadro.hladanie.hladaj('opravar', { od }))).toEqual([])
    p = sukromny(a)
    await pockaj(p.pripomienky.uprav(id, { nazov: 'Zavolať inštalatérovi' }))
    expect(await pockaj(a.jadro.hladanie.hladaj('opravar'))).toEqual([])
    expect(await pockaj(a.jadro.hladanie.hladaj('instalater', { od }))).toHaveLength(1)
    await pockaj(p.pripomienky.uprav(id, { nazov: 'Zavolať opravárovi' }))

    const zip = await pockaj(a.jadro.zaloha.exportuj())
    const druhe = new Zariadenie('C', a.server)
    await druhe.novyUcet('Iný účet')
    const prve = await pockaj(druhe.jadro.zaloha.importuj(zip))
    expect(prve).toMatchObject({ pridane: 3, chyby: [] })
    expect(await pockaj(druhe.jadro.zaloha.importuj(zip))).toMatchObject({ pridane: 0, chyby: [] })
    expect(await jedna(sukromny(druhe), id)).toMatchObject({ nazov: 'Zavolať opravárovi', opakovanie: 'FREQ=MONTHLY;BYDAY=1MO', predstihy: [60, 0], stav: 'aktivna' })
    expect(await jedna(sukromny(druhe), hotova)).toMatchObject({ stav: 'hotova', hotovo_kedy: (await jedna(p, hotova)).hotovo_kedy })
    expect((await jeden(sukromny(druhe), stk)).vybavenia).toEqual((await jeden(p, stk)).vybavenia)

    const v = await pockaj(p.pripomienky.zmaz(id))
    expect(await nazvy(p, 'kos')).toEqual(['Zavolať opravárovi'])
    expect(await pockaj(a.jadro.hladanie.hladaj('opravar'))).toEqual([])
    await pockaj(v.vrat())
    expect(await nazvy(p, 'kos')).toEqual([])
    await pockaj(p.pripomienky.zmaz(id))
    vi.setSystemTime(Date.now() + 31 * 24 * HODINA)
    await pockaj(p.pripomienky.pridaj(nova('nová')))
    expect(await nazvy(p, 'kos')).toEqual([])
  })
})

describe('zápis', () => {
  test('R37 neplatný vstup sa neuloží a povie to; novšie pravidlo a neznáme polia ostanú', async () => {
    const { a, b } = await dveZariadenia()
    const { pripomienky, terminy } = sukromny(a)
    const zle: Partial<Novy<Pripomienka>>[] = [
      { termin: { datum: '2027-02-29', cas: '07:00', pasmo: PASMO } },
      { termin: { datum: '2027-02-28', cas: '24:00', pasmo: PASMO } },
      { opakovanie: 'FREQ=HOURLY' },
      { predstihy: [-5] },
      { predstihy: [1.5] },
    ]
    for (const z of zle) await expect(pockaj(pripomienky.pridaj(nova('x', z)))).rejects.toMatchObject({ kod: 'neplatne' })
    await expect(pockaj(terminy.pridaj(termin('x', { do: '10. 2. 2027' })))).rejects.toMatchObject({ kod: 'neplatne' })
    expect(await nazvy(sukromny(a))).toEqual([])

    const { id } = await pockaj(pripomienky.pridaj(nova('z budúcnosti')))
    const kam = pripomienky.cast(0)!.kam
    await pockaj(a.jadro.spravca.pouzi(kam, (d) => a.jadro.spravca.zmen(d, 'skuska', (doc) => {
      const m = doc.getMap('pripomienky').ensureMergeableMap(id)
      m.set('opakovanie', 'FREQ=MONTHLY;BYDAY=MO,TU;BYSETPOS=-1')
      m.set('zvuk', 'budík')
      m.set('stav', 'preskocena')
    })))
    // Neznáme pravidlo: upozorní na termín, ale posunúť ho nevie, preto sa nič nepokazí.
    expect(await jedna(sukromny(a), id)).toMatchObject({ stav: 'aktivna', opakovanie: 'FREQ=MONTHLY;BYDAY=MO,TU;BYSETPOS=-1' })
    await expect(pockaj(pripomienky.hotovo(id))).rejects.toMatchObject({ kod: 'len_na_citanie' })
    await pockaj(pripomienky.uprav(id, { nazov: 'premenovaná' }))
    await zosynchronizovane(a, b)
    const surove = await pockaj(b.jadro.spravca.pouzi(kam, (d) => (d.doc.getMap('pripomienky').toJSON() as Record<string, object>)[id]))
    expect(surove).toMatchObject({ nazov: 'premenovaná', zvuk: 'budík', stav: 'preskocena', opakovanie: 'FREQ=MONTHLY;BYDAY=MO,TU;BYSETPOS=-1' })
  })

  test('R37 čo zaznelo, prežije reštart, nesynchronizuje sa a po mesiaci sa zabudne', async () => {
    const { a, b } = await dveZariadenia()
    await pockaj(sukromny(a).pripomienky.pridaj(nova('ráno', { termin: { datum: '2026-12-22', cas: '19:00', pasmo: PASMO } })))
    await zosynchronizovane(a, b)
    await posun(2 * HODINA, 60_000)
    const druhy = async (z: Zariadenie): Promise<string[]> => {
      z.jadro.upozornenia.prepocitaj()
      await posun(10)
      return (await pockaj(z.jadro.upozornenia.plan.pripravene())).map((u) => u.druh)
    }
    expect(await druhy(a)).toEqual(['zmeskane'])
    const { kluce } = a.jadro.upozornenia.plan.hodnota()[0]!
    await pockaj(a.jadro.upozornenia.zaznelo(kluce))
    expect(await druhy(a)).toEqual([])
    await a.restart()
    expect(await druhy(a)).toEqual([])
    await zosynchronizovane(a, b)
    expect(await druhy(b)).toEqual(['zmeskane'])
    const ulozene = async (): Promise<string[]> => Object.keys((await a.jadro.spravca.db.citaj(['miestne'], (t) => t.daj('miestne', 'zaznelo'))) as object)
    expect(await pockaj(ulozene())).toEqual(kluce)
    vi.setSystemTime(Date.now() + 32 * 24 * HODINA)
    await pockaj(a.jadro.upozornenia.zaznelo(['iné|2027-01-23|0']))
    expect(await pockaj(ulozene())).toEqual(['iné|2027-01-23|0'])
  })
})
