// SPDX-License-Identifier: MPL-2.0
// Slovník bežných vecí (obsah/nakup/slovnik.json, CC BY-SA 4.0): oddelenie, správny tvar a návrhy.

import udaje from '../../../../obsah/nakup/slovnik.json'
import { normalizuj } from '../../lib/text'
import type { Jazyk } from '../../lib/vzhlad.svelte'

/** Oddelenia v poradí, v akom sa bežne prechádza obchodom. Id sa ukladajú do položiek, preto sa nemenia. */
export const ODDELENIA = [
  'ovocie', 'pecivo', 'maso', 'mliecne', 'mrazene', 'trvanlive', 'korenie',
  'sladke', 'napoje', 'dieta', 'zvierata', 'drogeria', 'domacnost', 'ostatne',
] as const
export type Oddelenie = (typeof ODDELENIA)[number]

export const jeOddelenie = (id: string | undefined): id is Oddelenie => ODDELENIA.includes(id as Oddelenie)

interface Heslo {
  readonly oddelenie: Oddelenie
  readonly sk: string
  readonly cs: string
}

/** Každý známy tvar (bez diakritiky) → heslo. */
const TVARY = new Map<string, Heslo>()
const HESLA: Heslo[] = []

for (const [oddelenie, riadky] of Object.entries(udaje)) {
  if (!jeOddelenie(oddelenie)) continue
  for (const [sk = '', cs = '', ...ine] of riadky as string[][]) {
    const heslo: Heslo = { oddelenie, sk, cs }
    HESLA.push(heslo)
    for (const t of [sk, cs, ...ine]) if (!TVARY.has(normalizuj(t))) TVARY.set(normalizuj(t), heslo)
  }
}

export function najdiHeslo(nazov: string): Heslo | undefined {
  return TVARY.get(normalizuj(nazov))
}

/**
 * Oddelenie podľa názvu: celý názov, potom najdlhšie známe slovné spojenie v ňom
 * (pri rovnakej dĺžke posledné – „paradajkový džús“ je džús), nakoniec rovnaký základ slova.
 */
export function oddeleniePodlaNazvu(nazov: string): Oddelenie {
  const holy = normalizuj(nazov)
  const presne = TVARY.get(holy)
  if (presne) return presne.oddelenie
  const slova = holy.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  for (let dlzka = Math.min(3, slova.length); dlzka > 0; dlzka--) {
    for (let od = slova.length - dlzka; od >= 0; od--) {
      const heslo = TVARY.get(slova.slice(od, od + dlzka).join(' '))
      if (heslo) return heslo.oddelenie
    }
  }
  for (const slovo of slova.reverse()) {
    if (slovo.length < 5) continue
    for (const [tvar, heslo] of TVARY) if (!tvar.includes(' ') && tvar.length >= 5 && tvar.slice(0, 5) === slovo.slice(0, 5)) return heslo.oddelenie
  }
  return 'ostatne'
}

/** Čo ponúknuť skôr, než človek začne písať a než sa zoznam naučí jeho zvyky. */
const ZAKLAD = ['chlieb', 'mlieko', 'maslo', 'vajcia', 'rozky', 'zemiaky', 'banany', 'syr', 'jogurt', 'toaletny papier']

/** Návrhy zo slovníka v danom jazyku, ktorých niektoré slovo sa začína dotazom. */
export function navrhyZoSlovnika(dotaz: string, jazyk: Jazyk): readonly string[] {
  const holy = normalizuj(dotaz)
  if (!holy) return ZAKLAD.flatMap((z) => TVARY.get(z)?.[jazyk] ?? [])
  const zaciatok: string[] = []
  const inde: string[] = []
  for (const h of HESLA) {
    const nazov = normalizuj(h[jazyk])
    if (nazov.startsWith(holy)) zaciatok.push(h[jazyk])
    else if (nazov.includes(' ' + holy)) inde.push(h[jazyk])
  }
  const podlaDlzky = (a: string, b: string) => a.length - b.length
  return [...zaciatok.sort(podlaDlzky), ...inde.sort(podlaDlzky)]
}
