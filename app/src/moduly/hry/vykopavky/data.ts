// SPDX-License-Identifier: MPL-2.0
// Obdobia a nálezy. Hranice období sú z platnej medzinárodnej stupnice (International Chronostratigraphic Chart 2026-06);
// v textoch sa zaokrúhľujú. Id sa po vydaní nemenia, sú v zbierke objavov.

import type { IdKostry } from './kosti'
import type { IdKrajiny } from './krajiny'
import type { IdNalezu } from './nalezy'

/** Textúra vrstvy vo vrstva.ts. */
export type Textura = 'hlina' | 'piesok' | 'lupok' | 'vapenec' | 'uhlie' | 'zula' | 'lava'
export type Era = 'zrod' | 'prahory' | 'starohory' | 'prvohory' | 'druhohory' | 'tretohory' | 'stvrtohory'
export interface Obdobie {
  readonly id: IdKrajiny
  readonly era: Era
  /** Začiatok a koniec v miliónoch rokov pred dneškom. */
  readonly od: number
  readonly po: number
  readonly textura: Textura
  /** Svetlá, základná a tmavá farba vrstvy. */
  readonly f: readonly [string, string, string]
}
/** Vek Zeme v miliónoch rokov. */
export const VEK_ZEME = 4567

/** Od povrchu do hĺbky. */
export const OBDOBIA: readonly Obdobie[] = [
  { id: 'kvarter', era: 'stvrtohory', od: 2.58, po: 0, textura: 'hlina', f: ['#b98d5e', '#936a42', '#62432a'] },
  { id: 'neogen', era: 'tretohory', od: 23.04, po: 2.58, textura: 'piesok', f: ['#f2cf7e', '#dcae55', '#a97a34'] },
  { id: 'paleogen', era: 'tretohory', od: 66, po: 23.04, textura: 'lupok', f: ['#e6a860', '#c98743', '#8c5828'] },
  { id: 'krieda', era: 'druhohory', od: 143.1, po: 66, textura: 'vapenec', f: ['#f3ecd2', '#dcd2ae', '#a89c78'] },
  { id: 'jura', era: 'druhohory', od: 201.4, po: 143.1, textura: 'vapenec', f: ['#a9c0cb', '#8099a8', '#55707f'] },
  { id: 'trias', era: 'druhohory', od: 251.902, po: 201.4, textura: 'piesok', f: ['#d98063', '#b85a41', '#7f3a2b'] },
  { id: 'perm', era: 'prvohory', od: 298.9, po: 251.902, textura: 'piesok', f: ['#eda267', '#cd7a41', '#8d4e28'] },
  { id: 'karbon', era: 'prvohory', od: 358.86, po: 298.9, textura: 'uhlie', f: ['#6c737c', '#464c55', '#24282f'] },
  { id: 'devon', era: 'prvohory', od: 419.62, po: 358.86, textura: 'piesok', f: ['#c49a6c', '#9d7349', '#694a2e'] },
  { id: 'silur', era: 'prvohory', od: 443.1, po: 419.62, textura: 'vapenec', f: ['#a8c7b8', '#7aa294', '#4c7468'] },
  { id: 'ordovik', era: 'prvohory', od: 486.85, po: 443.1, textura: 'lupok', f: ['#6fa5b0', '#4a7f8d', '#2c5664'] },
  { id: 'kambrium', era: 'prvohory', od: 538.8, po: 486.85, textura: 'lupok', f: ['#a8ac78', '#7f8453', '#545834'] },
  { id: 'proterozoikum', era: 'starohory', od: 2500, po: 538.8, textura: 'zula', f: ['#cf9a9c', '#a46d75', '#6b424c'] },
  { id: 'archaikum', era: 'prahory', od: 4031, po: 2500, textura: 'zula', f: ['#8f6f92', '#634868', '#3a2840'] },
  { id: 'hadaikum', era: 'zrod', od: VEK_ZEME, po: 4031, textura: 'lava', f: ['#6e3a2c', '#3f201c', '#1c0d0d'] },
]
export type IdObdobia = IdKrajiny
export const obdobie = (id: IdObdobia): Obdobie => OBDOBIA.find((o) => o.id === id)!

