// SPDX-License-Identifier: MPL-2.0
//
// Obrázky pochvál. Id sú natrvalo (docs/nemenne-hodnoty.md), ukladá sa len ono. Čo sa pri ktorom ukáže, rozhoduje len tento
// súbor: obrázok `pochvala-<id>.webp`, a kým nie je, symbol. Symbol sa zapisuje aj do kartičky, aby mala čo ukázať verzia,
// ktorá pochvaly nepozná.

import type { MenoSymbolu } from './symboly'

interface Symbol {
  readonly symbol: MenoSymbolu
  /** 0–7; platí len pri bielosivých symboloch. */
  readonly farba: number
}
export const SYMBOLY_POCHVAL = {
  dakujem: { symbol: 'kvet', farba: 5 },
  super: { symbol: 'koruna', farba: 2 },
  pomocnik: { symbol: 'naradie', farba: 7 },
  kuchar: { symbol: 'kuchyna', farba: 7 },
  upratane: { symbol: 'upratovanie', farba: 7 },
  srdiecka: { symbol: 'srdce', farba: 0 },
  zahradnik: { symbol: 'zahrada', farba: 7 },
  ziak: { symbol: 'ciapka', farba: 4 },
  sportovec: { symbol: 'telesna', farba: 7 },
  'kratky-oddych': { symbol: 'kakao', farba: 7 },
  nakupca: { symbol: 'balik', farba: 1 },
  hviezdy: { symbol: 'hviezda', farba: 2 },
} as const satisfies Record<string, Symbol>
export type IdPochvaly = keyof typeof SYMBOLY_POCHVAL
export const POCHVALY = Object.keys(SYMBOLY_POCHVAL) as readonly IdPochvaly[]

const obrazky = import.meta.glob<string>('../obrazky/pochvala-*.webp', { eager: true, query: '?url', import: 'default' })

/** Symbol k Id; to z novšej verzie dostane srdce. */
export const symbolPochvaly = (id: string | undefined): Symbol => SYMBOLY_POCHVAL[(POCHVALY as readonly (string | undefined)[]).includes(id) ? (id as IdPochvaly) : 'srdiecka']
/** Adresa obrázka; `undefined`: ukáže sa symbol. */
export const obrazokPochvaly = (id: string | undefined): string | undefined => ((POCHVALY as readonly (string | undefined)[]).includes(id) ? obrazky[`../obrazky/pochvala-${id}.webp`] : undefined)

/** Koľko dní je pochvala na nástenke, aj s dňom, keď pribudla. */
export const DNI_POCHVALY = 7
