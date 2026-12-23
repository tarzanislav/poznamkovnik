// SPDX-License-Identifier: MPL-2.0
// Čo vznikne z jedného napísaného riadka, ešte pred uložením.

import type { Cas, CasDna, Datum, Opakovanie } from '@poznamkovnik/jadro'
import type { Jazyk } from '../../texty/jazyky'
import { datumZ } from './dni'
import { ajNepriestupne, prvyVyskyt, uzBolo } from './logika'
import { type Moznost, nazovBez, type Rozpoznane } from './rozpoznaj'

export type Udaj = 'datum' | 'cas' | 'opakovanie'

export interface Navrh {
  readonly nazov: string
  readonly datum?: Datum
  readonly cas?: CasDna
  readonly opakovanie?: Opakovanie
}

/** Dnes, ak tá hodina ešte len bude, inak zajtra. */
export function najblizsiDen(cas: CasDna, teraz: Cas): Datum {
  const d = new Date(teraz)
  if (uzBolo(datumZ(d), cas, teraz)) d.setDate(d.getDate() + 1)
  return datumZ(d)
}

export function zostavNavrh(text: string, r: Rozpoznane, jazyk: Jazyk, teraz: Cas, lenDatum = false): Navrh {
  const pouzite: Moznost<string>[] = []
  const vyber = (co: Udaj): string | undefined => {
    const m = lenDatum && co !== 'datum' ? undefined : r[co]
    if (m) pouzite.push(m)
    return m?.hodnota
  }
  const [cas, opakovanie] = [vyber('cas'), vyber('opakovanie')]
  let datum = vyber('datum')
  if (opakovanie) datum = prvyVyskyt(opakovanie, datum, cas, teraz)
  // Len hodina: deň sa doplní a štítok ho ukáže skôr, než sa čokoľvek uloží.
  else if (!datum && cas) datum = najblizsiDen(cas, teraz)
  return { nazov: nazovBez(text, pouzite, jazyk), datum, cas, opakovanie: opakovanie && ajNepriestupne(opakovanie, datum) }
}
