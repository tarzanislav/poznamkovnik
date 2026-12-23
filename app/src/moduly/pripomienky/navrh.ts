// SPDX-License-Identifier: MPL-2.0
// Čo vznikne z jedného napísaného riadka, ešte pred uložením.

import type { Cas, CasDna, Datum, Opakovanie } from '@poznamkovnik/jadro'
import type { Jazyk } from '../../texty/jazyky'
import { datumZ } from './dni'
import { prvyVyskyt, uzBolo } from './logika'
import { type Moznost, nazovBez, type Rozpoznane } from './rozpoznaj'

export type Udaj = 'datum' | 'cas' | 'opakovanie'

/** Čo si človek vybral z viacerých možností; `null` = údaj zrušil, slová ostanú v názve. */
export type Volby = Readonly<Partial<Record<Udaj, string | null>>>

export interface Navrh {
  readonly nazov: string
  readonly datum?: Datum
  readonly cas?: CasDna
  readonly opakovanie?: Opakovanie
  /** Tu je možností viac a treba vybrať. */
  readonly nejasne: Readonly<Partial<Record<Udaj, readonly string[]>>>
}

/** Dnes, ak tá hodina ešte len bude, inak zajtra. */
export function najblizsiDen(cas: CasDna, teraz: Cas): Datum {
  const d = new Date(teraz)
  if (uzBolo(datumZ(d), cas, teraz)) d.setDate(d.getDate() + 1)
  return datumZ(d)
}

export function zostavNavrh(text: string, r: Rozpoznane, volby: Volby, jazyk: Jazyk, teraz: Cas, lenDatum = false): Navrh {
  const pouzite: Moznost<string>[] = []
  const nejasne: Partial<Record<Udaj, readonly string[]>> = {}
  const vyber = (co: Udaj): string | undefined => {
    const moznosti = lenDatum && co !== 'datum' ? [] : volby[co] === null ? [] : r[co]
    const m = moznosti.length === 1 ? moznosti[0] : moznosti.find((x) => x.hodnota === volby[co])
    if (m) pouzite.push(m)
    else if (moznosti.length > 1) nejasne[co] = moznosti.map((x) => x.hodnota)
    return m?.hodnota
  }
  const [cas, opakovanie] = [vyber('cas'), vyber('opakovanie')]
  let datum = vyber('datum')
  if (opakovanie) datum = prvyVyskyt(opakovanie, datum, cas, teraz)
  // Len hodina: deň sa doplní a štítok ho ukáže skôr, než sa čokoľvek uloží.
  else if (!datum && !nejasne.datum && cas) datum = najblizsiDen(cas, teraz)
  return { nazov: nazovBez(text, pouzite, jazyk), datum, cas, opakovanie, nejasne }
}
