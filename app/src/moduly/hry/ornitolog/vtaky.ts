// SPDX-License-Identifier: MPL-2.0
// Zoznam druhov: kde a kedy sa dajú stretnúť a tvar obsahu. Id sú v zbierke objavov a po vydaní sa nemenia.

import type { Otazka } from '../objavy/kviz'

export const PROSTREDIA = ['zahrada', 'les', 'voda', 'pole', 'hory'] as const
export type Prostredie = (typeof PROSTREDIA)[number]
export const OBDOBIA = ['jar', 'leto', 'jesen', 'zima'] as const
export type Obdobie = (typeof OBDOBIA)[number]
/** Druh miesta v krajine; podľa neho sa vták správa. */
export type Miesto = 'zem' | 'konar' | 'kmen' | 'kmenDolu' | 'krmidlo' | 'hladina' | 'plytcina' | 'obloha' | 'skala' | 'drot' | 'hniezdo'

export type IdVtaka =
  | 'sykorka' | 'belasa' | 'vrabec' | 'drozd' | 'cervienka' | 'stehlik' | 'pinka' | 'straka'
  | 'sojka' | 'datel' | 'brhlik' | 'kukucka' | 'sova'
  | 'kacica' | 'labut' | 'volavka' | 'rybarik'
  | 'bocian' | 'lastovicka' | 'skovranok' | 'mysiak'
  | 'orol' | 'sokol' | 'vyr'

export interface Vtak {
  readonly id: IdVtaka
  readonly latin: string
  /** Dĺžka tela v centimetroch; z nej je veľkosť v krajine. */
  readonly cm: number
  /** Prvé prostredie je domovské: tam je v denníku. */
  readonly kde: readonly (readonly [Prostredie, ...Miesto[]])[]
  readonly kedy: readonly Obdobie[]
}
const STALE = OBDOBIA
const TEPLO: readonly Obdobie[] = ['jar', 'leto']

export const VTAKY: readonly Vtak[] = [
  { id: 'sykorka', latin: 'Parus major', cm: 14, kde: [['zahrada', 'krmidlo', 'konar'], ['les', 'konar']], kedy: STALE },
  { id: 'belasa', latin: 'Cyanistes caeruleus', cm: 12, kde: [['zahrada', 'krmidlo', 'konar'], ['les', 'konar']], kedy: STALE },
  { id: 'vrabec', latin: 'Passer domesticus', cm: 15, kde: [['zahrada', 'krmidlo', 'zem'], ['pole', 'zem']], kedy: STALE },
  { id: 'drozd', latin: 'Turdus merula', cm: 25, kde: [['zahrada', 'zem'], ['les', 'zem']], kedy: STALE },
  { id: 'cervienka', latin: 'Erithacus rubecula', cm: 14, kde: [['zahrada', 'zem', 'konar'], ['les', 'zem']], kedy: STALE },
  { id: 'stehlik', latin: 'Carduelis carduelis', cm: 13, kde: [['zahrada', 'krmidlo', 'konar'], ['pole', 'drot', 'zem']], kedy: STALE },
  { id: 'pinka', latin: 'Fringilla coelebs', cm: 15, kde: [['zahrada', 'zem', 'konar'], ['les', 'konar', 'zem']], kedy: STALE },
  { id: 'straka', latin: 'Pica pica', cm: 46, kde: [['zahrada', 'zem'], ['pole', 'zem']], kedy: STALE },
  { id: 'sojka', latin: 'Garrulus glandarius', cm: 34, kde: [['les', 'konar', 'zem']], kedy: STALE },
  { id: 'datel', latin: 'Dendrocopos major', cm: 23, kde: [['les', 'kmen']], kedy: STALE },
  { id: 'brhlik', latin: 'Sitta europaea', cm: 14, kde: [['les', 'kmenDolu']], kedy: STALE },
  { id: 'kukucka', latin: 'Cuculus canorus', cm: 33, kde: [['les', 'konar'], ['pole', 'drot']], kedy: TEPLO },
  { id: 'sova', latin: 'Strix aluco', cm: 39, kde: [['les', 'konar']], kedy: STALE },
  { id: 'kacica', latin: 'Anas platyrhynchos', cm: 56, kde: [['voda', 'hladina']], kedy: STALE },
  { id: 'labut', latin: 'Cygnus olor', cm: 150, kde: [['voda', 'hladina']], kedy: STALE },
  { id: 'volavka', latin: 'Ardea cinerea', cm: 92, kde: [['voda', 'plytcina']], kedy: STALE },
  { id: 'rybarik', latin: 'Alcedo atthis', cm: 17, kde: [['voda', 'konar']], kedy: STALE },
  { id: 'bocian', latin: 'Ciconia ciconia', cm: 102, kde: [['pole', 'hniezdo', 'obloha']], kedy: TEPLO },
  { id: 'lastovicka', latin: 'Hirundo rustica', cm: 18, kde: [['pole', 'drot', 'obloha'], ['voda', 'obloha']], kedy: TEPLO },
  { id: 'skovranok', latin: 'Alauda arvensis', cm: 18, kde: [['pole', 'zem', 'obloha']], kedy: ['jar', 'leto', 'jesen'] },
  { id: 'mysiak', latin: 'Buteo buteo', cm: 54, kde: [['pole', 'obloha'], ['hory', 'obloha', 'konar']], kedy: STALE },
  { id: 'orol', latin: 'Aquila chrysaetos', cm: 84, kde: [['hory', 'skala', 'obloha']], kedy: STALE },
  { id: 'sokol', latin: 'Falco peregrinus', cm: 44, kde: [['hory', 'skala', 'obloha']], kedy: STALE },
  { id: 'vyr', latin: 'Bubo bubo', cm: 67, kde: [['hory', 'skala']], kedy: STALE },
]
export const vtakId = (id: string | undefined): Vtak | undefined => VTAKY.find((v) => v.id === id)
export const domov = (v: Vtak): Prostredie => v.kde[0]![0]
/** Kto sa dá v tomto prostredí a období stretnúť. */
export const ktoJeTu = (p: Prostredie, o: Obdobie): readonly Vtak[] => VTAKY.filter((v) => v.kedy.includes(o) && v.kde.some(([x]) => x === p))

