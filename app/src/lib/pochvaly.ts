// SPDX-License-Identifier: MPL-2.0
//
// Obrázky pochvál. Id sú natrvalo (docs/nemenne-hodnoty.md). Každý má aj symbol: ukazuje sa, kým nie je obrázok
// `pochvala-<id>.webp`, a zapisuje sa do kartičky, aby mala čo ukázať verzia, ktorá pochvaly nepozná.

import type { MenoSymbolu } from './symboly'

export const SYMBOLY_POCHVAL = {
  dakujem: 'kvet',
  super: 'koruna',
  pomocnik: 'naradie',
  kuchar: 'kuchyna',
  upratane: 'upratovanie',
  srdiecka: 'srdce',
  zahradnik: 'zahrada',
  ziak: 'ciapka',
  sportovec: 'telesna',
  'kratky-oddych': 'kakao',
  nakupca: 'balik',
  hviezdy: 'hviezda',
} as const satisfies Record<string, MenoSymbolu>
export type ObrazokPochvaly = keyof typeof SYMBOLY_POCHVAL
export const POCHVALY = Object.keys(SYMBOLY_POCHVAL) as readonly ObrazokPochvaly[]

const obrazky = import.meta.glob<string>('../obrazky/pochvala-*.webp', { eager: true, query: '?url', import: 'default' })
const symboly = import.meta.glob<string>('../obrazky/symbol-{kvet,koruna,naradie,kuchyna,upratovanie,srdce,zahrada,ciapka,telesna,kakao,balik,hviezda}.webp', { eager: true, query: '?url', import: 'default' })

/** Adresa obrázka. Id z novšej verzie dostane srdce. */
export const obrazokPochvaly = (id: string | undefined): string =>
  obrazky[`../obrazky/pochvala-${id}.webp`] ?? symboly[`../obrazky/symbol-${SYMBOLY_POCHVAL[id as ObrazokPochvaly] ?? 'srdce'}.webp`]!

/** Koľko dní je pochvala na nástenke, aj s dňom, keď pribudla. */
export const DNI_POCHVALY = 7
