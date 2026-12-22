// SPDX-License-Identifier: MPL-2.0
//
// Telo poznámky (0001 §5 M2). Tvar určuje väzba editora loro-prosemirror:
//   uzol = LoroMap { nodeName, attributes: LoroMap, children: LoroList<LoroMap | LoroText> }
// Koreň `telo` je plochý zoznam blokov. Formát je TRVALÝ: nové druhy blokov sa smú len pridávať.

import { LoroDoc, LoroList, LoroMap, LoroText, type ContainerID } from 'loro-crdt'
import { normalizujNazov } from './pomocky'
import type { KamDoplnit } from './rozhranie'

export const KOREN_TELA = 'telo'

export type DruhBloku = 'odsek' | 'nadpis' | 'bod' | 'cislo' | 'uloha'

export interface UsekTextu {
  readonly insert: string
  readonly attributes?: Readonly<Record<string, unknown>>
}

export interface Blok {
  /** Môže byť aj druh, ktorý táto verzia nepozná. */
  readonly druh: string
  readonly vlastnosti: Readonly<Record<string, unknown>>
  readonly text: readonly UsekTextu[]
}

/** Musí byť nastavené pred prvým zápisom do tela, inak sa značky pri písaní rozširujú inak než v editore. */
export function nastavZnacky(doc: LoroDoc): void {
  doc.configTextStyle({ tucne: { expand: 'after' }, kurziva: { expand: 'after' } })
  doc.configDefaultTextStyle({ expand: 'after' })
}

function deti(uzol: LoroMap): LoroList | undefined {
  const d = uzol.get('children')
  return d instanceof LoroList ? d : undefined
}

function vlozBlok(zoznam: LoroList, kde: number, blok: Blok): LoroMap {
  const b = zoznam.insertContainer(kde, new LoroMap())
  b.set('nodeName', blok.druh)
  const v = b.ensureMergeableMap('attributes')
  for (const [k, h] of Object.entries(blok.vlastnosti)) v.set(k, h as never)
  const d = b.ensureMergeableList('children')
  if (blok.text.some((u) => u.insert !== '')) zapisText(d.insertContainer(0, new LoroText()), blok.text)
  return b
}

function zapisText(t: LoroText, useky: readonly UsekTextu[]): void {
  t.applyDelta(
    useky.filter((u) => u.insert !== '').map((u) => (u.attributes === undefined ? { insert: u.insert } : { insert: u.insert, attributes: { ...u.attributes } })) as never,
  )
}

/** Založí telo nového dokumentu. Vždy aspoň jeden odsek; editor telo nikdy nezakladá. */
export function zalozTelo(doc: LoroDoc, bloky: readonly Blok[]): LoroMap {
  const koren = doc.getMap(KOREN_TELA)
  koren.set('nodeName', KOREN_TELA)
  koren.ensureMergeableMap('attributes')
  const d = koren.ensureMergeableList('children')
  for (const b of bloky.length === 0 ? [ODSEK] : bloky) vlozBlok(d, d.length, b)
  return koren
}

const ODSEK: Blok = { druh: 'odsek', vlastnosti: {}, text: [] }

export function odsek(text: string): Blok {
  return { druh: 'odsek', vlastnosti: {}, text: text === '' ? [] : [{ insert: text }] }
}

/** Čistý text: každý riadok je odsek. */
export function blokyZTextu(text: string): Blok[] {
  return text.replace(/\r\n?/gu, '\n').split('\n').map(odsek)
}

function citajText(d: LoroList | undefined): UsekTextu[] {
  const v: UsekTextu[] = []
  if (d === undefined) return v
  for (const x of d.toArray()) {
    // Dve zariadenia, ktoré naraz začnú písať do prázdneho bloku, založia každé svoj text; ostanú oba.
    if (!(x instanceof LoroText)) continue
    for (const u of x.toDelta() as { insert?: string; attributes?: Record<string, unknown> }[]) {
      if (u.insert !== undefined) v.push(u.attributes === undefined ? { insert: u.insert } : { insert: u.insert, attributes: u.attributes })
    }
  }
  return v
}

