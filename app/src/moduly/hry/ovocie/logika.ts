// SPDX-License-Identifier: MPL-2.0
// Ovocný sad: pravidlá ako čisté funkcie. Políčko má 0 (voľné) alebo poradie ovocia od 1; kresby a mená sú inde.

import { nahodaZo } from '../nahoda'

export const N = 4
/** Od najmenšieho po najväčšie; mená sú aj mená obrázkov `hra-<meno>.webp`. Poradie sa po vydaní nemení, je v uloženej hre. */
export const OVOCIE = ['cucoriedky', 'ceresne', 'jahoda', 'slivka', 'citron', 'pomaranc', 'jablko', 'hruska', 'hrozno', 'ananas', 'melon'] as const
export type Ovocie = (typeof OVOCIE)[number]
export const NAJVACSIE = OVOCIE.length

/** Koľko bodov dá ovocie, ktoré vzniklo spojením (index = jeho poradie); posledné je zber dvoch melónov do koša. */
const BODY = [0, 0, 2, 5, 10, 20, 40, 80, 160, 320, 640, 1280, 3000] as const

export const SMERY = ['hore', 'vpravo', 'dole', 'vlavo'] as const
export type Smer = (typeof SMERY)[number]

export interface StavSadu {
  readonly pole: readonly number[]
  readonly body: number
  /** Ten istý zárodok a ťah dá to isté nové ovocie, preto sa vrátením ťahu nedá losovať znova. */
  readonly zarodok: number
  /** Najväčšie dopestované ovocie. */
  readonly najvacsie: number
  /** Koľkokrát sa zbieralo do koša. */
  readonly kosov: number
}
export interface Pohyb {
  readonly od: number
  readonly kam: number
}
export interface Posun {
  readonly pole: readonly number[]
  /** Kam sa posunulo ktoré ovocie; len to, čo sa naozaj pohlo alebo spojilo. */
  readonly pohyby: readonly Pohyb[]
  /** Políčka, kde sa dve spojili, a čo tam vzniklo; `druh` o jedno väčší než melón je zber do koša a políčko ostane voľné. */
  readonly spojenia: readonly { readonly kde: number; readonly druh: number }[]
  readonly body: number
}

/** Políčka jedného radu v poradí od steny, ku ktorej sa posúva. */
const rad = (smer: Smer, k: number): readonly number[] =>
  Array.from({ length: N }, (_, i) => {
    const j = smer === 'hore' || smer === 'vlavo' ? i : N - 1 - i
    return smer === 'hore' || smer === 'dole' ? j * N + k : k * N + j
  })

/** Všetko sa posunie až k stene; každé ovocie sa v jednom ťahu spojí najviac raz. `undefined`, keď sa nič nepohne. */
export function posun(pole: readonly number[], smer: Smer): Posun | undefined {
  const nove = Array<number>(N * N).fill(0)
  const pohyby: Pohyb[] = []
  const spojenia: { kde: number; druh: number }[] = []
  for (let k = 0; k < N; k++) {
    const miesta = rad(smer, k)
    let ciel = 0
    let caka: number | undefined
    for (const od of miesta) {
      const druh = pole[od]!
      if (!druh) continue
      if (caka === druh) {
        const kde = miesta[ciel - 1]!
        const vacsi = druh + 1
        nove[kde] = vacsi > NAJVACSIE ? 0 : vacsi
        spojenia.push({ kde, druh: vacsi })
        pohyby.push({ od, kam: kde })
        caka = undefined
        // Po zbere ostane miesto prázdne a ďalšie ovocie sa doň posunie.
        if (vacsi > NAJVACSIE) ciel--
        continue
      }
      const kam = miesta[ciel++]!
      nove[kam] = druh
      caka = druh
      if (kam !== od) pohyby.push({ od, kam })
    }
  }
  if (pohyby.length === 0) return undefined
  // Viac spojení jedným ťahom: za každé ďalšie o polovicu viac.
  const zaklad = spojenia.reduce((s, x) => s + BODY[x.druh]!, 0)
  return { pole: nove, pohyby, spojenia, body: Math.round(zaklad * (1 + Math.max(0, spojenia.length - 1) / 2)) }
}

/** Pridá čučoriedky, z desiatich prípadov raz čerešne. */
export function pridaj(pole: readonly number[], zarodok: number): { readonly pole: readonly number[]; readonly kde: number | undefined; readonly zarodok: number } {
  const r = nahodaZo(zarodok)
  const volne = pole.flatMap((d, i) => (d ? [] : [i]))
  if (volne.length === 0) return { pole, kde: undefined, zarodok }
  const kde = volne[Math.floor(r() * volne.length)]!
  return { pole: pole.with(kde, r() < 0.1 ? 2 : 1), kde, zarodok: Math.floor(r() * 4294967296) }
}

export function novySad(zarodok: number): StavSadu {
  const a = pridaj(Array<number>(N * N).fill(0), zarodok)
  const b = pridaj(a.pole, a.zarodok)
  return { pole: b.pole, body: 0, zarodok: b.zarodok, najvacsie: Math.max(...b.pole), kosov: 0 }
}

export function tahaj(s: StavSadu, smer: Smer): { readonly stav: StavSadu; readonly posun: Posun; readonly nove: number | undefined } | undefined {
  const p = posun(s.pole, smer)
  if (!p) return undefined
  const { pole, kde, zarodok } = pridaj(p.pole, s.zarodok)
  const zbery = p.spojenia.filter((x) => x.druh > NAJVACSIE).length
  return { stav: { pole, body: s.body + p.body, zarodok, najvacsie: Math.max(s.najvacsie, ...pole), kosov: s.kosov + zbery }, posun: p, nove: kde }
}

export const daSaTahat = (pole: readonly number[]): boolean => SMERY.some((m) => posun(pole, m) !== undefined)

const cele = (x: unknown, od: number, po: number): x is number => Number.isInteger(x) && (x as number) >= od && (x as number) <= po
export function platny(x: unknown): x is StavSadu {
  const s = x as StavSadu | null
  return !!s && Array.isArray(s.pole) && s.pole.length === N * N && s.pole.every((d) => cele(d, 0, NAJVACSIE)) && s.pole.some(Boolean) && cele(s.body, 0, 1e9) && cele(s.zarodok, 0, 4294967295) && cele(s.najvacsie, 1, NAJVACSIE) && cele(s.kosov, 0, 1e6) && daSaTahat(s.pole)
}
