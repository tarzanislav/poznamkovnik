// SPDX-License-Identifier: MPL-2.0
import { LoroDoc, LoroList, LoroMap, LoroText } from 'loro-crdt'
import { describe, expect, test } from 'vitest'
import { blokyTela, blokyZMarkdownu, blokyZTextu, doplnTelo, markdownBlokov, nastavZnacky, odstranDoplnene, textBlokov, uryvokBlokov, zalozTelo } from '../src/telo'

function dokument(markdown: string): LoroDoc {
  const d = new LoroDoc()
  nastavZnacky(d)
  zalozTelo(d, blokyZMarkdownu(markdown))
  d.commit()
  return d
}
const text = (d: LoroDoc): string => textBlokov(blokyTela(d))

describe('telo poznámky', () => {
  test('tvar je presne ten, ktorý číta väzba editora', () => {
    const d = dokument('# Program\nodsek\n  - bod\n1. prvé\n- [ ] nie\n- [x] áno\n')
    expect(d.toJSON()).toEqual({
      telo: {
        nodeName: 'telo',
        attributes: {},
        children: [
          { nodeName: 'nadpis', attributes: { uroven: 1 }, children: ['Program'] },
          { nodeName: 'odsek', attributes: {}, children: ['odsek'] },
          { nodeName: 'bod', attributes: { odsadenie: 1 }, children: ['bod'] },
          { nodeName: 'cislo', attributes: { odsadenie: 0 }, children: ['prvé'] },
          { nodeName: 'uloha', attributes: { odsadenie: 0, hotovo: false }, children: ['nie'] },
          { nodeName: 'uloha', attributes: { odsadenie: 0, hotovo: true }, children: ['áno'] },
          { nodeName: 'odsek', attributes: {}, children: [] },
        ],
      },
    })
    const deti = d.getMap('telo').get('children') as LoroList
    const blok = deti.get(0) as LoroMap
    expect(deti).toBeInstanceOf(LoroList)
    expect(blok.get('attributes')).toBeInstanceOf(LoroMap)
    expect((blok.get('children') as LoroList).get(0)).toBeInstanceOf(LoroText)
    // Väzba číta kontajnery cez getOrCreateContainer; nesmie jej vzniknúť druhý, prázdny.
    expect((d.getMap('telo').getOrCreateContainer('children', new LoroList()) as LoroList).id).toBe(deti.id)
    // Väzba po cudzej zmene hľadá rodičov až po koreň.
    expect((blok.get('children') as LoroList).parent()?.id).toBe(blok.id)
    expect(deti.parent()?.id).toBe(d.getMap('telo').id)
  })

  test('čistý text: každý riadok odsek; prázdny text jeden prázdny odsek', () => {
    const d = new LoroDoc()
    zalozTelo(d, blokyZTextu('- [ ] nechaj\r\n\r\ntak'))
    expect(blokyTela(d).map((b) => b.druh)).toEqual(['odsek', 'odsek', 'odsek'])
    expect(text(d)).toBe('- [ ] nechaj\n\ntak')
    const e = new LoroDoc()
    zalozTelo(e, blokyZTextu(''))
    expect(e.toJSON().telo.children).toEqual([{ nodeName: 'odsek', attributes: {}, children: [] }])
  })

  test('dva texty v jednom bloku a neznámy blok sa čítajú, nič nezmizne', () => {
    const a = dokument('')
    const b = new LoroDoc()
    b.import(a.export({ mode: 'snapshot' }))
    for (const [d, t] of [[a, 'od A '], [b, 'od B ']] as const) {
      const blok = (d.getMap('telo').get('children') as LoroList).get(0) as LoroMap
      ;(blok.get('children') as LoroList).insertContainer(0, new LoroText()).insert(0, t)
      d.commit()
    }
    a.import(b.export({ mode: 'update' }))
    b.import(a.export({ mode: 'update' }))
    expect(text(a)).toBe(text(b))
    expect(text(a)).toContain('od A')
    expect(text(a)).toContain('od B')
    const blok = (a.getMap('telo').get('children') as LoroList).get(0) as LoroMap
    blok.set('nodeName', 'tabulka')
    expect(blokyTela(a)[0]!.druh).toBe('tabulka')
    expect(text(a)).toContain('od A')
  })

  test('dopln: koniec, začiatok, pod nadpis, chýbajúci nadpis; vrátenie', () => {
    const d = dokument('# Nákup\nchlieb\n## Doma\nmlieko\n# Iné\nx')
    const povodny = text(d)
    const zrus = doplnTelo(d, 'a\nb', { podNadpis: 'nakup' })
    expect(text(d)).toBe('# Nákup\nchlieb\n## Doma\nmlieko\na\nb\n# Iné\nx')
    odstranDoplnene(d, zrus)
    expect(text(d)).toBe(povodny)
    const z2 = doplnTelo(d, 'c', { podNadpis: 'Nový' })
    expect(text(d)).toBe(`${povodny}\n# Nový\nc`)
    odstranDoplnene(d, z2)
    doplnTelo(d, 'prvý', 'zaciatok')
    doplnTelo(d, 'posledný', 'koniec')
    expect(text(d)).toBe(`prvý\n${povodny}\nposledný`)
    const e = dokument('')
    const z3 = doplnTelo(e, 'x\ny', 'koniec')
    expect(text(e)).toBe('x\ny')
    odstranDoplnene(e, z3)
    expect(text(e)).toBe('')
    expect(blokyTela(e)).toHaveLength(1)
  })

  test('export Markdownu s tučným a kurzívou; úryvok', () => {
    const d = dokument('ahoj svet')
    const t = ((d.getMap('telo').get('children') as LoroList).get(0) as LoroMap).get('children') as LoroList
    ;(t.get(0) as LoroText).mark({ start: 0, end: 5 }, 'tucne', {})
    ;(t.get(0) as LoroText).mark({ start: 5, end: 9 }, 'kurziva', {})
    d.commit()
    expect(markdownBlokov(blokyTela(d))).toBe('**ahoj** *svet*')
    expect(text(d)).toBe('ahoj svet')
    expect(uryvokBlokov(blokyZMarkdownu('# A\n\n- [x] b'))).toBe('# A\n- [x] b')
    expect(uryvokBlokov(blokyZTextu('slovo '.repeat(100))).length).toBeLessThanOrEqual(201)
  })
})
