// SPDX-License-Identifier: MPL-2.0
// Lístky na ploche bez okien: čo je prilepené, kde a akej farby (docs/rozhodnutia/0023). Platí pre toto zariadenie.

import { jeAdresaCasti } from '@poznamkovnik/jadro/nastenka'
import { DRUHY_LISTKOV, type DruhListka } from '../../listok/spravy'
import { jeKresba, KRESBY } from '../../listok/kresby'
import type { MiestoListka } from '../../platforma/rozhranie'

export interface Listok {
  /** Číslo okna; medzi prilepenými sa neopakuje. */
  readonly cislo: number
  readonly druh: DruhListka
  /** Id poznámky, zoznamu, nástenky alebo receptu; jedálniček má `ja` alebo `rodina`; pripomienky, dni a časti sú jedny, majú `VSETKO`. */
  readonly id: string
  /** Pastel 0 až 7 (styl/tokeny.css). */
  readonly farba: number
  /** Kresba vo voľnom mieste (listok/kresby.ts); prázdna znamená žiadna, chýbajúca podľa druhu lístka. */
  readonly kresba?: string
  /** Chýba, kým ho človek neposunul; vtedy miesto vyberie obal. */
  readonly miesto?: MiestoListka
}

export const VSETKO = 'vsetko'
/** Nastavenie zariadenia: oznámenia aj zaznejú. Predvolene nie, nové na lístku len bliká. */
export const KLUC_ZVUKU = 'm12.zvuk'
export const KLUC_LISTKOV = 'm12.listky'
/** Viac ich plochu zakryje a každý je ďalšie okno prehliadača. */
export const NAJVIAC_LISTKOV = 8
export const PREDVOLENA_FARBA = 3

/** Obrazovky aplikácie na jednom spoločnom lístku (druh `casti`), v poradí, v akom ich človek pridal. */
export const KLUC_CASTI = 'm12.casti'
export interface CastNaPloche {
  /** Adresa obrazovky (`hry/sach`). */
  readonly kam: string
  /** Náhradný názov, kým sa nenačítajú texty tej časti. */
  readonly nazov: string
}
export const NAJVIAC_CASTI = 40
export const overCasti = (x: unknown): readonly CastNaPloche[] => {
  const von: CastNaPloche[] = []
  for (const c of Array.isArray(x) ? (x as unknown[]) : []) {
    const { kam, nazov } = (typeof c === 'object' && c !== null ? c : {}) as Record<string, unknown>
    if (jeAdresaCasti(kam) && typeof nazov === 'string' && von.length < NAJVIAC_CASTI && !von.some((v) => v.kam === kam)) von.push({ kam, nazov })
  }
  return von
}

/** Piesková žltá a sivá sa nového lístka samy nechytia, kým je voľná iná. */
const NA_VYBER_RUCNE = [2, 7]
/** Nový lístok dostane náhodnú farbu, ktorá na ploche ešte nie je; zmeniť sa dá v jeho ponuke. */
export function volnaFarba(listky: readonly Listok[], nahoda: () => number = Math.random): number {
  const volne = [0, 1, 2, 3, 4, 5, 6, 7].filter((f) => !listky.some((l) => l.farba === f))
  const pekne = volne.filter((f) => !NA_VYBER_RUCNE.includes(f))
  const z = pekne.length ? pekne : volne
  return z[Math.floor(nahoda() * z.length)] ?? PREDVOLENA_FARBA
}

/** Poznámka dostane náhodnú kresbu, ktorú iný lístok nemá; nákup, pripomienky a dni majú svoju. */
export function volnaKresba(listky: readonly Listok[], druh: DruhListka, nahoda: () => number = Math.random): string | undefined {
  if (druh !== 'poznamka' && druh !== 'nastenka' && druh !== 'casti') return undefined
  const volne = KRESBY.filter((k) => k !== 'kosik' && !listky.some((l) => l.kresba === k))
  return volne[Math.floor(nahoda() * volne.length)]
}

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
    if (!jeCislo(l.cislo, 1, NAJVIAC_LISTKOV) || !DRUHY_LISTKOV.includes(l.druh as DruhListka) || typeof l.id !== 'string' || l.id === '') continue
    if (von.some((v) => v.cislo === l.cislo || (v.druh === l.druh && v.id === l.id))) continue
    const miesto = overMiesto(l.miesto)
    von.push({ cislo: l.cislo, druh: l.druh as DruhListka, id: l.id, farba: jeCislo(l.farba, 0, 7) ? l.farba : PREDVOLENA_FARBA, ...(jeKresba(l.kresba) ? { kresba: l.kresba } : {}), ...(miesto ? { miesto } : {}) })
  }
  return von
}

/** `undefined`: už je prilepený alebo sa ďalší nezmestí. */
export function prilep(listky: readonly Listok[], druh: DruhListka, id: string, farba: number, kresba?: string): readonly Listok[] | undefined {
  if (listky.some((l) => l.druh === druh && l.id === id)) return undefined
  for (let cislo = 1; cislo <= NAJVIAC_LISTKOV; cislo++) {
    if (!listky.some((l) => l.cislo === cislo)) return [...listky, { cislo, druh, id, farba, ...(kresba === undefined ? {} : { kresba }) }]
  }
  return undefined
}

export const zmen = (listky: readonly Listok[], cislo: number, zmena: Partial<Pick<Listok, 'id' | 'farba' | 'kresba' | 'miesto'>>): readonly Listok[] =>
  listky.map((l) => (l.cislo === cislo ? { ...l, ...zmena } : l))
