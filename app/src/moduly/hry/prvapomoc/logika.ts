// SPDX-License-Identifier: MPL-2.0
// Prvá pomoc: rytmus stláčania hrudníka a čo ktorý krok vie navyše. Texty a poradie krokov sú v obsahu obj-prvapomoc.

/** Odporúčané tempo je 100 až 120 stlačení za minútu, držíme stred. */
export const TEMPO = 110
export const DIELIK = 60_000 / TEMPO
/** Koľko miesta nechá metronóm na dva vdychy. */
export const NA_VDYCHY = 5000
export type Rezim = 'vdychy' | 'stale'

export interface Uder {
  readonly faza: 'stlac' | 'vdych'
  /** 1 až 30 pri stláčaní, 1 alebo 2 pri vdychoch. */
  readonly cislo: number
  /** Ako ďaleko je v tomto stlačení alebo vdychu, 0 až 1. */
  readonly podiel: number
  /** Poradie od spustenia; keď sa zmení, má zaznieť tik. */
  readonly poradie: number
}
/** Kde je rytmus `ms` milisekúnd po spustení. */
export function uder(ms: number, rezim: Rezim): Uder {
  const t = Math.max(0, ms)
  if (rezim === 'stale') {
    const n = Math.floor(t / DIELIK)
    return { faza: 'stlac', cislo: (n % 30) + 1, podiel: t / DIELIK - n, poradie: n }
  }
  const kolo = 30 * DIELIK + NA_VDYCHY
  const k = Math.floor(t / kolo)
  const v = t - k * kolo
  const n = Math.floor(v / DIELIK)
  if (n < 30) return { faza: 'stlac', cislo: n + 1, podiel: v / DIELIK - n, poradie: k * 32 + n }
  const vdych = Math.min(1, Math.floor(((v - 30 * DIELIK) / NA_VDYCHY) * 2))
  return { faza: 'vdych', cislo: vdych + 1, podiel: ((v - 30 * DIELIK) / NA_VDYCHY) * 2 - vdych, poradie: k * 32 + 30 + vdych }
}

export interface Krok {
  readonly id: string
  readonly text: string
  /** Druhá, menej naliehavá veta. */
  readonly pozn?: string
}
export interface Situacia {
  readonly id: string
  readonly nazov: string
  readonly kratko: string
  readonly kroky: readonly Krok[]
}
/** Kroky, pri ktorých sa dá odmerať čas, v minútach. */
export const MINUTY: Readonly<Record<string, number>> = { 'krvacanie-drz': 10, 'popalenina-chlad': 20, 'nos-stlac': 10 }
/** Kroky, z ktorých sa dá prejsť rovno na oživovanie. */
export const NA_OZIVOVANIE: readonly string[] = ['stabilizovana-sleduj', 'dusenie-nereaguje', 'dojca-nereaguje', 'mrtvica-sleduj', 'infarkt-sleduj', 'odpadnutie-volaj']
/** 112 platí v celej Európskej únii; 155 je záchranka na Slovensku aj v Česku, preto ho vidí len slovenčina a čeština. */
export const cislaVolania = (jazyk: string): readonly string[] => (jazyk === 'sk' || jazyk === 'cs' ? ['112', '155'] : ['112'])
export const casMinutky = (sekund: number): string => `${Math.floor(sekund / 60)}:${String(Math.floor(sekund % 60)).padStart(2, '0')}`
