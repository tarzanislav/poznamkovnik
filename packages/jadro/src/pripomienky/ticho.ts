// SPDX-License-Identifier: MPL-2.0
import type { Cas, TichyInterval } from '../rozhranie'
import { denVTyzdni, minutyZCasu, naMiestny, zMiestneho } from './cas'

const DEN_MINUT = 24 * 60

/**
 * Koniec tichých hodín, v ktorých je chvíľa `cas`; `undefined`, keď v nich nie je. Nadväzujúce intervaly platia
 * spolu. Rovnaký začiatok a koniec je celý deň. Kto má ticho stále, dostane upozornenia raz za týždeň.
 */
export function koniecTichychHodin(cas: Cas, intervaly: readonly TichyInterval[], pasmo: string): Cas | undefined {
  let koniec: Cas | undefined
  for (let i = 0; i < 8; i++) {
    const dalsi = koniecIntervalu(koniec ?? cas, intervaly, pasmo)
    if (dalsi === undefined) break
    koniec = dalsi
  }
  return koniec
}

function koniecIntervalu(cas: Cas, intervaly: readonly TichyInterval[], pasmo: string): Cas | undefined {
  const { den, minuty } = naMiestny(pasmo, cas)
  let koniec: Cas | undefined
  for (const i of intervaly) {
    const [od, do_] = [minutyZCasu(i.od), minutyZCasu(i.do)]
    if (od === undefined || do_ === undefined || !Array.isArray(i.dni)) continue
    const dlzka = do_ > od ? do_ - od : do_ - od + DEN_MINUT
    // Interval cez polnoc patrí dňu, v ktorom sa začal; preto sa pozerá aj na včerajšok.
    for (const zaciatok of [den - 1, den]) {
      const ubehlo = (den - zaciatok) * DEN_MINUT + minuty - od
      if (!i.dni.includes(denVTyzdni(zaciatok)) || ubehlo < 0 || ubehlo >= dlzka) continue
      const k = od + dlzka
      koniec = Math.max(koniec ?? 0, zMiestneho(pasmo, zaciatok + Math.floor(k / DEN_MINUT), k % DEN_MINUT))
    }
  }
  // V noci na zimný čas sa hodina opakuje; koniec v jej prvom behu by bol pred `cas`.
  return koniec !== undefined && koniec > cas ? koniec : undefined
}
