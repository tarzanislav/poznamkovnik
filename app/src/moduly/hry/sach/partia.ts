// SPDX-License-Identifier: MPL-2.0
// Partia je zoznam ťahov od začiatku. Z neho sa vždy dopočíta doska, figúrky (každá má stálu totožnosť, preto sa vie
// plynulo presunúť aj pri vrátení ťahu) a či sa hra skončila.

import { druh, type Farba, KRAL, kam, odkial, premena, Sach, type Tah } from './pravidla'

export interface Figurka {
  readonly id: number
  /** 1 až 6, znamienko je farba. */
  readonly f: number
  /** Políčko 0 až 63, vľavo hore je 0; zobratá stojí tam, kde padla. */
  readonly pole: number
  readonly zobrata?: true
}
export type Koniec = 'mat' | 'pat' | 'opakovanie' | 'patdesiat' | 'figury'
export interface Partia {
  readonly sach: Sach
  readonly figurky: readonly Figurka[]
  /** V poradí, ako padali. */
  readonly zobrate: readonly number[]
  readonly tahy: readonly Tah[]
  readonly mozne: readonly Tah[]
  readonly vSachu: boolean
  readonly koniec: Koniec | undefined
  readonly naTahu: Farba
}

/** Vnútorné políčko (rad × 16 + stĺpec, a1 = 0) na 0 až 63 zľava zhora a späť. */
export const naPole = (p: number): number => (7 - (p >> 4)) * 8 + (p & 7)
export const zPola = (p: number): number => (7 - (p >> 3)) * 16 + (p & 7)
export const menoPola = (p: number): string => 'abcdefgh'[p & 7]! + (8 - (p >> 3))

/** `undefined`, keď sa ťahy podľa pravidiel nedajú zahrať (poškodený alebo cudzí záznam). */
export function prehraj(tahy: readonly Tah[]): Partia | undefined {
  const s = new Sach()
  const fig: { id: number; f: number; pole: number; zobrata?: true }[] = []
  for (let p = 0; p < 64; p++) if (s.d[zPola(p)]) fig.push({ id: p, f: s.d[zPola(p)]!, pole: p })
  const zobrate: number[] = []
  const videne = new Map<string, number>()
  const zapis = () => {
    const k = s.odtlacok().join()
    videne.set(k, (videne.get(k) ?? 0) + 1)
    return videne.get(k)!
  }
  zapis()
  let opakovani = 1
  for (const t of tahy) {
    if (!s.tahy().includes(t)) return undefined
    const [z, na] = [naPole(odkial(t)), naPole(kam(t))]
    const ja = s.naTahu
    const kde = druh(t) === 1 ? naPole(kam(t) - 16 * ja) : na
    const padla = fig.find((x) => x.pole === kde && !x.zobrata)
    const ide = fig.find((x) => x.pole === z && !x.zobrata)!
    if (padla) {
      padla.zobrata = true
      zobrate.push(padla.f)
    }
    ide.pole = na
    if (premena(t)) ide.f = premena(t) * ja
    if (druh(t) === 2) {
      const veza = fig.find((x) => x.pole === (na > z ? na + 1 : na - 2) && !x.zobrata)!
      veza.pole = na > z ? na - 1 : na + 1
    }
    s.urob(t)
    opakovani = zapis()
  }
  const mozne = s.tahy()
  const vSachu = s.sach()
  const koniec: Koniec | undefined =
    mozne.length === 0 ? (vSachu ? 'mat' : 'pat') : s.malofiguriek() ? 'figury' : opakovani >= 3 ? 'opakovanie' : s.polTahov >= 100 ? 'patdesiat' : undefined
  return { sach: s, figurky: fig, zobrate, tahy, mozne: koniec ? [] : mozne, vSachu, koniec, naTahu: s.naTahu }
}

export const poleKrala = (p: Partia): number => p.figurky.find((x) => x.f === KRAL * p.naTahu)!.pole