export function blokyTela(doc: LoroDoc): Blok[] {
  const d = deti(doc.getMap(KOREN_TELA))
  if (d === undefined) return []
  const v: Blok[] = []
  for (const x of d.toArray()) {
    if (!(x instanceof LoroMap)) continue
    const a = x.get('attributes')
    v.push({
      druh: String(x.get('nodeName') ?? 'odsek'),
      vlastnosti: a instanceof LoroMap ? (a.toJSON() as Record<string, unknown>) : {},
      text: citajText(deti(x)),
    })
  }
  return v
}

const cistyText = (b: Blok): string => b.text.map((u) => u.insert).join('')

function predpona(b: Blok): string {
  const odsadenie = '  '.repeat(Math.max(0, Math.min(4, Number(b.vlastnosti['odsadenie'] ?? 0) || 0)))
  switch (b.druh) {
    case 'nadpis':
      return b.vlastnosti['uroven'] === 2 ? '## ' : '# '
    case 'bod':
      return `${odsadenie}- `
    case 'cislo':
      return `${odsadenie}1. `
    case 'uloha':
      return `${odsadenie}${b.vlastnosti['hotovo'] === true ? '- [x] ' : '- [ ] '}`
    default:
      return ''
  }
}

/** Text poznámky so značkami blokov, bez tučného a kurzívy (`Poznamky.text`). */
export function textBlokov(bloky: readonly Blok[]): string {
  return bloky.map((b) => predpona(b) + cistyText(b)).join('\n')
}

/** Markdown na export; aj s tučným textom a kurzívou. */
export function markdownBlokov(bloky: readonly Blok[]): string {
  const usek = (u: UsekTextu): string => {
    const znacka = `${u.attributes?.['tucne'] != null ? '**' : ''}${u.attributes?.['kurziva'] != null ? '*' : ''}`
    const jadro = u.insert.trim()
    if (znacka === '' || jadro === '') return u.insert
    const od = u.insert.indexOf(jadro)
    return u.insert.slice(0, od) + znacka + jadro + [...znacka].reverse().join('') + u.insert.slice(od + jadro.length)
  }
  return bloky.map((b) => predpona(b) + b.text.map(usek).join('')).join('\n')
}

/** Prvých asi 200 znakov na zoznam poznámok. */
export function uryvokBlokov(bloky: readonly Blok[]): string {
  let v = ''
  for (const b of bloky) {
    const t = cistyText(b).trim()
    if (t === '') continue
    v += (v === '' ? '' : '\n') + predpona(b).trimStart() + t
    if (v.length > 200) break
  }
  if (v.length <= 200) return v
  const rez = v.slice(0, 200)
  const medzera = Math.max(rez.lastIndexOf(' '), rez.lastIndexOf('\n'))
  return `${(medzera > 120 ? rez.slice(0, medzera) : rez).replace(/[\ud800-\udbff]$/u, '')}…`
}

/** Úryvok priamo z dokumentu; číta len začiatok, lebo sa volá pri každej zmene poznámky. */
export function uryvokTela(doc: LoroDoc): string {
  const d = deti(doc.getMap(KOREN_TELA))
  if (d === undefined) return ''
  const bloky: Blok[] = []
  let dlzka = 0
  for (let i = 0; i < d.length && dlzka <= 200 && i < 500; i++) {
    const x = d.get(i)
    if (!(x instanceof LoroMap)) continue
    const a = x.get('attributes')
    let text = ''
    for (const t of deti(x)?.toArray() ?? []) if (t instanceof LoroText && text.length <= 200) text += zaciatokTextu(t)
    dlzka += text.trim().length
    bloky.push({ druh: String(x.get('nodeName') ?? 'odsek'), vlastnosti: a instanceof LoroMap ? (a.toJSON() as Record<string, unknown>) : {}, text: [{ insert: text }] })
  }
  return uryvokBlokov(bloky)
}

function zaciatokTextu(t: LoroText): string {
  if (t.length <= 400) return t.toString()
  try {
    return t.slice(0, 400)
  } catch {
    return t.slice(0, 401) // hranica padla doprostred znaku mimo základnej roviny
  }
}

