// SPDX-License-Identifier: MPL-2.0
//
// Predzvesti iných zariadení (docs/rozhodnutia/0008). Hovorí ich server a nedajú sa overiť, preto sa nimi nič
// neriadi: len sa ukážu. Bežné čakanie na dávku sa neukáže nikdy.

import type { PredzvestServera } from '@poznamkovnik/protokol'
import type { Predzvest } from '../rozhranie'
import { KOD } from './ohlasovanie'

const TICHA_PO = 14 * 86_400_000

export class PrijatePredzvesti {
  #ukazane: readonly Predzvest[] = []
  #zoznam: readonly PredzvestServera[] = []
  #casovac: ReturnType<typeof setTimeout> | undefined

  constructor(
    readonly teraz: () => number,
    /** Doplní, čo server nepozná; `undefined`: zariadenie sem nepatrí. */
    readonly popis: (p: PredzvestServera) => Pick<Predzvest, 'moje' | 'nazov'> | undefined,
    readonly zmena: () => void,
  ) {}

  /** Čo sa má práve ukázať. */
  get ukazane(): readonly Predzvest[] {
    return this.#ukazane
  }

  /** Časy sú v hodinách tohto zariadenia. */
  prijmi(zoznam: readonly PredzvestServera[]): void {
    this.#zoznam = zoznam
    this.prepocitaj()
  }

  prepocitaj(): void {
    clearTimeout(this.#casovac)
    const cas = this.teraz()
    let znova = Infinity
    const von: Predzvest[] = []
    for (const p of this.#zoznam) {
      const popis = this.popis(p)
      if (popis === undefined) continue
      // Zariadenie je pripojené a jeho zmeny majú ešte čas; mešká, až keď lehota uplynie.
      if (p.kod <= KOD.pomale && p.do > cas) {
        znova = Math.min(znova, p.do)
        continue
      }
      von.push({ zariadenie: p.zariadenie, clen: p.clen, ...popis, dokumenty: p.doky, pocet: p.pocet, od: p.od, kod: p.kod, ticha: cas - p.od > TICHA_PO })
    }
    if (znova !== Infinity) this.#casovac = setTimeout(() => this.prepocitaj(), Math.min(znova - cas + 1, 2_000_000_000))
    if (JSON.stringify(von) === JSON.stringify(this.#ukazane)) return
    this.#ukazane = von
    this.zmena()
  }

  zatvor(): void {
    clearTimeout(this.#casovac)
  }
}

/** Jedno zariadenie môže mať neodoslané zmeny vo viacerých okruhoch aj priestoroch; človeku sa povie raz. */
export function spojPredzvesti(vsetky: readonly Predzvest[]): readonly Predzvest[] {
  const von = new Map<string, Predzvest>()
  for (const p of vsetky) {
    const q = von.get(p.zariadenie)
    von.set(p.zariadenie, q === undefined ? p : { ...q, dokumenty: [...q.dokumenty, ...p.dokumenty], pocet: q.pocet + p.pocet, od: Math.min(q.od, p.od), kod: Math.max(q.kod, p.kod), ticha: q.ticha && p.ticha })
  }
  return [...von.values()].sort((a, b) => b.od - a.od)
}
