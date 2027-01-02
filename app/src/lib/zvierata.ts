// SPDX-License-Identifier: MPL-2.0
//
// Zvieratká členov rodiny. Id sú natrvalo (docs/nemenne-hodnoty.md), ukladá sa len ono. O tom, čo sa pri ktorom ukáže,
// rozhoduje len tento súbor: obrázok `clen-<id>.webp`, kým nie je, podobný symbol, inak nič a človek má svoje písmeno.

export const ZVIERATA = ['liska', 'medved', 'sova', 'zajac', 'jelen', 'macka', 'pes', 'ovecka', 'zabka', 'jezko', 'tucniak', 'drak', 'lev', 'tiger', 'panda', 'koala', 'jednorozec', 'konik', 'korytnacka', 'delfin', 'veverica', 'vcielka', 'dinosaurus', 'robot'] as const
export type Zviera = (typeof ZVIERATA)[number]

const obrazky = import.meta.glob<string>('../obrazky/clen-*.webp', { eager: true, query: '?url', import: 'default' })
const symboly = import.meta.glob<string>('../obrazky/symbol-{liska,medved,sova,zajac,macka,pes,jezko,tucniak,dinosaurus}.webp', { eager: true, query: '?url', import: 'default' })

/** Adresa obrázka; `undefined` aj pri Id z novšej verzie. */
export const obrazokZvierata = (id: string | undefined): string | undefined =>
  (ZVIERATA as readonly (string | undefined)[]).includes(id) ? (obrazky[`../obrazky/clen-${id}.webp`] ?? symboly[`../obrazky/symbol-${id === 'drak' ? 'dinosaurus' : id}.webp`]) : undefined