/** Bloky z Markdownu, ktorý píše `markdownBlokov` (bez rozoznávania tučného). Na dovoz súborov. */
export function blokyZMarkdownu(text: string): Blok[] {
  return text
    .replace(/\r\n?/gu, '\n')
    .split('\n')
    .map((r): Blok => {
      const m = /^( *)(?:(#{1,6}) |[-*+] \[([ xX])\] |([-*+]) |(\d+)[.)] )(.*)$/u.exec(r)
      if (m === null) return odsek(r)
      const odsadenie = Math.min(4, Math.floor(m[1]!.length / 2))
      const t = m[6]! === '' ? [] : [{ insert: m[6]! }]
      if (m[2] !== undefined) return { druh: 'nadpis', vlastnosti: { uroven: m[2].length === 1 ? 1 : 2 }, text: t }
      if (m[3] !== undefined) return { druh: 'uloha', vlastnosti: { odsadenie, hotovo: m[3] !== ' ' }, text: t }
      return { druh: m[4] !== undefined ? 'bod' : 'cislo', vlastnosti: { odsadenie }, text: t }
    })
}

/** Čo `doplnTelo` pridalo; Id kontajnerov platia aj po zatvorení a novom otvorení dokumentu. */
export interface Doplnene {
  readonly bloky: readonly ContainerID[]
  readonly vyplneny?: ContainerID
}

/** Doplní text do tela na zvolené miesto; každý riadok je odsek. Necommituje. */
export function doplnTelo(doc: LoroDoc, text: string, kam: KamDoplnit): Doplnene {
  const d = deti(doc.getMap(KOREN_TELA))
  if (d === undefined) throw new Error('Poznámka nemá telo')
  const nove = blokyZTextu(text)
  const bloky = blokyTela(doc)
  let kde = d.length
  if (kam === 'zaciatok') kde = 0
  else if (kam !== 'koniec') {
    const hladany = normalizujNazov(kam.podNadpis)
    const i = bloky.findIndex((b) => b.druh === 'nadpis' && normalizujNazov(cistyText(b)) === hladany)
    if (i < 0) {
      nove.unshift({ druh: 'nadpis', vlastnosti: { uroven: 1 }, text: kam.podNadpis === '' ? [] : [{ insert: kam.podNadpis }] })
    } else {
      const uroven = Number(bloky[i]!.vlastnosti['uroven'] ?? 1)
      const dalsi = bloky.findIndex((b, k) => k > i && b.druh === 'nadpis' && Number(b.vlastnosti['uroven'] ?? 1) <= uroven)
      kde = dalsi < 0 ? bloky.length : dalsi
    }
  }
  // Prázdny odsek tesne pred miestom (nová poznámka, koniec textu) sa vyplní, nenechá sa medzera.
  let vyplneny: LoroText | undefined
  const pred = kde > 0 ? d.get(kde - 1) : undefined
  if (kam !== 'zaciatok' && pred instanceof LoroMap && bloky[kde - 1]?.druh === 'odsek' && cistyText(bloky[kde - 1]!) === '' && nove[0]?.druh === 'odsek') {
    const vnutro = deti(pred)
    const prvy = nove.shift()!
    if (vnutro !== undefined && prvy.text.length > 0) {
      vyplneny = vnutro.insertContainer(vnutro.length, new LoroText())
      zapisText(vyplneny, prvy.text)
    }
  }
  const bloky_ = nove.map((b, i) => vlozBlok(d, kde + i, b).id)
  return vyplneny === undefined ? { bloky: bloky_ } : { bloky: bloky_, vyplneny: vyplneny.id }
}

/** Odstráni doplnené bloky, aj keď sa medzitým posunuli. Necommituje. */
export function odstranDoplnene(doc: LoroDoc, doplnene: Doplnene): void {
  const d = deti(doc.getMap(KOREN_TELA))
  if (d === undefined) return
  for (let i = d.length - 1; i >= 0; i--) {
    const x = d.get(i)
    if (x instanceof LoroMap && doplnene.bloky.includes(x.id)) d.delete(i, 1)
  }
  const v = doplnene.vyplneny === undefined ? undefined : doc.getContainerById(doplnene.vyplneny)
  if (v instanceof LoroText && !v.isDeleted() && v.length > 0) v.delete(0, v.length)
  if (d.length === 0) vlozBlok(d, 0, ODSEK)
}
