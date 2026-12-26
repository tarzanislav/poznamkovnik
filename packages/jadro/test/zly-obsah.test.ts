// SPDX-License-Identifier: MPL-2.0
//
// Obsah od člena s platným kľúčom, ale upravenou alebo pokazenou aplikáciou: dokumenty nesmú mať
// tvar, ktorý ostatným zhodí zoznamy, export alebo synchronizáciu.

import { type LoroDoc, LoroList, LoroMap, LoroText } from 'loro-crdt'
import { LoroDoc as Dokument } from 'loro-crdt'
import { describe, expect, test } from 'vitest'
import { doKalendara } from '../src/pripomienky'
import { idDokumentu } from '../src/sifrovanie/kluce'
import { rozbalZip } from '../src/zip'
import { kym, pockaj, posun, simulovanyCas } from './pomocky/cas'
import { Nahoda } from './pomocky/nahoda'
import { nazvy, podvrhnuta, rodina, rodinny } from './pomocky/scenare'
import { stav, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

const KORENE = ['meta', 'hlavicka', 'telo', 'polozky', 'zosity', 'stitky', 'kategorie', 'obchody', 'pamat', 'clenovia', 'rodina', 'prilohy_info', 'nakup', 'pripomienky', 'terminy'] as const
const KLUCE = ['druh', 'schema', 'citatel_min', 'nazov', 'zmazane', 'stitky', 'prilohy', 'vytvorene', 'upravene', 'vytvoril', 'zosit', 'children', 'nodeName', 'attributes', 'mnozstvo', 'poradie', 'komu', 'id', 'termin', 'do', 'opakovanie', 'predstihy', 'odlozene_do', 'vybavenia', 'prijate', 'videne', 'pridelene', 'hotovo_kedy', 'ciel', 'kategoria', 'meno', 'farba', '__proto__', 'constructor'] as const

/** Hodnota nesprávneho typu alebo rozsahu. */
const hodnota = (n: Nahoda): unknown => n.vyber([null, true, -1, 1e308, NaN, '', 'x'.repeat(5000), '\u0000\ud800', [], [null, [1]], {}, { a: { b: [] } }, { insert: 5 }, new Uint8Array(3), 'poznamka'])

function pokaz(doc: LoroDoc, n: Nahoda, hlbka = 0, m?: LoroMap): void {
  const mapa = m ?? doc.getMap(n.vyber(KORENE))
  for (let i = 0; i < 6; i++) {
    const kluc = n.vyber(KLUCE)
    if (n.ano(0.6) || hlbka > 4) mapa.set(kluc, hodnota(n) as never)
    else if (n.ano(0.4)) pokaz(doc, n, hlbka + 1, mapa.ensureMergeableMap(`k${n.cele(9)}`))
    else if (n.ano()) {
      const l = mapa.setContainer(kluc, new LoroList())
      l.push(hodnota(n) as never)
      const vnutri = l.insertContainer(0, new LoroMap())
      vnutri.set('nodeName', hodnota(n) as never)
      vnutri.set('children', hodnota(n) as never)
    } else mapa.setContainer(kluc, new LoroText()).insert(0, 'text')
  }
}

describe('obsah od pokazenej aplikácie', () => {
  for (const semienko of [1, 2, 3, 4]) {
    test(`náhodne pokazené dokumenty nezhodia nič ostatné, semienko ${semienko}`, async () => {
      const n = new Nahoda(semienko)
      const { s, a, b, r } = await rodina({ b: 'dospely' })
      const dobra = await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'dobrá', text: 'text' }))
      await pockaj(rodinny(a).zoznamy.pridajPolozky(rodinny(a).zoznamy.predvoleny.hodnota(), [{ nazov: 'mlieko' }]))
      const zajtra = { datum: '2026-12-24', cas: '07:00', pasmo: 'Europe/Bratislava' }
      const { id: kostym } = await pockaj(rodinny(a).pripomienky.pridaj({ nazov: 'kostým', termin: zajtra, predstihy: [0], stupnovanie: 'bezne', stav: 'aktivna' }))
      const { id: stk } = await pockaj(rodinny(a).terminy.pridaj({ nazov: 'STK', kategoria: 'stk', do: '2026-12-25' }))
      await zosynchronizovane(a, b)
      const { kluce, semienko: sem } = b.jadro.zlozkaRodiny!.stav!.okruh(0)!
      const posli = (dok: string, text: Uint8Array): void => s.priestor(r).podvrhni(0, podvrhnuta(b, { priestor: r, dok, okruh: 0, epocha: 0, kluc: kluce[0]!.kluc, text }))
      for (let i = 0; i < 60; i++) {
        const doc = new Dokument()
        // Pravdivý druh, aby sa dokument dostal do zoznamov; ostatné je náhoda.
        const druh = n.vyber(['poznamka', 'zoznam', 'zosity', 'nakup', 'clenovia', 'pripomienky', 'terminy'] as const)
        doc.getMap('meta').set('druh', druh)
        for (let k = 0; k < 4; k++) pokaz(doc, n)
        if (n.ano(0.8)) doc.getMap('meta').set('druh', druh)
        doc.commit()
        const dok = druh === 'poznamka' || druh === 'zoznam' ? Array.from(n.bajty(16), (x) => x.toString(16).padStart(2, '0')).join('') : idDokumentu(sem, druh)
        posli(dok, doc.export({ mode: 'update' }))
      }
      // Pokazia sa aj dokumenty, ktoré už existujú.
      for (const dok of [dobra.id]) {
        const doc = new Dokument()
        doc.getMap('hlavicka').set('stitky', 5)
        doc.getMap('prilohy_info').set('x', 'y')
        doc.commit()
        posli(dok, doc.export({ mode: 'update' }))
      }
      await posun(3000)
      await zosynchronizovane(a, b)
      for (const z of [a, b]) {
        const p = rodinny(z)
        const poznamky = await pockaj(p.poznamky.hlavicky.pripravene())
        // Skúška skúšky: pokazené dokumenty sa do zoznamu naozaj dostali.
        expect(poznamky.length).toBeGreaterThan(3)
        expect(poznamky.find((x) => x.id === dobra.id)?.nazov).toBe('dobrá')
        for (const x of poznamky) {
          expect(typeof x.nazov).toBe('string')
          expect(typeof x.uryvok).toBe('string')
          expect(Array.isArray(x.stitky) && Array.isArray(x.prilohy)).toBe(true)
          expect(typeof (await pockaj(p.poznamky.text(x.id)))).toBe('string')
          const o = await pockaj(p.poznamky.otvor(x.id))
          await pockaj(o.zatvor())
        }
        expect(await pockaj(p.poznamky.text(dobra.id))).toBe('text')
        await pockaj(p.poznamky.kos.pripravene())
        for (const x of await pockaj(p.zoznamy.hlavicky.vsetky.pripravene())) {
          for (const y of await pockaj(p.zoznamy.polozky(x.id).pripravene())) expect(typeof y.nazov).toBe('string')
        }
        expect(await nazvy(p)).toContain('mlieko')
        for (const k of [p.poznamky.zosity, p.poznamky.stitky, p.zoznamy.kategorie, p.zoznamy.obchody]) {
          for (const x of await pockaj(k.vsetky.pripravene())) expect(typeof x.nazov).toBe('string')
        }
        await pockaj(p.zoznamy.pamat.pripravene())
        const [pripomienky, terminy] = [await pockaj(p.pripomienky.vsetky.pripravene()), await pockaj(p.terminy.vsetky.pripravene())]
        expect(pripomienky.length + terminy.length).toBeGreaterThan(4)
        for (const x of [...pripomienky, ...terminy]) expect(typeof x.nazov).toBe('string')
        for (const x of pripomienky) expect(typeof x.termin.datum === 'string' && Array.isArray(x.predstihy)).toBe(true)
        for (const x of terminy) expect(typeof x.do === 'string' && Array.isArray(x.vybavenia)).toBe(true)
        expect(doKalendara({ pripomienky, terminy }, { teraz: Date.now() })).toContain('SUMMARY:kostým')
        const plan = (await pockaj(z.jadro.upozornenia.plan.pripravene())).flatMap((u) => u.polozky.map((x) => x.zaznam.id))
        expect(plan).toEqual(expect.arrayContaining([kostym, stk]))
        expect(await pockaj(z.jadro.hladanie.hladaj('kostym'))).toMatchObject([{ druh: 'pripomienka', id: kostym }])
        for (const c of z.jadro.rodina.clenovia.hodnota()) expect(typeof c.meno).toBe('string')
        expect(z.jadro.rodina.clenovia.hodnota()).toHaveLength(2)
        expect((await rozbalZip(await pockaj(z.jadro.zaloha.exportuj()))).length).toBeGreaterThan(2)
        expect(z.stavSync.stav).toBe('synchronizovane')
      }
      // Práca ide ďalej, aj po reštarte.
      await a.restart()
      await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'potom' }))
      await zosynchronizovane(a, b)
      await kym(async () => (await pockaj(rodinny(b).poznamky.hlavicky.pripravene())).some((x) => x.nazov === 'potom'), 'nová poznámka')
      expect(await stav(a, { priestor: r })).toEqual(await stav(b, { priestor: r }))
    })
  }

  test('hlboko vnorená a preplnená poznámka nezastaví ostatné', async () => {
    const { s, a, b, r } = await rodina({ b: 'dospely' })
    const kluc = b.jadro.zlozkaRodiny!.stav!.kluc(0, 0)!
    const zle: LoroDoc[] = []
    for (const hlbka of [200, 3000]) {
      const doc = new Dokument()
      doc.getMap('meta').set('druh', 'poznamka')
      doc.getMap('hlavicka').set('nazov', `hĺbka ${hlbka}`)
      let l = doc.getMap('telo').setContainer('children', new LoroList())
      for (let i = 0; i < hlbka; i++) l = l.insertContainer(0, new LoroMap()).setContainer('children', new LoroList())
      doc.commit()
      zle.push(doc)
    }
    const plny = new Dokument()
    plny.getMap('meta').set('druh', 'poznamka')
    const deti = plny.getMap('telo').setContainer('children', new LoroList())
    for (let i = 0; i < 60_000; i++) deti.push(i)
    plny.commit()
    zle.push(plny)
    for (const [i, doc] of zle.entries()) s.priestor(r).podvrhni(0, podvrhnuta(b, { priestor: r, dok: `0${i}`.repeat(16), okruh: 0, epocha: 0, kluc, text: doc.export({ mode: 'update' }) }))
    await posun(5000)
    const p = await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'dobrá', text: 'text' }))
    await zosynchronizovane(a, b)
    for (const z of [a, b]) {
      expect((await pockaj(rodinny(z).poznamky.hlavicky.pripravene())).map((x) => x.nazov)).toContain('dobrá')
      expect(await pockaj(rodinny(z).poznamky.text(p.id))).toBe('text')
      // Pokazená poznámka sa dá prečítať alebo zlyhá sama za seba; zmazať sa musí dať.
      for (const x of await pockaj(rodinny(z).poznamky.hlavicky.pripravene())) await pockaj(rodinny(z).poznamky.text(x.id)).catch(() => '')
    }
    expect(await pockaj(a.jadro.zaloha.exportuj())).toBeInstanceOf(Blob)
    for (const x of await pockaj(rodinny(a).poznamky.hlavicky.pripravene())) if (x.id !== p.id) await pockaj(rodinny(a).poznamky.zmaz(x.id))
    await zosynchronizovane(a, b)
    expect((await pockaj(rodinny(b).poznamky.hlavicky.pripravene())).map((x) => x.nazov)).toEqual(['dobrá'])
  })
})
