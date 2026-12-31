// SPDX-License-Identifier: MPL-2.0
//
// Súbory na lístkoch (docs/rozhodnutia/0024). Platia len pre tento počítač a nikam sa neposielajú: v nastavení zariadenia je
// názov, symbol a farba, cestu k súboru má len obal.

import type { Jadro } from '@poznamkovnik/jadro'
import { nazovSuboru } from '../../lib/dlazdice'
import { jeSymbol, type MenoSymbolu, symbolSuboru } from '../../lib/symboly'
import type { SuborZPocitaca } from '../../platforma/rozhranie'

export interface SuborNaListku {
  readonly id: string
  readonly nazov: string
  readonly pripona: string
  readonly symbol: MenoSymbolu
  readonly farba: number
}
/** Id poznámky → jej súbory v poradí. */
export type SuboryListkov = Readonly<Record<string, readonly SuborNaListku[]>>

export const KLUC_SUBOROV = 'm12.subory'
export const NAJVIAC_SUBOROV = 40

const jeText = (x: unknown, najviac: number): x is string => typeof x === 'string' && x.length <= najviac

/** Uložené hodnoty mohla zapísať iná verzia; čomu táto nerozumie, to vynechá alebo nahradí. */
export function overSubory(ulozene: unknown): SuboryListkov {
  const von: Record<string, SuborNaListku[]> = {}
  for (const [poznamka, z] of Object.entries(typeof ulozene === 'object' && ulozene !== null ? ulozene : {})) {
    const subory = (Array.isArray(z) ? (z as Record<string, unknown>[]) : []).flatMap((s): SuborNaListku[] => {
      if (typeof s !== 'object' || s === null || !jeText(s.id, 64) || s.id === '' || !jeText(s.nazov, 200)) return []
      const pripona = jeText(s.pripona, 20) ? s.pripona : ''
      const sam = symbolSuboru(pripona)
      return [{ id: s.id, nazov: s.nazov, pripona, symbol: jeSymbol(s.symbol) ? s.symbol : sam.symbol, farba: Number.isInteger(s.farba) && (s.farba as number) >= 0 && (s.farba as number) <= 7 ? (s.farba as number) : sam.farba }]
    })
    if (subory.length > 0) von[poznamka] = subory
  }
  return von
}

export const novySubor = ({ id, meno, pripona }: SuborZPocitaca): SuborNaListku => ({ id, nazov: nazovSuboru(meno, pripona), pripona, ...symbolSuboru(pripona) })

let rad: Promise<unknown> = Promise.resolve()
/** Zmení súbory podľa toho, čo je uložené teraz; dve rýchle zmeny idú po sebe. */
export function zmenSubory(jadro: Jadro, zmena: (s: SuboryListkov) => SuboryListkov): Promise<void> {
  const tato = rad.then(async () => {
    // Keby sa zoznam nedal prečítať, zmena predvoleného prázdneho by staré súbory zmazala.
    const ulozene = await jadro.nastavenia.nacitajZariadenie<unknown>(KLUC_SUBOROV, {})
    await jadro.nastavenia.nastavZariadenie(KLUC_SUBOROV, zmena(overSubory(ulozene)))
  })
  rad = tato.catch(() => {})
  return tato
}
