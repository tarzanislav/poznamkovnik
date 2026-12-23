// SPDX-License-Identifier: MPL-2.0
//
// Register modulov. Nový modul = priečinok v moduly/, jeho názov v textoch a jeden riadok tu.
// Lišta, bočný panel aj adresy sa z registra poskladajú samy.

import type { Component } from 'svelte'
import type { MenoIkony } from '../prvky/ikony'
import type { Texty } from '../texty/sk'
import Nakupy from './nakupy/Nakupy.svelte'
import Nastavenia from './nastavenia/Obrazovky.svelte'
import Poznamky from './poznamky/Poznamky.svelte'
import Rodina from './rodina/Rodina.svelte'

export interface Modul {
  /** Prvá časť adresy, napr. #/poznamky. Po vydaní sa nemení. */
  readonly id: string
  readonly nazov: (t: Texty) => string
  readonly ikona: MenoIkony
  readonly obrazovka: Component<{ casti: readonly string[] }>
  /** Na telefóne ukáže plávajúce tlačidlo Zapísať. Dostane zvyšok adresy. */
  readonly zapis: (casti: readonly string[]) => boolean
  /** Obrazovka bez lišty (režim v obchode). */
  readonly celaObrazovka?: (casti: readonly string[]) => boolean
  /** Na telefóne bez spodnej lišty (otvorená poznámka má dole vlastné nástroje). */
  readonly bezListy?: (casti: readonly string[]) => boolean
  /**
   * Smie sa táto obrazovka v pokoji sama obnoviť na novú verziu? Rozpísaný text, okná, fotoaparát a podobne stráži
   * lib/pokoj.ts; tu ide o to, či po obnovení bude človek presne tam, kde bol. Kto to nepovie, neprerušuje sa.
   */
  readonly pokoj?: (casti: readonly string[]) => boolean
}

export const MODULY: readonly Modul[] = [
  {
    id: 'poznamky',
    nazov: (t) => t.moduly.poznamky,
    ikona: 'poznamky',
    obrazovka: Poznamky,
    // V otvorenej poznámke a v koši by tlačidlo zavadzalo.
    zapis: (casti) => casti.length === 0,
    bezListy: (casti) => casti.length > 0 && casti[0] !== 'kos',
    pokoj: () => true,
  },
  // Nákupy majú vlastné pole na zápis stále na obrazovke.
  { id: 'nakupy', nazov: (t) => t.moduly.nakupy, ikona: 'nakupy', obrazovka: Nakupy, zapis: () => false, celaObrazovka: (casti) => casti[1] === 'obchod', pokoj: (casti) => casti[1] !== 'obchod' },
  { id: 'rodina', nazov: (t) => t.moduly.rodina, ikona: 'rodina', obrazovka: Rodina, zapis: () => false, pokoj: () => true },
  { id: 'nastavenia', nazov: (t) => t.moduly.nastavenia, ikona: 'nastavenia', obrazovka: Nastavenia, zapis: () => false, pokoj: (casti) => casti[0] !== 'napis' },
]

export function najdiModul(id: string): Modul {
  return MODULY.find((m) => m.id === id) ?? MODULY[0]!
}
