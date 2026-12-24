// SPDX-License-Identifier: MPL-2.0
//
// Suroviny z receptov do nákupu z dvoch telefónov naraz (KONTROLA-7, nález L2): nič sa nesmie zdvojiť ani stratiť.
// Obrazovka nad skutočným jadrom, sieť je v pamäti.
import type { Polozka } from '@poznamkovnik/jadro'
import type { LoroMap } from 'loro-crdt'
import { describe, expect, test } from 'vitest'
import type { PriestorJadra } from '../../packages/jadro/src/moduly/priestor'
import { pockaj, posun, simulovanyCas } from '../../packages/jadro/test/pomocky/cas'
import { polozky, rodina, rodinny } from '../../packages/jadro/test/pomocky/scenare'
import { type Zariadenie, zosynchronizovane } from '../../packages/jadro/test/pomocky/zariadenie'
import { planPridania } from '../src/moduly/nakupy/logika'
import { spojDvojnikov } from '../src/moduly/nakupy/veci'
import { planReceptov, scitajSuroviny, type VarenyRecept } from '../src/moduly/recepty/nakup'
import { posliNaZoznam } from '../src/moduly/recepty/posli'
import { sk } from '../src/texty/recepty/sk'

simulovanyCas()

const GULAS: VarenyRecept = { id: 'r-gulas', krat: 1, suroviny: [{ nazov: 'hladkej múky', mnozstvo: '500', jednotka: 'g' }, { nazov: 'cibule', mnozstvo: '2' }] }
const KOLAC: VarenyRecept = { id: 'r-kolac', krat: 1, suroviny: [{ nazov: 'hladkej múky', mnozstvo: '300', jednotka: 'g' }, { nazov: 'vajcia', mnozstvo: '3' }] }

async function dvaja() {
  const { a, b } = await rodina({ b: 'dospely' })
  return { a, b, l: rodinny(a).zoznamy.predvoleny.hodnota() }
}
async function naraz(z: readonly Zariadenie[], ...kroky: readonly (() => Promise<unknown>)[]): Promise<void> {
  for (const x of z) x.vypniSiet()
  for (const krok of kroky) {
    await pockaj(krok())
    await posun(1000)
  }
  for (const x of z) x.zapniSiet()
  await posun(5000)
  await zosynchronizovane(...z)
}
async function posli(p: PriestorJadra, l: string, ...recepty: VarenyRecept[]) {
  const plan = planReceptov(await polozky(p, l), scitajSuroviny(recepty, 'sk', sk.jednotky, 'sk-SK'), Date.now())
  return pockaj(posliNaZoznam(p.zoznamy, l, plan.filter((x) => x.stav !== 'uz_je' && x.stav !== 'kupena')))
}
const strucne = (veci: readonly Polozka[]) => veci.map((x) => `${x.nazov} ${x.mnozstvo ?? ''}${x.jednotka ?? ''}${x.poznamka ? ` (${x.poznamka})` : ''}${x.odskrtnute ? ' kúpené' : ''}`.replace('  ', ' ').trim()).sort()
/** Čo vidí človek na zozname; na oboch telefónoch musí byť to isté. */
async function vidno(l: string, ...z: readonly Zariadenie[]): Promise<string[]> {
  const v = await Promise.all(z.map(async (x) => strucne(spojDvojnikov(await polozky(rodinny(x), l)).polozky)))
  for (const x of v) expect(x).toEqual(v[0])
  return v[0]!
}
const pocet = async (z: Zariadenie, l: string) => (await polozky(rodinny(z), l)).length

