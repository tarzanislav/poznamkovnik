// SPDX-License-Identifier: MPL-2.0
// Spoznaj strom: z kôpky listov, kôry a plodov sa vyberajú dieliky k stromom. Úrovne sa líšia počtom stromov, časťami a tým,
// ako sa vybrané stromy na seba podobajú.

import { type Nahoda, zamiesaj } from '../nahoda'
import { type IdStromu, STROMY } from './stromy'

export type CastStromu = 'list' | 'plod' | 'kora'
export interface Uroven { readonly id: string; readonly stromov: number; readonly casti: readonly CastStromu[]; readonly z?: readonly IdStromu[] }
export const UROVNE: readonly Uroven[] = [
  { id: 'listy', stromov: 3, casti: ['list'], z: ['dub', 'javor', 'smrek', 'pagastan', 'breza'] },
  { id: 'plody', stromov: 3, casti: ['plod'], z: ['dub', 'pagastan', 'javor', 'smrek', 'borovica'] },
  { id: 'kora', stromov: 3, casti: ['kora'], z: ['breza', 'buk', 'dub', 'borovica'] },
  { id: 'dvojice', stromov: 3, casti: ['list', 'plod'] },
  { id: 'vsetko', stromov: 3, casti: ['list', 'plod', 'kora'] },
  { id: 'podobne', stromov: 4, casti: ['list', 'plod'], z: ['lipa', 'breza', 'buk', 'smrek', 'borovica'] },
  { id: 'majster', stromov: 4, casti: ['list', 'plod', 'kora'] },
]
export interface Dielik { readonly strom: IdStromu; readonly cast: CastStromu }
export const klucD = (d: Dielik): string => `${d.cast}-${d.strom}`
export function rozdaj(u: Uroven, r: Nahoda): { readonly stromy: readonly IdStromu[]; readonly kopka: readonly Dielik[] } {
  let stromy = zamiesaj(u.z ?? STROMY, r).slice(0, u.stromov)
  // „Podobné“ majú vždy aspoň jednu dvojicu, ktorá sa pletie.
  if (u.id === 'podobne') stromy = zamiesaj(r() < 0.5 ? ['smrek', 'borovica', 'lipa', 'breza'] : ['lipa', 'breza', 'buk', r() < 0.5 ? 'smrek' : 'borovica'], r)
  return { stromy, kopka: zamiesaj(stromy.flatMap((strom) => u.casti.map((cast): Dielik => ({ strom, cast }))), r) }
}
export const sadne = (d: Dielik, strom: IdStromu, cast: CastStromu): boolean => d.strom === strom && d.cast === cast
