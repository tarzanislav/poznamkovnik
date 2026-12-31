// SPDX-License-Identifier: MPL-2.0
import type { Node } from 'prosemirror-model'
import { EditorState, TextSelection, type Command } from 'prosemirror-state'
import { describe, expect, it } from 'vitest'
import { novyRiadok, odsad, pridajNaKoniec, prepniBlok, prepniHotovo, zrusZnacku } from '../src/moduly/poznamky/editor/prikazy'
import { poznaTelo, schema } from '../src/moduly/poznamky/editor/schema'
import { blokyZHtml, blokyZTextu, ocistiText, rez } from '../src/moduly/poznamky/editor/vkladanie'

const popis = (bloky: readonly Node[]) =>
  bloky.map((b) => {
    const o = b.attrs.odsadenie ? '>'.repeat(b.attrs.odsadenie) : ''
    const druh = b.type.name === 'uloha' ? (b.attrs.hotovo ? 'x' : 'o') : b.type.name === 'nadpis' ? `h${b.attrs.uroven}` : b.type.name === 'odsek' ? 'p' : b.type.name[0]
    let text = ''
    b.forEach((t) => {
      const m = t.marks.map((z) => z.type.name[0]).join('')
      text += m ? `<${m}:${t.text}>` : t.text
    })
    return `${o}${druh} ${text}`.trim()
  })

// Malý strom prvkov namiesto prehliadača: rovnaké vlastnosti, aké číta čistenie.
type Falosny = { nodeType: number; nodeValue?: string; tagName?: string; childNodes: Falosny[]; parentElement?: Falosny; getAttribute: (k: string) => string | null; hasAttribute: (k: string) => boolean }
const h = (meno: string, vlastnosti: Record<string, string> = {}, ...deti: (Falosny | string)[]): Falosny => {
  const p: Falosny = { nodeType: 1, tagName: meno.toUpperCase(), childNodes: [], getAttribute: (k) => vlastnosti[k] ?? null, hasAttribute: (k) => k in vlastnosti }
  p.childNodes = deti.map((d) => (typeof d === 'string' ? { nodeType: 3, nodeValue: d, childNodes: [], getAttribute: () => null, hasAttribute: () => false } : Object.assign(d, { parentElement: p })))
  return p
}
const zHtml = (...deti: (Falosny | string)[]) => popis(blokyZHtml(h('body', {}, ...deti) as never))

describe('vkladanie HTML', () => {
  it('ponechá len nadpisy, zoznamy, tučné a kurzívu', () => {
    expect(
      zHtml(
        h('h1', {}, 'Výlet'),
        h('p', {}, 'Zobrať ', h('strong', {}, 'spacák'), ' a ', h('em', {}, 'baterku')),
        h('ul', {}, '\n  ', h('li', {}, h('p', {}, 'jeden')), h('li', {}, 'dva', h('ol', {}, h('li', {}, 'vnútri')))),
      ),
    ).toEqual(['h1 Výlet', 'p Zobrať <t:spacák> a <k:baterku>', 'b jeden', 'b dva', '>c vnútri'])
  })
  it('zahodí skripty, štýly, rámy a obrázky, z odkazu nechá text', () => {
    expect(
      zHtml(
        h('script', {}, 'alert(1)'), h('style', {}, 'p{}'), h('iframe', { src: 'javascript:alert(1)' }), h('svg', { onload: 'x' }, h('a', {}, 'x')),
        h('p', { onclick: 'zlo()' }, 'Text', h('img', { src: 'x', onerror: 'zlo()' }), h('a', { href: 'javascript:zlo()' }, ' s odkazom')),
      ),
    ).toEqual(['p Text s odkazom'])
  })
  it('obal z dokumentov Google nespraví všetko tučným', () => {
    expect(zHtml(h('b', { style: 'font-weight:normal;' }, h('p', {}, 'obyčajný')))).toEqual(['p obyčajný'])
  })
  it('zaškrtávacie zoznamy a vlastné riadky', () => {
    expect(
      zHtml(h('ul', {}, h('li', {}, h('input', { type: 'checkbox', checked: '' }), ' hotové'), h('li', { 'aria-checked': 'false' }, 'čaká')), h('div', { class: 'uloha', 'data-o': '1', 'data-hotovo': 'true' }, 'z poznámky')),
    ).toEqual(['x hotové', 'o čaká', '>x z poznámky'])
  })
  it('tabuľka a zalomenia', () => {
    expect(zHtml(h('table', {}, h('tr', {}, h('td', {}, 'a'), h('td', {}, 'b')), h('tr', {}, h('td', {}, 'c'))), h('p', {}, 'x', h('br'), 'y'))).toEqual(['p a b', 'p c', 'p x', 'p y'])
  })
  it('skrytý smer textu a riadiace znaky zmiznú', () => {
    expect(ocistiText('a\u202eb\u200b\u0000c\u00a0d')).toBe('abc d')
  })
  it('extrémne vnorenie nezhodí aplikáciu', () => {
    let p = h('p', {}, 'dno')
    for (let i = 0; i < 5000; i++) p = h('div', {}, p)
    expect(() => blokyZHtml(h('body', {}, p) as never)).not.toThrow()
  })
})