export interface Nalez {
  readonly id: IdNalezu
  readonly obdobie: IdObdobia
  /** Približný vek v miliónoch rokov; radí nálezy v múzeu. */
  readonly vek: number
  /** Aká časť jamy je pod tvrdou skalou, ktorú treba rozbiť kladivkom. */
  readonly skala: number
  /** Z jamy trčí kosť; ostatné nálezy kosti nemajú, trčí z nej len kameň. */
  readonly kost?: true
  /** Kostra, ktorá sa dá poskladať. */
  readonly kostra?: IdKostry
  /** Maľovaný obrázok samotného nálezu (hra-<meno>.webp); použije sa, až keď ho majú všetky. */
  readonly obrazok?: string
  /** Maľovaný obrázok živého tvora (hra-<meno>.webp). */
  readonly zivy?: string
}
/** Od najmladšieho; v jednej vrstve tak, ako sa ukazujú. */
export const NALEZY: readonly Nalez[] = [
  { id: 'nadoba', obdobie: 'kvarter', vek: 0.02, skala: 0.15, obrazok: 'nalez-nadoba' },
  { id: 'venusa', obdobie: 'kvarter', vek: 0.0228, skala: 0.1 },
  { id: 'mamut', obdobie: 'kvarter', vek: 0.04, skala: 0.2, kost: true, kostra: 'mamut', zivy: 'tvor-mamut' },
  { id: 'malba', obdobie: 'kvarter', vek: 0.0678, skala: 0.3 },
  { id: 'ganovce', obdobie: 'kvarter', vek: 0.105, skala: 0.7 },
  { id: 'sablozuby-tiger', obdobie: 'kvarter', vek: 0.5, skala: 0.2, kost: true, zivy: 'tvor-sablozuby-tiger' },
  { id: 'klin', obdobie: 'kvarter', vek: 1.6, skala: 0.3, obrazok: 'nalez-klin' },
  { id: 'laetoli', obdobie: 'neogen', vek: 3.6, skala: 0.5 },
  { id: 'zub-zraloka', obdobie: 'neogen', vek: 10, skala: 0.2 },
  { id: 'jantar', obdobie: 'paleogen', vek: 50, skala: 0.3, obrazok: 'nalez-jantar' },
  { id: 'tyranosaurus', obdobie: 'krieda', vek: 67, skala: 0.7, kost: true, kostra: 'tyranosaurus', zivy: 'tvor-tyranosaurus' },
  { id: 'triceratops', obdobie: 'krieda', vek: 67, skala: 0.7, kost: true, kostra: 'triceratops', zivy: 'tvor-triceratops' },
  { id: 'pteranodon', obdobie: 'krieda', vek: 85, skala: 0.5, kost: true, zivy: 'tvor-pteranodon' },
  { id: 'stegosaurus', obdobie: 'jura', vek: 150, skala: 0.7, kost: true, kostra: 'stegosaurus', zivy: 'tvor-stegosaurus' },
  { id: 'brachiosaurus', obdobie: 'jura', vek: 151, skala: 0.6, kost: true, zivy: 'tvor-brachiosaurus' },
  { id: 'amonit', obdobie: 'jura', vek: 180, skala: 0.8, obrazok: 'nalez-amonit' },
  { id: 'stopa', obdobie: 'trias', vek: 205, skala: 0.8, obrazok: 'nalez-stopa' },
  { id: 'plateosaurus', obdobie: 'trias', vek: 210, skala: 0.6, kost: true, zivy: 'tvor-plateosaurus' },
  { id: 'dimetrodon', obdobie: 'perm', vek: 290, skala: 0.7, kost: true, kostra: 'dimetrodon', zivy: 'tvor-dimetrodon' },
  { id: 'pravazka', obdobie: 'karbon', vek: 300, skala: 1 },
  { id: 'akantostega', obdobie: 'devon', vek: 360, skala: 0.8, kost: true, zivy: 'tvor-praobojzivelnik' },
  { id: 'pancierova-ryba', obdobie: 'devon', vek: 361, skala: 0.8, kost: true, zivy: 'tvor-pancierova-ryba' },
  { id: 'morsky-skorpion', obdobie: 'silur', vek: 425, skala: 0.9 },
  { id: 'ortoceras', obdobie: 'ordovik', vek: 455, skala: 0.9 },
  { id: 'trilobit', obdobie: 'kambrium', vek: 510, skala: 0.9, zivy: 'tvor-trilobit' },
  { id: 'dickinsonia', obdobie: 'proterozoikum', vek: 558, skala: 0.9 },
  { id: 'stromatolit', obdobie: 'archaikum', vek: 3480, skala: 1 },
]
export const nalezId = (id: string | undefined): Nalez | undefined => NALEZY.find((n) => n.id === id)
export const nalezyObdobia = (id: IdObdobia): readonly Nalez[] => NALEZY.filter((n) => n.obdobie === id)

/** Človek a jeho príbuzní: od kedy do kedy žili (milióny rokov) a výška v metroch pre kresbu. */
export const LUDIA = [
  { id: 'afarensis', od: 3.7, po: 3 },
  { id: 'habilis', od: 2.4, po: 1.4 },
  { id: 'erectus', od: 2, po: 0.11 },
  { id: 'neandertalec', od: 0.4, po: 0.04 },
  { id: 'sapiens', od: 0.3, po: 0 },
] as const
export type IdCloveka = (typeof LUDIA)[number]['id']
/** Čo sa kedy objavilo; na tom mieste cesty časom sa ukáže kartička. */
export const MILNIKY = [
  { id: 'stopy', vek: 3.6, nalez: 'laetoli' },
  { id: 'klin', vek: 1.75, nalez: 'klin' },
  { id: 'ohen', vek: 0.79, nalez: undefined },
  { id: 'malba', vek: 0.0678, nalez: 'malba' },
  { id: 'nadoba', vek: 0.02, nalez: 'nadoba' },
] as const

// ── obsah v jazyku človeka (obsah/objavy/obj-vykopavky-<jazyk>.json) ──
export interface ObsahVykopavok {
  readonly obdobia: Readonly<Record<IdObdobia, { readonly nazov: string; readonly kedy: string; readonly text: string }>>
  readonly nalezy: Readonly<Record<IdNalezu, { readonly nazov: string; readonly vek: string; readonly velkost: string; readonly kde: string; readonly fakt: string }>>
  readonly kostry: Readonly<Record<IdKostry, { readonly zije: string; readonly porovnanie: string }>>
  readonly ludia: Readonly<Record<IdCloveka, { readonly nazov: string; readonly latinsky: string; readonly kedy: string; readonly text: string }>>
  readonly milniky: Readonly<Record<(typeof MILNIKY)[number]['id'], { readonly nazov: string; readonly text: string }>>
  readonly slovensko: readonly { readonly id: string; readonly nazov: string; readonly text: string }[]
  readonly kviz: readonly { readonly id: string; readonly otazka: string; readonly moznosti: readonly string[]; readonly preco: string; readonly obrazok?: string }[]
}
