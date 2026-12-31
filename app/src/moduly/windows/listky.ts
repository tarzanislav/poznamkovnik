// SPDX-License-Identifier: MPL-2.0
// Lístky na ploche bez okien: čo je prilepené, kde a akej farby (docs/rozhodnutia/0023). Platí pre toto zariadenie.

import type { DruhListka } from '../../listok/spravy'
import type { MiestoListka } from '../../platforma/rozhranie'

export interface Listok {
  /** Číslo okna; medzi prilepenými sa neopakuje. */
  readonly cislo: number
  readonly druh: DruhListka
  /** Id poznámky alebo nákupného zoznamu. */
  readonly id: string
  /** Odtieň 0 až 7, rovnaké ako pri zošitoch (styl/tokeny.css). */
  readonly farba: number
  /** Chýba, kým ho človek neposunul; vtedy miesto vyberie obal. */
  readonly miesto?: MiestoListka
}

export const KLUC_LISTKOV = 'm12.listky'
/** Viac ich plochu zakryje a každý je ďalšie okno prehliadača. */
export const NAJVIAC_LISTKOV = 5
export const PREDVOLENA_FARBA = 3

/** Nový lístok dostane prvú farbu, ktorá na ploche ešte nie je. */
const PORADIE_FARIEB = [PREDVOLENA_FARBA, 4, 6, 0, 1, 2, 5, 7]
export const volnaFarba = (listky: readonly Listok[]): number => PORADIE_FARIEB.find((f) => !listky.some((l) => l.farba === f)) ?? PREDVOLENA_FARBA

const jeCislo = (x: unknown, od: number, po: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= od && x <= po

function overMiesto(x: unknown): MiestoListka | undefined {
  const m = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>
  const cisla = [m.x, m.y, m.sirka, m.vyska].every((c) => typeof c === 'number' && Number.isFinite(c))
  return cisla && typeof m.monitor === 'string' ? { monitor: m.monitor, x: m.x as number, y: m.y as number, sirka: m.sirka as number, vyska: m.vyska as number } : undefined
}

/** Uložené hodnoty mohla zapísať iná verzia; čomu táto nerozumie, to vynechá. */
export function overListky(ulozene: unknown): readonly Listok[] {
  const von: Listok[] = []
  for (const x of Array.isArray(ulozene) ? (ulozene as unknown[]) : []) {
    const l = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>
    if (!jeCislo(l.cislo, 1, NAJVIAC_LISTKOV) || (l.druh !== 'poznamka' && l.druh !== 'zoznam') || typeof l.id !== 'string' || l.id === '') continue
    if (von.some((v) => v.cislo === l.cislo || (v.druh === l.druh && v.id === l.id))) continue
    const miesto = overMiesto(l.miesto)
    von.push({ cislo: l.cislo, druh: l.druh, id: l.id, farba: jeCislo(l.farba, 0, 7) ? l.farba : PREDVOLENA_FARBA, ...(miesto ? { miesto } : {}) })
  }
  return von
}

/** `undefined`: už je prilepený alebo sa ďalší nezmestí. */
export function prilep(listky: readonly Listok[], druh: DruhListka, id: string, farba: number): readonly Listok[] | undefined {
  if (listky.some((l) => l.druh === druh && l.id === id)) return undefined
  for (let cislo = 1; cislo <= NAJVIAC_LISTKOV; cislo++) {
    if (!listky.some((l) => l.cislo === cislo)) return [...listky, { cislo, druh, id, farba }]
  }
  return undefined
}

export const zmen = (listky: readonly Listok[], cislo: number, zmena: Partial<Pick<Listok, 'id' | 'farba' | 'miesto'>>): readonly Listok[] =>
  listky.map((l) => (l.cislo === cislo ? { ...l, ...zmena } : l))
