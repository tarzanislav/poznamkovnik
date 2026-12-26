// SPDX-License-Identifier: MPL-2.0
import type { Cas, TichyInterval } from '../rozhranie'
import { DEN, denVTyzdni, minutyZCasu, naMiestny, zMiestneho } from './cas'

const TYZDEN = 7

/** Tiché hodiny ako okná `[od, do)` v skutočnom čase, od najskoršieho. */
export type Okna = readonly { readonly od: Cas; readonly do: Cas }[]

/**
 * Okná od pondelka pred chvíľou `cas` na `dni` dní. Nadväzujúce intervaly sú jedno okno; rovnaký začiatok a koniec je
 * celý deň. Kto má ticho stále, dostane upozornenia raz za týždeň: okno sa skončí každý pondelok.
 */
export function oknaTicha(intervaly: readonly TichyInterval[], pasmo: string, cas: Cas, dni: number): Okna {
  const den = naMiestny(pasmo, cas).den
  const okna: { od: Cas; do: Cas }[] = []
  // O týždeň skôr, aby v pondelok ráno platil aj interval, ktorý sa začal v nedeľu.
  for (let d = den - denVTyzdni(den) + 1 - TYZDEN; d <= den + dni; d++) {
    for (const i of intervaly) {
      const [od, do_] = [minutyZCasu(i.od), minutyZCasu(i.do)]
      if (od === undefined || do_ === undefined || !Array.isArray(i.dni) || !i.dni.includes(denVTyzdni(d))) continue
      okna.push({ od: zMiestneho(pasmo, d, od), do: do_ > od ? zMiestneho(pasmo, d, do_) : zMiestneho(pasmo, d + 1, do_) })
    }
  }
  const spojene: { od: Cas; do: Cas }[] = []
  for (const o of okna.sort((a, b) => a.od - b.od)) {
    const posledne = spojene.at(-1)
    if (posledne === undefined || o.od > posledne.do) spojene.push(o)
    else if (o.do > posledne.do) {
      // Týždeň so zmenou času je o hodinu dlhší alebo kratší.
      if (o.do - posledne.od < (TYZDEN + 0.5) * DEN) posledne.do = o.do
      else spojene.push({ od: posledne.do, do: o.do })
    }
  }
  return spojene
}

/** Koniec okna, v ktorom je `cas`; `undefined`, keď v žiadnom nie je. */
export function koniecOkna(okna: Okna, cas: Cas): Cas | undefined {
  let [od, do_] = [0, okna.length]
  while (od < do_) {
    const stred = (od + do_) >> 1
    if (okna[stred]!.do > cas) do_ = stred
    else od = stred + 1
  }
  const o = okna[od]
  return o !== undefined && o.od <= cas ? o.do : undefined
}

/** Koniec tichých hodín, v ktorých je chvíľa `cas`; `undefined`, keď v nich nie je. */
export const koniecTichychHodin = (cas: Cas, intervaly: readonly TichyInterval[], pasmo: string): Cas | undefined => koniecOkna(oknaTicha(intervaly, pasmo, cas, TYZDEN + 1), cas)