describe('vkladanie textu', () => {
  it('zo značiek vzniknú bloky', () => {
    expect(popis(blokyZTextu('# Výlet\n- spacák\n  - malý\n1. prvé\n- [x] hotové\n☐ čaká\nbežný'))).toEqual(['h1 Výlet', 'b spacák', '>b malý', 'c prvé', 'x hotové', 'o čaká', 'p bežný'])
  })
  it('jeden odsek sa vlepí do riadka, odrážka nie', () => {
    expect(rez(blokyZTextu('slovo')).openStart).toBe(1)
    expect(rez(blokyZTextu('- slovo')).openStart).toBe(0)
  })
})

describe('príkazy', () => {
  const uloha = (text: string, a = {}) => schema.nodes.uloha!.create(a, text ? schema.text(text) : [])
  const odsek = (text: string) => schema.nodes.odsek!.create(null, text ? schema.text(text) : [])
  /** Kurzor na danom mieste textu daného bloku. */
  const stav = (bloky: Node[], blok: number, miesto: number) => {
    const doc = schema.nodes.telo!.create(null, bloky)
    let kde = 1
    for (let i = 0; i < blok; i++) kde += doc.child(i).nodeSize
    return EditorState.create({ doc, selection: TextSelection.create(doc, kde + miesto) })
  }
  const sprav = (s: EditorState, ...prikazy: Command[]) => {
    for (const p of prikazy) p(s, (tr) => (s = s.apply(tr)))
    return popis(s.doc.children)
  }
  it('Enter v zozname pokračuje, v prázdnej odrážke zoznam končí', () => {
    expect(sprav(stav([uloha('mlieko', { hotovo: true })], 0, 6), novyRiadok)).toEqual(['x mlieko', 'o'])
    expect(sprav(stav([uloha('mlieko')], 0, 6), novyRiadok, novyRiadok)).toEqual(['o mlieko', 'p'])
    expect(stav([uloha('')], 0, 0).doc.child(0).type.name).toBe('uloha')
    expect(sprav(stav([uloha('a', { odsadenie: 1 }), uloha('', { odsadenie: 1 })], 1, 0), novyRiadok)).toEqual(['>o a', 'o'])
  })
  it('Enter na začiatku úlohy neprenesie zaškrtnutie', () => {
    expect(sprav(stav([uloha('mlieko', { hotovo: true })], 0, 0), novyRiadok)).toEqual(['o', 'x mlieko'])
  })
  it('Enter za nadpisom začne obyčajný text', () => {
    const nadpis = schema.nodes.nadpis!.create({ uroven: 1 }, schema.text('Výlet'))
    expect(sprav(stav([nadpis], 0, 5), novyRiadok)).toEqual(['h1 Výlet', 'p'])
  })
  it('Backspace na začiatku najprv zruší značku', () => {
    expect(sprav(stav([uloha('a', { odsadenie: 1 })], 0, 0), zrusZnacku)).toEqual(['o a'])
    const s = stav([odsek('a')], 0, 0)
    expect(zrusZnacku(s)).toBe(false)
  })
  it('prepnutie druhu, odsadenie a hotovo', () => {
    expect(sprav(stav([odsek('a')], 0, 1), prepniBlok('bod'), odsad(1), odsad(1), odsad(-1))).toEqual(['>b a'])
    expect(sprav(stav([odsek('a')], 0, 1), prepniBlok('bod'), prepniBlok('bod'))).toEqual(['p a'])
    expect(sprav(stav([uloha('a')], 0, 1), prepniHotovo)).toEqual(['x a'])
    expect(odsad(1)(stav([odsek('a')], 0, 0))).toBe(false)
  })
  it('pole Pridať: ďalší riadok na koniec, v zozname ďalšia položka, prázdny riadok sa len vyplní', () => {
    expect(sprav(stav([odsek('a')], 0, 0), pridajNaKoniec('  nový\n riadok '))).toEqual(['p a', 'p nový riadok'])
    expect(sprav(stav([odsek('')], 0, 0), pridajNaKoniec('prvý'))).toEqual(['p prvý'])
    expect(sprav(stav([uloha('a', { hotovo: true, odsadenie: 1 })], 0, 0), pridajNaKoniec('b'))).toEqual(['>x a', '>o b'])
    expect(sprav(stav([schema.nodes.nadpis!.create({ uroven: 1 }, schema.text('N'))], 0, 0), pridajNaKoniec('b'))).toEqual(['h1 N', 'p b'])
    // Kurzor ostane, kde bol, aj keď človek práve píše inde.
    let s = stav([odsek('abc'), odsek('d')], 0, 2)
    pridajNaKoniec('e')(s, (tr) => (s = s.apply(tr)))
    expect(s.selection.from).toBe(3)
  })
})

describe('telo z inej verzie', () => {
  const telo = (...bloky: string[]) => ({ nodeName: 'telo', attributes: {}, children: bloky.map((nodeName) => ({ nodeName, attributes: {}, children: ['text'] })) })
  it('pozná svoje bloky', () => expect(poznaTelo(telo('odsek', 'nadpis', 'bod', 'cislo', 'uloha'), ['tucne', 'kurziva'])).toBe(true))
  it('neznámy blok, formát alebo vnorený obsah znamená len čítanie', () => {
    expect(poznaTelo(telo('odsek', 'obrazok'), [])).toBe(false)
    expect(poznaTelo(telo('odsek'), ['farba'])).toBe(false)
    expect(poznaTelo(telo('toString'), [])).toBe(false)
    expect(poznaTelo({ nodeName: 'telo', children: [{ nodeName: 'bod', children: [{ nodeName: 'odsek' }] }] }, [])).toBe(false)
    expect(poznaTelo(undefined, [])).toBe(false)
  })
})
