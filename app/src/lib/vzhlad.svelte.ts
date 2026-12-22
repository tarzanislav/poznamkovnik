// SPDX-License-Identifier: MPL-2.0
// Jazyk, deň a noc, farba a veľkosť písma. Platia len pre toto zariadenie (0001 §6).
//
// Pravdivé miesto je `nastavenia.zariadenie` v jadre. V localStorage je len odtlačok,
// aby public/vzhlad.js vedel nastaviť farby skôr, než sa jadro otvorí, a aby okno nebliklo.

import type { Jadro } from '@poznamkovnik/jadro'
import { cs } from '../texty/cs'
import { sk, type Texty } from '../texty/sk'

export const JAZYKY = ['sk', 'cs'] as const
export const REZIMY = ['auto', 'den', 'noc'] as const
export const FARBY = ['salvia', 'salvia-tmava', 'pastel', 'vychod', 'klasik', 'grafit', 'slivka'] as const
export const PISMA = ['bezne', 'vacsie', 'najvacsie'] as const

export type Jazyk = (typeof JAZYKY)[number]
export type Rezim = (typeof REZIMY)[number]
export type Farba = (typeof FARBY)[number]
export type Pismo = (typeof PISMA)[number]

export interface Vzhlad {
  readonly jazyk: Jazyk
  readonly rezim: Rezim
  readonly farba: Farba
  readonly pismo: Pismo
}

const KLUC = 'm0.vzhlad'
const ODTLACOK = 'poznamkovnik-vzhlad'
const PREKLADY: Readonly<Record<Jazyk, Texty>> = { sk, cs }

const jeden = <T extends string>(moznosti: readonly T[], hodnota: unknown, inak: T): T =>
  moznosti.includes(hodnota as T) ? (hodnota as T) : inak

export function jazykZariadenia(jazyky: readonly string[]): Jazyk {
  for (const j of jazyky) {
    if (/^sk\b/i.test(j)) return 'sk'
    if (/^cs\b/i.test(j)) return 'cs'
  }
  return 'sk'
}

export function overVzhlad(hodnota: unknown, jazyk: Jazyk): Vzhlad {
  const h = (typeof hodnota === 'object' && hodnota !== null ? hodnota : {}) as Record<string, unknown>
  return {
    jazyk: jeden(JAZYKY, h.jazyk, jazyk),
    rezim: jeden(REZIMY, h.rezim, 'auto'),
    farba: jeden(FARBY, h.farba, 'salvia'),
    pismo: jeden(PISMA, h.pismo, 'bezne'),
  }
}

function zOdtlacku(): Vzhlad {
  const jazyk = jazykZariadenia(typeof navigator === 'undefined' ? [] : (navigator.languages ?? []))
  try {
    return overVzhlad(JSON.parse(localStorage.getItem(ODTLACOK) ?? 'null'), jazyk)
  } catch {
    return overVzhlad(undefined, jazyk)
  }
}

let teraz = $state.raw<Vzhlad>(zOdtlacku())
let jadro: Jadro | undefined

export const vzhlad = {
  get teraz() {
    return teraz
  },
}

/** Texty v zvolenom jazyku. V šablóne `txt().poznamky.hladat`; pri zmene jazyka sa prekreslí. */
export const txt = (): Texty => PREKLADY[teraz.jazyk]

function pouzi(v: Vzhlad): void {
  teraz = v
  const koren = document.documentElement
  const noc = v.rezim === 'noc' || (v.rezim === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches)
  koren.lang = v.jazyk
  koren.dataset.rezim = noc ? 'noc' : 'den'
  koren.dataset.farba = v.farba
  koren.dataset.pismo = v.pismo
  // Lišta telefónu má farbu plochy pod papierom.
  const lista = document.querySelector('meta[name="theme-color"]')
  lista?.setAttribute('content', getComputedStyle(document.body).backgroundColor)
  try {
    localStorage.setItem(ODTLACOK, JSON.stringify(v))
  } catch {
    // Bez odtlačku len pri ďalšom otvorení na chvíľu blikne predvolený vzhľad.
  }
}

export function nastavVzhlad(zmena: Partial<Vzhlad>): void {
  const novy = { ...teraz, ...zmena }
  pouzi(novy)
  void jadro?.nastavenia.nastavZariadenie(KLUC, novy).catch(() => {})
}

/** Zavolá sa raz pri štarte, ešte pred otvorením jadra. */
export function spustiVzhlad(): void {
  pouzi(teraz)
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => pouzi(teraz))
}

export async function pripojVzhlad(j: Jadro): Promise<void> {
  jadro = j
  const ulozene = await j.nastavenia.zariadenie<unknown>(KLUC, null).pripravene()
  if (ulozene) pouzi(overVzhlad(ulozene, teraz.jazyk))
  else if (teraz.jazyk) void j.nastavenia.nastavZariadenie(KLUC, teraz).catch(() => {})
}
