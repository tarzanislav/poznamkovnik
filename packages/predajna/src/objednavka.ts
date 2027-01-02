// SPDX-License-Identifier: MPL-2.0
// Návrh objednávky: koľko sa predá, kým príde ďalší tovar, čo už je a koľko sa stihne predať pred dátumom.

import { nadol, nahor, sucetZ } from './zaklad'

export interface PodkladObjednavky {
  /** Predaj za posledné dni; priemer sa počíta z neho, aby netreba desatinné číslo. */
  readonly predaje: readonly number[]
  readonly zasoba: number
  /** Už objednané, ešte neprišlo. */
  readonly naCeste: number
  /** Dni do dodania. */
  readonly lehota: number
  /** Dni medzi dvoma objednávkami. */
  readonly interval: number
  readonly poistna: number
  /** Kusov v kartóne. */
  readonly balenie: number
  /** Dní, za ktoré sa musí dodaný tovar predať; bez nej sa nepokazí. */
  readonly trvanlivost?: number
}
export const DOVODY_OBJEDNAVKY = ['dost', 'podla_predaja', 'obmedzila_trvanlivost', 'kratka_trvanlivost'] as const
export interface NavrhObjednavky {
  readonly balenia: number
  readonly mnozstvo: number
  /** Koľko chýba pred zaokrúhlením na celé balenia. */
  readonly chyba: number
  readonly dovod: (typeof DOVODY_OBJEDNAVKY)[number]
}
/** Koľko sa za toľko dní predá, zaokrúhlené nahor: radšej kus navyše než prázdne miesto. */
export const predaSaZa = (p: PodkladObjednavky, dni: number): number => (p.predaje.length === 0 ? 0 : nahor(sucetZ(p.predaje, (x) => x) * dni, p.predaje.length))
/** Najviac celých balení, ktoré sa po dodaní stihnú predať pred dátumom. */
const stropBaleni = (p: PodkladObjednavky): number =>
  p.trvanlivost === undefined ? Infinity : nadol(Math.max(0, predaSaZa(p, p.lehota + p.trvanlivost) - p.zasoba - p.naCeste), p.balenie)

export function navrhObjednavky(p: PodkladObjednavky): NavrhObjednavky {
  const chyba = Math.max(0, predaSaZa(p, p.lehota + p.interval) + p.poistna - p.zasoba - p.naCeste)
  const treba = nahor(chyba, p.balenie)
  const balenia = Math.min(treba, stropBaleni(p))
  // Keď sa do dátumu nepredá ani jedno balenie, je lepší na chvíľu prázdny regál než odpis.
  return { balenia, mnozstvo: balenia * p.balenie, chyba, dovod: treba === 0 ? 'dost' : balenia === treba ? 'podla_predaja' : balenia === 0 ? 'kratka_trvanlivost' : 'obmedzila_trvanlivost' }
}

export const VYSLEDKY_OBJEDNAVKY = ['dobre', 'prazdny_regal', 'odpis', 'nie_balenie'] as const
export interface PosudokObjednavky {
  readonly vysledok: (typeof VYSLEDKY_OBJEDNAVKY)[number]
  /** Koľko bude chýbať alebo koľko sa vyhodí či prebytočne uskladní. */
  readonly kolko: number
}
/** Čo sa stane, keď sa objedná `mnozstvo`. Jedno balenie navyše nie je chyba, ak sa predá včas. */
export function posudObjednavku(p: PodkladObjednavky, mnozstvo: number): PosudokObjednavky {
  const { balenia, mnozstvo: najlepsie } = navrhObjednavky(p)
  if (mnozstvo % p.balenie !== 0) return { vysledok: 'nie_balenie', kolko: mnozstvo % p.balenie }
  if (mnozstvo < najlepsie) return { vysledok: 'prazdny_regal', kolko: najlepsie - mnozstvo }
  const navyse = mnozstvo - Math.max(balenia, Math.min(stropBaleni(p), balenia + 1)) * p.balenie
  return navyse > 0 ? { vysledok: 'odpis', kolko: navyse } : { vysledok: 'dobre', kolko: 0 }
}
