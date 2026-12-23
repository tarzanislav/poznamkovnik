// SPDX-License-Identifier: MPL-2.0
// Deň zariadenia ako text a hodiny, ktoré znamená „ráno“ alebo „večer“. Bez jazykových pravidiel.

import type { CasDna, Datum } from '@poznamkovnik/jadro'
import type { CastDna } from './pravidla'

const dve = (n: number) => String(n).padStart(2, '0')
export const datumZ = (d: Date): Datum => `${d.getFullYear()}-${dve(d.getMonth() + 1)}-${dve(d.getDate())}`

/** Bez hodiny znamená „večer“ toto; človek to vidí na štítku a môže zmeniť. V noci sa nepripomína samo od seba. */
export const CASY: Readonly<Partial<Record<CastDna, CasDna>>> = { rano: '08:00', doobeda: '10:00', obed: '12:00', poobede: '15:00', vecer: '18:00' }
