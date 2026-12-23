// SPDX-License-Identifier: MPL-2.0
// „Niekde sú zmeny, ktoré sem ešte neprišli“ (docs/rozhodnutia/0008). Príčina sa povie, len keď ju zariadenie pozná.

import type { Clen, Id, Predzvest } from '@poznamkovnik/jadro'
import type { Texty } from '../texty/sk'
import { naOkraj } from './cas'

export interface PopisPredzvesti {
  /** Čo sa deje. */
  readonly veta: string
  /** Odkedy, prečo a čo s tým. */
  readonly dalej: string
  /** Číslo do správy autorovi; prázdne, keď príčina nie je známa. */
  readonly kod: string
}

export function popisPredzvesti(p: Predzvest, clenovia: readonly Clen[], teraz: number, t: Texty): PopisPredzvesti {
  const y = t.sync.ine
  const meno = clenovia.find((c) => c.id === p.clen)?.meno || t.moduly.rodina
  const pricina = y.pricina[p.kod]
  return {
    veta: !p.moje ? y.uClena(meno) : p.nazov ? y.naZariadeni(p.nazov) : y.naInom,
    dalej: [y.odkedy(naOkraj(p.od, teraz, t)), pricina].filter(Boolean).join(' '),
    kod: p.kod > 0 ? y.kod(p.kod) : '',
  }
}

/** Výstrahy, ktoré patria nad tento zoznam. O iných zmenách sa človek dozvie pri obláčiku. */
export const preZoznam = (vsetky: readonly Predzvest[], zoznam: Id): Predzvest[] => vsetky.filter((p) => !p.ticha && p.dokumenty.includes(zoznam))
