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
  /** Podmienka alebo výnimka; ukáže sa nad pokynom, aby ju človek čítal skôr, než niečo urobí. */
  readonly pozor?: string
  /** Druhá, menej naliehavá veta. */
  readonly pozn?: string
  /** Odpovede na otázku v texte; kam vedú, je vo `VOLBY`. */
  readonly volby?: readonly string[]
  /** Tlačidlo na zvláštny prípad; kam vedie, je v `ODBOCKY`. */
  readonly odbocka?: string
}
export interface Situacia {
  readonly id: string
  readonly nazov: string
  readonly kratko: string
  readonly kroky: readonly Krok[]
}
/** Kroky, pri ktorých sa dá odmerať čas, v minútach. Pri krvácaní ani oživovaní nie sú: čakanie by tam škodilo. */
export const MINUTY: Readonly<Record<string, number>> = { 'popalenina-chlad': 20, 'nos-stlac': 10 }

/**
 * Postupy sa vetvia, aby človek nikdy nevidel pokyn pre inú situáciu, než v akej je. Cieľ je `<situácia>` alebo `<situácia>:<krok>`,
 * `<:<krok>` je krok v postupe, z ktorého sa sem prišlo, a `domov` zoznam situácií.
 */
export const VOLBY: Readonly<Record<string, readonly string[]>> = {
  'nereaguje-dych': ['vek', 'stabilizovana:uraz'],
  'vek-kto': ['kpr:ruky', 'kprdieta', 'kprdojca', 'kpr:topenie'],
  'vekvoda-kto': ['kpr:topenie', 'kprdieta', 'kprdojca'],
  'dusenie-kasli': ['kasle', 'dusenie:volaj'],
  'dojca-kasli': ['kasle', 'dojca:volaj'],
  'kasle-povzbud': ['<:volaj', 'domov'],
  'krvacanie-drz': ['krvacanie:obvaz', 'krvacanie:skrtidlo', 'tlacdalej'],
  'topenie-dych': ['vekvoda', 'topenie:teplo'],
  'odpadnutie-ako': ['nereaguje:volaj', 'odpadnutie:vstat', 'odpadnutie:lahni'],
  'teplo-ako': ['teplo:tien', 'upal', 'nereaguje:volaj'],
  'stabilizovana-uraz': ['uraz', 'stabilizovana:nohy'],
}
export const ODBOCKY: Readonly<Record<string, string>> = { 'krvacanie-tlac': 'hrudrana', 'topenie-teplo': 'stabilizovana:uraz', 'aed-dokedy': 'stabilizovana:uraz', 'teplo-voda': 'upal' }
/** Kam ide Ďalej, keď to nie je nasledujúci krok. */
export const DALEJ: Readonly<Record<string, string>> = {
  'kpr-rytmus': 'aed', 'kprdieta-rytmus': 'aed', 'kprdojca-rytmus': 'aed',
  'krvacanie-skrtidlo': 'krvacanie:teplo', 'tlacdalej-tlac': 'krvacanie:teplo', 'hrudrana-nechaj': 'krvacanie:teplo',
}
/** Postupy, do ktorých sa dá prísť len z iného; na zozname situácií nie sú. */
export const SKRYTE: readonly string[] = ['vek', 'vekvoda', 'kpr', 'kprdieta', 'kprdojca', 'aed', 'kasle', 'tlacdalej', 'hrudrana', 'upal', 'uraz']
/** Oživuje sa: tlačidlo „Nereaguje“ už nemá čo ponúknuť. */
export const OZIVUJE: readonly string[] = ['nereaguje', 'vek', 'vekvoda', 'kpr', 'kprdieta', 'kprdojca', 'aed']
/** Tlačidlo, ktoré je v každom inom postupe stále po ruke. Komu sa pomáha pri dusení alebo v bezvedomí, tomu sa dych už znova nekontroluje. */
export const akNereaguje = (situacia: string): string => ({ dusenie: 'vek', kasle: 'vek', stabilizovana: 'vek', uraz: 'vek', dojca: 'kprdojca' })[situacia] ?? 'nereaguje:volaj'
/** Kto nemá nacvičené vdychy, dospelého len stláča; pri deťoch sú vdychy dôležitejšie, preto sa s nimi začína. */
export const rezimPre = (situacia: string): Rezim => (situacia === 'kpr' ? 'stale' : 'vdychy')

/** 112 platí v celej Európskej únii; 155 je záchranka na Slovensku aj v Česku, preto ho vidí len slovenčina a čeština. */
export const cislaVolania = (jazyk: string): readonly string[] => (jazyk === 'sk' || jazyk === 'cs' ? ['112', '155'] : ['112'])
export const casMinutky = (sekund: number): string => `${Math.floor(sekund / 60)}:${String(Math.floor(sekund % 60)).padStart(2, '0')}`
