// SPDX-License-Identifier: MPL-2.0
// Krátky kvíz: z otázok vyberie niekoľko a zamieša odpovede. Otázky sú v obsahu aktivity.

import { type Nahoda, zamiesaj } from '../nahoda'

export interface Otazka {
  readonly id: string
  readonly otazka: string
  /** Prvá je správna; poradie na obrazovke je náhodné. */
  readonly moznosti: readonly string[]
  /** Jedna veta, prečo je to tak; ukáže sa po odpovedi. */
  readonly preco: string
  /** `hra-<obrazok>.webp`, ak patrí k otázke obrázok. */
  readonly obrazok?: string
}
export interface PripravenaOtazka extends Omit<Otazka, 'moznosti'> {
  readonly moznosti: readonly { readonly text: string; readonly spravna: boolean }[]
}
export const pripravKviz = (otazky: readonly Otazka[], pocet: number, r: Nahoda): readonly PripravenaOtazka[] =>
  zamiesaj(otazky, r).slice(0, pocet).map((o) => ({ ...o, moznosti: zamiesaj(o.moznosti.map((text, i) => ({ text, spravna: i === 0 })), r) }))
