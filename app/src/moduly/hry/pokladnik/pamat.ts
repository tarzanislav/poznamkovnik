// SPDX-License-Identifier: MPL-2.0
// Kde si cvičná predajňa pamätá smenu, nastavenie a doplnky. V Poznámkovníku sú to nastavenia zariadenia, v samostatnej
// aplikácii vlastná databáza; obrazovky rozdiel nepoznajú (docs/rozhodnutia/0034).

export interface Pamat {
  /** `false`: po zatvorení sa všetko zabudne a treba to povedať. */
  readonly trvala: boolean
  nacitaj(kluc: string): Promise<unknown>
  uloz(kluc: string, hodnota: unknown): Promise<void>
  zmaz(kluc: string): Promise<void>
}

/** To, čo sa v Poznámkovníku a v samostatnej aplikácii robí inak. */
export interface Okolie {
  readonly pamat: Pamat
  readonly verzia: string
  ulozSubor(obsah: Blob, nazov: string): Promise<boolean>
  vytlac(): void
  /** Obrazovka nezhasne, kým sa nezavolá vrátená funkcia. */
  nechajSvietit(): Promise<() => void>
  /** V Poznámkovníku späť do Oddychu; samostatná aplikácia nemá kam. */
  readonly spat?: () => void
}
