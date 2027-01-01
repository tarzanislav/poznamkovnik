// SPDX-License-Identifier: MPL-2.0
// Krajina Mestečka: lúka, les, skala a potok zo zárodku. Každá dá dosť miesta na domy, les pri lúke a skaly pri lúke.

import { cele, type Nahoda, nahodaZo } from '../nahoda'

export const N = 9
export const STRED = 40
/** l lúka, s les, k skala, v voda. */
export type Zem = 'l' | 's' | 'k' | 'v'
export const vnutri = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < N && y < N
const susedia: (readonly number[])[][] = []
/** Políčka do vzdialenosti `r` na každú stranu (aj šikmo), bez seba. */
export function okolie(i: number, r: number): readonly number[] {
  return ((susedia[r] ??= [])[i] ??= (() => {
    const v: number[] = []
    const [x, y] = [i % N, Math.floor(i / N)]
    for (let b = y - r; b <= y + r; b++) for (let a = x - r; a <= x + r; a++) if (vnutri(a, b) && (a !== x || b !== y)) v.push(b * N + a)
    return v
  })())
}
export const pocet = (z: readonly Zem[], i: number, co: Zem, r = 1): number => okolie(i, r).filter((j) => z[j] === co).length

function pokus(r: Nahoda): Zem[] {
  const z: Zem[] = Array<Zem>(N * N).fill('l')
  // Potok tečie zozadu dopredu po jednej strane, aby mestečko nerozdelil.
  const vlavo = r() < 0.5
  let x = (vlavo ? 1 : 6) + cele(2, r)
  for (let y = 0; y < N; y++) {
    z[y * N + x] = 'v'
    const k = r() < 0.4 ? 0 : r() < 0.5 ? -1 : 1
    const nx = Math.min(vlavo ? 2 : 7, Math.max(vlavo ? 0 : 6, x + k))
    if (nx !== x && y < N - 1) z[y * N + nx] = 'v'
    x = nx
  }
  const skvrna = (co: Zem, od: number, kolko: number) => {
    const mam = [od]
    if (z[od] !== 'l') return
    z[od] = co
    for (let i = 0; i < 60 && mam.length < kolko; i++) {
      const j = mam[cele(mam.length, r)]!
      const [a, b] = [(j % N) + [1, -1, 0, 0][cele(4, r)]!, Math.floor(j / N) + [0, 0, 1, -1][cele(4, r)]!]
      const n = b * N + a
      if (vnutri(a, b) && z[n] === 'l' && !okolie(STRED, 1).includes(n) && n !== STRED) ((z[n] = co), mam.push(n))
    }
  }
  // Skaly vzadu, lesy po bokoch: vpredu ostane výhľad na domy.
  skvrna('k', cele(2, r) * N + (vlavo ? 3 + cele(3, r) : cele(3, r)), 6)
  skvrna('s', (N - 1 - cele(3, r)) * N + (vlavo ? 3 : 0) + cele(2, r), 8)
  skvrna('s', cele(3, r) * N + (vlavo ? N - 1 : 5) - cele(2, r), 8)
  skvrna('s', cele(5, r) * N + cele(5, r), 4)
  return z
}
const dobra = (z: readonly Zem[]): boolean => {
  const kolko = (co: Zem) => z.filter((q) => q === co).length
  const miest = (co: Zem, n: number) => z.filter((q, i) => q === 'l' && pocet(z, i, co) >= n).length
  const zakruty = z.filter((q, i) => q === 'v' && i % N < N - 1 && z[i + 1] === 'v').length
  return zakruty >= 2 && zakruty <= 5 && z[STRED] === 'l' && okolie(STRED, 1).every((i) => z[i] === 'l') && kolko('l') >= 38 && kolko('s') >= 14 && kolko('k') >= 5 && miest('s', 3) >= 4 && miest('k', 3) >= 2 && miest('v', 2) >= 4
}
export function novaKrajina(zarodok: number): readonly Zem[] {
  const r = nahodaZo(zarodok)
  for (;;) {
    const z = pokus(r)
    if (dobra(z)) return z
  }
}
