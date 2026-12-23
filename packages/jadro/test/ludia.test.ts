// SPDX-License-Identifier: MPL-2.0
//
// Osoby, dôležité dni a darčeky medzi zariadeniami (0001 §5 M8, 0011). Mená sú vymyslené.

import { describe, expect, test } from 'vitest'
import type { LudiaJadra } from '../src/moduly/ludia'
import { planUpozorneni } from '../src/pripomienky'
import type { Darcek, Osoba, PlanDarcekov, Sledovane } from '../src/rozhranie'
import { kym, pockaj, posun, simulovanyCas, ZACIATOK } from './pomocky/cas'
import { SkusobnyPush } from './pomocky/push'
import { dveZariadenia, rodina, rodinny, sukromny } from './pomocky/scenare'
import { ServerVPamati } from './pomocky/server'
import { dokonciParovanie, sparuj, spojQr, stav, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const DEN = 86_400_000
const ludia = (z: Zariadenie): LudiaJadra => sukromny(z).ludia
const vsetky = <T extends { readonly id: string }>(k: { readonly vsetky: Sledovane<readonly T[]> }): Promise<readonly T[]> => pockaj(k.vsetky.pripravene())
const jedna = async (z: Zariadenie, id: string): Promise<Osoba> => (await vsetky(ludia(z).osoby)).find((x) => x.id === id)!
const plan = async (z: Zariadenie, id: string): Promise<PlanDarcekov> => (await vsetky(ludia(z).plany)).find((x) => x.id === id)!

/** Obe zariadenia urobia svoje bez toho, aby o sebe vedeli; potom sa spoja a majú to isté. */
async function naraz(a: Zariadenie, b: Zariadenie, urob: () => Promise<unknown>): Promise<void> {
  a.vypniSiet()
  b.vypniSiet()
  await pockaj(urob())
  a.zapniSiet()
  b.zapniSiet()
  await posun(5000)
  await zosynchronizovane(a, b)
  const [x, y] = [await stav(a, { priestor: sukromny(a).kontext.id }), await stav(b, { priestor: sukromny(b).kontext.id })]
  expect(x.text).toBe(y.text)
}

describe('osoby a darčeky', () => {
  test('R52 prvá osoba na dvoch zariadeniach bez internetu, súbežné zmeny a vlastné meniny', async () => {
    const { a, b } = await dveZariadenia()
    let id = ''
    await naraz(a, b, async () => {
      id = (await ludia(a).osoby.pridaj({ meno: 'Katka', vztah: 'sestra', narodeniny: '03-12', rok_narodenia: 1985, krajina_menin: 'SK', meniny: '11-25' })).id
      await ludia(b).osoby.pridaj({ meno: 'Peter' })
    })
    for (const z of [a, b]) {
      expect((await vsetky(ludia(z).osoby)).map((x) => x.meno).sort()).toEqual(['Katka', 'Peter'])
      expect([...z.jadro.spravca.riadky.get(sukromny(z).kontext.id)!.values()].filter((r) => r.druh === 'ludia')).toHaveLength(1)
    }
    await naraz(a, b, async () => {
      await ludia(a).osoby.uprav(id, { velkosti: 'topánky 38', meniny_rucne: ['11-20'] })
      await ludia(b).osoby.uprav(id, { vztah: null, kroky_dni: [], meniny_rucne: ['11-21'] })
    })
    const spojena = await jedna(b, id)
    expect(spojena).toMatchObject({ meno: 'Katka', velkosti: 'topánky 38', kroky_dni: [], meniny: '11-25', meniny_rucne: ['11-20', '11-21'] })
    expect(spojena.vztah).toBeUndefined()
    await pockaj(ludia(b).osoby.uprav(id, { meniny_rucne: null, kroky_dni: null }))
    await zosynchronizovane(a, b)
    const potom = await jedna(a, id)
    expect([potom.meniny_rucne, potom.kroky_dni, potom.meniny]).toEqual([undefined, undefined, '11-25'])
  })

  test('R52 plán: dvaja pridajú každý iného človeka a ostanú obaja; odobratý sa dá pridať znova; cena je vždy celá', async () => {
    const { a, b } = await dveZariadenia()
    const osoby: string[] = []
    for (const meno of ['Katka', 'Peter', 'Eva']) osoby.push((await pockaj(ludia(a).osoby.pridaj({ meno }))).id)
    const [katka, peter, eva] = osoby as [string, string, string]
    const { id } = await pockaj(ludia(a).plany.pridaj({ sezona: 'Vianoce 2026', rozpocet: 30_000, mena: 'EUR', osoby: { [katka]: 'bez' } }))
    const d = await pockaj(ludia(a).darceky.pridaj({ osoba: katka, plan: id, nazov: 'papuče', stav: 'napad', cena: 2490, mena: 'EUR' }))
    await zosynchronizovane(a, b)
    await naraz(a, b, async () => {
      await ludia(a).plany.zmenOsoby(id, { [peter]: 'bez' })
      await ludia(b).plany.zmenOsoby(id, { [eva]: 'bez' })
      await ludia(b).plany.uprav(id, { rozpocet: 50_000 })
      await ludia(a).darceky.uprav(d.id, { cena: 60_000, mena: 'CZK' })
      await ludia(b).darceky.uprav(d.id, { cena: 2000 })
    })
    expect(await plan(a, id)).toMatchObject({ rozpocet: 50_000, mena: 'EUR', osoby: { [katka]: 'bez', [peter]: 'bez', [eva]: 'bez' } })
    const { cena, mena } = (await vsetky(ludia(a).darceky))[0]!
    expect([[60_000, 'CZK'], [2000, 'EUR']]).toContainEqual([cena, mena])
    await pockaj(ludia(b).plany.zmenOsoby(id, { [peter]: null, [eva]: null }))
    await zosynchronizovane(a, b)
    expect(Object.keys((await plan(a, id)).osoby)).toEqual([katka])
    await pockaj(ludia(a).plany.zmenOsoby(id, { [eva]: 'bez' }))
    await pockaj(ludia(a).plany.uprav(id, { rozpocet: null }))
    await zosynchronizovane(a, b)
    expect(await plan(b, id)).toEqual({ ...(await plan(a, id)) })
    expect((await plan(b, id)).rozpocet).toBeUndefined()
    expect(Object.keys((await plan(b, id)).osoby).sort()).toEqual([katka, eva].sort())
  })

  test('R52 zmazaný človek je v koši a vráti sa aj s darčekmi; neplatné sa neuloží; v rodine osoby nie sú', async () => {
    const { a } = await rodina({ b: 'dospely' })
    const { id } = await pockaj(ludia(a).osoby.pridaj({ meno: 'Katka', narodeniny: '03-12' }))
    await pockaj(ludia(a).darceky.pridaj({ osoba: id, nazov: 'papuče', stav: 'napad' }))
    const v = await pockaj(ludia(a).osoby.zmaz(id))
    expect((await pockaj(ludia(a).osoby.kos.pripravene())).map((x) => x.meno)).toEqual(['Katka'])
    await pockaj(v.vrat())
    expect(await vsetky(ludia(a).osoby)).toHaveLength(1)
    expect((await vsetky(ludia(a).darceky)).map((x) => x.osoba)).toEqual([id])
    for (const zle of [{ meno: '  ' }, { meno: 'X', narodeniny: '02-30' }, { meno: 'X', rok_narodenia: 85 }, { meno: 'X', kroky_dni: [90] }, { meno: 'X', meniny_rucne: ['1.1.'] }, { meno: 'X', krajina_menin: 'DE' as never }])
      await expect(pockaj(ludia(a).osoby.pridaj(zle)), JSON.stringify(zle)).rejects.toMatchObject({ kod: 'neplatne' })
    await expect(pockaj(ludia(a).osoby.uprav(id, { meno: null }))).rejects.toMatchObject({ kod: 'neplatne' })
    await expect(pockaj(ludia(a).darceky.pridaj({ osoba: id, nazov: 'X', stav: 'napad', cena: 1.5 }))).rejects.toMatchObject({ kod: 'neplatne' })
    await expect(pockaj(ludia(a).prilezitosti.pridaj({ druh: 'vyrocie', nazov: 'X', den: '' }))).rejects.toMatchObject({ kod: 'neplatne' })
    expect(() => rodinny(a).ludia).toThrow(expect.objectContaining({ kod: 'este_nie_je' }))
  })

  test('R52 pole, ktoré táto verzia nepozná, ostane; neznámy stav a druh nič nezhodia', async () => {
    const { a, b } = await dveZariadenia()
    const { id } = await pockaj(ludia(a).osoby.pridaj({ meno: 'Katka' }))
    const d = await pockaj(ludia(a).darceky.pridaj({ osoba: id, nazov: 'papuče', stav: 'napad' }))
    const { spravca } = a.jadro
    await pockaj(
      spravca.pouzi(ludia(a).osoby.kam, (dok) =>
        spravca.zmen(dok, 'skuska', (doc) => {
          doc.getMap('osoby').ensureMergeableMap(id).set('z_buducnosti', 'ostane')
          doc.getMap('osoby').ensureMergeableMap(id).set('narodeniny', 'v marci')
          doc.getMap('darceky').ensureMergeableMap(d.id).set('stav', 'objednane')
        }),
      ),
    )
    await zosynchronizovane(a, b)
    expect((await jedna(b, id)).narodeniny).toBeUndefined()
    expect(((await vsetky(ludia(b).darceky))[0] as Darcek).stav).toBe('napad')
    await pockaj(ludia(b).osoby.uprav(id, { vztah: 'sestra' }))
    await pockaj(ludia(b).darceky.uprav(d.id, { nazov: 'teplé papuče' }))
    await zosynchronizovane(a, b)
    const { text } = await stav(a, { priestor: sukromny(a).kontext.id })
    for (const x of ['ostane', 'v marci', 'objednane', 'teplé papuče']) expect(text).toContain(x)
  })

  test('U6 (časť) R52 záloha a spojenie účtov prenesú osoby, dni, darčeky aj plány', async () => {
    const { s, a, b } = await dveZariadenia()
    const osoba = await pockaj(ludia(a).osoby.pridaj({ meno: 'Katka', narodeniny: '03-12', meniny_rucne: ['11-20'], kroky_dni: [7] }))
    await pockaj(ludia(a).prilezitosti.pridaj({ druh: 'vyrocie', nazov: 'Výročie svadby', den: '06-14', rok: 2012 }))
    const p = await pockaj(ludia(a).plany.pridaj({ sezona: 'Vianoce 2026', rozpocet: 30_000, mena: 'EUR', osoby: { [osoba.id]: 'bez' } }))
    await pockaj(ludia(a).darceky.pridaj({ osoba: osoba.id, plan: p.id, nazov: 'papuče', stav: 'kupene', cena: 2490, mena: 'CZK', rok: 2026 }))
    const vidno = async (z: Zariadenie): Promise<unknown> => {
      const bez = (x: readonly object[]): object[] => x.map((y) => ({ ...y, vytvorene: 0, upravene: 0, vytvoril: '', priestor: '' }))
      return [bez(await vsetky(ludia(z).osoby)), bez(await vsetky(ludia(z).prilezitosti)), bez(await vsetky(ludia(z).darceky)), bez(await vsetky(ludia(z).plany))]
    }
    const zip = await pockaj(a.jadro.zaloha.exportuj())
    const iny = new Zariadenie('C', new ServerVPamati())
    await iny.novyUcet('Niekto')
    expect(await pockaj(iny.jadro.zaloha.importuj(zip))).toMatchObject({ pridane: 4, chyby: [] })
    expect(await vidno(iny)).toEqual(await vidno(a))
    expect((await pockaj(iny.jadro.zaloha.importuj(zip))).pridane).toBe(0)

    const pc = new Zariadenie('PC', s)
    await pc.novyUcet('PC')
    await pockaj(ludia(pc).osoby.pridaj({ meno: 'Peter' }))
    await zosynchronizovane(a, b, pc)
    const { odovzdava, prijima, dokoncene } = await spojQr(a, pc.jadro.ucet.pripojInam(), 'zariadenie', { kto: 'moje' })
    await dokonciParovanie(odovzdava, prijima)
    await pockaj(dokoncene)
    await pc.znova()
    await zosynchronizovane(a, b, pc)
    for (const z of [a, pc]) expect((await vsetky(ludia(z).osoby)).map((x) => x.meno).sort()).toEqual(['Katka', 'Peter'])
  })
})

describe('upozornenia na dni', () => {
  /** Začiatok skúšok je 22. 12. 2026; `o` dní neskôr. */
  const den = (o: number): string => new Date(ZACIATOK + o * DEN).toISOString().slice(5, 10)

  test('R51 plán zariadenia: kroky pre všetkých aj pri osobe, vypnutý modul, zmazaný človek', async () => {
    const { a } = await dveZariadenia()
    const { upozornenia, nastavenia } = a.jadro
    const dni = async (): Promise<string[]> => {
      await posun(100)
      return (await pockaj(upozornenia.plan.pripravene())).filter((u) => u.druh === 'den').map((u) => `${(u.polozky[0]!.zaznam as { nazov: string }).nazov} ${u.kluc.split('|')[2]}`)
    }
    const { id } = await pockaj(ludia(a).osoby.pridaj({ meno: 'Katka', narodeniny: den(10), krajina_menin: 'SK', meniny: den(5) }))
    expect(await dni()).toEqual(['Katka 0', 'Katka 1', 'Katka 0'])
    await pockaj(nastavenia.upravUcet({ kroky_narodenin: [3], kroky_menin: [] }))
    expect(await dni()).toEqual(['Katka 3'])
    await pockaj(ludia(a).osoby.uprav(id, { kroky_dni: [7, 0] }))
    expect(await dni()).toEqual(['Katka 7', 'Katka 0'])
    await pockaj(nastavenia.nastavModul('dni', false))
    expect(await dni()).toEqual([])
    await pockaj(nastavenia.nastavModul('dni', true))
    await pockaj(ludia(a).osoby.zmaz(id))
    expect(await dni()).toEqual([])
  })

  test('R39 (časť) R51 osoba zapísaná na počítači: zavretý telefón dostane upozornenie, pamätný deň ticho, server meno nevidí', async () => {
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
    const katka = await pockaj(ludia(a).osoby.pridaj({ meno: 'KANARIK-Katka', vztah: 'KANARIK-sestra', narodeniny: den(16) }))
    const mama = await pockaj(ludia(a).osoby.pridaj({ meno: 'KANARIK-mama', narodeniny: den(3), pamiatka: true }))
    const zoznam = () => s.priestor(sukromny(a).kontext.id).budiky.get(b.jadro.toto.kluce.id)
    await kym(() => (zoznam()?.zoznam.length ?? 0) >= 4, 'balíky pre telefón')
    const otvorene = await Promise.all(zoznam()!.zoznam.map((x) => pb.otvor({ adresa: zoznam()!.adresa, balik: x.balik })))
    const kam = otvorene.map((n) => [n.navigate.split('#')[1] ?? '', (n as { silent?: boolean }).silent === true])
    expect(kam.filter(([k]) => k === `/dni/${katka.id}`)).toEqual([[`/dni/${katka.id}`, false], [`/dni/${katka.id}`, false], [`/dni/${katka.id}`, false]])
    expect(kam.filter(([k]) => k === `/dni/${mama.id}`)).toEqual([[`/dni/${mama.id}`, true]])
    const rec = (x: Uint8Array): string => Array.from(x, (c) => String.fromCharCode(c)).join('')
    const videl = [...s.ramce.map((r) => (typeof r.data === 'string' ? r.data : rec(r.data as Uint8Array))), ...zoznam()!.zoznam.map((x) => rec(x.balik) + x.id)].join('\n')
    // Kontrola kontroly: adresa odberu tam je, meno nie.
    expect(videl).toContain(zoznam()!.adresa)
    expect(videl.includes('KANARIK')).toBe(false)
    // Kým nie je darček, text pripomína, že ho treba vybrať; po kúpe je v balíku iná veta, preto aj iné Id.
    const pred = zoznam()!.zoznam.map((x) => x.id)
    await pockaj(ludia(a).darceky.pridaj({ osoba: katka.id, nazov: 'papuče', stav: 'kupene' }))
    await posun(5000)
    await kym(() => zoznam()!.zoznam.filter((x) => !pred.includes(x.id)).length === 3, 'nové balíky po kúpe darčeka')
  })

  test('R45 (časť) ukázané upozornenie na deň zhasne, keď človeka zmažem alebo mu zmením dátum', async () => {
    const { neplati } = await import('../src/pripomienky/telefon')
    const { a } = await dveZariadenia()
    const { id } = await pockaj(ludia(a).osoby.pridaj({ meno: 'Katka', narodeniny: den(1) }))
    const { dniRoka } = await import('../src/dni')
    const dni = async () => dniRoka({ osoby: await vsetky(ludia(a).osoby), prilezitosti: [], darceky: [] }, a.jadro.nastavenia.ucet.hodnota())
    const zaznamy = { pripomienky: [], terminy: [], dni: await dni() }
    const [u] = planUpozorneni(ZACIATOK + DEN, zaznamy, { ja: 'ja', tiche_hodiny: [], zaznelo: new Map() })
    expect(neplati(u!.kluc, zaznamy, 'ja', ZACIATOK)).toBe(false)
    await pockaj(ludia(a).osoby.uprav(id, { narodeniny: den(2) }))
    expect(neplati(u!.kluc, { ...zaznamy, dni: await dni() }, 'ja', ZACIATOK)).toBe(true)
    expect(neplati(u!.kluc, { ...zaznamy, dni: [] }, 'ja', ZACIATOK)).toBe(true)
  })
})
