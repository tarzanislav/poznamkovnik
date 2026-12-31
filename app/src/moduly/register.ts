// SPDX-License-Identifier: MPL-2.0
//
// Register modulov. Nový modul = priečinok v moduly/, jeho názov v textoch a jeden riadok tu.
// Lišta, bočný panel aj adresy sa z registra poskladajú samy. Prvé štyri sú na telefóne na lište, ostatné pod „Viac“;
// človek si poradie zmení v Nastaveniach a Prehľad je prvý, keď sa ním aplikácia otvára (lib/lista.svelte.ts).
// Panel na Prehľade má modul v prehlad/panely.ts.

import type { Component } from 'svelte'
import type { MenoIkony } from '../prvky/ikony'
import type { Jazyk } from '../texty/jazyky'
import type { Texty } from '../texty/sk'

type Obrazovka = Component<{ casti: readonly string[] }>

export interface Modul {
  /** Prvá časť adresy, napr. #/poznamky. Po vydaní sa nemení. */
  readonly id: string
  readonly nazov: (t: Texty) => string
  readonly ikona: MenoIkony
  /**
   * Obrazovka, na ktorej sa aplikácia otvorí, sa načíta súbežne s jadrom, ostatné, keď ich treba (a vopred, keď je
   * voľno: lib/vopred.ts). Bez internetu ich podá pomocný skript.
   */
  readonly nacitaj: () => Promise<Obrazovka>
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
  /** Človek si ho smie vypnúť v Nastaveniach; zmizne z lišty, údaje ostanú. */
  readonly daSaVypnut?: true
  /** Kým si ho človek nezapne, nikde nie je. Zapína sa vlastným vypínačom v Nastaveniach, nie medzi ostatnými časťami. */
  readonly predvoleneVypnuty?: true
  /** Ponúka sa len v týchto jazykoch; inde preň nemáme údaje. */
  readonly jazyky?: readonly Jazyk[]
  /** Dieťa v rodine ho nemá. */
  readonly nieDetom?: true
  /** Pracuje s údajmi, ktoré nemá vidieť každý, preto na spoločnom zariadení rodiny nie je. */
  readonly lenSukromne?: true
}

export const MODULY: readonly Modul[] = [
  {
    id: 'poznamky',
    nazov: (t) => t.moduly.poznamky,
    ikona: 'poznamky',
    nacitaj: () => import('./poznamky/Poznamky.svelte').then((m) => m.default),
    // V otvorenej poznámke a v koši by tlačidlo zavadzalo.
    zapis: (casti) => casti.length === 0,
    bezListy: (casti) => casti.length > 0 && casti[0] !== 'kos',
    pokoj: () => true,
  },
  // Nákupy majú vlastné pole na zápis stále na obrazovke.
  { id: 'nakupy', nazov: (t) => t.moduly.nakupy, ikona: 'nakupy', nacitaj: () => import('./nakupy/Nakupy.svelte').then((m) => m.default), zapis: () => false, celaObrazovka: (casti) => casti[1] === 'obchod', pokoj: (casti) => casti[1] !== 'obchod', daSaVypnut: true },
  { id: 'pripomienky', nazov: (t) => t.moduly.pripomienky, ikona: 'pripomienky', nacitaj: () => import('./pripomienky/nacitaj').then((m) => m.nacitaj()), zapis: () => false, pokoj: () => true, daSaVypnut: true },
  { id: 'prehlad', nazov: (t) => t.moduly.prehlad, ikona: 'prehlad', nacitaj: () => import('./prehlad/nacitaj').then((m) => m.nacitaj()), zapis: () => true, pokoj: () => true },
  { id: 'nastenka', nazov: (t) => t.moduly.nastenka, ikona: 'nastenka', nacitaj: () => import('./nastenka/nacitaj').then((m) => m.nacitaj()), zapis: () => false, celaObrazovka: (casti) => casti[1] === 'tabula', pokoj: (casti) => casti[1] !== 'tabula', daSaVypnut: true },
  { id: 'recepty', nazov: (t) => t.moduly.recepty, ikona: 'recepty', nacitaj: () => import('./recepty/nacitaj').then((m) => m.nacitaj()), zapis: () => false, celaObrazovka: (casti) => casti[1] === 'varit', pokoj: (casti) => casti[0] !== 'novy' && casti[1] === undefined || casti[0] === 'jedalnicek', daSaVypnut: true },
  { id: 'dni', nazov: (t) => t.moduly.dni, ikona: 'darcek', nacitaj: () => import('./dni/nacitaj').then((m) => m.nacitaj()), zapis: () => false, pokoj: () => true, daSaVypnut: true, lenSukromne: true },
  { id: 'rozpocet', nazov: (t) => t.moduly.rozpocet, ikona: 'rozpocet', nacitaj: () => import('./rozpocet/nacitaj').then((m) => m.nacitaj()), zapis: () => false, pokoj: () => true, daSaVypnut: true, lenSukromne: true, nieDetom: true },
  { id: 'napady', nazov: (t) => t.moduly.napady, ikona: 'ziarovka', nacitaj: () => import('./napady/nacitaj').then((m) => m.nacitaj()), zapis: () => false, pokoj: () => true, daSaVypnut: true, lenSukromne: true },
  { id: 'hry', nazov: (t) => t.moduly.hry, ikona: 'hviezda', nacitaj: () => import('./hry/nacitaj').then((m) => m.nacitaj()), zapis: () => false, bezListy: (casti) => casti.length > 0, pokoj: (casti) => casti.length === 0, daSaVypnut: true },
  { id: 'ucitel', nazov: (t) => t.moduly.ucitel, ikona: 'skola', nacitaj: () => import('./ucitel/nacitaj').then((m) => m.nacitaj()), zapis: () => false, pokoj: (casti) => casti[0] !== 'odkazy', daSaVypnut: true, predvoleneVypnuty: true, jazyky: ['sk', 'cs'], lenSukromne: true, nieDetom: true },
  // Rodina je v podstate nastavenie, preto stojí hneď nad ním.
  { id: 'rodina', nazov: (t) => t.moduly.rodina, ikona: 'rodina', nacitaj: () => import('./rodina/Rodina.svelte').then((m) => m.default), zapis: () => false, pokoj: () => true },
  { id: 'nastavenia', nazov: (t) => t.moduly.nastavenia, ikona: 'nastavenia', nacitaj: () => import('./nastavenia/Obrazovky.svelte').then((m) => m.default), zapis: () => false, pokoj: (casti) => casti[0] !== 'napis' },
]

const nacitane = new Map<string, Obrazovka>()

/** Obrazovka hneď, ak je načítaná; inak sľub. Po neúspechu sa pri ďalšom pokuse načítava znova. */
export function obrazovka(m: Modul): Obrazovka | Promise<Obrazovka> {
  return (
    nacitane.get(m.id) ??
    m.nacitaj().then((o) => {
      nacitane.set(m.id, o)
      return o
    })
  )
}

export function najdiModul(id: string): Modul {
  return MODULY.find((m) => m.id === id) ?? MODULY[0]!
}
