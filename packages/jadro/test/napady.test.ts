// SPDX-License-Identifier: MPL-2.0
//
// Nápady (0001 §5 M9, 0014): čo z nich vychádza bez zariadení a čo sa s nimi deje medzi zariadeniami. Texty sú vymyslené.

import { describe, expect, test } from 'vitest'
import type { KolekciaLoro } from '../src/moduly/kolekcia'
import { NAJDLHSI_NAPAD, naPrezretie, nazovNapadu, podobneNapady, posledneTyzdenne, spomienka, type UkazaneSpomienky, zapisSpomienku } from '../src/napady'
import { pripomenutiaNapadov } from '../src/napady/napady'
import { planUpozorneni } from '../src/pripomienky'
import { datumZoDna, naMiestny } from '../src/pripomienky/cas'
import { kamVedie } from '../src/pripomienky/plan'
import { neplati, planDoTelefonu } from '../src/pripomienky/telefon'
import { ozvuSaPo } from '../src/pripomienky/vyber'
import type { Napad, NastaveniaPlanu, TextyUpozorneni, ZaznamyPlanu } from '../src/rozhranie'
import { kym, pockaj, posun, simulovanyCas, ZACIATOK } from './pomocky/cas'
import { SkusobnyPush } from './pomocky/push'
import { dveZariadenia, rodinny, rodina, sukromny } from './pomocky/scenare'
import { ServerVPamati } from './pomocky/server'
import { dokonciParovanie, sparuj, spojQr, stav, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const DEN = 86_400_000
const PASMO = 'Europe/Bratislava'
const utc = (text: string): number => Date.parse(`${text}Z`)
let cislo = 0
const napad = (text: string, navyse: Partial<Napad> = {}): Napad => ({ id: `n${String(++cislo).padStart(4, '0')}`, vytvorene: 0, upravene: 0, vytvoril: 'ja', priestor: 'p', okruh: 'vsetci', text, stav: 'novy', ...navyse })

describe('nápady bez zariadenia', () => {
  test('R64 týždenné prezretie: nedeľa 18:00 v miestnom čase, aj cez zmenu času a presne v tej minúte', () => {
    const hranica = (teraz: string, den = 7, cas = '18:00'): string => new Date(posledneTyzdenne({ den, cas }, utc(teraz), PASMO)).toISOString()
    // Štvrtok 24. 12. 2026: posledná nedeľa bola 20. 12.
    expect(hranica('2026-12-24T09:00:00')).toBe('2026-12-20T17:00:00.000Z')
    expect(hranica('2026-12-27T16:59:59')).toBe('2026-12-20T17:00:00.000Z')
    expect(hranica('2026-12-27T17:00:00')).toBe('2026-12-27T17:00:00.000Z')
    // V noci na nedeľu 28. 3. 2027 sa posúva čas; 18:00 je potom 16:00 UTC.
    expect(hranica('2027-03-30T08:00:00')).toBe('2027-03-28T16:00:00.000Z')
    expect(hranica('2026-12-24T09:00:00', 4, '10:00')).toBe('2026-12-24T09:00:00.000Z')
    expect(hranica('2026-12-24T08:59:00', 4, '10:00')).toBe('2026-12-17T09:00:00.000Z')
  })
  test('R64 na prezretie sú len nové, neprezreté a staršie než hranica, od najnovšieho', () => {
    const [a, b] = [napad('A', { vytvorene: 10 }), napad('B', { vytvorene: 20 })]
    const ine = [napad('nový po hranici', { vytvorene: 100 }), napad('prezretý', { vytvorene: 5, prezrety: 6 }), napad('rozpracovaný', { stav: 'rozpracovany' }), napad('hotový', { stav: 'hotovy' })]
    expect(naPrezretie([a, ...ine, b], 100).map((n) => n.text)).toEqual(['B', 'A'])
    expect(naPrezretie(ine, 100)).toEqual([])
  })

  test('R64 „Pamätáš si?“: jeden za deň, starší než 30 dní, ten istý nie skôr než po 90 dňoch, až od piatich nápadov', () => {
    const teraz = utc('2026-12-24T09:00:00')
    const stare = Array.from({ length: 7 }, (_, i) => napad(`starý ${i}`, { vytvorene: teraz - (31 + i) * DEN }))
    const ine = [napad('mladý', { vytvorene: teraz - 29 * DEN }), napad('hotový', { stav: 'hotovy' }), napad('rozpracovaný', { stav: 'rozpracovany' })]
    expect(spomienka(stare.slice(0, 4), {}, '2026-12-24', teraz)).toBeUndefined()
    expect(spomienka([...ine, ...ine], {}, '2026-12-24', teraz)).toBeUndefined()
    let ukazane: UkazaneSpomienky = {}
    const poradie: string[] = []
    for (let den = 0; den < 200; den++) {
      const cas = teraz + den * DEN
      const dnes = datumZoDna(naMiestny(PASMO, cas).den)
      const s = spomienka([...ine.slice(1), ...stare], ukazane, dnes, cas)
      if (s === undefined) continue
      poradie.push(`${den} ${s.id}`)
      ukazane = zapisSpomienku(ukazane, s.id, dnes)
      // Ten istý deň už len ten istý nápad; keď medzitým prestal byť nový, žiadny iný.
      expect(spomienka([...ine, ...stare], ukazane, dnes, cas)?.id).toBe(s.id)
      expect(spomienka([...ine, ...stare].map((n) => (n.id === s.id ? { ...n, stav: 'hotovy' as const } : n)), ukazane, dnes, cas)).toBeUndefined()
    }
    const dni = new Map<string, number[]>()
    for (const p of poradie) dni.set(p.split(' ')[1]!, [...(dni.get(p.split(' ')[1]!) ?? []), Number(p.split(' ')[0])])
    expect(dni.size).toBe(7)
    expect(poradie.slice(0, 7).map((p) => Number(p.split(' ')[0]))).toEqual([0, 1, 2, 3, 4, 5, 6])
    for (const [id, d] of dni) for (const [i, x] of d.entries()) if (i > 0) expect(x - d[i - 1]!, id).toBeGreaterThanOrEqual(90)
    expect(Object.keys(ukazane).length).toBeLessThanOrEqual(7)
  })

  test('R64 podobné staršie nápady: iný tvar slova áno, krátke slová nerozhodujú, najviac tri; 2 000 nápadov do 200 ms', () => {
    const veci = [napad('Upiecť kváskový chlieb pre susedov'), napad('Záhradka na balkóne: bylinky a jahody', { vytvorene: 1 }), napad('Bylinky do kuchyne', { vytvorene: 2 }), napad('Chlieb so škvarkami'), napad('Kniha o chlebe a kvásku'), napad('Výlet pre deti na hrad')]
    const n = (t: string): string[] => podobneNapady(t, veci, 3).map((x) => x.text)
    expect(n('bylinka na balkón')).toEqual(['Záhradka na balkóne: bylinky a jahody', 'Bylinky do kuchyne'])
    expect(n('CHLIEB')).toEqual(['Chlieb so škvarkami', 'Upiecť kváskový chlieb pre susedov'])
    expect(n('pre mňa na')).toEqual([])
    expect(n('')).toEqual([])
    const vela = Array.from({ length: 2000 }, (_, i) => napad(`Nápad číslo ${i} o záhrade, bylinkách a výlete na hrad ${i % 17}`))
    const zaciatok = performance.now()
    expect(podobneNapady('výlet na hrad s bylinkami', vela, 3)).toHaveLength(3)
    expect(performance.now() - zaciatok).toBeLessThan(200)
  })
  test('R64 názov do upozornenia je prvý riadok, skrátený na celé slovo', () => {
    expect(nazovNapadu('  Záhradka\nbylinky')).toBe('Záhradka')
    expect(nazovNapadu('slovo '.repeat(50))).toMatch(/^(?:slovo )+slovo…$/)
    expect(nazovNapadu('x'.repeat(300))).toHaveLength(121)
  })
})

describe('pripomenutie nápadu', () => {
  const NASTAVENIA: NastaveniaPlanu = { ja: 'ja', tiche_hodiny: [{ od: '22:00', do: '07:00', dni: [1, 2, 3, 4, 5, 6, 7] }], zaznelo: new Map(), pasmo: PASMO }
  const teraz = utc('2026-12-24T09:00:00')
  const zaznamy = (napady: readonly Napad[]): ZaznamyPlanu => ({ pripomienky: [], terminy: [], napady: pripomenutiaNapadov(napady) })
  const plan = (napady: readonly Napad[], navyse: Partial<NastaveniaPlanu> = {}) => planUpozorneni(teraz, zaznamy(napady), { ...NASTAVENIA, ...navyse })

  test('R65 ozve sa raz v zvolenej chvíli a otvorí nápad; hotový, zmazaný a bez pripomenutia nie', () => {
    const n = napad('Požičať karavan\na prejsť Oravu', { pripomenut: teraz + 7 * DEN })
    const p = plan([n, napad('hotový', { stav: 'hotovy', pripomenut: teraz + DEN }), napad('v koši', { zmazane: 5, pripomenut: teraz + DEN }), napad('nič')])
    expect(p).toMatchObject([{ kedy: teraz + 7 * DEN, druh: 'napad', uroven: 1, polozky: [{ co: 'napad', zaznam: { id: n.id, nazov: 'Požičať karavan' }, vyskyt: { datum: '2026-12-31', cas: '10:00', pasmo: PASMO } }] }])
    expect(kamVedie(p[0])).toEqual(['napady', n.id])
    expect(plan([n], { zaznelo: new Map([[p[0]!.kluc, { kedy: 1 }]]) })).toEqual([])
    expect(plan([{ ...n, stav: 'rozpracovany' }])).toHaveLength(1)
  })
  test('R65 v tichých hodinách počká; zmeškané príde pri otvorení samo za seba, staršie než 30 dní už nie', () => {
    const noc = napad('v noci', { pripomenut: utc('2026-12-26T22:30:00') })
    expect(plan([noc]).map((u) => new Date(u.kedy).toISOString())).toEqual(['2026-12-27T06:00:00.000Z'])
    const zmeskany = napad('zmeškaný', { pripomenut: teraz - 5 * DEN })
    expect(plan([zmeskany])).toMatchObject([{ druh: 'napad', kedy: teraz }])
    expect(plan([zmeskany], { lenBuduce: true })).toEqual([])
    expect(plan([napad('dávny', { pripomenut: teraz - 31 * DEN })])).toEqual([])
  })
  test('R65 telefón a server: vzdialený nápad pýta výzvu, nový čas zhasne staré upozornenie', () => {
    const slova = { kanal: 'k', odlozit: 'o', zmeskaneNadpis: 'z', zmeskaneText: 't' }
    const texty: TextyUpozorneni = { upozornenie: (u) => ({ nadpis: u.polozky[0]!.zaznam.nazov, text: '' }), vyzva: { nadpis: 'P', text: 'Otvor' }, nakup: () => ({ nadpis: 'N', text: '' }), pridelene: () => ({ nadpis: 'N', text: '' }), zmeskane: 'Z', telefon: slova }
    const vstup = { teraz, ja: 'ja', pasmo: PASMO, nastavenia: { tiche_hodiny: [], skryt_text_upozorneni: false }, zaznelo: new Map() }
    const blizky = napad('blízky', { pripomenut: teraz + 7 * DEN })
    const leto = napad('na prázdniny', { pripomenut: utc('2027-07-01T07:00:00') })
    const { plan: p, neskor } = planDoTelefonu(zaznamy([blizky, leto]), vstup, texty)
    expect(p.budiky.map((b) => [b.nadpis, b.zaznam, b.odlozit])).toEqual([['blízky', `napady/${blizky.id}`, false], ['P', '', false]])
    expect([...neskor]).toEqual([leto.id])
    expect(ozvuSaPo(zaznamy([blizky, leto]), 'ja', teraz + 30 * DEN)).toEqual([leto.id])
    const { kluc } = p.budiky[0]!
    expect(neplati(kluc, zaznamy([blizky]), 'ja', teraz)).toBe(false)
    expect(neplati(kluc, zaznamy([{ ...blizky, pripomenut: teraz + 8 * DEN }]), 'ja', teraz)).toBe(true)
    expect(neplati(kluc, zaznamy([{ ...blizky, stav: 'hotovy' }]), 'ja', teraz)).toBe(true)
  })
})

const napady = (z: Zariadenie): KolekciaLoro<Napad> => sukromny(z).napady
const vsetky = (z: Zariadenie): Promise<readonly Napad[]> => pockaj(napady(z).vsetky.pripravene())

describe('nápady medzi zariadeniami', () => {
  test('R66 prvý nápad na dvoch zariadeniach bez internetu, súbežné zmeny, kôš a obnovenie', async () => {
    const { a, b } = await dveZariadenia()
    a.vypniSiet()
    b.vypniSiet()
    const { id } = await pockaj(napady(a).pridaj({ text: 'Záhradka na balkóne', stav: 'novy' }))
    await pockaj(napady(b).pridaj({ text: 'Karavan', stav: 'novy' }))
    a.zapniSiet()
    b.zapniSiet()
    await posun(5000)
    await zosynchronizovane(a, b)
    for (const z of [a, b]) {
      expect((await vsetky(z)).map((x) => x.text).sort()).toEqual(['Karavan', 'Záhradka na balkóne'])
      expect([...z.jadro.spravca.riadky.get(sukromny(z).kontext.id)!.values()].filter((r) => r.druh === 'napady')).toHaveLength(1)
    }
    // Jeden opraví text, druhý v tej istej chvíli nastaví pripomenutie a stav: ostane všetko.
    a.vypniSiet()
    b.vypniSiet()
    await pockaj(napady(a).uprav(id, { text: 'Záhradka na balkóne a jahody' }))
    await pockaj(napady(b).uprav(id, { stav: 'rozpracovany', pripomenut: ZACIATOK + 7 * DEN, poznamka_id: 'p1' }))
    a.zapniSiet()
    b.zapniSiet()
    await posun(5000)
    await zosynchronizovane(a, b)
    for (const z of [a, b]) expect((await vsetky(z)).find((x) => x.id === id)).toMatchObject({ text: 'Záhradka na balkóne a jahody', stav: 'rozpracovany', pripomenut: ZACIATOK + 7 * DEN, poznamka_id: 'p1' })

    const v = await pockaj(napady(b).zmaz(id))
    await zosynchronizovane(a, b)
    expect((await pockaj(napady(a).kos.pripravene())).map((x) => x.id)).toEqual([id])
    await pockaj(v.vrat())
    await zosynchronizovane(a, b)
    expect(await vsetky(a)).toHaveLength(2)
  })

  test('R66 čo sa zapísať nesmie; v rodine nápady nie sú; stav z novšej verzie ostane v dátach', async () => {
    const { a, b } = await dveZariadenia()
    for (const zle of [{ text: '  ', stav: 'novy' }, { text: 'x'.repeat(NAJDLHSI_NAPAD + 1), stav: 'novy' }, { text: 'x', stav: 'iny' }, { text: 'x', stav: 'novy', pripomenut: 1.5 }]) await expect(pockaj(napady(a).pridaj(zle as never)), JSON.stringify(zle).slice(0, 60)).rejects.toMatchObject({ kod: 'neplatne' })
    const { id } = await pockaj(napady(a).pridaj({ text: 'x'.repeat(NAJDLHSI_NAPAD), stav: 'novy' }))
    await expect(pockaj(napady(a).uprav(id, { text: null }))).rejects.toMatchObject({ kod: 'neplatne' })
    const { spravca } = a.jadro
    await pockaj(spravca.pouzi(napady(a).kam, (d) => spravca.zmen(d, 'skuska', (doc) => doc.getMap('napady').ensureMergeableMap(id).set('stav', 'odlozeny'))))
    await zosynchronizovane(a, b)
    expect((await vsetky(b))[0]!.stav).toBe('novy')
    await pockaj(napady(b).uprav(id, { text: 'kratší' }))
    await zosynchronizovane(a, b)
    expect((await stav(a, { priestor: sukromny(a).kontext.id })).text).toContain('odlozeny')
  })

  test('R66 nápady ostanú len mne: druhý člen rodiny o nich nevie a spoločný priestor ich nemá', async () => {
    const { a, b } = await rodina({ b: 'dospely' })
    await pockaj(napady(a).pridaj({ text: 'KANARIK-nápad', stav: 'novy' }))
    await zosynchronizovane(a, b)
    expect(() => rodinny(a).napady).toThrow(expect.objectContaining({ kod: 'este_nie_je' }))
    expect(await vsetky(b)).toEqual([])
    for (const p of b.jadro.spravca.riadky.keys()) expect((await stav(b, { priestor: p })).text).not.toContain('KANARIK')
  })

  test('U6 (časť) R66 záloha a spojenie účtov prenesú nápady aj odkaz na poznámku, ktorá z nich vznikla', async () => {
    const { s, a, b } = await dveZariadenia()
    const p = await pockaj(sukromny(a).poznamky.vytvor({ text: 'Karavan' }))
    await pockaj(napady(a).pridaj({ text: 'Karavan', stav: 'rozpracovany', poznamka_id: p.id, pripomenut: ZACIATOK + DEN, prezrety: ZACIATOK }))
    const zip = await pockaj(a.jadro.zaloha.exportuj())
    const iny = new Zariadenie('C', new ServerVPamati())
    await iny.novyUcet('Niekto')
    expect(await pockaj(iny.jadro.zaloha.importuj(zip))).toMatchObject({ pridane: 2, chyby: [] })
    expect((await vsetky(iny))[0]).toMatchObject({ text: 'Karavan', stav: 'rozpracovany', poznamka_id: p.id, pripomenut: ZACIATOK + DEN, prezrety: ZACIATOK })
    expect((await pockaj(iny.jadro.zaloha.importuj(zip))).pridane).toBe(0)

    const pc = new Zariadenie('PC', s)
    await pc.novyUcet('PC')
    const q = await pockaj(sukromny(pc).poznamky.vytvor({ text: 'Hvezdáreň' }))
    await pockaj(napady(pc).pridaj({ text: 'Hvezdáreň', stav: 'rozpracovany', poznamka_id: q.id }))
    await zosynchronizovane(a, b, pc)
    const { odovzdava, prijima, dokoncene } = await spojQr(a, pc.jadro.ucet.pripojInam(), 'zariadenie', { kto: 'moje' })
    await dokonciParovanie(odovzdava, prijima)
    await pockaj(dokoncene)
    await pc.znova()
    await zosynchronizovane(a, b, pc)
    for (const z of [a, pc]) {
      const n = await vsetky(z)
      expect(n.map((x) => x.text).sort()).toEqual(['Hvezdáreň', 'Karavan'])
      // Skopírovaná poznámka má iné Id a nápad ju musí nájsť.
      const poznamky = await pockaj(sukromny(z).poznamky.hlavicky.pripravene())
      for (const x of n) expect(poznamky.find((y) => y.id === x.poznamka_id)?.uryvok, x.text).toBe(x.text)
    }
  })

  test('R65 plán zariadenia: pripomenutie sa ráta z nápadu, vypnutý modul mlčí; zavretý telefón ho dostane a server text nevidí', async () => {
    const s = new ServerVPamati()
    s.dorucuje = true
    const [a, b] = [new Zariadenie('A', s), new Zariadenie('B', s)]
    await a.novyUcet('Mama')
    await zosynchronizovane(a)
    await sparuj(a, b)
    await zosynchronizovane(a, b)
    const pb = new SkusobnyPush('mozno').pripoj(b)
    new SkusobnyPush('mozno').pripoj(a)
    await posun(500)
    await pockaj(b.jadro.upozornenia.dorucovanie.zapni())
    await zosynchronizovane(a, b)
    await pockaj(b.jadro.zatvor())
    const { id } = await pockaj(napady(a).pridaj({ text: 'KANARIK-karavan', stav: 'novy', pripomenut: ZACIATOK + 7 * DEN }))
    const zoznam = () => s.priestor(sukromny(a).kontext.id).budiky.get(b.jadro.toto.kluce.id)
    await kym(() => (zoznam()?.zoznam.length ?? 0) >= 1, 'balík pre telefón')
    const n = await pb.otvor({ adresa: zoznam()!.adresa, balik: zoznam()!.zoznam[0]!.balik })
    expect(n.navigate.split('#')[1]).toBe(`/napady/${id}`)
    expect(JSON.stringify(s.ramce.map((r) => (typeof r.data === 'string' ? r.data : Array.from(r.data as Uint8Array, (c) => String.fromCharCode(c)).join(''))))).not.toContain('KANARIK')

    const plan = async (): Promise<readonly string[]> => {
      await posun(100)
      return (await pockaj(a.jadro.upozornenia.plan.pripravene())).filter((u) => u.druh === 'napad').map((u) => u.polozky[0]!.zaznam.id)
    }
    expect(await plan()).toEqual([id])
    await pockaj(a.jadro.nastavenia.nastavModul('napady', false))
    expect(await plan()).toEqual([])
    await pockaj(a.jadro.nastavenia.nastavModul('napady', true))
    await pockaj(napady(a).uprav(id, { pripomenut: null }))
    expect(await plan()).toEqual([])
  })
})
