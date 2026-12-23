// SPDX-License-Identifier: MPL-2.0
//
// Rozhranie platformy: všetko, čo sa v prehliadači, na Androide a vo Windows robí inak.
// Obrazovky nikdy nevolajú prehliadač ani Tauri priamo, vždy len toto rozhranie.
// Implementácie: web.ts (prehliadač a iPhone), neskôr tauri.ts (Android, Windows). Výber: index.ts.

import type { Platforma, Uschova } from '@poznamkovnik/jadro'

export type VysledokUkonu = 'hotovo' | 'zrusene' | 'nejde'
/** `treba_tuknut`: systém okno otvorí, len ak oň človek požiada novým ťuknutím. */
export type VysledokUlozenia = VysledokUkonu | 'treba_tuknut'

/** Ako sa dá aplikácia pridať na plochu. */
export type Instalacia =
  /** Už beží ako aplikácia, alebo sa pridať nedá. */
  | 'netreba'
  /** Prehliadač ponúkne vlastné okno; zavolaj `nainstaluj()`. */
  | 'tlacidlo'
  /** iPhone a iPad: človek to urobí ručne cez Zdieľať → Pridať na plochu. */
  | 'navod_iphone'
  /** Android bez vlastnej ponuky: cez ponuku prehliadača. */
  | 'navod_android'

export interface ObalPlatformy {
  readonly platforma: Platforma
  /** Verzia aplikácie, napr. "0.1.0". */
  readonly verzia: string
  /** Názov zariadenia, ktorý uvidia ostatní, napr. "Samsung A54" alebo "Chrome, Windows". */
  nazovZariadenia(): Promise<string>

  /** Bezpečné uloženie kľúčov (0003 §8). */
  readonly uschova: Uschova

  /** Dá sa otvoriť systémové okno zdieľania? */
  readonly vieZdielat: boolean
  zdielaj(co: { readonly nazov: string; readonly text: string }): Promise<VysledokUkonu>
  /** Uloží súbor tam, kde ho človek nájde (Stiahnuté, výber priečinka, okno zdieľania). */
  ulozSubor(nazov: string, obsah: Blob): Promise<VysledokUlozenia>
  /** Vytlačí to, čo je práve určené na tlač (`@media print`). */
  vytlac(): Promise<VysledokUkonu>
  skopiruj(text: string): Promise<VysledokUkonu>

  /**
   * Otvorí zadný fotoaparát a pustí obraz do `video`. Odmietnutie hodí chybu s menom
   * `NotAllowedError`, chýbajúci fotoaparát `NotFoundError`. Vrátená funkcia fotoaparát vypne.
   */
  otvorFotoaparat(video: HTMLVideoElement): Promise<() => void>

  /** Nechá obrazovku svietiť (režim v obchode). Vrátená funkcia to zruší. */
  nechajSvietit(): Promise<() => void>

  /** Prechod do pozadia a späť. Vracia zrušenie. */
  priPozadi(volaj: (vPozadi: boolean) => void): () => void

  instalacia(): Instalacia
  /** Zavolá sa, keď sa zmení odpoveď `instalacia()`. */
  priInstalacii(volaj: () => void): () => void
  nainstaluj(): Promise<VysledokUkonu>

  /** Požiada systém, aby dáta aplikácie sám nemazal. */
  chranUlozisko(): Promise<boolean>

  /** Novšia verzia čaká. Vracia zrušenie. */
  priNovejVerzii(volaj: () => void): () => void
  /** Prejde na čakajúcu verziu; volaj až po uložení rozpísaného. */
  prejdiNaNovuVerziu(): Promise<void>
  /** Koľko z novej verzie sa už stiahlo (0–1). Má ju len obal, ktorý sťahuje celý súbor. */
  priPostupeAktualizacie?(volaj: (podiel: number) => void): () => void

  /** Text, ktorý človek poslal do Poznámkovníka z inej aplikácie. V prehliadači chýba. */
  priZdielanomTexte?(volaj: (co: { readonly nazov?: string; readonly text: string }) => void): () => void
}
