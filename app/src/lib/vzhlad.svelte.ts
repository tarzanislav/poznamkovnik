// SPDX-License-Identifier: MPL-2.0
// Jazyk, deň a noc, farba, veľkosť písma, výška riadkov a zápis času. Platia len pre toto zariadenie (0001 §6).
//
// Pravdivé miesto je `nastavenia.zariadenie` v jadre. V localStorage je len odtlačok,
// aby public/vzhlad.js vedel nastaviť farby skôr, než sa jadro otvorí, a aby okno nebliklo.

import type { Jadro } from '@poznamkovnik/jadro'
import { type Jazyk, JAZYKY, jazykZariadenia, kodPreZariadenie } from '../texty/jazyky'
import { sNezlomitelnymi } from '../texty/medzery'
import { sk, type Texty } from '../texty/sk'
import { pripravPismo } from './pismo'

export const REZIMY = ['auto', 'den', 'noc'] as const
export const FARBY = ['salvia', 'salvia-tmava', 'krajina', 'pastel', 'vychod', 'vychod-kresba', 'klasik', 'grafit', 'slivka'] as const
export const PISMA = ['bezne', 'vacsie', 'najvacsie'] as const
/** Výška riadkov v zoznamoch (styl/tokeny.css). */
export const RIADKY = ['nizke', 'bezne', 'vysoke'] as const
/** „17:00“, alebo „5:00 PM“. */
export const HODINY = ['24', '12'] as const

export type Rezim = (typeof REZIMY)[number]
export type Farba = (typeof FARBY)[number]
export type Pismo = (typeof PISMA)[number]
export type Riadky = (typeof RIADKY)[number]
export type Hodiny = (typeof HODINY)[number]

export interface Vzhlad {
  readonly jazyk: Jazyk
  readonly rezim: Rezim
  readonly farba: Farba
  readonly pismo: Pismo
  readonly riadky: Riadky
  readonly hodiny: Hodiny
}

const KLUC = 'm0.vzhlad'
const ODTLACOK = 'poznamkovnik-vzhlad'

/** Texty ostatných jazykov sa načítajú, až keď ich treba. Bez internetu ich podá pomocný skript (zostavenie/sw.js). */
const NACITANIE: Readonly<Record<Exclude<Jazyk, 'sk'>, () => Promise<Texty>>> = {
  cs: () => import('../texty/cs').then((m) => m.cs),
  en: () => import('../texty/en').then((m) => m.en),
  de: () => import('../texty/de').then((m) => m.de),
  // Písmo azbuky patrí k ruštine, aby ho iné jazyky vôbec nesťahovali.
  ru: () => Promise.all([import('../texty/ru'), pripravPismo().catch(() => {})]).then(([m]) => m.ru),
}
const nacitane = new Map<Jazyk, Texty>()

const jazykyZariadenia = (): readonly string[] => (typeof navigator === 'undefined' ? [] : (navigator.languages ?? []))

/** Texty modulov, ktoré sa načítali až pri otvorení; po zmene jazyka sa vymenia spolu s ostatnými. */
const textyModulov: ((jazyk: Jazyk) => Promise<unknown>)[] = []

/** Jazyky, ktoré sa práve načítavajú. */
const nacitavane = new Set<Promise<void>>()

/** Modul s vlastnými textami ich pred prvým zobrazením takto prihlási. */
export async function pripojTexty(nacitajModul: (jazyk: Jazyk) => Promise<unknown>): Promise<void> {
  textyModulov.push(nacitajModul)
  // Načítavanie, ktoré začalo skôr, o tomto module nevie; bez čakania by sa zobrazil bez textov.
  await Promise.allSettled(nacitavane)
  // Keď sa zvolený jazyk načítať nedá, celá aplikácia je po slovensky (`txt`).
  await Promise.all([...(nacitane.size > 0 ? nacitane.keys() : (['sk'] as const))].map(nacitajModul))
}

async function nacitaj(jazyk: Jazyk): Promise<void> {
  if (nacitane.has(jazyk)) return
  const praca = nacitajVsetky(jazyk)
  nacitavane.add(praca)
  try {
    await praca
  } finally {
    nacitavane.delete(praca)
  }
}

