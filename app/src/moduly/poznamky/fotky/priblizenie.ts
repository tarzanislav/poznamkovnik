// SPDX-License-Identifier: MPL-2.0
// Priblíženie a posun fotky na celej obrazovke. Čisté počty, aby sa dali skúšať bez prehliadača.

export interface Pohlad {
  /** 1 = celá fotka na obrazovke. */
  readonly mierka: number
  /** Posun stredu fotky od stredu plochy v bodoch obrazovky. */
  readonly x: number
  readonly y: number
}
export interface Plocha {
  /** Rozmer plochy a rozmer fotky (po otočení) pri mierke 1. */
  readonly sirka: number
  readonly vyska: number
  readonly fotkaSirka: number
  readonly fotkaVyska: number
}

export const NAJVIAC = 8
export const CELA: Pohlad = { mierka: 1, x: 0, y: 0 }

const medzi = (h: number, od: number, po: number): number => Math.min(po, Math.max(od, h))

/** Fotka neujde z obrazovky: okraj sa dá pritiahnuť najviac k okraju plochy. */
export function zarovnaj(p: Pohlad, r: Plocha): Pohlad {
  const mierka = medzi(p.mierka, 1, NAJVIAC)
  const [rx, ry] = [Math.max(0, (r.fotkaSirka * mierka - r.sirka) / 2), Math.max(0, (r.fotkaVyska * mierka - r.vyska) / 2)]
  return { mierka, x: medzi(p.x, -rx, rx) + 0, y: medzi(p.y, -ry, ry) + 0 }
}

/** Zmena mierky okolo bodu (od stredu plochy): čo je pod prstom, ostane pod prstom. */
export function priblizK(p: Pohlad, mierka: number, bod: { readonly x: number; readonly y: number }, r: Plocha): Pohlad {
  const nova = medzi(mierka, 1, NAJVIAC)
  const k = nova / p.mierka
  return zarovnaj({ mierka: nova, x: bod.x - (bod.x - p.x) * k, y: bod.y - (bod.y - p.y) * k }, r)
}

/** Rozmer fotky, ktorá sa celá zmestí na plochu; malá sa nezväčšuje viac než na svoje vlastné body. */
export function vojdiDo(sirka: number, vyska: number, fotka: { readonly sirka: number; readonly vyska: number }, otocenie: number): Plocha {
  const nabok = otocenie % 180 !== 0
  const [w, h] = nabok ? [fotka.vyska, fotka.sirka] : [fotka.sirka, fotka.vyska]
  const k = w === 0 || h === 0 ? 0 : Math.min(sirka / w, vyska / h, 1)
  return { sirka, vyska, fotkaSirka: w * k, fotkaVyska: h * k }
}