/** Ročné obdobie podľa mesiaca: počítajú sa celé mesiace, ako v predpovedi počasia. */
export const obdobieDna = (d: Date): Obdobie => OBDOBIA[Math.floor(((d.getMonth() + 10) % 12) / 3)]!

/** Zobáky a nohy, z ktorých sa skladá vták na mieru. */
export const ZOBAKY_ULOHY = ['dyka', 'dlato', 'plochy', 'hak', 'kuzel', 'kratky'] as const
export const NOHY_ULOHY = ['brod', 'splh', 'plav', 'pazur', 'konar', 'mala'] as const
export type ZobakUlohy = (typeof ZOBAKY_ULOHY)[number]
export type NohyUlohy = (typeof NOHY_ULOHY)[number]
export interface Uloha {
  readonly id: IdVtaka
  readonly kde: Prostredie
  readonly zobak: ZobakUlohy
  readonly nohy: NohyUlohy
}
export const ULOHY: readonly Uloha[] = [
  { id: 'volavka', kde: 'voda', zobak: 'dyka', nohy: 'brod' },
  { id: 'datel', kde: 'les', zobak: 'dlato', nohy: 'splh' },
  { id: 'kacica', kde: 'voda', zobak: 'plochy', nohy: 'plav' },
  { id: 'orol', kde: 'hory', zobak: 'hak', nohy: 'pazur' },
  { id: 'vrabec', kde: 'zahrada', zobak: 'kuzel', nohy: 'konar' },
  { id: 'lastovicka', kde: 'pole', zobak: 'kratky', nohy: 'mala' },
]

export interface TextVtaka {
  readonly nazov: string
  /** Druhé meno, pod ktorým ho ľudia poznajú. */
  readonly aj?: string
  readonly znaky: string
  readonly potrava: string
  readonly kedy: string
  readonly pravda: string
}
export interface ObsahOrnitologa {
  readonly vtaky: Readonly<Record<IdVtaka, TextVtaka>>
  /** Čo má vták na mieru vedieť a prečo to funguje. */
  readonly ulohy: Readonly<Partial<Record<IdVtaka, { readonly zadanie: string; readonly preco: string }>>>
  readonly zobaky: Readonly<Record<ZobakUlohy, { readonly nazov: string; readonly preco: string }>>
  readonly nohy: Readonly<Record<NohyUlohy, { readonly nazov: string; readonly preco: string }>>
  readonly hlasy: Readonly<Partial<Record<IdVtaka, string>>>
  readonly pomoc: readonly { readonly id: string; readonly nadpis: string; readonly text: string }[]
  readonly kviz: readonly Otazka[]
}
