// SPDX-License-Identifier: MPL-2.0
// Druhy, kde a kedy ich v krajine stretneš, dvojice húb a úlohy so stromami. Slová k nim sú v obsah/objavy/obj-rastliny-<jazyk>.json.

import type { Otazka } from '../objavy/kviz'
import type { IdByliny } from './byliny'
import { type Cast, HUBY, type IdHuby } from './huby'
import { type Miesto, MIESTA, type Obdobie, OBDOBIA, STROMY_V } from './krajina'
import { type IdStromu, STROMY } from './stromy'
import type { Faza } from './zivot'

export const BYLINY_ID = ['snezienka', 'plucnik', 'prvosienka', 'pupava', 'sedmokraska', 'konvalinka', 'prhlava', 'margareta', 'mak', 'rumancek', 'datelina', 'skorocel'] as const satisfies readonly IdByliny[]
export type IdDruhu = IdByliny | IdStromu | IdHuby
export type Druh = 'bylina' | 'strom' | 'huba'
export const druhId = (id: IdDruhu): Druh => ((HUBY as readonly string[]).includes(id) ? 'huba' : (STROMY as readonly string[]).includes(id) ? 'strom' : 'bylina')
/** Herbár: najprv byliny podľa toho, ako v roku kvitnú, potom stromy. */
export const HERBAR: readonly (IdByliny | IdStromu)[] = [...BYLINY_ID, ...STROMY]
export const LATINSKY: Readonly<Record<IdDruhu, string>> = {
  snezienka: 'Galanthus nivalis', plucnik: 'Pulmonaria officinalis', prvosienka: 'Primula veris', pupava: 'Taraxacum officinale', sedmokraska: 'Bellis perennis', konvalinka: 'Convallaria majalis',
  prhlava: 'Urtica dioica', margareta: 'Leucanthemum vulgare', mak: 'Papaver rhoeas', rumancek: 'Matricaria chamomilla', datelina: 'Trifolium pratense', skorocel: 'Plantago lanceolata',
  dub: 'Quercus robur', buk: 'Fagus sylvatica', lipa: 'Tilia cordata', breza: 'Betula pendula', javor: 'Acer platanoides', pagastan: 'Aesculus hippocastanum', smrek: 'Picea abies', borovica: 'Pinus sylvestris',
  hrib: 'Boletus edulis', kozak: 'Leccinum scabrum', kuriatko: 'Cantharellus cibarius', bedla: 'Macrolepiota procera', peciarka: 'Agaricus campestris', plavka: 'Russula', cervena: 'Amanita muscaria', zelena: 'Amanita phalloides', podhrib: 'Tylopilus felleus', prachnovec: 'Fomes fomentarius',
}
/** Značka „jedovatá“ na lístku. Zelená muchotrávka má navyše vlastnú vetu. */
export const JEDOVATE: readonly IdDruhu[] = ['konvalinka', 'snezienka', 'mak', 'pagastan', 'cervena', 'zelena']

