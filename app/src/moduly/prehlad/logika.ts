// SPDX-License-Identifier: MPL-2.0
// Prehľad bez obrazovky: do ktorého panela vec patrí, dni agendy, krajina a poradie panelov.

import { type Cas, casTerminu, type Datum, type IdClena, KRAJINY, type Krajina, oKolkoDni, pasmoZariadenia, type Pripomienka, type Sviatok, type Termin, type VyskytDna } from '@poznamkovnik/jadro'
import { kedyPripomienky, skupina } from '../pripomienky/logika'
import type { Uloha } from '../pripomienky/ukony'

export const DNI_AGENDY = 7
/** Koľko z nich je v paneli „Narodeniny a meniny“; dnes a zajtra. */
export const DNI_PANELU = 2

// ─────────── úlohy do panelov ───────────

export interface DenAgendy {
  readonly datum: Datum
  readonly sviatky: readonly Sviatok[]
  /** Narodeniny, meniny a výročia. */
  readonly ludia: readonly VyskytDna[]
  readonly veci: readonly Uloha[]
}

const jePripomienka = (z: Uloha): z is Pripomienka => 'termin' in z
const denVeci = (z: Uloha): Datum => (jePripomienka(z) ? kedyPripomienky(z).datum : z.do)
/** Termín platí celý deň a je pred pripomienkami s hodinou. */
const kedy = (z: Uloha): Cas => casTerminu(jePripomienka(z) ? kedyPripomienky(z) : { datum: z.do, cas: '00:00', pasmo: pasmoZariadenia() })
const jeNeskoro = (z: Uloha, teraz: Cas): boolean => (jePripomienka(z) ? skupina(z, teraz) === 'zmeskane' : oKolkoDni(z.do, teraz) < 0)

export interface RozdeleneUlohy {
  readonly poTermine: readonly Uloha[]
  readonly moje: readonly Uloha[]
  /** Prvých sedem dní vrátane dneška. */
  readonly tyzden: readonly Uloha[]
  /** Čaká na mňa niečo, hoci aj neskôr? */
  readonly nieco: boolean
}

/**
 * Každá nevybavená vec je na Prehľade raz: čo mešká, je hore, čo mi niekto pridelil, v „Pre mňa“, zvyšok v agende.
 * Panel, ktorý si človek vypol, svoje veci pustí ďalej. Čo je pridelené niekomu inému, tu nie je (0009 A2).
 */
export function rozdelUlohy(pripomienky: readonly Pripomienka[], terminy: readonly Termin[], teraz: Cas, ja: (priestor: string) => IdClena | undefined, zapnuty: (panel: string) => boolean): RozdeleneUlohy {
  const poTermine: Uloha[] = []
  const moje: Uloha[] = []
  const tyzden: Uloha[] = []
  const caka = [...pripomienky.filter((p) => p.stav === 'aktivna' || p.stav === 'odlozena'), ...terminy.filter((t) => t.hotovo_kedy === undefined)]
    .filter((z) => z.komu === undefined || z.komu === ja(z.priestor))
    .map((z) => ({ z, kedy: kedy(z) }))
    .sort((a, b) => a.kedy - b.kedy || (a.z.id < b.z.id ? -1 : 1))
  for (const { z } of caka) {
    const dni = oKolkoDni(denVeci(z), teraz)
    if (jeNeskoro(z, teraz) && zapnuty('po_termine')) poTermine.push(z)
    else if (z.komu !== undefined && zapnuty('moje')) moje.push(z)
    else if (dni >= 0 && dni < DNI_AGENDY) tyzden.push(z)
  }
  return { poTermine, moje, tyzden, nieco: caka.length > 0 }
}

/** Dni, v ktorých niečo je; v každom najprv sviatok, potom ľudia. */
export function dniAgendy(veci: readonly Uloha[], sviatky: readonly Sviatok[], ludia: readonly VyskytDna[] = []): readonly DenAgendy[] {
  const datumy = [...new Set([...sviatky.map((s) => s.datum), ...ludia.map((v) => v.datum), ...veci.map(denVeci)])].sort()
  return datumy.map((datum) => ({ datum, sviatky: sviatky.filter((s) => s.datum === datum), ludia: ludia.filter((v) => v.datum === datum), veci: veci.filter((z) => denVeci(z) === datum) }))
}

// ─────────── krajina ───────────

export const KLUC_KRAJINY = 'm15.krajina'

const jeKrajina = (k: unknown): k is Krajina => KRAJINY.includes(k as Krajina)

/**
 * Krajina sviatkov a menín: čo si človek zvolil, inak podľa jazyka aplikácie a jazykov v nastavení zariadenia. Poloha sa
 * nezisťuje. `''` znamená, že sviatky nechce; `undefined`, že sa to nevie a treba sa opýtať.
 */
export function krajinaPodla(zvolena: string | null | undefined, jazyk: string, jazykyZariadenia: readonly string[]): Krajina | '' | undefined {
  if (zvolena === '' || jeKrajina(zvolena)) return zvolena
  const podlaZariadenia = jazykyZariadenia.map((j) => j.toUpperCase().split(/[-_]/)[1]).find(jeKrajina)
  if (jazyk === 'sk') return 'SK'
  if (jazyk === 'cs') return 'CZ'
  if (jazyk === 'de') return podlaZariadenia === 'AT' ? 'AT' : 'DE'
  return podlaZariadenia
}

// ─────────── stĺpce ───────────

/** Panely sa rozdávajú do stĺpcov zľava doprava; na telefóne je stĺpec jeden. */
export const doStlpcov = <T>(panely: readonly T[], kolko: number): readonly (readonly T[])[] => Array.from({ length: kolko }, (_, i) => panely.filter((_p, j) => j % kolko === i))
