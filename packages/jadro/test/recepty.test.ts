// SPDX-License-Identifier: MPL-2.0
//
// Recepty a jedálniček medzi zariadeniami: S21, S33, R54 až R56 (docs/testy-jadra.md).

import type { LoroMap } from 'loro-crdt'
import { describe, expect, test } from 'vitest'
import type { PriestorJadra } from '../src/moduly/priestor'
import type { JedloVPlane, NoveJedlo, NovyRecept, Recept } from '../src/rozhranie'
import { pockaj, posun, simulovanyCas } from './pomocky/cas'
import { Nahoda } from './pomocky/nahoda'
import { dveZariadenia, rodina, rodinny, sukromny } from './pomocky/scenare'
import { stav, type Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const novy = (nazov: string, suroviny: readonly string[] = [], kroky: readonly string[] = []): NovyRecept => ({ nazov, porcie: 4, jedla_dna: [], stitky: [], suroviny: suroviny.map((n) => ({ nazov: n, mnozstvo: '1', jednotka: 'g' })), kroky: kroky.map((text) => ({ text })) })
const jedlo = (navyse: Partial<NoveJedlo>): NoveJedlo => ({ datum: '', jedlo: 'obed', pre: [], ...navyse })
const recepty = (p: PriestorJadra): Promise<readonly Recept[]> => pockaj(p.recepty.vlastne.pripravene())
const jeden = async (p: PriestorJadra, id: string): Promise<Recept> => (await recepty(p)).find((r) => r.id === id)!
const mena = (r: Recept): string[] => r.suroviny.map((s) => s.nazov)
const tyzden = (p: PriestorJadra, den: string): Promise<readonly JedloVPlane[]> => pockaj(p.recepty.tyzden(den).pripravene())

async function naraz(a: Zariadenie, b: Zariadenie, urob: () => Promise<unknown>): Promise<void> {
  a.vypniSiet()
  b.vypniSiet()
  await pockaj(urob())
  a.zapniSiet()
  b.zapniSiet()
  await posun(5000)
  await zosynchronizovane(a, b)
  const [x, y] = [rodinny(a) ?? sukromny(a), rodinny(b) ?? sukromny(b)]
  expect((await stav(a, { priestor: x.kontext.id })).text).toBe((await stav(b, { priestor: y.kontext.id })).text)
}

describe('recepty', () => {
  test('S21 (časť) dvaja upravia ten istý recept: každá surovina raz, s oboma úpravami a novou surovinou', async () => {
    const { a, b } = await dveZariadenia()
    const [pa, pb] = [sukromny(a), sukromny(b)]
    const { id } = await pockaj(pa.recepty.vytvor(novy('Bábovka', ['múka', 'cukor', 'vajcia'], ['Zmiešaj.', 'Upeč.'])))
    await zosynchronizovane(a, b)
    await naraz(a, b, async () => {
      const x = await jeden(pa, id)
      await pa.recepty.uprav(id, { suroviny: x.suroviny.map((s) => (s.nazov === 'múka' ? { ...s, mnozstvo: '300' } : s)), porcie: 8 })
      const y = await jeden(pb, id)
      await pb.recepty.uprav(id, { suroviny: [...y.suroviny.map((s) => (s.nazov === 'cukor' ? { ...s, poznamka: 'trstinový' } : s)), { nazov: 'kakao' }], kroky: [y.kroky[0]!, { ...y.kroky[1]!, text: 'Upeč pri 170 °C.' }] })
    })
    for (const z of [pa, pb]) {
      const r = await jeden(z, id)
      expect(mena(r)).toEqual(['múka', 'cukor', 'vajcia', 'kakao'])
      expect(r).toMatchObject({ porcie: 8, kroky: [{ text: 'Zmiešaj.' }, { text: 'Upeč pri 170 °C.' }] })
      expect(r.suroviny[0]).toMatchObject({ mnozstvo: '300', jednotka: 'g' })
      expect(r.suroviny[1]).toMatchObject({ poznamka: 'trstinový' })
    }
  })

  test('S21 (časť) dvaja bez internetu naplánujú ten istý týždeň: ostanú obe jedlá, v jednom dokumente', async () => {
    const { a, b } = await dveZariadenia()
    await naraz(a, b, async () => {
      await sukromny(a).recepty.nastavJedlo('2026-12-28', 'obed', jedlo({ poznamka: 'Pizza' }))
      await sukromny(b).recepty.nastavJedlo('2026-12-30', 'obed', jedlo({ poznamka: 'Rezeň' }))
    })
    for (const z of [a, b]) {
      expect((await tyzden(sukromny(z), '2026-12-31')).map((x) => [x.datum, x.poznamka])).toEqual([['2026-12-28', 'Pizza'], ['2026-12-30', 'Rezeň']])
      expect([...z.jadro.spravca.riadky.get(sukromny(z).kontext.id)!.values()].filter((r) => r.druh === 'jedalnicek')).toHaveLength(1)
    }
  })

  test('R54 úprava zoznamu surovín: náhodné zmeny, pridania, odobratia a presuny dajú presne to, čo človek napísal, a Id ostanú', async () => {
    const { a, b } = await dveZariadenia()
    const p = sukromny(a).recepty
    const n = new Nahoda(54)
    const { id } = await pockaj(p.vytvor(novy('Skúška', ['s0', 's1', 's2'])))
    for (let kolo = 1; kolo <= 60; kolo++) {
      const pred = (await jeden(sukromny(a), id)).suroviny
      let chcem: NovyRecept['suroviny'][number][] = pred.filter(() => n.ano(0.85)).map((s) => (n.ano(0.2) ? { ...s, mnozstvo: String(1 + n.cele(50)) } : s))
      if (n.ano(0.4)) chcem = n.zamiesaj(chcem)
      for (let i = n.cele(3); i > 0; i--) chcem.splice(n.cele(chcem.length + 1), 0, { nazov: `n${kolo}-${i}` })
      await pockaj(p.uprav(id, { suroviny: chcem }))
      const po = (await jeden(sukromny(a), id)).suroviny
      expect(po.map(({ id: _, ...x }) => x)).toEqual(chcem.map(({ id: _, ...x }) => x))
      chcem.forEach((x, i) => x.id !== undefined && expect(po[i]!.id).toBe(x.id))
    }
    await zosynchronizovane(a, b)
    expect(await jeden(sukromny(b), id)).toEqual(await jeden(sukromny(a), id))
    await expect(pockaj(p.uprav(id, { suroviny: [{ id: 'x', nazov: 'a' }, { id: 'x', nazov: 'b' }] }))).rejects.toMatchObject({ kod: 'neplatne' })
    await expect(pockaj(p.uprav(id, { porcie: 0 }))).rejects.toMatchObject({ kod: 'neplatne' })
  })

  test('R54 presun jednej suroviny neprepíše súbežnú zmenu ostatných a uloženie bez zmeny nič nezapíše', async () => {
    const { a, b } = await dveZariadenia()
    const [pa, pb] = [sukromny(a), sukromny(b)]
    const { id } = await pockaj(pa.recepty.vytvor(novy('Poradie', ['a', 'b', 'c', 'd', 'e'])))
    await zosynchronizovane(a, b)
    await naraz(a, b, async () => {
      const [prva, ...zvysok] = (await jeden(pa, id)).suroviny
      await pa.recepty.uprav(id, { suroviny: [...zvysok, prva!] })
      const y = (await jeden(pb, id)).suroviny
      await pb.recepty.uprav(id, { suroviny: y.map((s) => (s.nazov === 'c' ? { ...s, poznamka: 'zmena' } : s)).filter((s) => s.nazov !== 'e') })
    })
    const po = await jeden(pa, id)
    expect(mena(po)).toEqual(['b', 'c', 'd', 'a'])
    expect(po.suroviny[1]!.poznamka).toBe('zmena')
    const zmien = (): Promise<number> => pockaj(pa.kontext.spravca.pouzi({ priestor: pa.kontext.id, dok: id, okruh: 0, druh: 'recept' }, (d) => d.doc.opCount()))
    const pred = await zmien()
    await pockaj(pa.recepty.uprav(id, po))
    // Len čas úpravy.
    expect((await zmien()) - pred).toBe(1)
  })

  test('R54 recept: kôš, vrátenie, zdieľanie s rodinou, dieťa maže len svoje', async () => {
    const { a, b, c } = await rodina({ b: 'dospely', c: 'dieta' })
    const moj = await pockaj(sukromny(a).recepty.vytvor(novy('Guláš', ['mäso'], ['Var.'])))
    const v = await pockaj(sukromny(a).recepty.zmaz(moj.id))
    expect(await recepty(sukromny(a))).toEqual([])
    await pockaj(v.vrat())
    const spolocny = await pockaj(sukromny(a).recepty.presun(moj.id, { priestor: rodinny(a).kontext.id }))
    const detsky = await pockaj(rodinny(c).recepty.vytvor(novy('Puding')))
    await zosynchronizovane(a, b, c)
    expect((await recepty(rodinny(b))).map((r) => r.nazov).sort()).toEqual(['Guláš', 'Puding'])
    expect(await recepty(sukromny(a))).toEqual([])
    await expect(pockaj(rodinny(c).recepty.zmaz(spolocny))).rejects.toMatchObject({ kod: 'bez_prava' })
    await pockaj(rodinny(c).recepty.zmaz(detsky.id))
    await zosynchronizovane(a, b, c)
    expect((await pockaj(rodinny(b).recepty.kos.pripravene())).map((r) => r.nazov)).toEqual(['Puding'])
  })

  test('recept, ktorý prišiel do staršej verzie, dostane výťah po jej aktualizácii', async () => {
    const { a } = await dveZariadenia()
    const { id } = await pockaj(sukromny(a).recepty.vytvor(novy('Od novšej', ['múka'])))
    // Staršia verzia druh `recept` nepoznala: riadok uložila bez výťahu, ale s dnešnou verziou výťahov.
    const r = a.jadro.spravca.riadok(sukromny(a).kontext.id, id)!
    delete r.hlavicka
    await pockaj(a.jadro.spravca.db.zapis(['dokumenty'], (t) => t.uloz('dokumenty', r)))
    await a.restart()
    await posun(1000)
    expect(mena(await jeden(sukromny(a), id))).toEqual(['múka'])
  })

  test('kategória je štítok: prežije úpravu vo verzii, ktorá ju nepozná, a po súbežnej zmene majú všetci to isté', async () => {
    const { a, b } = await dveZariadenia()
    const [pa, pb] = [sukromny(a).recepty, sukromny(b).recepty]
    const { id, stitky } = await pockaj(pa.vytvor({ ...novy('Lečo', ['paprika']), stitky: ['cast:bez_masa'] }))
    expect(stitky).toEqual(['cast:bez_masa'])
    await zosynchronizovane(a, b)
    // 0.5.0 posiela len polia, ktoré má vo formulári; štítky medzi nimi nie sú.
    await pockaj(pb.uprav(id, { nazov: 'Lečo s vajcami', porcie: 2, suroviny: [{ nazov: 'vajcia' }], kroky: [] }))
    await zosynchronizovane(a, b)
    expect(await jeden(sukromny(a), id)).toMatchObject({ nazov: 'Lečo s vajcami', stitky: ['cast:bez_masa'] })
    await naraz(a, b, async () => {
      await pa.uprav(id, { stitky: ['cast:ranajky'] })
      await pb.uprav(id, { stitky: ['cast:s_masom'] })
    })
    const spolu = new Set((await jeden(sukromny(a), id)).stitky)
    expect(spolu).toEqual(new Set(['cast:ranajky', 'cast:s_masom']))
    expect(new Set((await jeden(sukromny(b), id)).stitky)).toEqual(spolu)
    await pockaj(pb.uprav(id, { stitky: ['cast:prilohy'] }))
    await zosynchronizovane(a, b)
    for (const z of [a, b]) expect((await jeden(sukromny(z), id)).stitky).toEqual(['cast:prilohy'])
  })
})

describe('jedálniček', () => {
  test('S33 (časť) odstránené jedlo sa nevráti: nový obed nemá poznámku, pridelenie ani hotovo', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const [pa, pb] = [rodinny(a).recepty, rodinny(b).recepty]
    const kto = b.jadro.toto.ucet.idClena
    await pockaj(pa.nastavJedlo('2026-12-28', 'obed', jedlo({ recept: 'x'.repeat(32), nazov: 'Rezeň', poznamka: 's kašou' })))
    await pockaj(pa.pridelJedlo('2026-12-28', 'obed', kto))
    await pockaj(pa.hotovoJedlo('2026-12-28', 'obed', true))
    await zosynchronizovane(a, b)
    expect(await tyzden(rodinny(b), '2026-12-28')).toMatchObject([{ nazov: 'Rezeň', poznamka: 's kašou', komu: kto, hotovo_kto: a.jadro.toto.ucet.idClena }])
    // Nahradenie necháva, kto varí; hotové už nie je.
    await pockaj(pb.nastavJedlo('2026-12-28', 'obed', jedlo({ poznamka: 'Halušky' })))
    expect(await tyzden(rodinny(b), '2026-12-28')).toEqual([{ datum: '2026-12-28', jedlo: 'obed', pre: [], poznamka: 'Halušky', komu: kto, pridelil: a.jadro.toto.ucet.idClena, pridelene: expect.any(Number) }])
    const v = await pockaj(pb.nastavJedlo('2026-12-28', 'obed', null))
    expect(await tyzden(rodinny(b), '2026-12-28')).toEqual([])
    await expect(pockaj(pb.pridelJedlo('2026-12-28', 'obed', kto))).rejects.toMatchObject({ kod: 'nenajdene' })
    await pockaj(v.vrat())
    expect(await tyzden(rodinny(b), '2026-12-28')).toMatchObject([{ poznamka: 'Halušky', komu: kto }])
    await pockaj(pb.nastavJedlo('2026-12-28', 'obed', null))
    await pockaj(pb.nastavJedlo('2026-12-28', 'obed', jedlo({ recept: 'y'.repeat(32), nazov: 'Guláš' })))
    await zosynchronizovane(a, b)
    for (const z of [a, b]) expect(await tyzden(rodinny(z), '2027-01-03')).toEqual([{ datum: '2026-12-28', jedlo: 'obed', recept: 'y'.repeat(32), nazov: 'Guláš', pre: [] }])
  })

  test('R55 týždeň cez Nový rok patrí roku pondelka, dni a jedlá idú za sebou a zlý vstup sa odmietne', async () => {
    const { a, b } = await dveZariadenia()
    const p = sukromny(a).recepty
    for (const [d, j] of [['2027-01-02', 'vecera'], ['2027-01-02', 'obed'], ['2026-12-31', 'ine'], ['2027-01-04', 'obed']] as const) await pockaj(p.nastavJedlo(d, j, jedlo({ poznamka: `${d} ${j}` })))
    await zosynchronizovane(a, b)
    const nazvy = async (den: string): Promise<unknown> => (await tyzden(sukromny(b), den)).map((x) => x.poznamka)
    for (const den of ['2026-12-28', '2027-01-01', '2027-01-03']) expect(await nazvy(den)).toEqual(['2026-12-31 ine', '2027-01-02 obed', '2027-01-02 vecera'])
    expect(await nazvy('2027-01-10')).toEqual(['2027-01-04 obed'])
    expect([...a.jadro.spravca.riadky.get(sukromny(a).kontext.id)!.values()].filter((r) => r.druh === 'jedalnicek')).toHaveLength(2)
    for (const [d, j, x] of [['2027-02-30', 'obed', { poznamka: 'x' }], ['2027-02-01', 'druhy_obed' as never, { poznamka: 'x' }], ['2027-02-01', 'obed', {}]] as const) await expect(pockaj(p.nastavJedlo(d, j, jedlo(x)))).rejects.toMatchObject({ kod: 'neplatne' })
    expect(await nazvy('2027-02-01')).toEqual([])
  })

  test('R56 odchod z rodiny s kópiou, export a dovoz: recepty aj jedálniček prejdú a odkazujú na seba', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    const p = rodinny(b).recepty
    const r = await pockaj(p.vytvor({ ...novy('Lečo', ['paprika'], ['Podus.']), stitky: ['cast:bez_masa'], zdroj_odkaz: 'https://example.test/leco' }))
    await pockaj(p.nastavJedlo('2027-01-05', 'obed', jedlo({ recept: r.id, nazov: r.nazov })))
    await pockaj(p.pridelJedlo('2027-01-05', 'obed', b.jadro.toto.ucet.idClena))
    await pockaj(p.nastavJedlo('2027-01-06', 'vecera', jedlo({ poznamka: 'Pizza' })))
    // Čo už mám u seba, má prednosť.
    await pockaj(sukromny(b).recepty.nastavJedlo('2027-01-06', 'vecera', jedlo({ poznamka: 'Moja večera' })))
    await zosynchronizovane(a, b)
    await pockaj(b.jadro.rodina.opusti({ kopia: true }))
    await posun(3000)
    const moje = sukromny(b)
    const [kopia] = await recepty(moje)
    expect(kopia).toMatchObject({ nazov: 'Lečo', stitky: ['cast:bez_masa'], suroviny: [{ nazov: 'paprika' }], kroky: [{ text: 'Podus.' }], zdroj_odkaz: 'https://example.test/leco' })
    expect(kopia!.id).not.toBe(r.id)
    expect(await tyzden(moje, '2027-01-05')).toMatchObject([{ recept: kopia!.id, komu: b.jadro.toto.ucet.idClena }, { poznamka: 'Moja večera' }])

    const zip = await pockaj(b.jadro.zaloha.exportuj({ nazvy: { recepty: 'Recepty' } }))
    expect(new TextDecoder().decode(await zip.arrayBuffer())).toContain('Recepty/Moje/Lečo.md')
    const { a: c } = await dveZariadenia()
    const v = await pockaj(c.jadro.zaloha.importuj(zip))
    expect(v).toMatchObject({ pridane: 3, chyby: [] })
    expect(await jeden(sukromny(c), kopia!.id)).toMatchObject({ nazov: 'Lečo', stitky: ['cast:bez_masa'], suroviny: kopia!.suroviny, kroky: kopia!.kroky, vytvorene: kopia!.vytvorene })
    expect(await tyzden(sukromny(c), '2027-01-05')).toEqual([{ datum: '2027-01-05', jedlo: 'obed', recept: kopia!.id, nazov: 'Lečo', pre: [] }, { datum: '2027-01-06', jedlo: 'vecera', poznamka: 'Moja večera', pre: [] }])
    expect(await pockaj(c.jadro.zaloha.importuj(zip))).toMatchObject({ pridane: 0, chyby: [] })
  })

  test('nákup: koľko prišlo z receptov, má vlastnú jednotku, preto platí aj po zmene jednotky veci v 0.1.2', async () => {
    const { a, b } = await dveZariadenia()
    const z = sukromny(a).zoznamy
    const l = z.predvoleny.hodnota()
    const zReceptov = { jednotka: 'g', kolko: { r1: '200', r2: '300' } } as const
    await pockaj(z.pridajPolozky(l, [{ nazov: 'Múka', mnozstvo: '500', jednotka: 'g', z_receptov: zReceptov }]))
    await zosynchronizovane(a, b)
    const teraz = async () => (await pockaj(sukromny(b).zoznamy.polozky(l).pripravene()))[0]!
    expect(await teraz()).toMatchObject({ z_receptov: zReceptov })
    await pockaj(z.upravPolozku(l, (await teraz()).id, { mnozstvo: '1', jednotka: 'kg' }))
    await zosynchronizovane(a, b)
    expect(await teraz()).toMatchObject({ mnozstvo: '1', jednotka: 'kg', z_receptov: zReceptov })
    // Verzia 0.1.2 prepíše len názov, poznámku, oddelenie a množstvo s jednotkou; čo nepozná, nechá.
    const { spravca } = b.jadro
    await pockaj(spravca.pouzi(sukromny(b).zoznamy.hlavicky.kamZoznamu(l), (d) => spravca.zmen(d, 'polozka', (doc) => (doc.getMovableList('polozky').get(0) as LoroMap).set('mnozstvo', { pocet: '2000', jednotka: 'g' }))))
    await zosynchronizovane(a, b)
    expect((await pockaj(z.polozky(l).pripravene()))[0]).toMatchObject({ mnozstvo: '2000', jednotka: 'g', z_receptov: zReceptov })
  })
})