describe('R72 suroviny do nákupu z dvoch telefónov', () => {
  test('R72 po sebe: druhé odoslanie toho istého receptu nič nezdvojí', async () => {
    const { a, b, l } = await dvaja()
    await posli(rodinny(a), l, GULAS)
    await zosynchronizovane(a, b)
    await posli(rodinny(b), l, GULAS)
    await zosynchronizovane(a, b)
    expect(await pocet(a, l)).toBe(2)
    expect(await vidno(l, a, b)).toEqual(['Cibuľa 2', 'Hladká múka 500g'])
  })

  test('R72 ten istý recept naraz: každá vec je raz a ďalšie odoslanie nadbytočné záznamy uprace', async () => {
    const { a, b, l } = await dvaja()
    await naraz([a, b], () => posli(rodinny(a), l, GULAS), () => posli(rodinny(b), l, GULAS))
    expect(await vidno(l, a, b)).toEqual(['Cibuľa 2', 'Hladká múka 500g'])
    await posli(rodinny(a), l, GULAS)
    await zosynchronizovane(a, b)
    expect(await vidno(l, a, b)).toEqual(['Cibuľa 2', 'Hladká múka 500g'])
    await posli(rodinny(b), l, { ...GULAS, krat: 2 })
    await zosynchronizovane(a, b)
    expect(await vidno(l, a, b)).toEqual(['Cibuľa 4', 'Hladká múka 1000g'])
    expect(await pocet(a, l)).toBe(2)
  })

  test.each([[2, 1], [1, 2]])('R72 ten istý recept naraz, raz na %i-násobok a raz na %i-násobok: platí viac', async (prvy, druhy) => {
    const { a, b, l } = await dvaja()
    await naraz([a, b], () => posli(rodinny(a), l, { ...GULAS, krat: prvy }), () => posli(rodinny(b), l, { ...GULAS, krat: druhy }))
    expect((await vidno(l, a, b)).map((x) => x.replace('1000g', '1kg'))).toEqual(['Cibuľa 4', 'Hladká múka 1kg'])
  })

  test('R72 dva recepty naraz, spoločná surovina na zozname ešte nie je: sčíta sa a kúpi sa raz', async () => {
    const { a, b, l } = await dvaja()
    await naraz([a, b], () => posli(rodinny(a), l, GULAS), () => posli(rodinny(b), l, KOLAC, GULAS))
    expect(await vidno(l, a, b)).toEqual(['Cibuľa 2', 'Hladká múka 800g', 'Vajcia 3'])
    const { polozky: veci, dvojnici } = spojDvojnikov(await polozky(rodinny(a), l))
    const muka = veci.find((x) => x.nazov === 'Hladká múka')!
    for (const id of [muka.id, ...dvojnici.get(muka.id)!]) await pockaj(rodinny(a).zoznamy.odskrtni(l, id, true))
    await zosynchronizovane(a, b)
    expect(await vidno(l, a, b)).toEqual(['Cibuľa 2', 'Hladká múka 800g kúpené', 'Vajcia 3'])
  })

  test.each([[0], [1]])('R72 dva recepty naraz na vec, ktorá na zozname už je (poradie %i): 200 + 500 + 300 = 1000 g', async (prvy) => {
    const { a, b, l } = await dvaja()
    await pockaj(rodinny(a).zoznamy.pridajPolozky(l, [{ nazov: 'Hladká múka', mnozstvo: '200', jednotka: 'g' }]))
    await zosynchronizovane(a, b)
    const kroky = [() => posli(rodinny(a), l, GULAS), () => posli(rodinny(b), l, KOLAC)]
    await naraz([a, b], kroky[prvy]!, kroky[1 - prvy]!)
    const vysledok = ['Cibuľa 2', 'Hladká múka 1000g', 'Vajcia 3']
    expect(await vidno(l, a, b)).toEqual(vysledok)
    await posli(rodinny(a), l, GULAS, KOLAC)
    await zosynchronizovane(a, b)
    expect(await vidno(l, a, b)).toEqual(vysledok)
    expect(await pocet(b, l)).toBe(3)
  })

  test('R72 Vrátiť vezme späť len svoj recept, aj keď medzitým poslal niekto iný', async () => {
    const { a, b, l } = await dvaja()
    await pockaj(rodinny(a).zoznamy.pridajPolozky(l, [{ nazov: 'Hladká múka', mnozstvo: '200', jednotka: 'g' }, { nazov: 'Vajcia' }]))
    await zosynchronizovane(a, b)
    const v = await posli(rodinny(a), l, KOLAC)
    await zosynchronizovane(a, b)
    await posli(rodinny(b), l, GULAS)
    await zosynchronizovane(a, b)
    expect(await vidno(l, a, b)).toEqual(['Cibuľa 2', 'Hladká múka 1000g', 'Vajcia 3'])
    await pockaj(v.vrat())
    await zosynchronizovane(a, b)
    expect(await vidno(l, a, b)).toEqual(['Cibuľa 2', 'Hladká múka 700g', 'Vajcia'])
  })

  test('R72 človek vec upraví, kým druhý posiela recept; ubraté, pridané aj zmazané množstvo platí', async () => {
    const { a, b, l } = await dvaja()
    const uprav = async (zmena: object) => rodinny(a).zoznamy.upravPolozku(l, (await polozky(rodinny(a), l)).find((x) => x.nazov === 'Hladká múka')!.id, zmena)
    await posli(rodinny(a), l, KOLAC)
    await zosynchronizovane(a, b)
    // Okno veci uloží všetky polia; kto zmenil len poznámku, množstvo neprepíše.
    await naraz([a, b], () => posli(rodinny(b), l, GULAS), () => uprav({ nazov: 'Hladká múka', mnozstvo: '300', jednotka: 'g', poznamka: 'polohrubá nie' }))
    expect(await vidno(l, a, b)).toEqual(['Cibuľa 2', 'Hladká múka 800g (polohrubá nie)', 'Vajcia 3'])
    await pockaj(uprav({ mnozstvo: '600' }))
    await posli(rodinny(a), l, KOLAC)
    expect(await vidno(l, a)).toContain('Hladká múka 600g (polohrubá nie)')
    await pockaj(uprav({ mnozstvo: '1', jednotka: 'kg' }))
    await zosynchronizovane(a, b)
    await posli(rodinny(b), l, { ...KOLAC, krat: 2 })
    await zosynchronizovane(a, b)
    expect(await vidno(l, a, b)).toEqual(['Cibuľa 2', 'Hladká múka 1.3kg (polohrubá nie)', 'Vajcia 6'])
    await pockaj(uprav({ mnozstvo: null, jednotka: null }))
    await zosynchronizovane(a, b)
    expect(await vidno(l, a, b)).toContain('Hladká múka (polohrubá nie)')
    await posli(rodinny(b), l, GULAS)
    await zosynchronizovane(a, b)
    expect(await vidno(l, a, b)).toContain('Hladká múka 500g (polohrubá nie)')
  })

  test('R72 vec napísaná rukou a tá istá z receptu naraz: vidno obe', async () => {
    const { a, b, l } = await dvaja()
    await naraz([a, b], () => posli(rodinny(a), l, GULAS), () => rodinny(b).zoznamy.pridajPolozky(l, [{ nazov: 'Hladká múka', mnozstvo: '500', jednotka: 'g' }]))
    expect(await vidno(l, a, b)).toEqual(['Cibuľa 2', 'Hladká múka 500g', 'Hladká múka 500g'])
  })

  test('R72 čo človek pridá rukou na spojený riadok, sa k receptom pripočíta', async () => {
    const { a, b, l } = await dvaja()
    await naraz([a, b], () => posli(rodinny(a), l, GULAS), () => posli(rodinny(b), l, GULAS))
    const { existujuce } = planPridania(await polozky(rodinny(a), l), [{ nazov: 'Hladká múka', mnozstvo: '100', jednotka: 'g' }])
    await pockaj(rodinny(a).zoznamy.upravPolozku(l, existujuce[0]!.polozka.id, existujuce[0]!.zmena!))
    await zosynchronizovane(a, b)
    expect(await vidno(l, a, b)).toEqual(['Cibuľa 2', 'Hladká múka 600g'])
    await posli(rodinny(b), l, { ...GULAS, krat: 2 })
    await zosynchronizovane(a, b)
    expect(await vidno(l, a, b)).toEqual(['Cibuľa 4', 'Hladká múka 1100g'])
  })

  test('R72 okno so surovinami je otvorené a niekto medzitým na tú istú vec pridá: ručné množstvo sa nestratí', async () => {
    const { a, b, l } = await dvaja()
    const { zoznamy } = rodinny(a)
    await posli(rodinny(a), l, { ...GULAS, krat: 2 })
    const plan = planReceptov(await polozky(rodinny(a), l), scitajSuroviny([GULAS], 'sk', sk.jednotky, 'sk-SK'), Date.now())
    const muka = (await polozky(rodinny(a), l)).find((x) => x.nazov === 'Hladká múka')!
    // Ani na jedno sa nečaká; plán z okna o pridanom kile nevie.
    await pockaj(Promise.all([zoznamy.upravPolozku(l, muka.id, { mnozstvo: '2' }), posliNaZoznam(zoznamy, l, plan)]))
    await zosynchronizovane(a, b)
    expect(await vidno(l, a, b)).toEqual(['Cibuľa 2', 'Hladká múka 1.5kg'])
  })

  test('R72 verzia 0.1.2 vidí celé množstvo a jej úprava platí', async () => {
    const { a, b, l } = await dvaja()
    await pockaj(rodinny(a).zoznamy.pridajPolozky(l, [{ nazov: 'Hladká múka', mnozstvo: '200', jednotka: 'g' }]))
    await posli(rodinny(a), l, GULAS)
    await zosynchronizovane(a, b)
    const { spravca } = b.jadro
    const vec = <T>(f: (m: LoroMap) => T): Promise<T> => pockaj(spravca.pouzi(rodinny(b).zoznamy.hlavicky.kamZoznamu(l), (d) => spravca.zmen(d, 'polozka', (doc) => f(doc.getMovableList('polozky').get(0) as LoroMap))))
    expect(await vec((m) => m.get('mnozstvo'))).toMatchObject({ pocet: '700', jednotka: 'g' })
    // Takto zapisuje 0.1.2: celé množstvo naraz a nič iné.
    await vec((m) => m.set('mnozstvo', { pocet: '1', jednotka: 'kg' }))
    await zosynchronizovane(a, b)
    expect(await vidno(l, a, b)).toContain('Hladká múka 1kg')
    await posli(rodinny(a), l, GULAS)
    expect(await vidno(l, a)).toContain('Hladká múka 1kg')
    await posli(rodinny(a), l, { ...GULAS, krat: 2 })
    await zosynchronizovane(a, b)
    expect(await vidno(l, a, b)).toContain('Hladká múka 1.5kg')
    expect(await vec((m) => m.get('mnozstvo'))).toMatchObject({ pocet: '1.5', jednotka: 'kg' })
    await vec((m) => m.delete('mnozstvo'))
    await zosynchronizovane(a, b)
    expect(await vidno(l, a, b)).toContain('Hladká múka')
  })
})
