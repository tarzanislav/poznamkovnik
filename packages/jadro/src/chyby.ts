// SPDX-License-Identifier: MPL-2.0
import type { ChybaJadra, KodChyby } from './rozhranie'

/** Chyba, ktorú jadro vracia modulom. Text je pre vývojára; používateľovi hovorí rozhranie podľa `kod`. */
export class Chyba extends Error implements ChybaJadra {
  readonly kod: KodChyby
  constructor(kod: KodChyby, sprava?: string, moznosti?: { cause?: unknown }) {
    super(sprava ?? kod, moznosti)
    this.name = 'ChybaJadra'
    this.kod = kod
  }
}

export function jeChybaJadra(e: unknown): e is ChybaJadra {
  return e instanceof Error && typeof (e as { kod?: unknown }).kod === 'string'
}

/** Modul alebo operácia, ktorá v tejto verzii ešte nie je. */
export function esteNieJe(co: string): Chyba {
  return new Chyba('este_nie_je', `${co}: v tejto verzii ešte nie je`)
}
