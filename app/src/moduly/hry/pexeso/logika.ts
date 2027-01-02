// SPDX-License-Identifier: MPL-2.0
// Pravidlá pexesa. Otočené karty sú v poradí; po druhej sa rozhodne, či ostanú, alebo sa vrátia.

import { type Nahoda, zamiesaj } from '../nahoda'

export interface StavPexesa {
  /** Na každom mieste číslo obrázka; dvojica má rovnaké. */
  readonly karty: readonly number[]
  /** Kto ktorú dvojicu našiel: číslo hráča, alebo -1. */
  readonly nasiel: readonly number[]
  readonly otocene: readonly number[]
  readonly naTahu: number
  readonly tahy: number
}
export const VELKOSTI: Readonly<Record<string, number>> = { k12: 12, k20: 20, k30: 30 }

/** `obrazky` sú čísla z celej sady; vyberie sa z nich toľko, koľko dvojíc treba. */
export function rozdaj(kariet: number, obrazkov: number, r: Nahoda): StavPexesa {
  const vybrane = zamiesaj(Array.from({ length: obrazkov }, (_, i) => i), r).slice(0, kariet / 2)
  return { karty: zamiesaj([...vybrane, ...vybrane], r), nasiel: Array<number>(kariet).fill(-1), otocene: [], naTahu: 0, tahy: 0 }
}

export const daSaOtocit = (s: StavPexesa, i: number): boolean => s.nasiel[i] === -1 && !s.otocene.includes(i) && s.otocene.length < 2

export function otoc(s: StavPexesa, i: number): StavPexesa {
  if (!daSaOtocit(s, i)) return s
  const otocene = [...s.otocene, i]
  return { ...s, otocene, tahy: s.tahy + (otocene.length === 2 ? 1 : 0) }
}

export const jeDvojica = (s: StavPexesa): boolean => s.otocene.length === 2 && s.karty[s.otocene[0]!] === s.karty[s.otocene[1]!]

/** Po druhej karte: dvojica ostane a hráč ide znova, inak sa otočia späť a ide ďalší. */
export function vyhodnot(s: StavPexesa, hracov: number): StavPexesa {
  if (s.otocene.length < 2) return s
  if (jeDvojica(s)) return { ...s, nasiel: s.nasiel.map((h, i) => (s.otocene.includes(i) ? s.naTahu : h)), otocene: [] }
  return { ...s, otocene: [], naTahu: (s.naTahu + 1) % hracov }
}

export const dvojicHraca = (s: StavPexesa, h: number): number => s.nasiel.filter((x) => x === h).length / 2
export const hotove = (s: StavPexesa): boolean => s.nasiel.every((x) => x !== -1)
/** Hráči s najviac dvojicami; viac než jeden je remíza. */
export function vitazi(s: StavPexesa, hracov: number): readonly number[] {
  const body = Array.from({ length: hracov }, (_, h) => dvojicHraca(s, h))
  const naj = Math.max(...body)
  return body.flatMap((b, h) => (b === naj ? [h] : []))
}

export function platny(x: unknown, kariet: number, obrazkov: number, hracov: number): x is StavPexesa {
  const s = x as Partial<StavPexesa> | null | undefined
  const cisla = (m: unknown, od: number, po: number): m is number[] => Array.isArray(m) && m.every((c) => Number.isInteger(c) && c >= od && c < po)
  return !!s && cisla(s.karty, 0, obrazkov) && s.karty.length === kariet && s.karty.every((c) => s.karty!.filter((d) => d === c).length === 2) && cisla(s.nasiel, -1, hracov) && s.nasiel.length === kariet && cisla(s.otocene, 0, kariet) && s.otocene.length <= 2 && cisla([s.naTahu], 0, hracov) && Number.isInteger(s.tahy)
}

/** Mriežka, v ktorej sú karty (3 : 4) na danom mieste najväčšie, a bez zvyšku, keď sa dá. */
export function rozloz(kariet: number, sirka: number, vyska: number, medzera: number): { readonly stlpcov: number; readonly riadkov: number; readonly w: number } {
  let naj = { stlpcov: 1, riadkov: kariet, w: 0 }
  for (let stlpcov = 2; stlpcov <= kariet / 2; stlpcov++) {
    if (kariet % stlpcov) continue
    const riadkov = kariet / stlpcov
    const w = Math.min((sirka - medzera * (stlpcov - 1)) / stlpcov, ((vyska - medzera * (riadkov - 1)) / riadkov) / 1.22)
    if (w > naj.w) naj = { stlpcov, riadkov, w }
  }
  return naj
}