// ── Kde čo rastie ──
interface Zaznam { readonly id: IdDruhu; readonly pod?: 'listie' | 'sneh' }
const l = (...id: IdDruhu[]): Zaznam[] => id.map((x) => ({ id: x }))
const pod = (co: 'listie' | 'sneh', ...id: IdDruhu[]): Zaznam[] => id.map((x) => ({ id: x, pod: co }))
const RASTIE: Readonly<Record<Miesto, Readonly<Record<Obdobie, readonly Zaznam[]>>>> = {
  luka: { jar: l('pupava', 'prvosienka', 'sedmokraska', 'breza'), leto: l('mak', 'margareta', 'datelina', 'skorocel', 'lipa'), jesen: [...l('bedla', 'breza'), ...pod('listie', 'peciarka'), ...l('lipa')], zima: l('breza', 'lipa') },
  les: { jar: [...l('konvalinka', 'buk'), ...pod('listie', 'plucnik'), ...l('dub')], leto: [...l('kuriatko', 'plavka'), ...pod('listie', 'hrib'), ...l('dub', 'buk')], jesen: [...l('cervena'), ...pod('listie', 'zelena', 'podhrib'), ...l('buk', 'dub')], zima: l('prachnovec', 'buk', 'dub') },
  potok: { jar: l('snezienka', 'prhlava', 'javor', 'breza'), leto: l('prhlava', 'skorocel', 'javor'), jesen: [...l('cervena'), ...pod('listie', 'kozak'), ...l('breza', 'javor')], zima: [...pod('sneh', 'snezienka'), ...l('javor', 'breza')] },
  hory: { jar: l('smrek', 'borovica', 'pupava'), leto: [...l('margareta', 'kuriatko', 'datelina'), ...pod('listie', 'hrib'), ...l('smrek')], jesen: [...l('cervena'), ...pod('listie', 'podhrib'), ...l('borovica', 'smrek')], zima: l('smrek', 'borovica') },
  zahrada: { jar: l('sedmokraska', 'pupava', 'pagastan'), leto: l('rumancek', 'prhlava', 'skorocel', 'lipa'), jesen: [...pod('listie', 'peciarka'), ...l('pagastan', 'lipa')], zima: [...pod('sneh', 'snezienka'), ...l('pagastan', 'lipa')] },
}
export interface Nalez extends Zaznam {
  readonly druh: Druh
  /** Stred pri zemi v podieloch krajiny a výška v podiele obrazovky. */
  readonly x: number
  readonly y: number
  readonly h: number
}
/** Miesta v tráve, odpredu dozadu striedavo; v potoku mimo vody. */
const MIESTA_V: Readonly<Record<Miesto, readonly (readonly [number, number])[]>> = {
  luka: [[0.43, 0.9], [0.66, 0.77], [0.28, 0.79], [0.88, 0.9]],
  les: [[0.5, 0.88], [0.31, 0.8], [0.69, 0.84], [0.9, 0.93]],
  potok: [[0.22, 0.86], [0.78, 0.84], [0.33, 0.72]],
  hory: [[0.48, 0.88], [0.27, 0.8], [0.68, 0.8], [0.9, 0.92]],
  zahrada: [[0.45, 0.89], [0.24, 0.8], [0.7, 0.84]],
}
export function nalezy(m: Miesto, o: Obdobie): readonly Nalez[] {
  let i = 0
  return RASTIE[m][o].map((z): Nalez => {
    const druh = druhId(z.id)
    if (druh === 'strom') {
      const s = STROMY_V[m].find((x) => x.id === z.id && !x.vzadu)!
      return { ...z, druh, x: s.x, y: s.y, h: s.h }
    }
    // Práchnovec rastie na kmeni buka.
    if (z.id === 'prachnovec') return { ...z, druh, x: 0.172, y: 0.5, h: 0.2 }
    const [x, y] = MIESTA_V[m][i++]!
    return { ...z, druh, x, y, h: 0.17 + (y - 0.7) * (druh === 'huba' ? 0.72 : 0.95) + (druh === 'huba' ? 0.05 : 0.08) }
  })
}
export const KDE = (id: IdDruhu): readonly { readonly m: Miesto; readonly o: Obdobie }[] => MIESTA.flatMap((m) => OBDOBIA.filter((o) => RASTIE[m][o].some((z) => z.id === id)).map((o) => ({ m, o })))
/** Meno v zbierke objavov: druh sám a nález v konkrétnej krajine. Po vydaní sa nemenia. */
export const zaznamNalezu = (m: Miesto, o: Obdobie, id: IdDruhu): string => `${m}-${o}-${id}`

// ── Huby, ktoré sa pletú: na druhej treba ťuknúť na znaky, ktoré prvá nemá ──
export const DVOJICE = [
  { id: 'plavka-zelena', a: 'plavka', b: 'zelena', rozdiel: ['prsten', 'posva'] },
  { id: 'peciarka-zelena', a: 'peciarka', b: 'zelena', rozdiel: ['lupene', 'posva'] },
  { id: 'hrib-podhrib', a: 'hrib', b: 'podhrib', rozdiel: ['hlubik', 'rurky'] },
] as const satisfies readonly { id: string; a: IdHuby; b: IdHuby; rozdiel: readonly Cast[] }[]
export type IdDvojice = (typeof DVOJICE)[number]['id']

// ── Obsah v jednom jazyku ──
export interface Popis {
  readonly nazov: string
  /** Podľa čoho ho spoznáš. */
  readonly znak: string
  /** Kedy kvitne; pri hubách kedy a kde rastie. */
  readonly kedy: string
  /** Čo na ňom prekvapí. */
  readonly preco: string
  /** Slovo na červenej značke v správnom rode; majú ho práve druhy z JEDOVATE. */
  readonly jed?: string
}
export interface ObsahRastlin {
  readonly druhy: Readonly<Record<IdDruhu, Popis>>
  readonly casti: Readonly<Record<Cast, { readonly nazov: string; readonly fakt: string }>>
  readonly dvojice: Readonly<Record<IdDvojice, Readonly<Partial<Record<Cast, string>>>>>
  readonly zivot: Readonly<Record<Faza, { readonly uloha: string; readonly fakt: string }>>
  readonly kviz: readonly Otazka[]
}