async function nacitajVsetky(jazyk: Jazyk): Promise<void> {
  await Promise.all(textyModulov.map((f) => f(jazyk)))
  const texty: Texty = jazyk === 'sk' ? sk : await NACITANIE[jazyk]()
  nacitane.set(jazyk, { ...sNezlomitelnymi(texty, jazyk), kod: kodPreZariadenie(jazyk, texty.kod, jazykyZariadenia()) })
}

const jeden = <T extends string>(moznosti: readonly T[], hodnota: unknown, inak: T): T =>
  moznosti.includes(hodnota as T) ? (hodnota as T) : inak

export function overVzhlad(hodnota: unknown, jazyk: Jazyk): Vzhlad {
  const h = (typeof hodnota === 'object' && hodnota !== null ? hodnota : {}) as Record<string, unknown>
  return {
    jazyk: jeden(JAZYKY, h.jazyk, jazyk),
    rezim: jeden(REZIMY, h.rezim, 'auto'),
    farba: jeden(FARBY, h.farba, 'salvia'),
    pismo: jeden(PISMA, h.pismo, 'bezne'),
    riadky: jeden(RIADKY, h.riadky, 'bezne'),
    hodiny: jeden(HODINY, h.hodiny, '24'),
  }
}

function zOdtlacku(): Vzhlad {
  const jazyk = jazykZariadenia(jazykyZariadenia())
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
export const txt = (): Texty => nacitane.get(teraz.jazyk) ?? sk

function pouzi(v: Vzhlad): void {
  teraz = v
  const koren = document.documentElement
  const noc = v.rezim === 'noc' || (v.rezim === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches)
  koren.lang = v.jazyk
  koren.dataset.rezim = noc ? 'noc' : 'den'
  koren.dataset.farba = v.farba
  koren.dataset.pismo = v.pismo
  koren.dataset.riadky = v.riadky
  // Lišta telefónu má farbu plochy pod papierom.
  const lista = document.querySelector('meta[name="theme-color"]')
  lista?.setAttribute('content', getComputedStyle(document.body).backgroundColor)
  try {
    localStorage.setItem(ODTLACOK, JSON.stringify(v))
  } catch {
    // Bez odtlačku len pri ďalšom otvorení na chvíľu blikne predvolený vzhľad.
  }
}

/** Posledná zmena vyhráva, aj keď sa texty skôr zvoleného jazyka načítajú neskôr. */
let poradie = 0

async function prejdiNa(v: Vzhlad): Promise<boolean> {
  const moje = ++poradie
  await nacitaj(v.jazyk)
  if (moje !== poradie) return false
  pouzi(v)
  return true
}

/** Vráti `false`, ak sa texty zvoleného jazyka nepodarilo načítať; vtedy sa nezmení nič. */
export async function nastavVzhlad(zmena: Partial<Vzhlad>): Promise<boolean> {
  const novy = { ...teraz, ...zmena }
  try {
    if (nacitane.has(novy.jazyk)) {
      poradie++
      pouzi(novy)
    } else if (!(await prejdiNa(novy))) return true
  } catch {
    return false
  }
  void jadro?.nastavenia.nastavZariadenie(KLUC, novy).catch(() => {})
  return true
}

/** Zavolá sa raz pri štarte, ešte pred prvým vykreslením. */
export async function spustiVzhlad(): Promise<void> {
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => pouzi(teraz))
  try {
    await nacitaj(teraz.jazyk)
  } catch {
    // Texty jazyka sa nenačítali: aplikácia sa radšej otvorí po slovensky, než vôbec. Voľba jazyka ostane.
  }
  pouzi(teraz)
}

export async function pripojVzhlad(j: Jadro): Promise<void> {
  jadro = j
  const ulozene = await j.nastavenia.zariadenie<unknown>(KLUC, null).pripravene()
  if (ulozene) await prejdiNa(overVzhlad(ulozene, teraz.jazyk))
  else void j.nastavenia.nastavZariadenie(KLUC, teraz).catch(() => {})
}
